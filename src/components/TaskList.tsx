"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { trpc } from "@/trpc/react";
import { Toast, type ToastState } from "./Toast";
import { TaskFilters, type Counts } from "./TaskFilters";
import { parseFilters, isDefaultView, type UrlFilters } from "@/lib/filters";

type Props = {
  initialData: {
    items: {
      id: string;
      titulo: string;
      descricao?: string;
      status: string;
      dataCriacao: Date;
    }[];
    nextCursor?: number;
    total: number;
  };
  initialCounts: Counts;
  initialFilters: UrlFilters;
};

export function TaskList({ initialData, initialCounts, initialFilters }: Props) {
  const [toast, setToast] = useState<ToastState>(null);
  const searchParams = useSearchParams();
  const utils = trpc.useUtils();

  const filters = parseFilters(searchParams);
  const defaultView = isDefaultView(filters);

  const query = trpc.task.list.useInfiniteQuery(
    {
      limit: 10,
      search: filters.search || undefined,
      status: filters.status,
      ordem: filters.ordem,
    },
    {
      getNextPageParam: (lastPage) => lastPage.nextCursor,
      initialData: defaultView
        ? { pages: [initialData], pageParams: [undefined] }
        : undefined,
      placeholderData: (prev) => prev,
    },
  );

  const countsQuery = trpc.task.counts.useQuery(
    { search: filters.search || undefined },
    {
      initialData: initialFilters.search === filters.search ? initialCounts : undefined,
    },
  );

  const counts = countsQuery.data ?? initialCounts;

  const deleteMutation = trpc.task.delete.useMutation({
    onSuccess: () => {
      setToast({ type: "success", message: "Tarefa excluída com sucesso." });
      utils.task.list.invalidate();
      utils.task.counts.invalidate();
    },
    onError: (err) =>
      setToast({ type: "error", message: err.message || "Falha ao excluir." }),
  });

  const toggleStatus = trpc.task.update.useMutation({
    onSuccess: () => {
      setToast({ type: "success", message: "Status atualizado." });
      utils.task.list.invalidate();
      utils.task.counts.invalidate();
    },
    onError: (err) =>
      setToast({ type: "error", message: err.message || "Falha ao atualizar." }),
  });

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const handleIntersect = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      if (entries[0]?.isIntersecting && query.hasNextPage && !query.isFetchingNextPage) {
        query.fetchNextPage();
      }
    },
    [query],
  );

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(handleIntersect, { rootMargin: "200px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [handleIntersect]);

  const tasks = useMemo(
    () => query.data?.pages.flatMap((p) => p.items) ?? [],
    [query.data],
  );

  const hasFilters = !defaultView;

  return (
    <>
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="header-row">
        <div>
          <h1>Tarefas</h1>
          <p className="subtitle">
            {filters.search && <>Busca: “{filters.search}” · </>}
            Ordenado por {filters.ordem === "titulo" ? "título (A–Z)" : "mais recentes"}
          </p>
        </div>
        <Link href="/nova" className="btn btn--primary">
          Nova tarefa
        </Link>
      </div>

      <TaskFilters counts={counts} />

      {query.isLoading && <p className="loading">Carregando...</p>}

      {!query.isLoading && tasks.length === 0 && (
        <p className="empty">
          {hasFilters
            ? "Nenhuma tarefa encontrada com esses filtros."
            : "Nenhuma tarefa cadastrada."}
        </p>
      )}

      <ul className="task-list">
        {tasks.map((task) => (
          <li key={task.id} className="task-item">
            <div>
              <strong className={task.status === "concluida" ? "done" : ""}>
                {task.titulo}
              </strong>
              {task.descricao && <p className="task-desc">{task.descricao}</p>}
              <small>
                {task.status === "concluida" ? "Concluída" : "Pendente"} ·{" "}
                {new Date(task.dataCriacao).toLocaleString("pt-BR")}
              </small>
            </div>
            <div className="task-actions">
              <button
                className="btn"
                disabled={toggleStatus.isPending}
                onClick={() =>
                  toggleStatus.mutate({
                    id: task.id,
                    status: task.status === "concluida" ? "pendente" : "concluida",
                  })
                }
              >
                {task.status === "concluida" ? "Reabrir" : "Concluir"}
              </button>
              <Link href={`/tarefas/${task.id}`} className="btn">
                Editar
              </Link>
              <button
                className="btn btn--danger"
                disabled={deleteMutation.isPending}
                onClick={() => {
                  if (confirm(`Excluir "${task.titulo}"?`)) {
                    deleteMutation.mutate({ id: task.id });
                  }
                }}
              >
                Excluir
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div ref={sentinelRef} style={{ height: 1 }} />

      {query.isFetchingNextPage && <p className="loading">Carregando mais...</p>}
      {!query.hasNextPage && tasks.length > 0 && <p className="end">Fim da lista.</p>}
    </>
  );
}
