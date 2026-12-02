"use server";

import { getAuthenticatedAdmin } from "../_lib/auth";
import { db } from "../_lib/prisma";

export async function getProdutos(empresaId?: number) {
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

  const produtos = empresaSelecionada
    ? await db.produto.findMany({
        where: { empresaId: empresaSelecionada.id },
        select: {
          id: true,
          nome: true,
          codigoBarras: true,
          estoque: true,
          preco: true,
          ativo: true,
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