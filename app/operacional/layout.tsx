import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedFuncionario } from "../_lib/auth";
import { OperacionalSidebar } from "./operacional-sidebar";

// O login é lido do cookie a cada requisição: com Cache Components, isso
// precisa ficar dentro de um <Suspense> (mesmo padrão do layout de /admin).
export default function OperacionalLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <Suspense
      fallback={
        <main
          aria-busy="true"
          className="min-h-screen bg-background px-6 py-10"
        >
          <p className="mx-auto max-w-5xl text-muted-foreground">
            Carregando tela operacional...
          </p>
        </main>
      }
    >
      <AuthenticatedOperacionalLayout>{children}</AuthenticatedOperacionalLayout>
    </Suspense>
  );
}

async function AuthenticatedOperacionalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const employee = await getAuthenticatedFuncionario();

  if (!employee) {
    redirect("/");
  }

  return (
    <div className="min-h-screen bg-background">
      <OperacionalSidebar employeeName={employee.nome} />
      <div className="min-h-screen lg:ml-72">{children}</div>
    </div>
  );
}
