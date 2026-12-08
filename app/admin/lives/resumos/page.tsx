import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { db } from "../../../_lib/prisma";
import { getAuthenticatedAdmin } from "../../../_lib/auth";
import { syncLiveStatuses } from "../../../_lib/sync-live-statuses";
import {
  pedidoRecebeResumoWhere,
  segundosMediosPorMensagem,
} from "../../../_lib/resumo-instagram";
import type {
  StatusDisparoResumo,
  StatusEnvioResumo,
} from "../../../generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ResumosDisparoPanel } from "./resumos-disparo-panel";

type ResumosPageProps = {
  searchParams: Promise<{ id?: string | string[] }>;
};

export default function ResumosPage(props: ResumosPageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-background px-6 py-10">
          <p className="mx-auto max-w-5xl text-muted-foreground">
            Carregando envios...
          </p>
        </main>
      }
    >
      <ResumosContent {...props} />
    </Suspense>
  );
}

const disparoLabels: Record<StatusDisparoResumo, string> = {
  NA_FILA: "Na fila — aguardando o worker",
  EM_ANDAMENTO: "Enviando",
  CONCLUIDO: "Concluído",
  INTERROMPIDO: "Interrompido",
  SESSAO_EXPIRADA: "Instagram deslogado",
};

type EnvioView = {
  label: string;
  className: string;
};

function envioView(
  status: StatusEnvioResumo | null,
  disparoAtivo: boolean,
): EnvioView {
  switch (status) {
    case "ENVIADO":
      return { label: "Recebeu", className: "bg-emerald-600 text-white" };
    case "FALHOU":
      return { label: "Falhou", className: "bg-red-600 text-white" };
    case "NAO_ENVIADO":
      return { label: "Não enviado", className: "bg-amber-500 text-white" };
    case "PENDENTE":
      return disparoAtivo
        ? { label: "Aguardando", className: "bg-sky-600 text-white" }
        : { label: "Não enviado", className: "bg-amber-500 text-white" };
    default:
      return { label: "Ainda não enviado", className: "bg-muted text-foreground" };
  }
}

async function ResumosContent({ searchParams }: ResumosPageProps) {
  const authenticatedAdmin = await getAuthenticatedAdmin();
  if (!authenticatedAdmin) redirect("/admin");

  const { id } = await searchParams;
  const liveId = typeof id === "string" ? Number(id) : Number.NaN;
  if (!Number.isSafeInteger(liveId) || liveId <= 0) notFound();

  await syncLiveStatuses();

  const live = await db.live.findUnique({
    where: { id: liveId },
    select: {
      id: true,
      nome: true,
      status: true,
      empresa: { select: { nome: true } },
      disparosResumo: {
        orderBy: { criadoEm: "desc" },
        take: 1,
        select: {
          id: true,
          status: true,
          erro: true,
          criadoEm: true,
          iniciadoEm: true,
          finalizadoEm: true,
          funcionario: { select: { nome: true } },
        },
      },
      pedidos: {
        // Quem pode receber agora + quem já teve alguma tentativa (ex.: foi pago depois).
        where: {
          OR: [pedidoRecebeResumoWhere, { enviosResumo: { some: {} } }],
        },
        orderBy: { dataCriacao: "asc" },
        select: {
          id: true,
          status: true,
          total: true,
          cliente: { select: { instagram: true } },
          enviosResumo: {
            orderBy: { id: "desc" },
            take: 1,
            select: {
              disparoId: true,
              status: true,
              erro: true,
              enviadoEm: true,
            },
          },
        },
      },
    },
  });

  if (!live) notFound();

  const ultimoDisparo = live.disparosResumo[0] ?? null;
  const disparoAtivo =
    ultimoDisparo?.status === "NA_FILA" ||
    ultimoDisparo?.status === "EM_ANDAMENTO";

  const linhas = live.pedidos.map((pedido) => {
    const envio = pedido.enviosResumo[0] ?? null;
    const envioAtivo = disparoAtivo && envio?.disparoId === ultimoDisparo?.id;
    return { pedido, envio, view: envioView(envio?.status ?? null, envioAtivo) };
  });

  const recebeu = linhas.filter((l) => l.envio?.status === "ENVIADO").length;
  const aguardando = linhas.filter(
    (l) => l.envio?.status === "PENDENTE" && disparoAtivo,
  ).length;
  const falhou = linhas.filter(
    (l) =>
      l.envio?.status === "FALHOU" ||
      l.envio?.status === "NAO_ENVIADO" ||
      (l.envio?.status === "PENDENTE" && !disparoAtivo),
  ).length;
  const podeEnviar = linhas.filter(
    (l) =>
      l.envio?.status !== "ENVIADO" &&
      (l.pedido.status === "PENDENTE" || l.pedido.status === "DESPACHADO"),
  ).length;

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
      value,
    );
  const formatDate = (date: Date) =>
    date.toLocaleString("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "America/Sao_Paulo",
    });

  return (
    <main className="min-h-screen bg-background px-6 py-10">
      <section className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Resumos por Direct
          </h1>
          <p className="mt-2 text-muted-foreground">
            {live.nome} · {live.empresa.nome}
          </p>
          <Button
            className="mt-3"
            variant="outline"
            render={<Link href="/admin/lives" />}
          >
            <ArrowLeft data-icon="inline-start" aria-hidden="true" />
            Voltar
          </Button>
        </div>

        <Card>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2 text-sm">
              <Badge className="bg-emerald-600 text-white">
                {recebeu} receberam
              </Badge>
              <Badge className="bg-red-600 text-white">
                {falhou} falharam / não enviados
              </Badge>
              {aguardando > 0 && (
                <Badge className="bg-sky-600 text-white">
                  {aguardando} aguardando
                </Badge>
              )}
            </div>

            {ultimoDisparo && (
              <div className="space-y-1 text-sm">
                <p>
                  <span className="font-semibold">Último disparo:</span>{" "}
                  {disparoLabels[ultimoDisparo.status]} · por{" "}
                  {ultimoDisparo.funcionario.nome} em{" "}
                  {formatDate(ultimoDisparo.criadoEm)}
                  {ultimoDisparo.finalizadoEm &&
                    ` · terminou ${formatDate(ultimoDisparo.finalizadoEm)}`}
                </p>
                {ultimoDisparo.erro && (
                  <p className="text-destructive">{ultimoDisparo.erro}</p>
                )}
                {ultimoDisparo.status === "SESSAO_EXPIRADA" && (
                  <p className="text-muted-foreground">
                    Faça login de novo na janela do navegador aberta pelo worker
                    e envie novamente: quem já recebeu não recebe outra vez.
                  </p>
                )}
                {aguardando > 0 && (
                  <p className="text-muted-foreground">
                    Tempo estimado: cerca de{" "}
                    {Math.max(
                      1,
                      Math.round((aguardando * segundosMediosPorMensagem) / 60),
                    )}{" "}
                    min (pausa de 60 a 90 s entre mensagens para evitar
                    bloqueio).
                  </p>
                )}
              </div>
            )}

            <ResumosDisparoPanel
              liveId={live.id}
              liveFechada={live.status === "FECHADA"}
              disparoAtivo={disparoAtivo}
              disparoNaFila={ultimoDisparo?.status === "NA_FILA"}
              quantidadeParaEnviar={podeEnviar}
            />
          </CardContent>
        </Card>

        {linhas.length === 0 ? (
          <p className="text-muted-foreground">
            Não há pedidos pendentes ou despachados nesta live.
          </p>
        ) : (
          <Card className="gap-0 p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b-2 border-border font-semibold">
                    <th scope="col" className="px-5 py-3">Cliente</th>
                    <th scope="col" className="px-4 py-3">Pedido</th>
                    <th scope="col" className="px-4 py-3 text-right">Total</th>
                    <th scope="col" className="px-4 py-3">Envio</th>
                    <th scope="col" className="px-5 py-3">Detalhe</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map(({ pedido, envio, view }) => (
                    <tr
                      key={pedido.id}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-5 py-3 font-medium">
                        {pedido.cliente.instagram}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        #{pedido.id} · {pedido.status}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {formatCurrency(Number(pedido.total))}
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={view.className}>{view.label}</Badge>
                      </td>
                      <td className="px-5 py-3 text-muted-foreground">
                        {envio?.status === "ENVIADO" && envio.enviadoEm
                          ? formatDate(envio.enviadoEm)
                          : (envio?.erro ?? "")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </section>
    </main>
  );
}
