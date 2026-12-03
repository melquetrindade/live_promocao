"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "../../components/ui/alert";
import type { ProdutoStatusFilter } from "../../_actions/get_produtos";

const feedbackMessages: Record<string, string> = {
  "produto-updated": "Produto editado com sucesso.",
  "produto-deleted": "Produto excluído com sucesso.",
  "produto-deactivated": "Produto desativado com sucesso.",
  "produto-activated": "Produto ativado com sucesso.",
};

export function ProdutoActionFeedback({
  feedback,
  empresaId,
  statusFilter,
  searchQuery,
}: {
  feedback: string;
  empresaId: string;
  statusFilter: ProdutoStatusFilter;
  searchQuery: string;
}) {
  const router = useRouter();
  const message = feedbackMessages[feedback];

  useEffect(() => {
    if (!message) {
      return;
    }

    const dismissTimeoutId = window.setTimeout(() => {
      const params = new URLSearchParams({ status: statusFilter });
      if (empresaId) params.set("empresaId", empresaId);
      if (searchQuery) params.set("q", searchQuery);
      router.replace(`/admin/produtos?${params.toString()}`, { scroll: false });
    }, 5000);

    return () => window.clearTimeout(dismissTimeoutId);
  }, [empresaId, message, router, searchQuery, statusFilter]);

  if (!message) {
    return null;
  }

  return (
    <Alert
      variant="default"
      className="fixed right-4 bottom-4 z-[100] w-[calc(100%-2rem)] max-w-lg border-green-600 bg-green-600 text-white shadow-lg"
    >
      {message}
    </Alert>
  );
}
