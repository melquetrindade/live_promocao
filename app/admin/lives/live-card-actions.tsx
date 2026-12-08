"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import {
  ClipboardList,
  LoaderCircle,
  Package,
  Pencil,
  Play,
  Power,
  Radio,
  Send,
  Trash2,
} from "lucide-react";
import { deleteLive } from "../../_actions/delete_lives";
import { fechaLive } from "../../_actions/fecha_lives";
import { openLive } from "../../_actions/open_live";
import type { OpenLiveState } from "../../_actions/open_live";
import { Alert } from "../../components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";

type LiveCardActionsProps = {
  liveId: number;
  liveNome: string;
  status: string;
};

const initialState = { error: null };
const initialOpenState: OpenLiveState = { error: null, success: false };

export function LiveCardActions({
  liveId,
  liveNome,
  status,
}: LiveCardActionsProps) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [productsToastVisible, setProductsToastVisible] = useState(false);
  const productsToastTimeout = useRef<number | null>(null);
  const router = useRouter();

  function showProductsToast() {
    setProductsToastVisible(true);
    if (productsToastTimeout.current !== null) {
      window.clearTimeout(productsToastTimeout.current);
    }
    productsToastTimeout.current = window.setTimeout(
      () => setProductsToastVisible(false),
      5000,
    );
  }

  const [openState, openFormAction, openPending] = useActionState(
    async (previousState: OpenLiveState, formData: FormData) => {
      const result = await openLive(previousState, formData);
      if (result.errorCode === "PRODUCTS_REQUIRED") {
        showProductsToast();
      }
      return result;
    },
    initialOpenState,
  );
  const canManage = status === "ABERTA" || status === "AGENDADA";

  useEffect(() => {
    if (openState.success) {
      router.refresh();
    }
  }, [openState.success, router]);

  useEffect(
    () => () => {
      if (productsToastTimeout.current !== null) {
        window.clearTimeout(productsToastTimeout.current);
      }
    },
    [],
  );

  return (
    <>
      {canManage && (
        <div
          className={`col-span-full grid w-full gap-2 ${
            status === "AGENDADA" ? "grid-cols-3" : "grid-cols-2"
          }`}
        >
          {status === "AGENDADA" && (
            <Link
              href={`/admin/lives/formulario/${liveId}`}
              prefetch={false}
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "w-full",
              })}
            >
              <Pencil aria-hidden="true" />
              Editar
            </Link>
          )}

          <AlertDialog.Root open={deleteOpen} onOpenChange={setDeleteOpen}>
            <AlertDialog.Trigger
              render={
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="w-full"
                >
                  <Trash2 aria-hidden="true" />
                  Excluir
                </Button>
              }
            />
            {deleteOpen && (
              <DeleteLiveDialog liveId={liveId} liveNome={liveNome} />
            )}
          </AlertDialog.Root>

          <AlertDialog.Root open={closeOpen} onOpenChange={setCloseOpen}>
            <AlertDialog.Trigger
              render={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-full"
                >
                  <Power aria-hidden="true" />
                  Fechar live
                </Button>
              }
            />
            {closeOpen && (
              <FecharLiveDialog liveId={liveId} liveNome={liveNome} />
            )}
          </AlertDialog.Root>
        </div>
      )}

      {(status === "AGENDADA" || status === "FECHADA") && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={
            status === "FECHADA"
              ? "col-span-full w-full border-blue-600 bg-blue-600 text-white hover:bg-blue-700 hover:text-white"
              : "col-span-full w-full"
          }
          render={
            <Link href={`/admin/lives/live_produtos?id=${liveId}`} />
          }
        >
          <Package aria-hidden="true" />
          Produtos
        </Button>
      )}

      {status === "FECHADA" && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="col-span-full border-green-600 bg-green-600 text-white hover:bg-green-700 hover:text-white"
          render={
            <Link href={`/admin/lives/pedidos/live?id=${liveId}`} />
          }
        >
          <ClipboardList aria-hidden="true" />
          Pedidos
        </Button>
      )}

      {status === "FECHADA" && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="col-span-full w-full"
          render={<Link href={`/admin/lives/resumos?id=${liveId}`} />}
        >
          <Send aria-hidden="true" />
          Enviar resumos no Direct
        </Button>
      )}

      {status === "AGENDADA" && (
        <div className="col-span-full space-y-2">
          <form action={openFormAction}>
            <input type="hidden" name="liveId" value={liveId} />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="w-full border-green-600 bg-green-600 text-white hover:bg-green-700 hover:text-white"
              disabled={openPending}
            >
              {openPending ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <Play aria-hidden="true" />
              )}
              {openPending ? "Abrindo..." : "Abrir"}
            </Button>
          </form>
          {openState.error && openState.errorCode !== "PRODUCTS_REQUIRED" && (
            <Alert variant="destructive">{openState.error}</Alert>
          )}
        </div>
      )}

      {status === "ABERTA" && (
        <Button
          type="button"
          size="sm"
          className="col-span-full border-green-600 bg-green-600 text-white hover:bg-green-700 hover:text-white"
          render={
            <Link href={`/admin/lives/live_pedidos?id=${liveId}`} />
          }
        >
          <Radio aria-hidden="true" />
          Entrar na Live
        </Button>
      )}

      {productsToastVisible && (
        <Alert
          variant="default"
          className="fixed right-4 bottom-4 z-[100] w-[calc(100%-2rem)] max-w-lg border-red-600 bg-red-600 text-white shadow-lg"
        >
          Para abrir a live, é necessário ter produtos cadastrados nela.
        </Alert>
      )}
    </>
  );
}

function DeleteLiveDialog({
  liveId,
  liveNome,
}: {
  liveId: number;
  liveNome: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteLive,
    initialState,
  );

  return (
    <AlertDialog.Portal>
      <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
      <AlertDialog.Popup className="fixed left-1/2 top-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xl outline-none">
        <div className="space-y-2">
          <AlertDialog.Title className="text-lg font-semibold">
            Excluir live?
          </AlertDialog.Title>
          <AlertDialog.Description className="text-sm text-muted-foreground">
            A exclusão de “{liveNome}” é irreversível. Deseja continuar?
          </AlertDialog.Description>
        </div>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="liveId" value={liveId} />
          {state.error && <Alert variant="destructive">{state.error}</Alert>}
          <div className="flex justify-end gap-2">
            <AlertDialog.Close
              render={
                <Button type="button" variant="outline" disabled={pending}>
                  Cancelar
                </Button>
              }
            />
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? "Excluindo..." : "Confirmar"}
            </Button>
          </div>
        </form>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  );
}

function FecharLiveDialog({
  liveId,
  liveNome,
}: {
  liveId: number;
  liveNome: string;
}) {
  const [state, formAction, pending] = useActionState(
    fechaLive,
    initialState,
  );

  return (
    <AlertDialog.Portal>
      <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
      <AlertDialog.Popup className="fixed left-1/2 top-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xl outline-none">
        <div className="space-y-2">
          <AlertDialog.Title className="text-lg font-semibold">
            Fechar live?
          </AlertDialog.Title>
          <AlertDialog.Description className="text-sm text-muted-foreground">
            Ao fechar “{liveNome}”, a data de fechamento será atualizada para
            agora. Essa ação é definitiva e a live não poderá ser reaberta.
          </AlertDialog.Description>
        </div>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="liveId" value={liveId} />
          {state.error && <Alert variant="destructive">{state.error}</Alert>}
          <div className="flex justify-end gap-2">
            <AlertDialog.Close
              render={
                <Button type="button" variant="outline" disabled={pending}>
                  Cancelar
                </Button>
              }
            />
            <Button type="submit" variant="secondary" disabled={pending}>
              {pending ? "Fechando..." : "Confirmar fechamento"}
            </Button>
          </div>
        </form>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  );
}
