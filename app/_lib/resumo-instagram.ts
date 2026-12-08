import type { Prisma } from "../generated/prisma/client";
import type { StatusPedido } from "../generated/prisma/enums";

// Pedidos PAGO e CANCELADO não recebem resumo. Mantenha em sincronia com
// STATUS_QUE_RECEBEM_RESUMO em worker/worker.py.
export const statusQueRecebemResumo: StatusPedido[] = ["PENDENTE", "DESPACHADO"];

export const pedidoRecebeResumoWhere = {
  status: { in: statusQueRecebemResumo },
  itens: { some: {} },
} satisfies Prisma.PedidoWhereInput;

// Pausa do worker entre mensagens: 60–90 s (média de 75 s), mais ~25 s para
// abrir o perfil e digitar a mensagem no navegador.
export const segundosMediosPorMensagem = 100;
