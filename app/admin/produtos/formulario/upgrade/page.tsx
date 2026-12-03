import { redirect } from "next/navigation";

type UpgradeProdutoPageProps = {
  searchParams: Promise<{
    id?: string;
    empresaId?: string;
    status?: string;
    q?: string;
  }>;
};

export default async function UpgradeProdutoPage({
  searchParams,
}: UpgradeProdutoPageProps) {
  const { id, empresaId, status, q } = await searchParams;

  if (!id) {
    redirect("/admin/produtos");
  }

  const params = new URLSearchParams();
  if (empresaId) params.set("empresaId", empresaId);
  if (status) params.set("status", status);
  if (q) params.set("q", q);
  const query = params.toString();
  const suffix = query ? `?${query}` : "";

  redirect(
    `/admin/produtos/formulario/${encodeURIComponent(id)}${suffix}`,
  );
}
