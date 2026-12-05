import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { db } from "../../../../_lib/prisma";
import { getAuthenticatedFuncionario } from "../../../../_lib/auth";
import { syncLiveStatuses } from "../../../../_lib/sync-live-statuses";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PedidoAnotacoes } from "../../../../components/pedido-anotacoes";
import { PedidoStatusControl } from "../../../../components/pedido-status-control";

type LiveOrdersPageProps = {
  params: Promise<{ liveId: string }>;
};

export default async function LiveOrdersPage({
  params,
}: LiveOrdersPageProps) {
  const funcionario = await getAuthenticatedFuncionario();

  if (!funcionario) {
    redirect("/");
  }

  const { liveId: liveIdParam } = await params;
  const liveId = Number(liveIdParam);

  if (
    !/^\d+$/.test(liveIdParam) ||
    !Number.isSafeInteger(liveId) ||
    liveId <= 0
  ) {
    notFound();
  }

  await syncLiveStatuses();

  const live = await db.live.findUnique({
    where: { id: liveId, status: "FECHADA" },
    select: {
      id: true,
      nome: true,
      pedidos: {
        orderBy: { dataCriacao: "desc" },
        select: {
          id: true,
          status: true,
          total: true,
          dataCriacao: true,
          anotacoes: {
            orderBy: { dataCriacao: "asc" },
            select: {
              id: true,
              anotacao: true,
              dataCriacao: true,
              funcionarioId: true,
              funcionario: { select: { nome: true } },
            },
          },
          cliente: {
            select: { instagram: true },
          },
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

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);

  return (
    <main className="px-6 py-10">
      <section className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Pedidos da live
          </h1>
          <p className="mt-2 text-muted-foreground">{live.nome}</p>
          <Button
            className="mt-3"
            variant="outline"
            render={<Link href="/operacional/lives" />}
          >
            <ArrowLeft data-icon="inline-start" aria-hidden="true" />
            Voltar
          </Button>
        </div>

        {live.pedidos.length === 0 ? (
          <p className="text-muted-foreground">
            Não há pedidos cadastrados para esta live.
          </p>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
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
                  <span className="shrink-0 rounded-full bg-emerald-600 px-2.5 py-1 text-[9px] font-semibold">
                    {pedido.status}
                  </span>
                  <div className="ml-auto flex shrink-0 items-center gap-1">
                    <p className="whitespace-nowrap text-[9px] text-white/70 sm:text-[10px]">
                      Criado{" "}
                      {pedido.dataCriacao.toLocaleString("pt-BR", {
                        dateStyle: "short",
                        timeStyle: "short",
                        timeZone: "America/Sao_Paulo",
                      })}
                    </p>
                    <PedidoAnotacoes
                      pedidoId={pedido.id}
                      funcionarioId={funcionario.id}
                      isAdmin={funcionario.cargo === "ADMINISTRADOR"}
                      anotacoes={pedido.anotacoes.map((anotacao) => ({
                        ...anotacao,
                        dataCriacao: anotacao.dataCriacao.toISOString(),
                      }))}
                    />
                  </div>
                </header>

                <CardContent className="p-0">
                  {pedido.itens.length === 0 ? (
                    <p className="p-5 text-sm text-muted-foreground">
                      Este pedido não possui produtos.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[760px] text-left">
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
                            <th
                              scope="col"
                              className="px-5 py-4 text-right sm:px-7"
                            >
                              Total
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {pedido.itens.map((item, index) => {
                            const unitPrice = Number(item.precoUnitario);
                            const subtotal = unitPrice * item.quantidade;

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
                                  {formatCurrency(subtotal)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <p className="border-t border-border px-5 py-4 text-right text-sm font-bold sm:px-7 sm:text-base">
                    Total do pedido: {formatCurrency(Number(pedido.total))}
                  </p>
                  <div className="flex justify-end border-t border-border p-4">
                    <PedidoStatusControl
                      pedidoId={pedido.id}
                      status={pedido.status}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
