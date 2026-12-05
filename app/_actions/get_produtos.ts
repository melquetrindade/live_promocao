"use server";

import { getAuthenticatedAdmin } from "../_lib/auth";
import { db } from "../_lib/prisma";

export type ProdutoStatusFilter = "ativos" | "inativos" | "todos";

export async function getProdutos(
  empresaId?: number,
  statusFilter: ProdutoStatusFilter = "ativos",
  searchQuery = "",
) {
  const authenticatedAdmin = await getAuthenticatedAdmin();

  if (!authenticatedAdmin) {
    return null;
  }

  const empresas = await db.empresa.findMany({
    select: {
      id: true,
      nome: true,
    },
    orderBy: {
      id: "asc",
    },
  });
  const empresaSelecionada =
    empresas.find((empresa) => empresa.id === empresaId) ?? empresas[0] ?? null;
  const search = searchQuery.trim();

  const produtos = empresaSelecionada
    ? await db.produto.findMany({
        where: {
          empresaId: empresaSelecionada.id,
          ...(statusFilter === "todos"
            ? {}
            : { ativo: statusFilter === "ativos" }),
          ...(search
            ? {
                OR: [
                  { nome: { contains: search, mode: "insensitive" } },
                  { codigoBarras: { contains: search } },
                ],
              }
            : {}),
        },
        select: {
          id: true,
          nome: true,
          codigoBarras: true,
          estoque: true,
          preco: true,
          ativo: true,
          descricao: true,
          empresa: {
            select: { nome: true },
          },
        },
        orderBy: {
          nome: "asc",
        },
      })
    : [];

  return {
    empresas,
    empresaSelecionadaId: empresaSelecionada?.id ?? null,
    produtos: produtos.map((produto) => ({
      ...produto,
      preco: produto.preco.toString(),
    })),
  };
}