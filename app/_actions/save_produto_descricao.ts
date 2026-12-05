"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAuthenticatedAdmin } from "../_lib/auth";
import { db } from "../_lib/prisma";

export type ProdutoDescricaoResult = {
  error: string | null;
};

async function authorizeProdutoDescricaoChange() {
  const administrator = await getAuthenticatedAdmin();

  if (!administrator) {
    redirect("/admin");
  }
}

export async function saveProdutoDescricao(
  produtoId: number,
  descricao: string,
): Promise<ProdutoDescricaoResult> {
  await authorizeProdutoDescricaoChange();

  if (!Number.isSafeInteger(produtoId) || produtoId <= 0) {
    return { error: "Produto inválido." };
  }

  if (typeof descricao !== "string" || !descricao.trim()) {
    return { error: "Informe uma descrição para o produto." };
  }

  const result = await db.produto.updateMany({
    where: { id: produtoId },
    data: { descricao: descricao.trim() },
  });

  if (result.count === 0) {
    return { error: "O produto não foi encontrado." };
  }

  revalidatePath("/admin/produtos");
  revalidatePath(`/admin/produto/formulario/${produtoId}`);
  return { error: null };
}

export async function deleteProdutoDescricao(
  produtoId: number,
): Promise<ProdutoDescricaoResult> {
  await authorizeProdutoDescricaoChange();

  if (!Number.isSafeInteger(produtoId) || produtoId <= 0) {
    return { error: "Produto inválido." };
  }

  const result = await db.produto.updateMany({
    where: { id: produtoId },
    data: { descricao: null },
  });

  if (result.count === 0) {
    return { error: "O produto não foi encontrado." };
  }

  revalidatePath("/admin/produtos");
  revalidatePath(`/admin/produto/formulario/${produtoId}`);
  return { error: null };
}
