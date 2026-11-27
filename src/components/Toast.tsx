"use client";

import { useEffect } from "react";

export type ToastState = { type: "success" | "error"; message: string } | null;

export function Toast({ toast, onClose }: { toast: ToastState; onClose: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [toast, onClose]);

  if (!toast) return null;

  return (
    <div role="status" aria-live="polite" className={`toast toast--${toast.type}`}>
      {toast.message}
    </div>
  );
}
