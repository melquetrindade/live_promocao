"use server";

import { revalidatePath } from "next/cache";
import { getAuthenticatedFuncionario } from "../_lib/auth";
import { db } from "../_lib/prisma";

type ManagePedidoAnotacaoResult = {
  error: string | null;
};

async function getAnotacaoAccess(anotacaoId: number) {
  const funcionario = await getAuthenticatedFuncionario();

  if (!funcionario) {
    return {
      error: "Sua sessão expirou. Entre novamente para continuar.",
      anotacao: null,
    };
  }

  if (!Number.isSafeInteger(anotacaoId) || anotacaoId <= 0) {
    return { error: "Observação inválida.", anotacao: null };
  }

  const anotacao = await db.anotacaoPedido.findUnique({
    where: { id: anotacaoId },
    select: {
      id: true,
      funcionarioId: true,
      pedido: {
        select: {
          liveId: true,
          live: { select: { status: true } },
        },
      },
    },
  });

  if (!anotacao || anotacao.pedido.live.status !== "FECHADA") {
    return {
      error: "A observação não existe ou o pedido não está consolidado.",
      anotacao: null,
    };
  }

  if (
    funcionario.cargo !== "ADMINISTRADOR" &&
    anotacao.funcionarioId !== funcionario.id
  ) {
    return {
      error: "Somente o autor ou um administrador pode alterar esta observação.",
      anotacao: null,
    };
  }

  return { error: null, anotacao };
}

function revalidateOrderAnnotationPaths(liveId: number) {
  revalidatePath("/admin/lives/pedidos/live");
  revalidatePath(`/operacional/lives/${liveId}/pedidos`);
}

export async function editPedidoAnotacao(
  anotacaoId: number,
  texto: string,
): Promise<ManagePedidoAnotacaoResult> {
  const access = await getAnotacaoAccess(anotacaoId);

  if (access.error || !access.anotacao) {
    return { error: access.error ?? "Não foi possível editar a observação." };
  }

  if (typeof texto !== "string") {
    return { error: "Informe uma observação." };
  }

  const anotacao = texto.trim();

  if (!anotacao) {
    return { error: "A observação não pode ficar vazia." };
  }

  if (anotacao.length > 2000) {
    return { error: "A observação deve ter no máximo 2000 caracteres." };
  }

  await db.anotacaoPedido.update({
    where: { id: access.anotacao.id },
    data: { anotacao },
  });

  revalidateOrderAnnotationPaths(access.anotacao.pedido.liveId);
  return { error: null };
}

export async function deletePedidoAnotacao(
  anotacaoId: number,
): Promise<ManagePedidoAnotacaoResult> {
  const access = await getAnotacaoAccess(anotacaoId);

  if (access.error || !access.anotacao) {
    return { error: access.error ?? "Não foi possível excluir a observação." };
  }

  await db.anotacaoPedido.delete({
    where: { id: access.anotacao.id },
  });

  revalidateOrderAnnotationPaths(access.anotacao.pedido.liveId);
  return { error: null };
}
