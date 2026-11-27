import { z } from "zod";
import { createTRPCRouter, loggedProcedure, TRPCError } from "../trpc";
import { db } from "../db";

const tituloSchema = z
  .string({ required_error: "O título é obrigatório." })
  .trim()
  .min(1, "O título não pode ser vazio.")
  .max(120, "O título deve ter no máximo 120 caracteres.");

const descricaoSchema = z
  .string()
  .trim()
  .max(1000, "A descrição deve ter no máximo 1000 caracteres.")
  .optional();

const statusSchema = z.enum(["pendente", "concluida"]);

function rethrowAsTrpc(err: unknown): never {
  if (err instanceof Error && err.message === "TASK_NOT_FOUND") {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Tarefa não encontrada.",
    });
  }
  throw new TRPCError({
    code: "INTERNAL_SERVER_ERROR",
    message: "Erro inesperado ao processar a tarefa.",
  });
}

export const taskRouter = createTRPCRouter({
  list: loggedProcedure
    .input(
      z
        .object({
          limit: z.number().int().min(1).max(50).default(10),
          cursor: z.number().int().min(0).optional(),
          search: z.string().trim().max(120).optional(),
          status: statusSchema.optional(),
          ordem: z.enum(["data", "titulo"]).default("data"),
        })
        .optional(),
    )
    .query(({ input }) => {
      const limit = input?.limit ?? 10;
      const cursor = input?.cursor ?? 0;

      const filtered = db.list({
        search: input?.search,
        status: input?.status,
        ordem: input?.ordem,
      });

      const items = filtered.slice(cursor, cursor + limit);
      const nextCursor = cursor + limit < filtered.length ? cursor + limit : undefined;

      return { items, nextCursor, total: filtered.length };
    }),

  byId: loggedProcedure
    .input(z.object({ id: z.string().uuid("ID inválido.") }))
    .query(({ input }) => {
      const task = db.findById(input.id);
      if (!task) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Tarefa não encontrada.",
        });
      }
      return task;
    }),

  create: loggedProcedure
    .input(
      z.object({
        titulo: tituloSchema,
        descricao: descricaoSchema,
        status: statusSchema.default("pendente"),
      }),
    )
    .mutation(({ input }) => {
      try {
        return db.create(input);
      } catch (err) {
        rethrowAsTrpc(err);
      }
    }),

  update: loggedProcedure
    .input(
      z.object({
        id: z.string().uuid("ID inválido."),
        titulo: tituloSchema.optional(),
        descricao: descricaoSchema,
        status: statusSchema.optional(),
      }),
    )
    .mutation(({ input }) => {
      const { id, ...data } = input;
      try {
        return db.update(id, data);
      } catch (err) {
        rethrowAsTrpc(err);
      }
    }),

  delete: loggedProcedure
    .input(z.object({ id: z.string().uuid("ID inválido.") }))
    .mutation(({ input }) => {
      try {
        db.delete(input.id);
        return { success: true as const };
      } catch (err) {
        rethrowAsTrpc(err);
      }
    }),

  counts: loggedProcedure
    .input(z.object({ search: z.string().trim().max(120).optional() }).optional())
    .query(({ input }) => {
      const all = db.list({ search: input?.search });
      return {
        total: all.length,
        pendentes: all.filter((t) => t.status === "pendente").length,
        concluidas: all.filter((t) => t.status === "concluida").length,
      };
    }),
});
