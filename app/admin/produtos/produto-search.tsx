"use client";

import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProdutoStatusFilter } from "../../_actions/get_produtos";

export function ProdutoSearch({
  empresaId,
  statusFilter,
  searchQuery,
}: {
  empresaId: number | null;
  statusFilter: ProdutoStatusFilter;
  searchQuery: string;
}) {
  const router = useRouter();

  function searchProducts(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    const selectedEmpresaId = formData.get("empresaId");
    const status = formData.get("status");
    const query = formData.get("q");

    if (typeof selectedEmpresaId === "string" && selectedEmpresaId) {
      params.set("empresaId", selectedEmpresaId);
    }
    if (status === "ativos" || status === "inativos" || status === "todos") {
      params.set("status", status);
    }
    if (typeof query === "string" && query.trim()) {
      params.set("q", query.trim());
    }

    router.push(`/admin/produtos?${params.toString()}`, { scroll: false });
  }

  return (
    <form
      onSubmit={searchProducts}
      className="mt-4 flex w-full gap-2"
      role="search"
    >
      {empresaId !== null && (
        <input type="hidden" name="empresaId" value={empresaId} />
      )}
      <input type="hidden" name="status" value={statusFilter} />
      <label htmlFor="produto-search" className="sr-only">
        Pesquisar por nome ou código de barras
      </label>
      <input
        id="produto-search"
        name="q"
        type="search"
        defaultValue={searchQuery}
        placeholder="Pesquisar por nome ou código de barras..."
        className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <Button type="submit" variant="outline" aria-label="Pesquisar produtos">
        <Search aria-hidden="true" />
        <span className="hidden sm:inline">Pesquisar</span>
      </Button>
    </form>
  );
}
