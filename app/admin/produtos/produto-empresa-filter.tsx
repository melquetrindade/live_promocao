"use client";

import { useRouter } from "next/navigation";
import type { ProdutoStatusFilter } from "../../_actions/get_produtos";

type ProdutoEmpresaFilterProps = {
  empresas: Array<{ id: number; nome: string }>;
  empresaSelecionadaId: number | null;
  statusFilter: ProdutoStatusFilter;
  searchQuery: string;
};

export function ProdutoEmpresaFilter({
  empresas,
  empresaSelecionadaId,
  statusFilter,
  searchQuery,
}: ProdutoEmpresaFilterProps) {
  const router = useRouter();

  function updateFilters(next: {
    empresaId?: string;
    status?: ProdutoStatusFilter;
  }) {
    const params = new URLSearchParams();
    const empresaId =
      next.empresaId ?? String(empresaSelecionadaId ?? "");
    const status = next.status ?? statusFilter;

    if (empresaId) params.set("empresaId", empresaId);
    params.set("status", status);
    if (searchQuery) params.set("q", searchQuery);

    router.push(`/admin/produtos?${params.toString()}`, { scroll: false });
  }

  return (
    <>
      <select
        aria-label="Filtrar produtos por empresa"
        value={empresaSelecionadaId ?? ""}
        disabled={empresas.length === 0}
        onChange={(event) =>
          updateFilters({ empresaId: event.currentTarget.value })
        }
        className="h-8 min-w-0 flex-1 rounded-lg border border-input bg-background px-2 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 sm:max-w-48 sm:flex-none"
      >
        {empresas.map((empresa) => (
          <option key={empresa.id} value={empresa.id}>
            {empresa.nome}
          </option>
        ))}
      </select>
      <select
        aria-label="Filtrar produtos por status"
        value={statusFilter}
        onChange={(event) => {
          const value = event.currentTarget.value;
          if (value === "ativos" || value === "inativos" || value === "todos") {
            updateFilters({ status: value });
          }
        }}
        className="h-8 min-w-0 flex-1 rounded-lg border border-input bg-background px-2 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:max-w-36 sm:flex-none"
      >
        <option value="ativos">Ativos</option>
        <option value="inativos">Inativos</option>
        <option value="todos">Todos</option>
      </select>
    </>
  );
}
