"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../generated/prisma/client";
import { getAuthenticatedAdmin } from "../_lib/auth";
import { db } from "../_lib/prisma";
import { syncLiveStatuses } from "../_lib/sync-live-statuses";

export type RemoveLiveCartItemState = {
  error: string | null;
  success: boolean;
};

class CartOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CartOperationError";
  }
}

export async function removeLiveCartItem(
  _previousState: RemoveLiveCartItemState,
  formData: FormData,
): Promise<RemoveLiveCartItemState> {
  const authenticatedAdmin = await getAuthenticatedAdmin();

  if (!authenticatedAdmin) {
    redirect("/admin");
  }

  const liveId = Number(formData.get("liveId"));
  const pedidoId = Number(formData.get("pedidoId"));
  const itemPedidoId = Number(formData.get("itemPedidoId"));

  if (
    !Number.isSafeInteger(liveId) ||
    liveId <= 0 ||
    !Number.isSafeInteger(pedidoId) ||
    pedidoId <= 0 ||
    !Number.isSafeInteger(itemPedidoId) ||
    itemPedidoId <= 0
  ) {
    return { error: "O item ou carrinho selecionado é inválido.", success: false };
  }

  await syncLiveStatuses();

  try {
    await db.$transaction(
      async (transaction) => {
        const pedido = await transaction.pedido.findFirst({
          where: {
            id: pedidoId,
            liveId,
            status: "PENDENTE",
            live: { status: "ABERTA" },
          },
          select: { id: true },
        });

        if (!pedido) {
          throw new CartOperationError(
            "Só é possível alterar carrinhos pendentes de uma live aberta.",
          );
        }

        const item = await transaction.itemPedido.findFirst({
          where: { id: itemPedidoId, pedidoId },
          select: {
            id: true,
            quantidade: true,
            precoUnitario: true,
            liveProduto: {
              select: { id: true, produtoId: true },
            },
          },
        });

        if (!item) {
          throw new CartOperationError(
            "O item não foi encontrado neste carrinho.",
          );
        }

        await transaction.liveProduto.update({
          where: { id: item.liveProduto.id },
          data: {
            quantidadeDisponivel: { increment: item.quantidade },
          },
        });

        await transaction.produto.update({
          where: { id: item.liveProduto.produtoId },
          data: { estoque: { increment: item.quantidade } },
        });

        await transaction.itemPedido.delete({
          where: { id: item.id },
        });

        const remainingItems = await transaction.itemPedido.count({
          where: { pedidoId },
        });

        if (remainingItems === 0) {
          await transaction.pedido.delete({ where: { id: pedidoId } });
        } else {
          await transaction.pedido.update({
            where: { id: pedidoId },
            data: {
              total: {
                decrement: item.precoUnitario.mul(item.quantidade),
              },
            },
          });
        }
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10_000,
        timeout: 20_000,
      },
    );
  } catch (error) {
    if (error instanceof CartOperationError) {
      return { error: error.message, success: false };
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return {
        error: "O carrinho foi atualizado simultaneamente. Atualize e tente novamente.",
        success: false,
      };
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2028"
    ) {
      return {
        error: "O banco de dados está ocupado. Aguarde alguns segundos e tente novamente.",
        success: false,
      };
    }

    throw error;
  }

  revalidatePath("/admin/lives/live_pedidos");
  revalidatePath("/admin/produtos");
  revalidatePath("/admin/produtos/formulario/[id]", "page");
  revalidatePath("/admin/lives/live_produtos");

  return { error: null, success: true };
}
