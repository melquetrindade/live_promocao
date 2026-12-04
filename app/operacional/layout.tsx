import { redirect } from "next/navigation";
import { getAuthenticatedFuncionario } from "../_lib/auth";
import { OperacionalSidebar } from "./operacional-sidebar";

export default async function OperacionalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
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
