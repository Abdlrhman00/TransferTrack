"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function AccountAction({
  action,
  recipientProfileId,
  requestId,
  children,
  confirmText,
}: {
  action: "invite" | "deactivate" | "reactivate" | "reconcile";
  recipientProfileId?: string;
  requestId?: string;
  children: React.ReactNode;
  confirmText?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function run() {
    if (confirmText && !window.confirm(confirmText)) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, recipientProfileId, requestId }),
      });
      const data = await response.json();
      setMessage(data.operation?.message || data.error || "The request could not be completed.");
      if (response.ok || response.status === 202) router.refresh();
    } catch {
      setMessage("The request could not be completed. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={run}
        disabled={pending}
        className="rounded-md border border-border bg-card px-3 py-1.5 text-sm font-medium hover:bg-muted disabled:opacity-60"
      >
        {pending ? "Working…" : children}
      </button>
      {message ? <span role="status" className="max-w-sm text-xs text-text-secondary">{message}</span> : null}
    </span>
  );
}
