import { notFound, redirect } from "next/navigation";
import { db } from "../../../../_lib/prisma";
import { getAuthenticatedAdmin } from "../../../../_lib/auth";
import { syncLiveStatuses } from "../../../../_lib/sync-live-statuses";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type LiveOrdersPageProps = {
  searchParams: Promise<{ id?: string | string[] }>;
};

export default async function LiveOrdersPage({
  searchParams,
}: LiveOrdersPageProps) {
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
      pedidos: {
        orderBy: { dataCriacao: "desc" },
        select: {
          id: true,
          status: true,
          total: true,
          dataCriacao: true,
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
    <main className="min-h-screen bg-background px-6 py-10">
      <section className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Pedidos da live
          </h1>
          <p className="mt-2 text-muted-foreground">{live.nome}</p>
        </div>

        {live.pedidos.length === 0 ? (
          <p className="text-muted-foreground">
            Não há pedidos cadastrados para esta live.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {live.pedidos.map((pedido) => (
              <Card key={pedido.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <CardTitle>{pedido.cliente.instagram}</CardTitle>
                    <Badge
                      variant={
                        pedido.status === "PENDENTE" ? "outline" : "secondary"
                      }
                    >
                      {pedido.status}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Criado em{" "}
                    {pedido.dataCriacao.toLocaleString("pt-BR", {
                      dateStyle: "short",
                      timeStyle: "short",
                      timeZone: "America/Sao_Paulo",
                    })}
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {pedido.itens.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Este pedido não possui produtos.
                    </p>
                  ) : (
                    pedido.itens.map((item) => {
                      const unitPrice = Number(item.precoUnitario);
                      const subtotal = unitPrice * item.quantidade;

                      return (
                        <div
                          key={item.id}
                          className="space-y-1 border-b border-border pb-3 last:border-0 last:pb-0"
                        >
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
                            Preço unitário: {formatCurrency(unitPrice)}
                          </p>
                          <p className="text-sm">
                            Subtotal: {formatCurrency(subtotal)}
                          </p>
                        </div>
                      );
                    })
                  )}
                  <p className="border-t border-border pt-3 text-right font-semibold">
                    Total: {formatCurrency(Number(pedido.total))}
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
