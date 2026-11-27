export type TaskStatus = "pendente" | "concluida";

export type Task = {
  id: string;
  titulo: string;
  descricao?: string;
  status: TaskStatus;
  dataCriacao: Date;
};

export type TaskOrder = "data" | "titulo";

export type TaskFilters = {
  search?: string;
  status?: TaskStatus;
  ordem?: TaskOrder;
};

type Store = { tasks: Map<string, Task> };

const globalForDb = globalThis as unknown as { __taskStore?: Store };

const store: Store =
  globalForDb.__taskStore ?? (globalForDb.__taskStore = { tasks: new Map() });

function seed() {
  const now = Date.now();
  for (let i = 1; i <= 30; i++) {
    const id = crypto.randomUUID();
    store.tasks.set(id, {
      id,
      titulo: `Tarefa de exemplo ${i}`,
      descricao: i % 3 === 0 ? `Descrição da tarefa ${i}` : undefined,
      status: i % 4 === 0 ? "concluida" : "pendente",
      dataCriacao: new Date(now - i * 60_000),
    });
  }
}

if (store.tasks.size === 0) seed();

function applyFilters(tasks: Task[], filters: TaskFilters): Task[] {
  const term = filters.search?.trim().toLowerCase();

  return tasks.filter((task) => {
    if (filters.status && task.status !== filters.status) return false;
    if (term && !task.titulo.toLowerCase().includes(term)) return false;
    return true;
  });
}

function compare(a: Task, b: Task, ordem: TaskOrder): number {
  if (ordem === "titulo") {
    return a.titulo.localeCompare(b.titulo, "pt-BR", { sensitivity: "base" });
  }
  return b.dataCriacao.getTime() - a.dataCriacao.getTime();
}

export const db = {
  list(filters: TaskFilters = {}): Task[] {
    const ordem = filters.ordem ?? "data";
    const all = [...store.tasks.values()];
    const filtered = applyFilters(all, filters);
    return filtered.sort((a, b) => compare(a, b, ordem));
  },

  findById(id: string): Task | undefined {
    return store.tasks.get(id);
  },

  create(input: { titulo: string; descricao?: string; status?: TaskStatus }): Task {
    const task: Task = {
      id: crypto.randomUUID(),
      titulo: input.titulo,
      descricao: input.descricao,
      status: input.status ?? "pendente",
      dataCriacao: new Date(),
    };
    store.tasks.set(task.id, task);
    return task;
  },

  update(
    id: string,
    input: { titulo?: string; descricao?: string; status?: TaskStatus },
  ): Task {
    const existing = store.tasks.get(id);
    if (!existing) {
      throw new Error("TASK_NOT_FOUND");
    }
    const updated: Task = {
      ...existing,
      ...(input.titulo !== undefined && { titulo: input.titulo }),
      ...(input.descricao !== undefined && { descricao: input.descricao }),
      ...(input.status !== undefined && { status: input.status }),
    };
    store.tasks.set(id, updated);
    return updated;
  },

  delete(id: string): void {
    if (!store.tasks.delete(id)) {
      throw new Error("TASK_NOT_FOUND");
    }
  },
};

export function __resetDb() {
  store.tasks.clear();
  seed();
}
