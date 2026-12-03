import { redirect } from "next/navigation";

type UpgradeLivePageProps = {
  searchParams: Promise<{ id?: string }>;
};

export default async function UpgradeLivePage({
  searchParams,
}: UpgradeLivePageProps) {
  const { id: idValue } = await searchParams;
  if (!idValue) {
    redirect("/admin/lives");
  }

  redirect(`/admin/lives/formulario/${encodeURIComponent(idValue)}`);
}
