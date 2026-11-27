"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { TaskStatus } from "@/server/db";
import {
  buildQuery,
  parseFilters,
  serializeFilters,
  type TaskOrder,
  type UrlFilters,
} from "@/lib/filters";

export type Counts = { total: number; pendentes: number; concluidas: number };

const COOKIE_NAME = "task-filters";

function persistFilters(filters: UrlFilters) {
  const value = serializeFilters(filters);
  document.cookie = `${COOKIE_NAME}=${value}; path=/; max-age=31536000; SameSite=Lax`;
}

type Props = { counts: Counts };

export function TaskFilters({ counts }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const filters = parseFilters(searchParams);
  const [searchDraft, setSearchDraft] = useState(filters.search);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  function navigate(next: UrlFilters) {
    persistFilters(next);
    startTransition(() => {
      router.replace(`/${buildQuery(next)}`, { scroll: false });
    });
  }

  useEffect(() => {
    if (searchDraft === filters.search) return;
    const t = setTimeout(() => {
      navigate({ ...filters, search: searchDraft });
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  const hasFilters =
    Boolean(filters.search || filters.status) || filters.ordem !== "data";

  return (
    <div className="filters">
      <input
        type="search"
        placeholder="Buscar por título..."
        value={searchDraft}
        onChange={(e) => setSearchDraft(e.target.value)}
        aria-label="Buscar tarefas por título"
        aria-busy={isPending}
      />

      <div className="counter-group" role="group" aria-label="Filtrar por status">
        <button
          type="button"
          className={`counter counter--total ${!filters.status ? "is-active" : ""}`}
          aria-pressed={!filters.status}
          onClick={() => navigate({ ...filters, status: undefined })}
        >
          Todas <strong>{counts.total}</strong>
        </button>
        <button
          type="button"
          className={`counter counter--pending ${filters.status === "pendente" ? "is-active" : ""}`}
          aria-pressed={filters.status === "pendente"}
          onClick={() =>
            navigate({
              ...filters,
              status: filters.status === "pendente" ? undefined : "pendente",
            })
          }
        >
          Pendentes <strong>{counts.pendentes}</strong>
        </button>
        <button
          type="button"
          className={`counter counter--done ${filters.status === "concluida" ? "is-active" : ""}`}
          aria-pressed={filters.status === "concluida"}
          onClick={() =>
            navigate({
              ...filters,
              status: filters.status === "concluida" ? undefined : "concluida",
            })
          }
        >
          Concluídas <strong>{counts.concluidas}</strong>
        </button>
      </div>

      <select
        value={filters.ordem}
        onChange={(e) => navigate({ ...filters, ordem: e.target.value as TaskOrder })}
        aria-label="Ordenar tarefas"
      >
        <option value="data">Mais recentes</option>
        <option value="titulo">Título (A–Z)</option>
      </select>

      {hasFilters && (
        <button
          className="btn"
          onClick={() => {
            setSearchDraft("");
            navigate({ search: "", ordem: "data" });
          }}
        >
          Limpar filtros
        </button>
      )}

      {isPending && <span className="pending-hint">Atualizando...</span>}
    </div>
  );
}
