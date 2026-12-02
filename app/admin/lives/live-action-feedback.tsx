"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "../../components/ui/alert";

const feedbackMessages: Record<string, string> = {
  "live-updated": "Live editada com sucesso.",
  "live-deleted": "Live excluída com sucesso.",
  "live-closed": "Live fechada com sucesso.",
};

export function LiveActionFeedback({ feedback }: { feedback: string }) {
  const router = useRouter();
  const message = feedbackMessages[feedback];

  useEffect(() => {
    if (!message) {
      return;
    }

    const timeoutId = window.setTimeout(
      () => router.replace("/admin/lives", { scroll: false }),
      5000,
    );

    return () => window.clearTimeout(timeoutId);
  }, [message, router]);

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
