"use client";

import { useRouter } from "next/navigation";

type ProdutoEmpresaFilterProps = {
  empresas: Array<{ id: number; nome: string }>;
  empresaSelecionadaId: number | null;
};

export function ProdutoEmpresaFilter({
  empresas,
  empresaSelecionadaId,
}: ProdutoEmpresaFilterProps) {
  const router = useRouter();

  return (
    <select
      aria-label="Filtrar produtos por empresa"
      value={empresaSelecionadaId ?? ""}
      disabled={empresas.length === 0}
      onChange={(event) => {
        const selectedEmpresaId = event.currentTarget.value;
        if (selectedEmpresaId) {
          router.push(
            `/admin/produtos?empresaId=${encodeURIComponent(selectedEmpresaId)}`,
            { scroll: false },
          );
        }
      }}
      className="h-8 min-w-0 flex-1 rounded-lg border border-input bg-background px-2 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 sm:max-w-48 sm:flex-none"
    >
      {empresas.map((empresa) => (
        <option key={empresa.id} value={empresa.id}>
          {empresa.nome}
        </option>
      ))}
    </select>
  );
}
