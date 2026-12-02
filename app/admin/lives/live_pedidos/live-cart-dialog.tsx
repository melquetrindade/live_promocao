"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { ShoppingCart } from "lucide-react";
import { addLiveCartItem } from "../../../_actions/add_live_cart_item";
import type { AddLiveCartItemState } from "../../../_actions/add_live_cart_item";
import { prepareLiveCart } from "../../../_actions/prepare_live_cart";
import type {
  PrepareLiveCartState,
} from "../../../_actions/prepare_live_cart";
import { Alert } from "../../../components/ui/alert";
import { Button } from "@/components/ui/button";

type LiveCartDialogProps = {
  liveId: number;
  liveIsOpen: boolean;
};

const initialPrepareState: PrepareLiveCartState = {
  error: null,
  instagram: null,
  existingCart: false,
  products: [],
};

const initialAddState: AddLiveCartItemState = {
  error: null,
  success: false,
};

const inputClassName =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function LiveCartDialog({ liveId, liveIsOpen }: LiveCartDialogProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      <AlertDialog.Trigger
        render={
          <Button
            type="button"
            className="shrink-0"
            disabled={!liveIsOpen}
            title={!liveIsOpen ? "A live não está aberta." : undefined}
          >
            <ShoppingCart aria-hidden="true" />
            Adicionar ao Carrinho
          </Button>
        }
      />
      {open && <LiveCartDialogContent liveId={liveId} onSuccess={close} />}
    </AlertDialog.Root>
  );
}

function LiveCartDialogContent({
  liveId,
  onSuccess,
}: { liveId: number; onSuccess: () => void }) {
  const [prepared, prepareAction, preparePending] = useActionState(
    prepareLiveCart,
    initialPrepareState,
  );

  return (
    <AlertDialog.Portal>
      <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
      <AlertDialog.Popup className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xl outline-none">
        <div className="space-y-2">
          <AlertDialog.Title className="text-lg font-semibold">
            Adicionar ao carrinho
          </AlertDialog.Title>
          <AlertDialog.Description className="text-sm text-muted-foreground">
            Informe o arroba do cliente para localizar ou criar o carrinho
            desta live.
          </AlertDialog.Description>
        </div>

        <form action={prepareAction} className="space-y-3">
          <input type="hidden" name="liveId" value={liveId} />
          <div className="flex items-end gap-2">
            <div className="flex-1 space-y-2">
              <label htmlFor="cart-instagram" className="text-sm font-medium">
                Arroba do cliente
              </label>
              <input
                id="cart-instagram"
                name="instagram"
                type="text"
                placeholder="@melquetrindade"
                required
                disabled={preparePending}
                className={inputClassName}
              />
            </div>
            <Button type="submit" disabled={preparePending}>
              {preparePending ? "Buscando..." : "Ir"}
            </Button>
          </div>
          {prepared.error && (
            <Alert variant="destructive">{prepared.error}</Alert>
          )}
        </form>

        {prepared.instagram && (
          <div className="space-y-4 border-t border-border pt-4">
            <p className="text-sm text-muted-foreground">
              {prepared.existingCart
                ? `Carrinho existente de ${prepared.instagram}. O item será adicionado a ele.`
                : `Novo carrinho para ${prepared.instagram}.`}
            </p>

            {prepared.products.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Não há produtos desta live com estoque disponível.
              </p>
            ) : (
              <AddLiveCartItemForm
                key={prepared.instagram}
                liveId={liveId}
                instagram={prepared.instagram}
                products={prepared.products}
                onSuccess={onSuccess}
              />
            )}
          </div>
        )}

        <div className="flex justify-end">
          <AlertDialog.Close
            render={<Button type="button" variant="outline">Fechar</Button>}
          />
        </div>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  );
}

function AddLiveCartItemForm({
  liveId,
  instagram,
  products,
  onSuccess,
}: {
  liveId: number;
  instagram: string;
  products: PrepareLiveCartState["products"];
  onSuccess: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    addLiveCartItem,
    initialAddState,
  );

  useEffect(() => {
    if (state.success) {
      onSuccess();
    }
  }, [onSuccess, state.success]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="liveId" value={liveId} />
      <input type="hidden" name="instagram" value={instagram} />
      <div className="space-y-2">
        <label
          htmlFor={`live-product-${liveId}`}
          className="text-sm font-medium"
        >
          Produto da live
        </label>
        <select
          id={`live-product-${liveId}`}
          name="liveProdutoId"
          required
          disabled={pending}
          defaultValue=""
          className={inputClassName}
        >
          <option value="" disabled>
            Selecione um produto
          </option>
          {products.map((product) => (
            <option key={product.liveProdutoId} value={product.liveProdutoId}>
              {product.nome} — cód. {product.codigoBarras} — disponível:{" "}
              {product.quantidadeDisponivel} —{" "}
              {new Intl.NumberFormat("pt-BR", {
                style: "currency",
                currency: "BRL",
              }).format(Number(product.precoLive))}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <label
          htmlFor={`live-quantity-${liveId}`}
          className="text-sm font-medium"
        >
          Quantidade
        </label>
        <input
          id={`live-quantity-${liveId}`}
          name="quantidade"
          type="number"
          min="1"
          step="1"
          required
          disabled={pending}
          className={inputClassName}
        />
      </div>
      {state.error && <Alert variant="destructive">{state.error}</Alert>}
      <Button type="submit" disabled={pending} className="w-full">
        {pending
          ? "Adicionando..."
          : `Adicionar ao Carrinho de ${instagram}`}
      </Button>
    </form>
  );
}
