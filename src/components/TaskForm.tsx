"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { trpc } from "@/trpc/react";
import { Toast, type ToastState } from "./Toast";

type Props = {
  mode: "create" | "edit";
  taskId?: string;
  initialValues?: { titulo: string; descricao?: string };
};

export function TaskForm({ mode, taskId, initialValues }: Props) {
  const router = useRouter();
  const [toast, setToast] = useState<ToastState>(null);

  const [titulo, setTitulo] = useState(initialValues?.titulo ?? "");
  const [descricao, setDescricao] = useState(initialValues?.descricao ?? "");
  const [fieldError, setFieldError] = useState<string | null>(null);

  const utils = trpc.useUtils();

  const onSuccess = (message: string) => {
    setToast({ type: "success", message });
    utils.task.list.invalidate();
    utils.task.counts.invalidate();
    router.push("/");
    router.refresh();
  };

  const createMutation = trpc.task.create.useMutation({
    onSuccess: () => onSuccess("Tarefa criada com sucesso."),
    onError: (err) => {
      const zodMsg = err.data?.zodError?.fieldErrors?.titulo?.[0];
      if (zodMsg) setFieldError(zodMsg);
      setToast({ type: "error", message: zodMsg ?? err.message });
    },
  });

  const updateMutation = trpc.task.update.useMutation({
    onSuccess: () => onSuccess("Tarefa atualizada com sucesso."),
    onError: (err) => {
      const zodMsg = err.data?.zodError?.fieldErrors?.titulo?.[0];
      if (zodMsg) setFieldError(zodMsg);
      setToast({ type: "error", message: zodMsg ?? err.message });
    },
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldError(null);

    if (!titulo.trim()) {
      setFieldError("O título é obrigatório.");
      return;
    }

    const payload = { titulo: titulo.trim(), descricao: descricao.trim() || undefined };

    if (mode === "create") {
      createMutation.mutate(payload);
    } else if (taskId) {
      updateMutation.mutate({ id: taskId, ...payload });
    }
  }

  return (
    <>
      <Toast toast={toast} onClose={() => setToast(null)} />
      <h1>{mode === "create" ? "Nova tarefa" : "Editar tarefa"}</h1>

      <form onSubmit={handleSubmit} className="form" noValidate>
        <label>
          Título *
          <input
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            aria-invalid={!!fieldError}
            aria-describedby={fieldError ? "titulo-error" : undefined}
            maxLength={120}
            autoFocus
          />
        </label>
        {fieldError && (
          <p id="titulo-error" className="field-error">
            {fieldError}
          </p>
        )}

        <label>
          Descrição
          <textarea
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            rows={4}
            maxLength={1000}
          />
        </label>

        <div className="form-actions">
          <button
            type="button"
            className="btn"
            onClick={() => router.push("/")}
            disabled={isPending}
          >
            Cancelar
          </button>
          <button type="submit" className="btn btn--primary" disabled={isPending}>
            {isPending
              ? "Salvando..."
              : mode === "create"
                ? "Criar tarefa"
                : "Salvar alterações"}
          </button>
        </div>
      </form>
    </>
  );
}
