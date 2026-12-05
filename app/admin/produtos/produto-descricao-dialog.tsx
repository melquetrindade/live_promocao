"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Dialog } from "@base-ui/react/dialog";
import { Info, Pencil, Save, Trash2, X } from "lucide-react";
import {
  deleteProdutoDescricao,
  saveProdutoDescricao,
} from "../../_actions/save_produto_descricao";
import { Button } from "../../components/ui/button";

type ProdutoDescricaoDialogProps = {
  produtoId: number;
  produtoNome: string;
  descricao: string | null;
};

const textareaClassName =
  "min-h-28 w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function ProdutoDescricaoDialog({
  produtoId,
  produtoNome,
  descricao,
}: ProdutoDescricaoDialogProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [texto, setTexto] = useState(descricao ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const hasDescription = Boolean(descricao?.trim());

  function saveDescription(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await saveProdutoDescricao(produtoId, texto);

      if (result.error) {
        setError(result.error);
        return;
      }

      setEditing(false);
      router.refresh();
    });
  }

  function removeDescription() {
    setError(null);
    startTransition(async () => {
      const result = await deleteProdutoDescricao(produtoId);

      if (result.error) {
        setError(result.error);
        return;
      }

      setDeleteOpen(false);
      setTexto("");
      router.refresh();
    });
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          setTexto(descricao ?? "");
        } else {
          setEditing(false);
          setError(null);
        }
      }}
    >
      <Dialog.Trigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Ver descrição de ${produtoNome}`}
            title="Ver descrição"
            className="shrink-0 text-white hover:bg-white/10 hover:text-white"
          >
            <Info aria-hidden="true" />
          </Button>
        }
      />
      {open && (
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xl outline-none">
            <div className="space-y-2 pr-8">
              <Dialog.Title className="text-lg font-semibold">
                Descrição do produto
              </Dialog.Title>
              <Dialog.Description className="text-sm text-muted-foreground">
                {produtoNome}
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

            {hasDescription && !editing ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3">
                  <p className="min-w-0 whitespace-pre-wrap text-sm">
                    {descricao}
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Editar descrição"
                      title="Editar descrição"
                      onClick={() => {
                        setTexto(descricao ?? "");
                        setEditing(true);
                        setError(null);
                      }}
                    >
                      <Pencil aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Excluir descrição"
                      title="Excluir descrição"
                      onClick={() => {
                        setDeleteOpen(true);
                        setError(null);
                      }}
                    >
                      <Trash2
                        aria-hidden="true"
                        className="text-destructive"
                      />
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={saveDescription} className="space-y-3">
                <div className="space-y-2">
                  <label
                    htmlFor={`descricao-produto-${produtoId}`}
                    className="text-sm font-medium"
                  >
                    {hasDescription ? "Editar descrição" : "Nova descrição"}
                  </label>
                  <textarea
                    id={`descricao-produto-${produtoId}`}
                    value={texto}
                    onChange={(event) => setTexto(event.currentTarget.value)}
                    required
                    className={textareaClassName}
                    placeholder="Escreva uma descrição para o produto"
                    disabled={isPending}
                  />
                </div>
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  {hasDescription && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => {
                        setEditing(false);
                        setTexto(descricao ?? "");
                        setError(null);
                      }}
                    >
                      Cancelar
                    </Button>
                  )}
                  <Button type="submit" disabled={isPending}>
                    <Save aria-hidden="true" />
                    {isPending ? "Salvando..." : "Salvar descrição"}
                  </Button>
                </div>
              </form>
            )}

            {error && hasDescription && !editing && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <AlertDialog.Root
              open={deleteOpen}
              onOpenChange={(nextOpen) => {
                setDeleteOpen(nextOpen);
                if (!nextOpen) setError(null);
              }}
            >
              {deleteOpen && (
                <AlertDialog.Portal>
                  <AlertDialog.Backdrop className="fixed inset-0 z-[60] bg-black/50" />
                  <AlertDialog.Popup className="fixed left-1/2 top-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xl outline-none">
                    <div className="space-y-2">
                      <AlertDialog.Title className="text-lg font-semibold">
                        Excluir descrição?
                      </AlertDialog.Title>
                      <AlertDialog.Description className="text-sm text-muted-foreground">
                        A descrição será removida, mas o produto continuará
                        cadastrado.
                      </AlertDialog.Description>
                    </div>
                    {error && (
                      <p role="alert" className="text-sm text-destructive">
                        {error}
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
                        onClick={removeDescription}
                      >
                        {isPending ? "Excluindo..." : "Excluir descrição"}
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
