import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getLives } from "../../_actions/get_lives";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { LiveCardActions } from "./live-card-actions";
import { LiveStatusRefresh } from "./live-status-refresh";
import { db } from "../../_lib/prisma";
import { LiveFilters } from "./live-filters";
import { LiveActionFeedback } from "./live-action-feedback";

type LivesPageProps = {
  searchParams: Promise<{
    empresaId?: string;
    dataInicio?: string;
    dataFim?: string;
    feedback?: string;
  }>;
};

export default function LivesPage(props: LivesPageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-background px-6 py-10">
          <p className="mx-auto max-w-5xl text-muted-foreground">
            Carregando lives...
          </p>
        </main>
      }
    >
      <AuthenticatedLives {...props} />
    </Suspense>
  );
}

async function AuthenticatedLives({ searchParams }: LivesPageProps) {
  const filters = await searchParams;
  const empresaId = filters.empresaId ?? "";
  const dataInicio = filters.dataInicio ?? "";
  const dataFim = filters.dataFim ?? "";
  const feedback = filters.feedback ?? "";
  const parsedEmpresaId = empresaId ? Number(empresaId) : undefined;
  const lives = await getLives({
    empresaId: parsedEmpresaId,
    dataInicio,
    dataFim,
  });

  if (lives === null) {
    redirect("/admin");
  }

  const empresas = await db.empresa.findMany({
    select: { id: true, nome: true },
    orderBy: { nome: "asc" },
  });
  const hasFilters = Boolean(empresaId || dataInicio || dataFim);

  return (
    <main className="min-h-screen bg-background px-6 py-10">
      <section className="mx-auto max-w-5xl">
        <LiveActionFeedback feedback={feedback} />
        <LiveStatusRefresh
          transitions={lives.flatMap((live) =>
            live.dataFechamento ? [live.dataFechamento.toISOString()] : [],
          )}
        />
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold tracking-tight">Lives</h1>
          <div className="flex items-center gap-2">
            <LiveFilters
              key={`${empresaId}:${dataInicio}:${dataFim}`}
              empresas={empresas}
              empresaId={empresaId}
              dataInicio={dataInicio}
              dataFim={dataFim}
            />
            <Button render={<Link href="/admin/lives/formulario" />}>
              Criar
            </Button>
          </div>
        </div>

        {lives.length === 0 ? (
          <p className="mt-6 text-muted-foreground">
            {hasFilters
              ? "Nenhuma live corresponde aos filtros selecionados."
              : "Não existem lives criadas no sistema."}
          </p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {lives.map((live) => (
              <Card key={live.id} className="gap-0 p-0">
                <CardHeader className="flex items-center justify-between gap-3 bg-[#1f2329] px-4 py-4 text-white">
                  <CardTitle className="min-w-0 text-white">
                    {live.nome}
                  </CardTitle>
                    <Badge
                      className={
                        live.status === "AGENDADA"
                          ? "shrink-0 border-transparent bg-yellow-400 text-yellow-950"
                          : live.status === "ABERTA"
                            ? "shrink-0 border-transparent bg-blue-600 text-white"
                            : "shrink-0 border-transparent bg-gray-500 text-white"
                      }
                    >
                      {live.status === "ABERTA" && (
                        <span
                          className="relative inline-flex size-2"
                          aria-label="Live aberta"
                        >
                          <span className="absolute inline-flex size-full animate-ping rounded-full bg-green-400 opacity-75" />
                          <span className="relative inline-flex size-2 rounded-full bg-green-500" />
                        </span>
                      )}
                      {live.status}
                    </Badge>
                </CardHeader>
                <CardContent className="space-y-2 py-4">
                  <p>
                    <span className="font-medium">Data de abertura:</span>{" "}
                    {live.dataAbertura.toLocaleString("pt-BR", {
                      dateStyle: "short",
                      timeStyle: "short",
                      timeZone: "America/Sao_Paulo",
                    })}
                  </p>
                  <p>
                    <span className="font-medium">Data de fechamento:</span>{" "}
                    {live.dataFechamento
                      ? live.dataFechamento.toLocaleString("pt-BR", {
                          dateStyle: "short",
                          timeStyle: "short",
                          timeZone: "America/Sao_Paulo",
                        })
                      : "Não definida"}
                  </p>
                  <p>
                    <span className="font-medium">Empresa:</span>{" "}
                    {live.empresa.nome}
                  </p>
                </CardContent>
                <CardFooter className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <LiveCardActions
                    liveId={live.id}
                    liveNome={live.nome}
                    status={live.status}
                  />
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}