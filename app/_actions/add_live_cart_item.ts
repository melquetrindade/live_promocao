"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../generated/prisma/client";
import { getAuthenticatedAdmin } from "../_lib/auth";
import { normalizeInstagramHandle } from "../_lib/instagram-handle";
import { db } from "../_lib/prisma";
import { syncLiveStatuses } from "../_lib/sync-live-statuses";

export type AddLiveCartItemState = {
  error: string | null;
  success: boolean;
};

class CartOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CartOperationError";
  }
}

export async function addLiveCartItem(
  _previousState: AddLiveCartItemState,
  formData: FormData,
): Promise<AddLiveCartItemState> {
  const authenticatedAdmin = await getAuthenticatedAdmin();

  if (!authenticatedAdmin) {
    redirect("/admin");
  }

  const liveId = Number(formData.get("liveId"));
  const liveProdutoId = Number(formData.get("liveProdutoId"));
  const quantidade = Number(formData.get("quantidade"));
  const instagramValue = formData.get("instagram");

  if (
    !Number.isSafeInteger(liveId) ||
    liveId <= 0 ||
    !Number.isSafeInteger(liveProdutoId) ||
    liveProdutoId <= 0 ||
    !Number.isSafeInteger(quantidade) ||
    quantidade <= 0 ||
    typeof instagramValue !== "string"
  ) {
    return { error: "Confira o produto e a quantidade informados.", success: false };
  }

  const instagram = normalizeInstagramHandle(instagramValue);

  if (!instagram) {
    return { error: "O arroba do cliente é inválido.", success: false };
  }

  await syncLiveStatuses();

  try {
    await db.$transaction(
      async (transaction) => {
        const live = await transaction.live.findUnique({
          where: { id: liveId },
          select: { status: true },
        });

        if (!live || live.status !== "ABERTA") {
          throw new CartOperationError(
            "Só é possível adicionar itens a uma live aberta.",
          );
        }

        const liveProduct = await transaction.liveProduto.findFirst({
          where: {
            id: liveProdutoId,
            liveId,
            quantidadeDisponivel: { gte: quantidade },
            produto: { estoque: { gte: quantidade } },
          },
          select: {
            id: true,
            produtoId: true,
            precoLive: true,
          },
        });

        if (!liveProduct) {
          throw new CartOperationError(
            "Estoque insuficiente ou produto não disponível nesta live.",
          );
        }

        const updatedProduct = await transaction.produto.updateMany({
          where: {
            id: liveProduct.produtoId,
            estoque: { gte: quantidade },
          },
          data: { estoque: { decrement: quantidade } },
        });

        if (updatedProduct.count !== 1) {
          throw new CartOperationError(
            "O estoque do produto foi alterado. Confira a quantidade disponível.",
          );
        }

        const updatedLiveProduct = await transaction.liveProduto.updateMany({
          where: {
            id: liveProduct.id,
            liveId,
            quantidadeDisponivel: { gte: quantidade },
          },
          data: {
            quantidadeDisponivel: { decrement: quantidade },
          },
        });

        if (updatedLiveProduct.count !== 1) {
          throw new CartOperationError(
            "O estoque da live foi alterado. Tente novamente.",
          );
        }

        const cliente = await transaction.cliente.upsert({
          where: { instagram },
          update: {},
          create: {
            instagram,
            nome: instagram,
          },
          select: { id: true },
        });

        let pedido = await transaction.pedido.findFirst({
          where: {
            liveId,
            clienteId: cliente.id,
            status: "PENDENTE",
          },
          select: { id: true },
        });

        if (!pedido) {
          pedido = await transaction.pedido.create({
            data: {
              liveId,
              clienteId: cliente.id,
              status: "PENDENTE",
              total: new Prisma.Decimal(0),
            },
            select: { id: true },
          });
        }

        const item = await transaction.itemPedido.findFirst({
          where: {
            pedidoId: pedido.id,
            liveProdutoId: liveProduct.id,
          },
          select: { id: true },
        });

        if (item) {
          await transaction.itemPedido.update({
            where: { id: item.id },
            data: { quantidade: { increment: quantidade } },
          });
        } else {
          await transaction.itemPedido.create({
            data: {
              pedidoId: pedido.id,
              liveProdutoId: liveProduct.id,
              quantidade,
              precoUnitario: liveProduct.precoLive,
            },
          });
        }

        await transaction.pedido.update({
          where: { id: pedido.id },
          data: {
            total: {
              increment: liveProduct.precoLive.mul(quantidade),
            },
          },
        });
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
      (error.code === "P2034" || error.code === "P2002")
    ) {
      return {
        error: "O carrinho ou o estoque foi atualizado simultaneamente. Tente novamente.",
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
