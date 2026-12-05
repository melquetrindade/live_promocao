import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getProdutos } from "../../_actions/get_produtos";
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
import { Plus } from "lucide-react";
import { ProdutoCardActions } from "./produto-card-actions";
import { ProdutoEmpresaFilter } from "./produto-empresa-filter";
import { ProdutoActionFeedback } from "./produto-action-feedback";
import { ProdutoSearch } from "./produto-search";
import { ProdutoDescricaoDialog } from "./produto-descricao-dialog";
import type { ProdutoStatusFilter } from "../../_actions/get_produtos";

type ProdutosPageProps = {
  searchParams: Promise<{
    empresaId?: string;
    feedback?: string;
    status?: string;
    q?: string;
  }>;
};

export default function ProdutosPage(props: ProdutosPageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-background px-6 py-10">
          <p className="mx-auto max-w-5xl text-muted-foreground">
            Carregando produtos...
          </p>
        </main>
      }
    >
      <AuthenticatedProdutos {...props} />
    </Suspense>
  );
}

async function AuthenticatedProdutos({ searchParams }: ProdutosPageProps) {
  const {
    empresaId: empresaIdValue,
    feedback = "",
    status: statusValue,
    q = "",
  } = await searchParams;
  const statusFilter: ProdutoStatusFilter =
    statusValue === "inativos" || statusValue === "todos"
      ? statusValue
      : "ativos";
  const searchQuery = q.trim();
  const parsedEmpresaId = empresaIdValue ? Number(empresaIdValue) : undefined;
  const result = await getProdutos(parsedEmpresaId, statusFilter, searchQuery);

  if (result === null) {
    redirect("/admin");
  }
  const { empresas, empresaSelecionadaId, produtos } = result;
  const empresaSelecionada = empresas.find(
    (empresa) => empresa.id === empresaSelecionadaId,
  );

  return (
    <main className="min-h-screen bg-background px-6 py-10">
      <section className="mx-auto max-w-5xl">
        <ProdutoActionFeedback
          key={`${feedback}:${empresaIdValue ?? ""}:${statusFilter}:${searchQuery}`}
          feedback={feedback}
          empresaId={empresaIdValue ?? ""}
          statusFilter={statusFilter}
          searchQuery={searchQuery}
        />
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <h1 className="text-3xl font-semibold tracking-tight">Produtos</h1>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <ProdutoEmpresaFilter
              empresas={empresas}
              empresaSelecionadaId={empresaSelecionadaId}
              statusFilter={statusFilter}
              searchQuery={searchQuery}
            />
            <Button render={<Link href="/admin/produto/formulario" />}>
              <Plus data-icon="inline-start" aria-hidden="true" />
              Cadastrar
            </Button>
          </div>
        </div>
        <ProdutoSearch
          key={`${empresaSelecionadaId ?? ""}:${statusFilter}:${searchQuery}`}
          empresaId={empresaSelecionadaId}
          statusFilter={statusFilter}
          searchQuery={searchQuery}
        />

        {produtos.length === 0 || empresaSelecionadaId === null ? (
          <p className="mt-6 text-muted-foreground">
            {empresaSelecionadaId === null
              ? "Cadastre uma empresa antes de cadastrar produtos."
              : searchQuery
                ? "Nenhum produto corresponde aos filtros selecionados."
                : statusFilter === "todos"
                  ? `Não existem produtos cadastrados para ${empresaSelecionada?.nome}.`
                  : `Não existem produtos ${
                      statusFilter === "ativos" ? "ativos" : "inativos"
                    } para ${empresaSelecionada?.nome}.`}
          </p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {produtos.map((produto) => (
              <Card key={produto.id} className="gap-0 p-0">
                <CardHeader className="flex items-center justify-between gap-3 bg-[#1f2329] px-4 py-4 text-white">
                  <CardTitle className="min-w-0 text-white">
                    {produto.nome}
                  </CardTitle>
                  <div className="flex shrink-0 items-center gap-1">
                    <Badge
                      className={
                        produto.ativo
                          ? "shrink-0 border-transparent bg-blue-600 text-white"
                          : "shrink-0 border-transparent bg-gray-500 text-white"
                      }
                    >
                      {produto.ativo ? "Ativo" : "Inativo"}
                    </Badge>
                    <ProdutoDescricaoDialog
                      produtoId={produto.id}
                      produtoNome={produto.nome}
                      descricao={produto.descricao}
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 py-4">
                  <p>
                    <span className="font-medium">Código de barras:</span>{" "}
                    {produto.codigoBarras}
                  </p>
                  <p>
                    <span className="font-medium">Empresa:</span>{" "}
                    {produto.empresa?.nome ?? "Sem empresa associada"}
                  </p>
                  <p>
                    <span className="font-medium">Estoque:</span>{" "}
                    {produto.estoque}
                  </p>
                  <p>
                    <span className="font-medium">Preço:</span>{" "}
                    {new Intl.NumberFormat("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    }).format(Number(produto.preco))}
                  </p>
                </CardContent>
                <CardFooter className="grid grid-cols-3 gap-2">
                  <ProdutoCardActions
                    produtoId={produto.id}
                    produtoNome={produto.nome}
                    ativo={produto.ativo}
                    empresaId={empresaSelecionadaId}
                    statusFilter={statusFilter}
                    searchQuery={searchQuery}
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
