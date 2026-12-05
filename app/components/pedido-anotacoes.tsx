"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Info, Pencil, Save, Trash2, X } from "lucide-react";
import { addPedidoAnotacao } from "../_actions/add_pedido_anotacao";
import {
  deletePedidoAnotacao,
  editPedidoAnotacao,
} from "../_actions/manage_pedido_anotacao";
import { Button } from "./ui/button";

export type PedidoAnotacaoItem = {
  id: number;
  anotacao: string;
  dataCriacao: string;
  funcionarioId: number;
  funcionario: { nome: string };
};

type PedidoAnotacoesProps = {
  pedidoId: number;
  funcionarioId: number;
  isAdmin: boolean;
  anotacoes: PedidoAnotacaoItem[];
};

const textareaClassName =
  "min-h-24 w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function PedidoAnotacoes({
  pedidoId,
  funcionarioId,
  isAdmin,
  anotacoes,
}: PedidoAnotacoesProps) {
  const [open, setOpen] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [manageError, setManageError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function submitAnotacao(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const texto = formData.get("anotacao");

    if (typeof texto !== "string") {
      setAddError("Informe uma observação.");
      return;
    }

    setAddError(null);
    startTransition(async () => {
      const result = await addPedidoAnotacao(pedidoId, texto);

      if (result.error) {
        setAddError(result.error);
        return;
      }

      form.reset();
      router.refresh();
    });
  }

  function submitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (editingId === null) return;

    setManageError(null);
    startTransition(async () => {
      const result = await editPedidoAnotacao(editingId, editText);

      if (result.error) {
        setManageError(result.error);
        return;
      }

      setEditingId(null);
      setEditText("");
      router.refresh();
    });
  }

  function confirmDelete() {
    if (deleteId === null) return;

    setManageError(null);
    startTransition(async () => {
      const result = await deletePedidoAnotacao(deleteId);

      if (result.error) {
        setManageError(result.error);
        return;
      }

      setDeleteId(null);
      router.refresh();
    });
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setEditingId(null);
          setDeleteId(null);
          setAddError(null);
          setManageError(null);
        }
      }}
    >
      <Dialog.Trigger
        render={
          <button
            type="button"
            aria-label={`Ver observações do pedido ${pedidoId}`}
            title="Ver observações"
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Info aria-hidden="true" className="size-4" />
          </button>
        }
      />
      {open && (
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xl outline-none">
            <div className="space-y-2 pr-8">
              <Dialog.Title className="text-lg font-semibold">
                Observações do pedido
              </Dialog.Title>
              <Dialog.Description className="text-sm text-muted-foreground">
                Consulte o histórico ou adicione uma nova observação.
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
                >
                  <X aria-hidden="true" />
                </Button>
              }
            />

            <div
              className="max-h-64 space-y-3 overflow-y-auto"
              aria-live="polite"
            >
              {anotacoes.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Este pedido ainda não tem observações.
                </p>
              ) : (
                anotacoes.map((anotacao) => (
                  <article
                    key={anotacao.id}
                    className="rounded-lg border border-border bg-muted/40 p-3"
                  >
                    {editingId === anotacao.id ? (
                      <form onSubmit={submitEdit} className="space-y-2">
                        <textarea
                          aria-label="Editar observação"
                          maxLength={2000}
                          required
                          value={editText}
                          onChange={(event) =>
                            setEditText(event.currentTarget.value)
                          }
                          className={textareaClassName}
                          disabled={isPending}
                        />
                        {manageError && (
                          <p role="alert" className="text-sm text-destructive">
                            {manageError}
                          </p>
                        )}
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => {
                              setEditingId(null);
                              setManageError(null);
                            }}
                          >
                            Cancelar
                          </Button>
                          <Button type="submit" size="sm" disabled={isPending}>
                            <Save aria-hidden="true" />
                            {isPending ? "Salvando..." : "Salvar"}
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <p className="min-w-0 text-sm">
                          <span className="font-semibold">
                            {anotacao.funcionario.nome}:
                          </span>{" "}
                          <span className="whitespace-pre-wrap">
                            {anotacao.anotacao}
                          </span>
                        </p>
                        {(isAdmin || anotacao.funcionarioId === funcionarioId) && (
                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label="Editar observação"
                              title="Editar observação"
                              disabled={isPending}
                              onClick={() => {
                                setEditingId(anotacao.id);
                                setEditText(anotacao.anotacao);
                                setManageError(null);
                              }}
                            >
                              <Pencil aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label="Excluir observação"
                              title="Excluir observação"
                              disabled={isPending}
                              onClick={() => {
                                setDeleteId(anotacao.id);
                                setManageError(null);
                              }}
                            >
                              <Trash2
                                aria-hidden="true"
                                className="text-destructive"
                              />
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                    <time
                      className="mt-2 block text-xs text-muted-foreground"
                      dateTime={anotacao.dataCriacao}
                    >
                      {new Date(anotacao.dataCriacao).toLocaleString("pt-BR", {
                        dateStyle: "short",
                        timeStyle: "short",
                        timeZone: "America/Sao_Paulo",
                      })}
                    </time>
                  </article>
                ))
              )}
            </div>
            {manageError && editingId === null && (
              <p role="alert" className="text-sm text-destructive">
                {manageError}
              </p>
            )}

            {editingId === null && (
              <form onSubmit={submitAnotacao} className="space-y-3">
                <div className="space-y-2">
                  <label
                    htmlFor={`anotacao-pedido-${pedidoId}`}
                    className="text-sm font-medium"
                  >
                    Nova observação
                  </label>
                  <textarea
                    id={`anotacao-pedido-${pedidoId}`}
                    name="anotacao"
                    maxLength={2000}
                    required
                    className={textareaClassName}
                    placeholder="Escreva uma observação sobre este pedido"
                    disabled={isPending}
                  />
                </div>
                {addError && (
                  <p role="alert" className="text-sm text-destructive">
                    {addError}
                  </p>
                )}
                <div className="flex justify-end">
                  <Button type="submit" disabled={isPending}>
                    {isPending ? "Salvando..." : "Adicionar observação"}
                  </Button>
                </div>
              </form>
            )}
            <AlertDialog.Root
              open={deleteId !== null}
              onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                  setDeleteId(null);
                  setManageError(null);
                }
              }}
            >
              {deleteId !== null && (
                <AlertDialog.Portal>
                  <AlertDialog.Backdrop className="fixed inset-0 z-[60] bg-black/50" />
                  <AlertDialog.Popup className="fixed left-1/2 top-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xl outline-none">
                    <div className="space-y-2">
                      <AlertDialog.Title className="text-lg font-semibold">
                        Excluir observação?
                      </AlertDialog.Title>
                      <AlertDialog.Description className="text-sm text-muted-foreground">
                        Esta ação não pode ser desfeita.
                      </AlertDialog.Description>
                    </div>
                    {manageError && (
                      <p role="alert" className="text-sm text-destructive">
                        {manageError}
                      </p>
                    )}
                    <div className="flex justify-end gap-2">
                      <AlertDialog.Close
                        render={
                          <Button
                            type="button"
                            variant="outline"
                            disabled={isPending}
                          >
                            Cancelar
                          </Button>
                        }
                      />
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={isPending}
                        onClick={confirmDelete}
                      >
                        {isPending ? "Excluindo..." : "Excluir"}
                      </Button>
                    </div>
                  </AlertDialog.Popup>
                </AlertDialog.Portal>
              )}
            </AlertDialog.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      )}
    </Dialog.Root>
  );
}
