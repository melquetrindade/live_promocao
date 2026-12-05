"use server";

import { revalidatePath } from "next/cache";
import { getAuthenticatedFuncionario } from "../_lib/auth";
import { db } from "../_lib/prisma";

export type AddPedidoAnotacaoResult = {
  error: string | null;
};

export async function addPedidoAnotacao(
  pedidoId: number,
  texto: string,
): Promise<AddPedidoAnotacaoResult> {
  const funcionario = await getAuthenticatedFuncionario();

  if (!funcionario) {
    return { error: "Sua sessão expirou. Entre novamente para continuar." };
  }

  if (!Number.isSafeInteger(pedidoId) || pedidoId <= 0) {
    return { error: "Pedido inválido." };
  }

  if (typeof texto !== "string") {
    return { error: "Informe uma observação." };
  }

  const anotacao = texto.trim();

  if (!anotacao) {
    return { error: "Escreva uma observação antes de salvar." };
  }

  if (anotacao.length > 2000) {
    return { error: "A observação deve ter no máximo 2000 caracteres." };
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

  await db.anotacaoPedido.create({
    data: {
      anotacao,
      pedidoId: pedido.id,
      funcionarioId: funcionario.id,
    },
  });

  revalidatePath("/admin/lives/pedidos/live");
  revalidatePath(`/operacional/lives/${pedido.liveId}/pedidos`);

  return { error: null };
}
