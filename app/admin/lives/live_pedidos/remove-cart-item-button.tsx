"use client";

import { useActionState } from "react";
import { removeLiveCartItem } from "../../../_actions/remove_live_cart_item";
import type { RemoveLiveCartItemState } from "../../../_actions/remove_live_cart_item";
import { Alert } from "../../../components/ui/alert";
import { Button } from "@/components/ui/button";

const initialState: RemoveLiveCartItemState = {
  error: null,
  success: false,
};

export function RemoveCartItemButton({
  liveId,
  pedidoId,
  itemPedidoId,
}: {
  liveId: number;
  pedidoId: number;
  itemPedidoId: number;
}) {
  const [state, formAction, pending] = useActionState(
    removeLiveCartItem,
    initialState,
  );

  return (
    <div className="space-y-1">
      <form action={formAction}>
        <input type="hidden" name="liveId" value={liveId} />
        <input type="hidden" name="pedidoId" value={pedidoId} />
        <input type="hidden" name="itemPedidoId" value={itemPedidoId} />
        <Button type="submit" size="sm" variant="destructive" disabled={pending}>
          {pending ? "Removendo..." : "Remover do carrinho"}
        </Button>
      </form>
      {state.error && <Alert variant="destructive">{state.error}</Alert>}
    </div>
  );
}
