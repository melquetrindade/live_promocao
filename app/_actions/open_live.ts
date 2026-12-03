"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../generated/prisma/client";
import { getAuthenticatedAdmin } from "../_lib/auth";
import { db } from "../_lib/prisma";
import { syncLiveStatuses } from "../_lib/sync-live-statuses";

export type OpenLiveState = {
  error: string | null;
  success: boolean;
  errorCode?: "PRODUCTS_REQUIRED";
};

export async function openLive(
  _previousState: OpenLiveState,
  formData: FormData,
): Promise<OpenLiveState> {
  const authenticatedAdmin = await getAuthenticatedAdmin();

  if (!authenticatedAdmin) {
    redirect("/admin");
  }

  const liveId = Number(formData.get("liveId"));

  if (!Number.isSafeInteger(liveId) || liveId <= 0) {
    return { error: "Live inválida.", success: false };
  }

  await syncLiveStatuses();

  const live = await db.live.findUnique({
    where: { id: liveId },
    select: {
      status: true,
      dataFechamento: true,
      empresaId: true,
      _count: { select: { liveProdutos: true } },
    },
  });

  if (!live) {
    return { error: "A live não foi encontrada.", success: false };
  }

  if (live.status !== "AGENDADA") {
    return {
      error: "Somente lives agendadas podem ser abertas.",
      success: false,
    };
  }

  const now = new Date();
  if (!live.dataFechamento || live.dataFechamento < now) {
    return {
      error: "Não é possível abrir a live após a data de fechamento.",
      success: false,
    };
  }

  if (live._count.liveProdutos === 0) {
    return {
      error: "Adicione pelo menos um produto antes de abrir a live.",
      success: false,
      errorCode: "PRODUCTS_REQUIRED",
    };
  }

  try {
    const result = await db.$transaction(async (transaction) => {
      await transaction.$queryRaw<Array<{ id: number }>>`
        SELECT "id" FROM "empresa" WHERE "id" = ${live.empresaId} FOR UPDATE
      `;

      const currentLive = await transaction.live.findUnique({
        where: { id: liveId },
        select: {
          status: true,
          dataFechamento: true,
          empresaId: true,
        },
      });

      if (!currentLive || currentLive.status !== "AGENDADA") {
        return {
          error: "Somente lives agendadas podem ser abertas.",
          success: false,
        };
      }

      const openingTime = new Date();
      if (
        !currentLive.dataFechamento ||
        currentLive.dataFechamento < openingTime
      ) {
        return {
          error: "Não é possível abrir a live após a data de fechamento.",
          success: false,
        };
      }

      const activeCompanyLive = await transaction.live.findFirst({
        where: {
          empresaId: currentLive.empresaId,
          status: "ABERTA",
          id: { not: liveId },
        },
        select: { id: true },
      });

      if (activeCompanyLive) {
        return {
          error:
            "Já existe uma live aberta para esta empresa. Feche-a antes de abrir outra.",
          success: false,
        };
      }

      const liveProducts = await transaction.liveProduto.findMany({
        where: {
          liveId,
          produto: { is: { empresaId: currentLive.empresaId } },
        },
        select: {
          id: true,
          produto: { select: { estoque: true } },
        },
      });

      if (liveProducts.length === 0) {
        return {
          error: "Adicione pelo menos um produto antes de abrir a live.",
          success: false,
          errorCode: "PRODUCTS_REQUIRED" as const,
        };
      }

      for (const liveProduct of liveProducts) {
        await transaction.liveProduto.update({
          where: { id: liveProduct.id },
          data: { quantidadeDisponivel: liveProduct.produto.estoque },
        });
      }

      const updateResult = await transaction.live.updateMany({
        where: {
          id: liveId,
          status: "AGENDADA",
          dataFechamento: { gte: openingTime },
        },
        data: { status: "ABERTA" },
      });

      return updateResult.count === 0
        ? {
            error: "A live não atende mais às condições para ser aberta.",
            success: false,
          }
        : { error: null, success: true };
    });

    if (!result.success) return result;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        error: "Já existe uma live aberta para esta empresa. Feche-a antes de abrir outra.",
        success: false,
      };
    }

    throw error;
  }

  revalidatePath("/admin/lives");
  revalidatePath("/admin/lives/live_produtos");

  return { error: null, success: true };
}