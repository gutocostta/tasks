import { describe, it, expect, beforeEach } from "vitest";
import { db, __resetDb } from "./db";

describe("db", () => {
  beforeEach(() => __resetDb());

  describe("create", () => {
    it("cria tarefa com id único e dataCriacao", () => {
      const task = db.create({ titulo: "Comprar café" });

      expect(task.id).toBeTruthy();
      expect(task.titulo).toBe("Comprar café");
      expect(task.status).toBe("pendente");
      expect(task.dataCriacao).toBeInstanceOf(Date);
    });

    it("gera ids distintos para tarefas distintas", () => {
      const a = db.create({ titulo: "A" });
      const b = db.create({ titulo: "B" });
      expect(a.id).not.toBe(b.id);
    });

    it("preserva descricao quando informada", () => {
      const task = db.create({ titulo: "X", descricao: "detalhe" });
      expect(task.descricao).toBe("detalhe");
    });
  });

  describe("list", () => {
    it("retorna as 30 tarefas do seed quando sem filtro", () => {
      expect(db.list()).toHaveLength(30);
    });

    it("ordena por data decrescente por padrão", () => {
      const tasks = db.list();
      for (let i = 1; i < tasks.length; i++) {
        expect(tasks[i - 1].dataCriacao.getTime()).toBeGreaterThanOrEqual(
          tasks[i].dataCriacao.getTime(),
        );
      }
    });

    it("ordena por título com locale pt-BR", () => {
      db.create({ titulo: "Água" });
      db.create({ titulo: "Banana" });
      db.create({ titulo: "Abacaxi" });

      const titulos = db.list({ ordem: "titulo" }).map((t) => t.titulo);
      const posAgua = titulos.indexOf("Água");
      const posBanana = titulos.indexOf("Banana");

      expect(posAgua).toBeLessThan(posBanana);
    });

    it("filtra por status", () => {
      const pendentes = db.list({ status: "pendente" });
      expect(pendentes.every((t) => t.status === "pendente")).toBe(true);
    });

    it("filtra por busca case-insensitive", () => {
      const result = db.list({ search: "EXEMPLO 1" });
      expect(result.length).toBeGreaterThan(0);
      expect(result.every((t) => t.titulo.toLowerCase().includes("exemplo 1"))).toBe(
        true,
      );
    });

    it("combina busca e status", () => {
      const result = db.list({ search: "exemplo", status: "concluida" });
      expect(result.every((t) => t.status === "concluida")).toBe(true);
      expect(result.every((t) => t.titulo.toLowerCase().includes("exemplo"))).toBe(true);
    });

    it("retorna vazio quando nada corresponde", () => {
      expect(db.list({ search: "zzzz-inexistente" })).toHaveLength(0);
    });
  });

  describe("update", () => {
    it("atualiza título e status", () => {
      const task = db.create({ titulo: "Original" });
      const updated = db.update(task.id, { titulo: "Novo", status: "concluida" });

      expect(updated.titulo).toBe("Novo");
      expect(updated.status).toBe("concluida");
      expect(updated.id).toBe(task.id);
      expect(updated.dataCriacao).toEqual(task.dataCriacao);
    });

    it("mantém campos não enviados", () => {
      const task = db.create({ titulo: "T", descricao: "D" });
      const updated = db.update(task.id, { titulo: "T2" });
      expect(updated.descricao).toBe("D");
    });

    it("lança TASK_NOT_FOUND para id inexistente", () => {
      expect(() => db.update("nao-existe", { titulo: "X" })).toThrow("TASK_NOT_FOUND");
    });
  });

  describe("delete", () => {
    it("remove a tarefa", () => {
      const task = db.create({ titulo: "Apagar" });
      db.delete(task.id);
      expect(db.findById(task.id)).toBeUndefined();
    });

    it("lança TASK_NOT_FOUND para id inexistente", () => {
      expect(() => db.delete("nao-existe")).toThrow("TASK_NOT_FOUND");
    });
  });
});
