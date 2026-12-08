"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../generated/prisma/client";
import { getAuthenticatedAdmin } from "../_lib/auth";
import { db } from "../_lib/prisma";
import { syncLiveStatuses } from "../_lib/sync-live-statuses";
import { pedidoRecebeResumoWhere } from "../_lib/resumo-instagram";

export type DispararResumosState = {
  error: string | null;
  success: boolean;
};

/**
 * Coloca na fila o envio do resumo por Direct para cada pedido da live que
 * ainda não recebeu. Quem envia de fato é o worker Python (worker/worker.py).
 */
export async function dispararResumos(
  _previousState: DispararResumosState,
  formData: FormData,
): Promise<DispararResumosState> {
  const authenticatedAdmin = await getAuthenticatedAdmin();
  if (!authenticatedAdmin) redirect("/admin");

  const liveId = Number(formData.get("liveId"));
  if (!Number.isSafeInteger(liveId) || liveId <= 0) {
    return { error: "Live inválida.", success: false };
  }

  await syncLiveStatuses();

  const live = await db.live.findUnique({
    where: { id: liveId },
    select: { status: true },
  });

  if (!live) {
    return { error: "Live não encontrada.", success: false };
  }

  if (live.status !== "FECHADA") {
    return {
      error: "Os resumos só podem ser enviados depois que a live for fechada.",
      success: false,
    };
  }

  const pedidos = await db.pedido.findMany({
    where: {
      liveId,
      ...pedidoRecebeResumoWhere,
      enviosResumo: { none: { status: "ENVIADO" } },
    },
    orderBy: { dataCriacao: "asc" },
    select: { id: true },
  });

  if (pedidos.length === 0) {
    return {
      error: "Todos os clientes com pedido pendente ou despachado já receberam o resumo.",
      success: false,
    };
  }

  try {
    await db.disparoResumo.create({
      data: {
        liveId,
        funcionarioId: authenticatedAdmin.id,
        envios: {
          createMany: {
            data: pedidos.map((pedido) => ({ pedidoId: pedido.id })),
          },
        },
      },
    });
  } catch (error) {
    // Índice parcial: no máximo um disparo NA_FILA/EM_ANDAMENTO por live.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        error: "Já existe um envio em andamento para esta live.",
        success: false,
      };
    }
    throw error;
  }

  revalidatePath("/admin/lives/resumos");

  return { error: null, success: true };
}
