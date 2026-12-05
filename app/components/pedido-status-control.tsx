"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { Check, ChevronDown, X } from "lucide-react";
import { changePedidoStatus } from "../_actions/change_pedido_status";
import type { StatusPedido } from "../generated/prisma/enums";
import { Button } from "./ui/button";

type PedidoStatusControlProps = {
  pedidoId: number;
  status: StatusPedido;
};

const statuses: StatusPedido[] = [
  "PENDENTE",
  "PAGO",
  "DESPACHADO",
  "CANCELADO",
];

export function PedidoStatusControl({
  pedidoId,
  status,
}: PedidoStatusControlProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function selectStatus(nextStatus: StatusPedido) {
    setError(null);
    startTransition(async () => {
      const result = await changePedidoStatus(pedidoId, nextStatus);

      if (result.error) {
        setError(result.error);
        return;
      }

      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setError(null);
      }}
    >
      <Dialog.Trigger
        render={
          <Button
            type="button"
            variant="outline"
            className="w-full justify-between sm:w-auto"
          >
            <span>Alterar status: {status}</span>
            <ChevronDown aria-hidden="true" />
          </Button>
        }
      />
      {open && (
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xl outline-none">
            <div className="space-y-2 pr-8">
              <Dialog.Title className="text-lg font-semibold">
                Alterar status do pedido
              </Dialog.Title>
              <Dialog.Description className="text-sm text-muted-foreground">
                Selecione o novo status para este pedido.
              </Dialog.Description>
            </div>
            <Dialog.Close
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Fechar"
                  className="absolute right-4 top-4"
                  disabled={isPending}
                >
                  <X aria-hidden="true" />
                </Button>
              }
            />

            <div className="grid gap-2">
              {statuses.map((nextStatus) => (
                <Button
                  key={nextStatus}
                  type="button"
                  variant={nextStatus === status ? "secondary" : "outline"}
                  className="w-full justify-between"
                  disabled={isPending}
                  onClick={() => selectStatus(nextStatus)}
                >
                  {nextStatus}
                  {nextStatus === status && (
                    <Check aria-label="Status atual" />
                  )}
                  {isPending && nextStatus !== status && (
                    <span className="sr-only">Atualizando...</span>
                  )}
                </Button>
              ))}
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      )}
    </Dialog.Root>
  );
}
