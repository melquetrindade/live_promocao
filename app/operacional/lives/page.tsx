import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { db } from "../../_lib/prisma";
import { syncLiveStatuses } from "../../_lib/sync-live-statuses";
import { ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function OperacionalLivesPage() {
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
      <AuthenticatedOperacionalLives />
    </Suspense>
  );
}

async function AuthenticatedOperacionalLives() {
  // Lê o horário atual e grava no banco: precisa rodar a cada requisição, nunca no build.
  await connection();
  await syncLiveStatuses();

  const lives = await db.live.findMany({
    where: { status: "FECHADA" },
    select: {
      id: true,
      nome: true,
      dataAbertura: true,
      dataFechamento: true,
      empresa: { select: { nome: true } },
    },
    orderBy: { dataAbertura: "desc" },
  });

  return (
    <main className="px-6 py-10">
      <section className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-semibold tracking-tight">Lives</h1>

        {lives.length === 0 ? (
          <p className="mt-6 text-muted-foreground">
            Não existem lives fechadas.
          </p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {lives.map((live) => (
              <Card key={live.id} className="gap-0 p-0">
                <CardHeader className="bg-[#1f2329] px-4 py-4 text-white">
                  <CardTitle className="min-w-0 text-white">
                    {live.nome}
                  </CardTitle>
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
                <CardFooter>
                  <Button
                    type="button"
                    size="sm"
                    className="w-full border-green-600 bg-green-600 text-white hover:bg-green-700 hover:text-white"
                    render={
                      <Link href={`/operacional/lives/${live.id}/pedidos`} />
                    }
                  >
                    <ClipboardList aria-hidden="true" />
                    Ver Pedidos
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}