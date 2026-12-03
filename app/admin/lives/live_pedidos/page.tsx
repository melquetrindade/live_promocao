import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { db } from "../../../_lib/prisma";
import { getAuthenticatedAdmin } from "../../../_lib/auth";
import { syncLiveStatuses } from "../../../_lib/sync-live-statuses";
import {
  Card,
  CardContent,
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
              <Card key={pedido.id} className="gap-0 p-0">
                <header className="flex items-center gap-2 overflow-x-auto rounded-t-xl bg-[#1f2329] px-4 py-3 text-white sm:gap-3 sm:px-6">
                  <ShoppingBag
                    className="size-5 shrink-0 text-rose-500"
                    aria-hidden="true"
                  />
                  <h2 className="min-w-0 truncate text-xs font-bold tracking-tight sm:text-sm">
                    {pedido.cliente.instagram}
                  </h2>
                </header>

                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table
                      className={`w-full text-left ${
                        live.status === "ABERTA"
                          ? "min-w-[800px]"
                          : "min-w-[680px]"
                      }`}
                    >
                      <thead>
                        <tr className="border-b-2 border-border bg-background text-xs font-semibold sm:text-sm">
                          <th scope="col" className="px-5 py-4 sm:px-7">
                            Produto
                          </th>
                          <th scope="col" className="px-4 py-4">
                            Cód. Barras
                          </th>
                          <th scope="col" className="px-4 py-4 text-center">
                            Qtd
                          </th>
                          <th scope="col" className="px-4 py-4 text-right">
                            Valor Un.
                          </th>
                          <th scope="col" className="px-5 py-4 text-right sm:px-7">
                            Total
                          </th>
                          {live.status === "ABERTA" && (
                            <th scope="col" className="px-4 py-4 text-right">
                              Ação
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {pedido.itens.map((item, index) => {
                          const unitPrice = Number(item.precoUnitario);
                          const itemTotal = unitPrice * item.quantidade;

                          return (
                            <tr
                              key={item.id}
                              className={`border-b border-border last:border-0 ${
                                index % 2 === 0
                                  ? "bg-muted/40"
                                  : "bg-background"
                              }`}
                            >
                              <td className="max-w-sm px-5 py-4 text-xs sm:px-7 sm:text-sm">
                                {item.liveProduto.produto.nome}
                              </td>
                              <td className="px-4 py-4 text-xs text-muted-foreground sm:text-sm">
                                {item.liveProduto.produto.codigoBarras}
                              </td>
                              <td className="px-4 py-4 text-center text-xs sm:text-sm">
                                {item.quantidade}
                              </td>
                              <td className="px-4 py-4 text-right text-xs sm:text-sm">
                                {formatCurrency(unitPrice)}
                              </td>
                              <td className="px-5 py-4 text-right text-xs font-bold sm:px-7 sm:text-sm">
                                {formatCurrency(itemTotal)}
                              </td>
                              {live.status === "ABERTA" && (
                                <td className="px-4 py-3 text-right">
                                  <RemoveCartItemButton
                                    liveId={live.id}
                                    pedidoId={pedido.id}
                                    itemPedidoId={item.id}
                                  />
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <p className="border-t border-border px-5 py-4 text-right text-sm font-bold sm:px-7 sm:text-base">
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