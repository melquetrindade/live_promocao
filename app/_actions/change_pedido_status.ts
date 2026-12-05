"use server";

import { revalidatePath } from "next/cache";
import { StatusPedido } from "../generated/prisma/enums";
import type { StatusPedido as StatusPedidoType } from "../generated/prisma/enums";
import { getAuthenticatedFuncionario } from "../_lib/auth";
import { db } from "../_lib/prisma";

type ChangePedidoStatusResult = {
  error: string | null;
};

function isStatusPedido(value: unknown): value is StatusPedidoType {
  return (
    typeof value === "string" &&
    Object.values(StatusPedido).some((status) => status === value)
  );
}

export async function changePedidoStatus(
  pedidoId: number,
  statusValue: StatusPedidoType,
): Promise<ChangePedidoStatusResult> {
  const funcionario = await getAuthenticatedFuncionario();

  if (!funcionario) {
    return { error: "Sua sessão expirou. Entre novamente para continuar." };
  }

  if (!Number.isSafeInteger(pedidoId) || pedidoId <= 0) {
    return { error: "Pedido inválido." };
  }

  if (!isStatusPedido(statusValue)) {
    return { error: "Selecione um status válido." };
  }

  const pedido = await db.pedido.findFirst({
    where: {
      id: pedidoId,
      live: { status: "FECHADA" },
    },
    select: { id: true, liveId: true },
  });

  if (!pedido) {
    return { error: "O pedido não existe ou sua live ainda não foi fechada." };
  }

  await db.pedido.update({
    where: { id: pedido.id },
    data: { status: statusValue },
  });

  revalidatePath("/admin/lives/pedidos/live");
  revalidatePath(`/operacional/lives/${pedido.liveId}/pedidos`);

  return { error: null };
}
