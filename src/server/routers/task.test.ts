import { describe, it, expect, beforeEach } from "vitest";
import { appRouter } from "./_app";
import { __resetDb } from "../db";

const caller = () => appRouter.createCaller({});

describe("task router", () => {
  beforeEach(() => __resetDb());

  describe("create", () => {
    it("cria tarefa válida", async () => {
      const task = await caller().task.create({ titulo: "Nova" });
      expect(task.titulo).toBe("Nova");
      expect(task.status).toBe("pendente");
    });

    it("rejeita título vazio com BAD_REQUEST", async () => {
      await expect(caller().task.create({ titulo: "" })).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
    });

    it("rejeita título só com espaços", async () => {
      await expect(caller().task.create({ titulo: "   " })).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
    });

    it("rejeita título acima de 120 caracteres", async () => {
      await expect(
        caller().task.create({ titulo: "a".repeat(121) }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("aplica trim no título", async () => {
      const task = await caller().task.create({ titulo: "  com espaços  " });
      expect(task.titulo).toBe("com espaços");
    });

    it("expõe fieldErrors do Zod", async () => {
      try {
        await caller().task.create({ titulo: "" });
        expect.unreachable("deveria ter lançado");
      } catch (err: any) {
        expect(err.data?.zodError?.fieldErrors?.titulo).toBeDefined();
      }
    });
  });

  describe("list", () => {
    it("pagina com limit e cursor", async () => {
      const page1 = await caller().task.list({ limit: 10 });
      expect(page1.items).toHaveLength(10);
      expect(page1.nextCursor).toBe(10);
      expect(page1.total).toBe(30);

      const page2 = await caller().task.list({ limit: 10, cursor: 10 });
      expect(page2.items).toHaveLength(10);
      expect(page2.nextCursor).toBe(20);

      const ids1 = page1.items.map((t) => t.id);
      const ids2 = page2.items.map((t) => t.id);
      expect(ids1.some((id) => ids2.includes(id))).toBe(false);
    });

    it("retorna nextCursor undefined na última página", async () => {
      const last = await caller().task.list({ limit: 10, cursor: 20 });
      expect(last.items).toHaveLength(10);
      expect(last.nextCursor).toBeUndefined();
    });

    it("total reflete o filtro, não a lista inteira", async () => {
      const result = await caller().task.list({ limit: 10, status: "concluida" });
      expect(result.total).toBeLessThan(30);
    });

    it("pagina sobre a lista filtrada", async () => {
      const all = await caller().task.list({ limit: 50, status: "pendente" });
      const paged = await caller().task.list({ limit: 5, status: "pendente" });

      expect(paged.total).toBe(all.total);
      expect(paged.items).toHaveLength(Math.min(5, all.total));
    });

    it("aplica ordenação por título antes de paginar", async () => {
      const page = await caller().task.list({ limit: 50, ordem: "titulo" });
      const titulos = page.items.map((t) => t.titulo);
      const sorted = [...titulos].sort((a, b) =>
        a.localeCompare(b, "pt-BR", { sensitivity: "base" }),
      );
      expect(titulos).toEqual(sorted);
    });
  });

  describe("byId", () => {
    it("retorna a tarefa existente", async () => {
      const created = await caller().task.create({ titulo: "Alvo" });
      const found = await caller().task.byId({ id: created.id });
      expect(found.id).toBe(created.id);
    });

    it("lança NOT_FOUND para id inexistente", async () => {
      await expect(caller().task.byId({ id: crypto.randomUUID() })).rejects.toMatchObject(
        { code: "NOT_FOUND" },
      );
    });

    it("rejeita id que não é uuid", async () => {
      await expect(caller().task.byId({ id: "abc" })).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
    });
  });

  describe("update", () => {
    it("atualiza tarefa existente", async () => {
      const created = await caller().task.create({ titulo: "Antes" });
      const updated = await caller().task.update({
        id: created.id,
        titulo: "Depois",
        status: "concluida",
      });
      expect(updated.titulo).toBe("Depois");
      expect(updated.status).toBe("concluida");
    });

    it("lança NOT_FOUND para tarefa inexistente", async () => {
      await expect(
        caller().task.update({ id: crypto.randomUUID(), titulo: "X" }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("rejeita título vazio no update", async () => {
      const created = await caller().task.create({ titulo: "Válido" });
      await expect(
        caller().task.update({ id: created.id, titulo: "" }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("rejeita status inválido", async () => {
      const created = await caller().task.create({ titulo: "X" });
      await expect(
        caller().task.update({ id: created.id, status: "arquivada" as any }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("delete", () => {
    it("remove tarefa existente", async () => {
      const created = await caller().task.create({ titulo: "Apagar" });
      const result = await caller().task.delete({ id: created.id });
      expect(result.success).toBe(true);

      await expect(caller().task.byId({ id: created.id })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });

    it("lança NOT_FOUND ao deletar inexistente", async () => {
      await expect(
        caller().task.delete({ id: crypto.randomUUID() }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("counts", () => {
    it("soma total = pendentes + concluidas", async () => {
      const counts = await caller().task.counts();
      expect(counts.total).toBe(30);
      expect(counts.pendentes + counts.concluidas).toBe(counts.total);
    });

    it("respeita a busca", async () => {
      const counts = await caller().task.counts({ search: "exemplo 1" });
      expect(counts.total).toBeLessThan(30);
    });

    it("ignora status — sempre devolve o panorama completo", async () => {
      const counts = await caller().task.counts({ search: undefined });
      expect(counts.total).toBe(30);
    });
  });
});
