import type { TaskStatus } from "@/server/db";

export type TaskOrder = "data" | "titulo";

export type UrlFilters = {
  search: string;
  status?: TaskStatus;
  ordem: TaskOrder;
};

export const DEFAULT_FILTERS: UrlFilters = { search: "", ordem: "data" };

export function parseFilters(
  params: URLSearchParams | Record<string, string | string[] | undefined>,
): UrlFilters {
  const get = (key: string): string | undefined => {
    if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };

  const rawStatus = get("status");
  const rawOrdem = get("ordem");

  return {
    search: get("q")?.trim() ?? "",
    status: rawStatus === "pendente" || rawStatus === "concluida" ? rawStatus : undefined,
    ordem: rawOrdem === "titulo" ? "titulo" : "data",
  };
}

export function buildQuery(filters: UrlFilters): string {
  const params = new URLSearchParams();
  if (filters.search) params.set("q", filters.search);
  if (filters.status) params.set("status", filters.status);
  if (filters.ordem !== "data") params.set("ordem", filters.ordem);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function serializeFilters(filters: UrlFilters): string {
  return buildQuery(filters).replace(/^\?/, "");
}

export function deserializeFilters(raw: string | undefined): UrlFilters {
  if (!raw) return DEFAULT_FILTERS;
  return parseFilters(new URLSearchParams(raw));
}

export function isDefaultView(filters: UrlFilters): boolean {
  return !filters.search && !filters.status && filters.ordem === "data";
}
