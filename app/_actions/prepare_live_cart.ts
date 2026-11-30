"use server";

import { redirect } from "next/navigation";
import { getAuthenticatedAdmin } from "../_lib/auth";
import { normalizeInstagramHandle } from "../_lib/instagram-handle";
import { db } from "../_lib/prisma";
import { syncLiveStatuses } from "../_lib/sync-live-statuses";

export type AvailableLiveProduct = {
  liveProdutoId: number;
  nome: string;
  codigoBarras: string;
  quantidadeDisponivel: number;
  precoLive: string;
};

export type PrepareLiveCartState = {
  error: string | null;
  instagram: string | null;
  existingCart: boolean;
  products: AvailableLiveProduct[];
};

export async function prepareLiveCart(
  _previousState: PrepareLiveCartState,
  formData: FormData,
): Promise<PrepareLiveCartState> {
  const authenticatedAdmin = await getAuthenticatedAdmin();

  if (!authenticatedAdmin) {
    redirect("/admin");
  }

  const liveId = Number(formData.get("liveId"));
  const instagramValue = formData.get("instagram");

  if (
    !Number.isSafeInteger(liveId) ||
    liveId <= 0 ||
    typeof instagramValue !== "string"
  ) {
    return {
      error: "Informe um arroba válido.",
      instagram: null,
      existingCart: false,
      products: [],
    };
  }

  const instagram = normalizeInstagramHandle(instagramValue);

  if (!instagram) {
    return {
      error: "Informe um arroba válido, com até 30 letras, números, pontos ou underlines.",
      instagram: null,
      existingCart: false,
      products: [],
    };
  }

  await syncLiveStatuses();

  const live = await db.live.findUnique({
    where: { id: liveId },
    select: { status: true },
  });

  if (!live || live.status !== "ABERTA") {
    return {
      error: "Só é possível adicionar itens a uma live aberta.",
      instagram: null,
      existingCart: false,
      products: [],
    };
  }

  const cliente = await db.cliente.findUnique({
    where: { instagram },
    select: { id: true },
  });
  const existingCart = cliente
    ? await db.pedido.findFirst({
        where: {
          liveId,
          clienteId: cliente.id,
          status: "PENDENTE",
        },
        select: { id: true },
      })
    : null;

  const liveProducts = await db.liveProduto.findMany({
    where: {
      liveId,
      quantidadeDisponivel: { gt: 0 },
      produto: { estoque: { gt: 0 } },
    },
    select: {
      id: true,
      quantidadeDisponivel: true,
      precoLive: true,
      produto: {
        select: {
          nome: true,
          codigoBarras: true,
          estoque: true,
        },
      },
    },
    orderBy: { produto: { nome: "asc" } },
  });

  return {
    error: null,
    instagram,
    existingCart: existingCart !== null,
    products: liveProducts.map((item) => ({
      liveProdutoId: item.id,
      nome: item.produto.nome,
      codigoBarras: item.produto.codigoBarras,
      quantidadeDisponivel: Math.min(
        item.quantidadeDisponivel,
        item.produto.estoque,
      ),
      precoLive: item.precoLive.toString(),
    })),
  };
}
