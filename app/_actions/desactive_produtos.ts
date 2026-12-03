"use server";

import { redirect } from "next/navigation";
import { Prisma } from "../generated/prisma/client";
import type { ProdutoFormState } from "../admin/produto/formulario/produto-form";
import { db } from "../_lib/prisma";
import { getAuthenticatedAdmin } from "../_lib/auth";

export async function desactiveProduto(
  _previousState: ProdutoFormState,
  formData: FormData,
): Promise<ProdutoFormState> {
  const authenticatedAdmin = await getAuthenticatedAdmin();

  if (!authenticatedAdmin) {
    redirect("/admin");
  }

  const produtoId = Number(formData.get("produtoId"));
  const ativoValue = formData.get("ativo");
  const empresaId = Number(formData.get("empresaId"));
  const statusValue = formData.get("status");
  const searchValue = formData.get("q");
  const isValidStatus =
    statusValue === "ativos" ||
    statusValue === "inativos" ||
    statusValue === "todos";

  if (
    !Number.isSafeInteger(produtoId) ||
    produtoId <= 0 ||
    !Number.isSafeInteger(empresaId) ||
    empresaId <= 0 ||
    !isValidStatus ||
    typeof searchValue !== "string" ||
    (ativoValue !== "true" && ativoValue !== "false")
  ) {
    return { error: "Produto ou estado inválido." };
  }

  try {
    await db.produto.update({
      where: { id: produtoId },
      data: { ativo: ativoValue === "true" },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return { error: "O produto não foi encontrado." };
    }

    throw error;
  }

  const feedback =
    ativoValue === "true" ? "produto-activated" : "produto-deactivated";
  const params = new URLSearchParams({
    empresaId: String(empresaId),
    status: statusValue,
    feedback,
  });
  if (searchValue.trim()) params.set("q", searchValue.trim());
  redirect(`/admin/produtos?${params.toString()}`);
}