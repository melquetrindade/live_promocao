import { redirect } from "next/navigation";
import { editProduto } from "../../../../_actions/edit_produtos";
import { db } from "../../../../_lib/prisma";
import { getAuthenticatedAdmin } from "../../../../_lib/auth";
import { syncLiveStatuses } from "../../../../_lib/sync-live-statuses";
import { ProdutoForm } from "../../../produto/formulario/produto-form";

type EditProdutoPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    empresaId?: string;
    status?: string;
    q?: string;
  }>;
};

export default async function EditProdutoPage({
  params,
  searchParams,
}: EditProdutoPageProps) {
  const authenticatedAdmin = await getAuthenticatedAdmin();

  if (!authenticatedAdmin) {
    redirect("/admin");
  }

  await syncLiveStatuses();

  const [{ id: idValue }, listing] = await Promise.all([params, searchParams]);
  const produtoId = Number(idValue);
  const statusFilter =
    listing.status === "inativos" || listing.status === "todos"
      ? listing.status
      : "ativos";
  const searchQuery = listing.q?.trim() ?? "";
  const returnParams = new URLSearchParams({ status: statusFilter });
  if (listing.empresaId) returnParams.set("empresaId", listing.empresaId);
  if (searchQuery) returnParams.set("q", searchQuery);
  const cancelHref = `/admin/produtos?${returnParams.toString()}`;

  if (!Number.isSafeInteger(produtoId) || produtoId <= 0) {
    redirect("/admin/produtos");
  }

  const [produto, empresas] = await Promise.all([
    db.produto.findUnique({
      where: { id: produtoId },
      select: {
        id: true,
        nome: true,
        codigoBarras: true,
        estoque: true,
        empresaId: true,
        preco: true,
        descricao: true,
      },
    }),
    db.empresa.findMany({
      select: { id: true, nome: true },
      orderBy: { nome: "asc" },
    }),
  ]);

  if (!produto) {
    redirect("/admin/produtos");
  }

  const activeLiveProduct =
    produto.empresaId === null
      ? null
      : await db.liveProduto.findFirst({
          where: {
            produtoId: produto.id,
            live: {
              is: {
                empresaId: produto.empresaId,
                status: "ABERTA",
              },
            },
          },
          select: { id: true },
        });

  return (
    <main className="min-h-screen bg-background px-6 py-10">
      <section className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Editar produto
          </h1>
          <p className="mt-2 text-muted-foreground">
            Atualize os dados do produto.
          </p>
        </div>
        <ProdutoForm
          key={`${produto.id}:${produto.estoque}`}
          action={editProduto}
          empresas={empresas}
          productId={produto.id}
          submitLabel="Salvar alterações"
          statusFilter={statusFilter}
          searchQuery={searchQuery}
          cancelHref={cancelHref}
          stockLocked={activeLiveProduct !== null}
          initialValues={{
            nome: produto.nome,
            codigoBarras: produto.codigoBarras,
            estoque: String(produto.estoque),
            empresaId: String(produto.empresaId ?? ""),
            preco: produto.preco.toString(),
            descricao: produto.descricao ?? "",
          }}
        />
      </section>
    </main>
  );
}
