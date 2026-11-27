import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TaskList } from "./TaskList";
 
let currentParams = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useSearchParams: () => currentParams,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
 
const deleteMutate = vi.fn();
const updateMutate = vi.fn();
const invalidateList = vi.fn();
const invalidateCounts = vi.fn();
 
let deleteOnSuccess: (() => void) | undefined;
let deleteOnError: ((err: any) => void) | undefined;
let updateOnSuccess: (() => void) | undefined;
 
const listQuery = {
  data: undefined as any,
  isLoading: false,
  hasNextPage: false,
  isFetchingNextPage: false,
  fetchNextPage: vi.fn(),
};
 
vi.mock("@/trpc/react", () => ({
  trpc: {
    useUtils: () => ({
      task: {
        list: { invalidate: invalidateList },
        counts: { invalidate: invalidateCounts },
      },
    }),
    task: {
      list: { useInfiniteQuery: () => listQuery },
      counts: {
        useQuery: () => ({ data: { total: 30, pendentes: 22, concluidas: 8 } }),
      },
      delete: {
        useMutation: (opts: any) => {
          deleteOnSuccess = opts.onSuccess;
          deleteOnError = opts.onError;
          return { mutate: deleteMutate, isPending: false };
        },
      },
      update: {
        useMutation: (opts: any) => {
          updateOnSuccess = opts.onSuccess;
          return { mutate: updateMutate, isPending: false };
        },
      },
    },
  },
}));
 
const makeTask = (overrides: Partial<any> = {}) => ({
  id: crypto.randomUUID(),
  titulo: "Tarefa",
  descricao: undefined,
  status: "pendente",
  dataCriacao: new Date("2026-01-01T10:00:00Z"),
  ...overrides,
});
 
const initialData = {
  items: [
    makeTask({
      id: "11111111-1111-4111-8111-111111111111",
      titulo: "Primeira",
    }),
    makeTask({
      id: "22222222-2222-4222-8222-222222222222",
      titulo: "Segunda",
      descricao: "Com descrição",
      status: "concluida",
    }),
  ],
  nextCursor: undefined,
  total: 2,
};
 
const initialCounts = { total: 30, pendentes: 22, concluidas: 8 };
const defaultFilters = { search: "", ordem: "data" as const };
 
function renderList(
  props: Partial<React.ComponentProps<typeof TaskList>> = {},
) {
  return render(
    <TaskList
      initialData={initialData}
      initialCounts={initialCounts}
      initialFilters={defaultFilters}
      {...props}
    />,
  );
}
 
describe("TaskList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentParams = new URLSearchParams();
    listQuery.data = { pages: [initialData] };
    listQuery.isLoading = false;
    listQuery.hasNextPage = false;
    listQuery.isFetchingNextPage = false;
  });
 
  describe("renderização", () => {
    it("lista as tarefas com título, descrição e status", () => {
      renderList();
 
      expect(screen.getByText("Primeira")).toBeInTheDocument();
      expect(screen.getByText("Segunda")).toBeInTheDocument();
      expect(screen.getByText("Com descrição")).toBeInTheDocument();
      expect(screen.getByText(/pendente/i)).toBeInTheDocument();
      expect(screen.getByText(/concluída/i)).toBeInTheDocument();
    });
 
    it("aplica riscado no título de tarefa concluída", () => {
      renderList();
      expect(screen.getByText("Segunda")).toHaveClass("done");
    });
 
    it("mostra o subtítulo com a ordenação ativa", () => {
      renderList();
      expect(screen.getByText(/mais recentes/i)).toBeInTheDocument();
    });
 
    it("mostra a busca no subtítulo quando ativa", () => {
      currentParams = new URLSearchParams("q=café");
      renderList();
      expect(screen.getByText(/busca: “café”/i)).toBeInTheDocument();
    });
 
    it("mostra 'Carregando...' durante o loading", () => {
      listQuery.data = undefined;
      listQuery.isLoading = true;
      renderList();
      expect(screen.getByText(/carregando\.\.\./i)).toBeInTheDocument();
    });
 
    it("mostra mensagem de lista vazia sem filtros", () => {
      listQuery.data = { pages: [{ items: [], total: 0 }] };
      renderList();
      expect(
        screen.getByText(/nenhuma tarefa cadastrada/i),
      ).toBeInTheDocument();
    });
 
    it("mostra mensagem específica de busca sem resultado", () => {
      currentParams = new URLSearchParams("q=zzz");
      listQuery.data = { pages: [{ items: [], total: 0 }] };
      renderList();
      expect(
        screen.getByText(/nenhuma tarefa encontrada com esses filtros/i),
      ).toBeInTheDocument();
    });
 
    it("mostra 'Fim da lista' quando não há mais páginas", () => {
      renderList();
      expect(screen.getByText(/fim da lista/i)).toBeInTheDocument();
    });
 
    it("mostra 'Carregando mais...' ao buscar próxima página", () => {
      listQuery.hasNextPage = true;
      listQuery.isFetchingNextPage = true;
      renderList();
      expect(screen.getByText(/carregando mais\.\.\./i)).toBeInTheDocument();
    });
  });
 
  describe("exclusão", () => {
    it("pede confirmação antes de excluir", async () => {
      const user = userEvent.setup();
      vi.spyOn(window, "confirm").mockReturnValue(true);
      renderList();
 
      await user.click(screen.getAllByRole("button", { name: /excluir/i })[0]);
 
      expect(window.confirm).toHaveBeenCalledWith('Excluir "Primeira"?');
      expect(deleteMutate).toHaveBeenCalledWith({
        id: "11111111-1111-4111-8111-111111111111",
      });
    });
 
    it("não exclui quando o usuário cancela", async () => {
      const user = userEvent.setup();
      vi.spyOn(window, "confirm").mockReturnValue(false);
      renderList();
 
      await user.click(screen.getAllByRole("button", { name: /excluir/i })[0]);
 
      expect(deleteMutate).not.toHaveBeenCalled();
    });
 
    it("mostra toast de sucesso e invalida caches", async () => {
      renderList();
      deleteOnSuccess?.();
 
      await waitFor(() => {
        expect(screen.getByRole("status")).toHaveTextContent(
          /excluída com sucesso/i,
        );
      });
      expect(invalidateList).toHaveBeenCalled();
      expect(invalidateCounts).toHaveBeenCalled();
    });
 
    it("mostra toast de erro quando a exclusão falha", async () => {
      renderList();
      deleteOnError?.({ message: "Tarefa não encontrada." });
 
      await waitFor(() => {
        expect(screen.getByRole("status")).toHaveTextContent(
          /tarefa não encontrada/i,
        );
      });
    });
  });
 
  describe("toggle de status", () => {
    it("conclui uma tarefa pendente", async () => {
      const user = userEvent.setup();
      renderList();
 
      await user.click(
        screen.getAllByRole("button", { name: /^concluir$/i })[0],
      );
 
      expect(updateMutate).toHaveBeenCalledWith({
        id: "11111111-1111-4111-8111-111111111111",
        status: "concluida",
      });
    });
 
    it("reabre uma tarefa concluída", async () => {
      const user = userEvent.setup();
      renderList();
 
      await user.click(screen.getByRole("button", { name: /reabrir/i }));
 
      expect(updateMutate).toHaveBeenCalledWith({
        id: "22222222-2222-4222-8222-222222222222",
        status: "pendente",
      });
    });
 
    it("mostra toast ao atualizar status", async () => {
      renderList();
      updateOnSuccess?.();
 
      await waitFor(() => {
        expect(screen.getByRole("status")).toHaveTextContent(
          /status atualizado/i,
        );
      });
    });
  });
 
  describe("infinite scroll", () => {
    it("chama fetchNextPage quando o sentinela fica visível", async () => {
      listQuery.hasNextPage = true;
 
      const observe = vi.fn();
      class MockObserver {
        constructor(private cb: IntersectionObserverCallback) {}
        observe = (el: Element) => {
          observe(el);
          this.cb(
            [{ isIntersecting: true } as IntersectionObserverEntry],
            this as any,
          );
        };
        disconnect = vi.fn();
        unobserve = vi.fn();
      }
      vi.stubGlobal("IntersectionObserver", MockObserver);
 
      renderList();
 
      await waitFor(() => {
        expect(listQuery.fetchNextPage).toHaveBeenCalled();
      });
 
      vi.unstubAllGlobals();
    });
 
    it("não busca próxima página quando não há mais", async () => {
      listQuery.hasNextPage = false;
      const observe = vi.fn();
      class MockObserver {
        constructor(private cb: IntersectionObserverCallback) {}
        observe = (el: Element) => {
          observe(el);
          this.cb(
            [{ isIntersecting: true } as IntersectionObserverEntry],
            this as any,
          );
        };
        disconnect = vi.fn();
        unobserve = vi.fn();
      }
      vi.stubGlobal("IntersectionObserver", MockObserver);
 
      renderList();
 
      await new Promise((r) => setTimeout(r, 50));
      expect(listQuery.fetchNextPage).not.toHaveBeenCalled();
 
      vi.unstubAllGlobals();
    });
  });
});
