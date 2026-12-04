import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getFuncionarios } from "../../_actions/get_funcionarios";
import { Plus } from "lucide-react";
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
import { FuncionarioCardActions } from "./funcionario-card-actions";

export default function FuncionariosPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-background px-6 py-10">
          <p className="mx-auto max-w-5xl text-muted-foreground">
            Carregando funcionários...
          </p>
        </main>
      }
    >
      <AuthenticatedFuncionarios />
    </Suspense>
  );
}

async function AuthenticatedFuncionarios() {
  const funcionarios = await getFuncionarios();

  if (funcionarios === null) {
    redirect("/admin");
  }

  return (
    <main className="min-h-screen bg-background px-6 py-10">
      <section className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold tracking-tight">
            Funcionários
          </h1>
          <Button render={<Link href="/admin/funcionarios/formulario" />}>
            <Plus data-icon="inline-start" aria-hidden="true" />
            Cadastrar
          </Button>
        </div>

        {funcionarios.length === 0 ? (
          <p className="mt-6 text-muted-foreground">
            Não existem funcionários cadastrados no sistema.
          </p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {funcionarios.map((funcionario) => (
              <Card key={funcionario.id} className="gap-0 p-0">
                <CardHeader className="flex items-center justify-between gap-3 bg-[#1f2329] px-4 py-4 text-white">
                  <CardTitle className="min-w-0 text-white">
                    {funcionario.nome}
                  </CardTitle>
                  <Badge
                    className={
                      funcionario.status === "ATIVO"
                        ? "shrink-0 border-transparent bg-blue-600 text-white"
                        : "shrink-0 border-transparent bg-gray-500 text-white"
                    }
                  >
                    {funcionario.status === "ATIVO" ? "Ativo" : "Inativo"}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-2 py-4">
                  <p>
                    <span className="font-medium">Cargo:</span>{" "}
                    {funcionario.cargo}
                  </p>
                  <p>
                    <span className="font-medium">Empresa:</span>{" "}
                    {funcionario.empresa.nome}
                  </p>
                </CardContent>
                <CardFooter className="grid grid-cols-3 gap-2">
                  <FuncionarioCardActions
                    funcionarioId={funcionario.id}
                    funcionarioNome={funcionario.nome}
                    ativo={funcionario.status === "ATIVO"}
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