import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { StatusPedido } from "../../generated/prisma/enums";
import type { StatusPedido as StatusPedidoType } from "../../generated/prisma/enums";
import { db } from "../../_lib/prisma";
import { getLives } from "../../_actions/get_lives";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LiveFilters } from "../lives/live-filters";

type DashboardPageProps = {
  searchParams: Promise<{
    empresaId?: string | string[];
    dataInicio?: string | string[];
    dataFim?: string | string[];
  }>;
};

const statusDetails: Record<
  StatusPedidoType,
  { label: string; color: string }
> = {
  PENDENTE: { label: "Pendentes", color: "bg-amber-500" },
  PAGO: { label: "Pagos", color: "bg-emerald-500" },
  DESPACHADO: { label: "Despachados", color: "bg-sky-500" },
  CANCELADO: { label: "Cancelados", color: "bg-rose-500" },
};

const statusOrder: StatusPedidoType[] = [
  StatusPedido.PENDENTE,
  StatusPedido.PAGO,
  StatusPedido.DESPACHADO,
  StatusPedido.CANCELADO,
];

export default function DashboardPage(props: DashboardPageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-background px-6 py-10">
          <p className="mx-auto max-w-6xl text-muted-foreground">
            Carregando estatísticas das lives...
          </p>
        </main>
      }
    >
      <AuthenticatedDashboard {...props} />
    </Suspense>
  );
}

async function AuthenticatedDashboard({
  searchParams,
}: DashboardPageProps) {
  const filters = await searchParams;
  const empresaId =
    typeof filters.empresaId === "string" ? filters.empresaId : "";
  const dataInicio =
    typeof filters.dataInicio === "string" ? filters.dataInicio : "";
  const dataFim = typeof filters.dataFim === "string" ? filters.dataFim : "";
  const parsedEmpresaId = /^\d+$/.test(empresaId)
    ? Number(empresaId)
    : undefined;

  const [lives, empresas] = await Promise.all([
    getLives({ empresaId: parsedEmpresaId, dataInicio, dataFim }),
    db.empresa.findMany({
      select: { id: true, nome: true },
      orderBy: { nome: "asc" },
    }),
  ]);

  if (lives === null) {
    redirect("/admin");
  }

  const groupedOrders = await db.pedido.groupBy({
    where: { liveId: { in: lives.map((live) => live.id) } },
    by: ["liveId", "status"],
    _count: { _all: true },
    _sum: { total: true },
  });

  const statsByLive = new Map<
    number,
    Map<StatusPedidoType, { count: number; total: number }>
  >();

  for (const group of groupedOrders) {
    const liveStats = statsByLive.get(group.liveId) ?? new Map();
    liveStats.set(group.status, {
      count: group._count._all,
      total: Number(group._sum.total ?? 0),
    });
    statsByLive.set(group.liveId, liveStats);
  }

  const currency = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
  const percentage = new Intl.NumberFormat("pt-BR", {
    style: "percent",
    maximumFractionDigits: 0,
  });
  const hasFilters = Boolean(empresaId || dataInicio || dataFim);

  return (
    <main className="min-h-screen bg-background px-6 py-10">
      <section className="mx-auto max-w-6xl space-y-8">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              Dashboard administrativo
            </h1>
            <p className="mt-2 text-muted-foreground">
              Acompanhe pedidos e arrecadação de cada live.
            </p>
          </div>
          <LiveFilters
            key={`${empresaId}:${dataInicio}:${dataFim}`}
            empresas={empresas}
            empresaId={empresaId}
            dataInicio={dataInicio}
            dataFim={dataFim}
            basePath="/admin/dashboard"
          />
        </header>

        {lives.length === 0 ? (
          <p className="text-muted-foreground">
            {hasFilters
              ? "Nenhuma live corresponde aos filtros selecionados."
              : "Ainda não há lives cadastradas."}
          </p>
        ) : (
          <div className="space-y-6">
            {lives.map((live) => {
              const statusStats = statsByLive.get(live.id);
              const counts: Record<StatusPedidoType, number> = {
                PENDENTE:
                  statusStats?.get(StatusPedido.PENDENTE)?.count ?? 0,
                PAGO: statusStats?.get(StatusPedido.PAGO)?.count ?? 0,
                DESPACHADO:
                  statusStats?.get(StatusPedido.DESPACHADO)?.count ?? 0,
                CANCELADO:
                  statusStats?.get(StatusPedido.CANCELADO)?.count ?? 0,
              };
              const totals: Record<StatusPedidoType, number> = {
                PENDENTE:
                  statusStats?.get(StatusPedido.PENDENTE)?.total ?? 0,
                PAGO: statusStats?.get(StatusPedido.PAGO)?.total ?? 0,
                DESPACHADO:
                  statusStats?.get(StatusPedido.DESPACHADO)?.total ?? 0,
                CANCELADO:
                  statusStats?.get(StatusPedido.CANCELADO)?.total ?? 0,
              };
              const totalOrders = statusOrder.reduce(
                (sum, status) => sum + counts[status],
                0,
              );
              const collectedOrders =
                counts[StatusPedido.PAGO] + counts[StatusPedido.DESPACHADO];
              const collectedTotal =
                totals[StatusPedido.PAGO] + totals[StatusPedido.DESPACHADO];
              const pendingTotal = totals[StatusPedido.PENDENTE];
              const collectionRate =
                totalOrders > counts[StatusPedido.CANCELADO]
                  ? collectedOrders /
                    (totalOrders - counts[StatusPedido.CANCELADO])
                  : 0;

              return (
                <Card key={live.id} className="gap-0 p-0">
                  <CardHeader className="flex flex-col gap-3 border-b bg-muted/30 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-lg">
                        {live.nome}
                      </CardTitle>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {live.empresa.nome}
                        {" · "}
                        {live.status}
                        {" · "}
                        Iniciada{" "}
                        {live.dataAbertura.toLocaleString("pt-BR", {
                          dateStyle: "short",
                          timeStyle: "short",
                          timeZone: "America/Sao_Paulo",
                        })}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      render={
                        <Link href={`/admin/lives/pedidos/live?id=${live.id}`} />
                      }
                    >
                      <ClipboardList aria-hidden="true" />
                      Ver pedidos
                    </Button>
                  </CardHeader>

                  <CardContent className="space-y-5 p-5">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                      <StatCard label="Total de pedidos" value={totalOrders} />
                      <StatCard
                        label="Pedidos pagos"
                        value={counts[StatusPedido.PAGO]}
                      />
                      <StatCard
                        label="Pedidos pendentes"
                        value={counts[StatusPedido.PENDENTE]}
                      />
                      <StatCard
                        label="Pedidos despachados"
                        value={counts[StatusPedido.DESPACHADO]}
                      />
                      <StatCard
                        label="Pedidos cancelados"
                        value={counts[StatusPedido.CANCELADO]}
                      />
                      <StatCard
                        label="Total arrecadado"
                        value={currency.format(collectedTotal)}
                        description="Pedidos pagos e despachados"
                        emphasized
                      />
                    </div>

                    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
                      <section className="rounded-lg border border-border p-4">
                        <div className="flex items-center justify-between gap-3">
                          <h2 className="text-sm font-semibold">
                            Comparativo de pedidos por status
                          </h2>
                          <span className="text-xs text-muted-foreground">
                            {totalOrders} no total
                          </span>
                        </div>
                        {totalOrders === 0 ? (
                          <p className="mt-4 text-sm text-muted-foreground">
                            Ainda não há pedidos para comparar.
                          </p>
                        ) : (
                          <>
                            <div
                              className="mt-4 flex h-3 overflow-hidden rounded-full bg-muted"
                              role="img"
                              aria-label="Distribuição dos pedidos pelos status"
                            >
                              {statusOrder.map((status) =>
                                counts[status] === 0 ? null : (
                                  <div
                                    key={status}
                                    className={statusDetails[status].color}
                                    style={{
                                      width: `${(counts[status] / totalOrders) * 100}%`,
                                    }}
                                    title={`${statusDetails[status].label}: ${counts[status]}`}
                                  />
                                ),
                              )}
                            </div>
                            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                              {statusOrder.map((status) => (
                                <div
                                  key={status}
                                  className="flex min-w-0 items-start gap-2"
                                >
                                  <span
                                    aria-hidden="true"
                                    className={`mt-1.5 size-2.5 shrink-0 rounded-full ${statusDetails[status].color}`}
                                  />
                                  <div className="min-w-0">
                                    <p className="truncate text-xs text-muted-foreground">
                                      {statusDetails[status].label}
                                    </p>
                                    <p className="text-sm font-semibold">
                                      {counts[status]}{" "}
                                      <span className="font-normal text-muted-foreground">
                                        (
                                        {percentage.format(
                                          counts[status] / totalOrders,
                                        )}
                                        )
                                      </span>
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </section>

                      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                        <StatCard
                          label="Valor em pedidos pendentes"
                          value={currency.format(pendingTotal)}
                          description="Potencial de arrecadação ainda em aberto"
                        />
                        <StatCard
                          label="Taxa paga/despachada"
                          value={percentage.format(collectionRate)}
                          description={`${collectedOrders} de ${Math.max(
                            totalOrders - counts[StatusPedido.CANCELADO],
                            0,
                          )} pedidos não cancelados`}
                        />
                      </section>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

function StatCard({
  label,
  value,
  description,
  emphasized = false,
}: {
  label: string;
  value: string | number;
  description?: string;
  emphasized?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border border-border p-4 ${
        emphasized ? "bg-emerald-50 dark:bg-emerald-950/30" : "bg-card"
      }`}
    >
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      {description && (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  );
}
