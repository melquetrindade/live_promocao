"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Filter } from "lucide-react";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Button } from "@/components/ui/button";

type LiveFiltersProps = {
  empresas: Array<{ id: number; nome: string }>;
  empresaId: string;
  dataInicio: string;
  dataFim: string;
  basePath?: string;
};

const inputClassName =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function LiveFilters({
  empresas,
  empresaId: initialEmpresaId,
  dataInicio: initialDataInicio,
  dataFim: initialDataFim,
  basePath = "/admin/lives",
}: LiveFiltersProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [empresaId, setEmpresaId] = useState(initialEmpresaId);
  const [dataInicio, setDataInicio] = useState(initialDataInicio);
  const [dataFim, setDataFim] = useState(initialDataFim);
  const [error, setError] = useState<string | null>(null);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (dataInicio && dataFim && dataInicio > dataFim) {
      setError("A data inicial deve ser anterior ou igual à data final.");
      return;
    }

    const params = new URLSearchParams();
    if (empresaId) params.set("empresaId", empresaId);
    if (dataInicio) params.set("dataInicio", dataInicio);
    if (dataFim) params.set("dataFim", dataFim);

    setError(null);
    setOpen(false);
    const query = params.toString();
    router.push(query ? `${basePath}?${query}` : basePath, {
      scroll: false,
    });
  }

  function clearFilters() {
    setEmpresaId("");
    setDataInicio("");
    setDataFim("");
    setError(null);
    setOpen(false);
    router.push(basePath, { scroll: false });
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      <AlertDialog.Trigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Filtrar lives"
            title="Filtrar lives"
          >
            <Filter aria-hidden="true" />
          </Button>
        }
      />
      {open && (
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <AlertDialog.Popup className="fixed left-1/2 top-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xl outline-none">
            <div className="space-y-2">
              <AlertDialog.Title className="text-lg font-semibold">
                Filtrar lives
              </AlertDialog.Title>
              <AlertDialog.Description className="text-sm text-muted-foreground">
                Filtre por empresa e data de abertura.
              </AlertDialog.Description>
            </div>

            <form onSubmit={applyFilters} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="filtro-empresa" className="text-sm font-medium">
                  Empresa
                </label>
                <select
                  id="filtro-empresa"
                  value={empresaId}
                  onChange={(event) => setEmpresaId(event.currentTarget.value)}
                  className={inputClassName}
                >
                  <option value="">Todas as empresas</option>
                  {empresas.map((empresa) => (
                    <option key={empresa.id} value={empresa.id}>
                      {empresa.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label htmlFor="filtro-data-inicio" className="text-sm font-medium">
                  Data de abertura inicial
                </label>
                <input
                  id="filtro-data-inicio"
                  type="date"
                  value={dataInicio}
                  onChange={(event) => setDataInicio(event.currentTarget.value)}
                  className={inputClassName}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="filtro-data-fim" className="text-sm font-medium">
                  Data de abertura final
                </label>
                <input
                  id="filtro-data-fim"
                  type="date"
                  value={dataFim}
                  onChange={(event) => setDataFim(event.currentTarget.value)}
                  className={inputClassName}
                />
              </div>

              {error && (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              )}

              <div className="flex justify-between gap-2">
                <Button type="button" variant="ghost" onClick={clearFilters}>
                  Limpar filtros
                </Button>
                <div className="flex gap-2">
                  <AlertDialog.Close
                    render={
                      <Button type="button" variant="outline">
                        Cancelar
                      </Button>
                    }
                  />
                  <Button type="submit">Aplicar</Button>
                </div>
              </div>
            </form>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      )}
    </AlertDialog.Root>
  );
}
