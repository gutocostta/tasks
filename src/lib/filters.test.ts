import { describe, it, expect } from "vitest";
import {
  parseFilters,
  buildQuery,
  serializeFilters,
  deserializeFilters,
  isDefaultView,
  DEFAULT_FILTERS,
} from "./filters";

describe("parseFilters", () => {
  it("lê de URLSearchParams", () => {
    const params = new URLSearchParams("q=café&status=pendente&ordem=titulo");
    expect(parseFilters(params)).toEqual({
      search: "café",
      status: "pendente",
      ordem: "titulo",
    });
  });

  it("lê de objeto de searchParams", () => {
    expect(parseFilters({ q: "abc", status: "concluida" })).toEqual({
      search: "abc",
      status: "concluida",
      ordem: "data",
    });
  });

  it("aceita array e usa o primeiro valor", () => {
    expect(parseFilters({ q: ["primeiro", "segundo"] }).search).toBe("primeiro");
  });

  it("ignora status inválido", () => {
    expect(parseFilters({ status: "arquivada" }).status).toBeUndefined();
  });

  it("ignora ordem inválida e cai no default", () => {
    expect(parseFilters({ ordem: "alfabetica" }).ordem).toBe("data");
  });

  it("aplica trim na busca", () => {
    expect(parseFilters({ q: "  espaços  " }).search).toBe("espaços");
  });

  it("retorna defaults para params vazios", () => {
    expect(parseFilters({})).toEqual(DEFAULT_FILTERS);
  });
});

describe("buildQuery", () => {
  it("omite defaults", () => {
    expect(buildQuery({ search: "", ordem: "data" })).toBe("");
  });

  it("inclui filtros ativos", () => {
    expect(buildQuery({ search: "abc", status: "pendente", ordem: "data" })).toBe(
      "?q=abc&status=pendente",
    );
  });

  it("inclui ordem quando difere do default", () => {
    expect(buildQuery({ search: "", ordem: "titulo" })).toBe("?ordem=titulo");
  });

  it("escapa caracteres especiais", () => {
    const qs = buildQuery({ search: "café & pão", ordem: "data" });
    expect(qs).toContain("caf%C3%A9");
    expect(qs).toContain("%26");
  });
});

describe("round-trip cookie", () => {
  it("serializa e desserializa sem perda", () => {
    const original = {
      search: "reunião",
      status: "concluida" as const,
      ordem: "titulo" as const,
    };
    const restored = deserializeFilters(serializeFilters(original));
    expect(restored).toEqual(original);
  });

  it("tolera cookie ausente", () => {
    expect(deserializeFilters(undefined)).toEqual(DEFAULT_FILTERS);
  });

  it("tolera cookie corrompido", () => {
    expect(deserializeFilters("lixo=%%%")).toEqual(DEFAULT_FILTERS);
  });
});

describe("isDefaultView", () => {
  it("true para defaults", () => {
    expect(isDefaultView(DEFAULT_FILTERS)).toBe(true);
  });

  it("false com busca", () => {
    expect(isDefaultView({ search: "x", ordem: "data" })).toBe(false);
  });

  it("false com status", () => {
    expect(isDefaultView({ search: "", status: "pendente", ordem: "data" })).toBe(false);
  });

  it("false com ordem não-padrão", () => {
    expect(isDefaultView({ search: "", ordem: "titulo" })).toBe(false);
  });
});
