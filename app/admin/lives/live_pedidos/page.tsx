import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { db } from "../../../_lib/prisma";
import { getAuthenticatedAdmin } from "../../../_lib/auth";
import { syncLiveStatuses } from "../../../_lib/sync-live-statuses";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LiveCartDialog } from "./live-cart-dialog";
import { RemoveCartItemButton } from "./remove-cart-item-button";

type LivePedidosPageProps = {
  searchParams: Promise<{ id?: string | string[] }>;
};

export default async function LivePedidosPage({
  searchParams,
}: LivePedidosPageProps) {
  const authenticatedAdmin = await getAuthenticatedAdmin();

  if (!authenticatedAdmin) {
    redirect("/admin");
  }

  const { id } = await searchParams;
  const liveId = typeof id === "string" ? Number(id) : Number.NaN;

  if (!Number.isSafeInteger(liveId) || liveId <= 0) {
    notFound();
  }

  await syncLiveStatuses();

  const live = await db.live.findUnique({
    where: { id: liveId },
    select: {
      id: true,
      nome: true,
      status: true,
      pedidos: {
        where: { status: "PENDENTE" },
        orderBy: { dataCriacao: "asc" },
        select: {
          id: true,
          total: true,
          cliente: { select: { instagram: true } },
          itens: {
            orderBy: { id: "asc" },
            select: {
              id: true,
              quantidade: true,
              precoUnitario: true,
              liveProduto: {
                select: {
                  produto: {
                    select: {
                      nome: true,
                      codigoBarras: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!live) {
    notFound();
  }

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(amount);

  return (
    <main className="min-h-screen bg-background px-6 py-10">
      <section className="mx-auto max-w-5xl space-y-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="px-2"
              render={<Link href="/admin/lives" />}
            >
              <ArrowLeft data-icon="inline-start" aria-hidden="true" />
              Voltar
            </Button>
            <LiveCartDialog
              liveId={live.id}
              liveIsOpen={live.status === "ABERTA"}
            />
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              Pedidos da Live
            </h1>
            <p className="mt-2 text-muted-foreground">
              {live.nome} · Status: {live.status}
            </p>
          </div>
        </div>

        {live.pedidos.length === 0 ? (
          <p className="text-muted-foreground">
            Ainda não há carrinhos nesta live.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {live.pedidos.map((pedido) => (
              <Card key={pedido.id}>
                <CardHeader>
                  <CardTitle>{pedido.cliente.instagram}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {pedido.itens.map((item) => {
                    const unitPrice = Number(item.precoUnitario);
                    const itemTotal = unitPrice * item.quantidade;

                    return (
                      <div
                        key={item.id}
                        className="space-y-2 border-b border-border pb-4 last:border-0 last:pb-0"
                      >
                        <div className="space-y-1">
                          <p className="font-medium">
                            {item.liveProduto.produto.nome}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Código de barras:{" "}
                            {item.liveProduto.produto.codigoBarras}
                          </p>
                          <p className="text-sm">
                            Quantidade: {item.quantidade}
                          </p>
                          <p className="text-sm">
                            Preço promocional (unitário):{" "}
                            {formatCurrency(unitPrice)}
                          </p>
                          <p className="text-sm">
                            Preço promocional (total):{" "}
                            {formatCurrency(itemTotal)}
                          </p>
                        </div>
                        {live.status === "ABERTA" && (
                          <RemoveCartItemButton
                            liveId={live.id}
                            pedidoId={pedido.id}
                            itemPedidoId={item.id}
                          />
                        )}
                      </div>
                    );
                  })}
                  <p className="border-t border-border pt-3 text-right font-semibold">
                    Total do carrinho: {formatCurrency(Number(pedido.total))}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}