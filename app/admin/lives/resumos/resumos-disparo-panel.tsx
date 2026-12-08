"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Send } from "lucide-react";
import { dispararResumos } from "../../../_actions/disparar_resumos";
import type { DispararResumosState } from "../../../_actions/disparar_resumos";
import { Alert } from "../../../components/ui/alert";
import { Button } from "@/components/ui/button";

const initialState: DispararResumosState = { error: null, success: false };
const refreshIntervalMs = 5_000;

type ResumosDisparoPanelProps = {
  liveId: number;
  liveFechada: boolean;
  disparoAtivo: boolean;
  disparoNaFila: boolean;
  quantidadeParaEnviar: number;
};

export function ResumosDisparoPanel({
  liveId,
  liveFechada,
  disparoAtivo,
  disparoNaFila,
  quantidadeParaEnviar,
}: ResumosDisparoPanelProps) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    dispararResumos,
    initialState,
  );

  // Atualiza a lista enquanto o worker estiver enviando.
  useEffect(() => {
    if (!disparoAtivo) return;
    const interval = window.setInterval(() => router.refresh(), refreshIntervalMs);
    return () => window.clearInterval(interval);
  }, [disparoAtivo, router]);

  useEffect(() => {
    if (state.success) router.refresh();
  }, [state, router]);

  if (!liveFechada) {
    return (
      <Alert>Feche a live para enviar os resumos aos clientes.</Alert>
    );
  }

  return (
    <div className="space-y-3">
      {disparoAtivo ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          {disparoNaFila
            ? "Aguardando o worker começar. Se não sair da fila, confira se o worker está rodando e se o Instagram está logado na janela do navegador."
            : "Enviando... esta página se atualiza sozinha."}
        </p>
      ) : (
        <form action={formAction}>
          <input type="hidden" name="liveId" value={liveId} />
          <Button
            type="submit"
            disabled={pending || quantidadeParaEnviar === 0}
            className="border-green-600 bg-green-600 text-white hover:bg-green-700"
          >
            {pending ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : (
              <Send aria-hidden="true" />
            )}
            {quantidadeParaEnviar === 0
              ? "Todos já receberam"
              : `Enviar resumo para ${quantidadeParaEnviar} cliente${
                  quantidadeParaEnviar === 1 ? "" : "s"
                }`}
          </Button>
        </form>
      )}
      {state.error && <Alert variant="destructive">{state.error}</Alert>}
    </div>
  );
}
