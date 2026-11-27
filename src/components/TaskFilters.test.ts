import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TaskFilters } from "./TaskFilters";
 
const replace = vi.fn();
let currentParams = new URLSearchParams();
 
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => currentParams,
}));
 
const counts = { total: 30, pendentes: 22, concluidas: 8 };
 
describe("TaskFilters", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentParams = new URLSearchParams();
    document.cookie = "task-filters=; max-age=0; path=/";
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
 
  afterEach(() => {
    vi.useRealTimers();
  });
 
  describe("contadores clicáveis", () => {
    it("renderiza os três contadores com os números", () => {
      render(<TaskFilters counts={counts} />);
 
      expect(screen.getByRole("button", { name: /todas 30/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /pendentes 22/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /concluídas 8/i })).toBeInTheDocument();
    });
 
    it("marca 'Todas' como ativo quando não há filtro de status", () => {
      render(<TaskFilters counts={counts} />);
      expect(screen.getByRole("button", { name: /todas/i })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });
 
    it("clicar em Pendentes aplica o filtro na URL", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<TaskFilters counts={counts} />);
 
      await user.click(screen.getByRole("button", { name: /pendentes/i }));
 
      expect(replace).toHaveBeenCalledWith("/?status=pendente", { scroll: false });
    });
 
    it("clicar no contador já ativo remove o filtro (toggle)", async () => {
      currentParams = new URLSearchParams("status=pendente");
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<TaskFilters counts={counts} />);
 
      await user.click(screen.getByRole("button", { name: /pendentes/i }));
 
      expect(replace).toHaveBeenCalledWith("/", { scroll: false });
    });
 
    it("clicar em Todas limpa o status", async () => {
      currentParams = new URLSearchParams("status=concluida");
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<TaskFilters counts={counts} />);
 
      await user.click(screen.getByRole("button", { name: /todas/i }));
 
      expect(replace).toHaveBeenCalledWith("/", { scroll: false });
    });
 
    it("preserva a busca ao trocar o status", async () => {
      currentParams = new URLSearchParams("q=café");
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<TaskFilters counts={counts} />);
 
      await user.click(screen.getByRole("button", { name: /concluídas/i }));
 
      expect(replace).toHaveBeenCalledWith("/?q=caf%C3%A9&status=concluida", {
        scroll: false,
      });
    });
  });
 
  describe("busca com debounce", () => {
    it("não navega a cada tecla", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<TaskFilters counts={counts} />);
 
      await user.type(screen.getByLabelText(/buscar tarefas/i), "abc");
 
      expect(replace).not.toHaveBeenCalled();
    });
 
    it("navega após 400ms de inatividade", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<TaskFilters counts={counts} />);
 
      await user.type(screen.getByLabelText(/buscar tarefas/i), "abc");
      await act(async () => {
        vi.advanceTimersByTime(400);
      });
 
      expect(replace).toHaveBeenCalledWith("/?q=abc", { scroll: false });
    });
 
    it("reinicia o timer a cada tecla", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<TaskFilters counts={counts} />);
 
      const input = screen.getByLabelText(/buscar tarefas/i);
      await user.type(input, "a");
      await act(async () => {
        vi.advanceTimersByTime(300);
      });
      await user.type(input, "b");
      await act(async () => {
        vi.advanceTimersByTime(300);
      });
 
      expect(replace).not.toHaveBeenCalled();
 
      await act(async () => {
        vi.advanceTimersByTime(150);
      });
      expect(replace).toHaveBeenCalledWith("/?q=ab", { scroll: false });
    });
 
    it("sincroniza o input quando a URL muda por fora", () => {
      const { rerender } = render(<TaskFilters counts={counts} />);
      expect(screen.getByLabelText(/buscar tarefas/i)).toHaveValue("");
 
      currentParams = new URLSearchParams("q=externo");
      rerender(<TaskFilters counts={counts} />);
 
      expect(screen.getByLabelText(/buscar tarefas/i)).toHaveValue("externo");
    });
  });
 
  describe("ordenação", () => {
    it("reflete a ordem atual da URL", () => {
      currentParams = new URLSearchParams("ordem=titulo");
      render(<TaskFilters counts={counts} />);
      expect(screen.getByLabelText(/ordenar tarefas/i)).toHaveValue("titulo");
    });
 
    it("navega ao trocar a ordenação", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<TaskFilters counts={counts} />);
 
      await user.selectOptions(screen.getByLabelText(/ordenar tarefas/i), "titulo");
 
      expect(replace).toHaveBeenCalledWith("/?ordem=titulo", { scroll: false });
    });
 
    it("omite ordem=data da URL (é o default)", async () => {
      currentParams = new URLSearchParams("ordem=titulo");
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<TaskFilters counts={counts} />);
 
      await user.selectOptions(screen.getByLabelText(/ordenar tarefas/i), "data");
 
      expect(replace).toHaveBeenCalledWith("/", { scroll: false });
    });
  });
 
  describe("limpar filtros", () => {
    it("não aparece sem filtros ativos", () => {
      render(<TaskFilters counts={counts} />);
      expect(
        screen.queryByRole("button", { name: /limpar filtros/i }),
      ).not.toBeInTheDocument();
    });
 
    it("aparece com busca ativa", () => {
      currentParams = new URLSearchParams("q=x");
      render(<TaskFilters counts={counts} />);
      expect(
        screen.getByRole("button", { name: /limpar filtros/i }),
      ).toBeInTheDocument();
    });
 
    it("aparece só com ordem não-padrão", () => {
      currentParams = new URLSearchParams("ordem=titulo");
      render(<TaskFilters counts={counts} />);
      expect(
        screen.getByRole("button", { name: /limpar filtros/i }),
      ).toBeInTheDocument();
    });
 
    it("limpa tudo e zera o input", async () => {
      currentParams = new URLSearchParams("q=abc&status=pendente&ordem=titulo");
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<TaskFilters counts={counts} />);
 
      await user.click(screen.getByRole("button", { name: /limpar filtros/i }));
 
      expect(replace).toHaveBeenCalledWith("/", { scroll: false });
      expect(screen.getByLabelText(/buscar tarefas/i)).toHaveValue("");
    });
  });
 
  describe("cookie", () => {
    it("grava o filtro no cookie ao navegar", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<TaskFilters counts={counts} />);
 
      await user.click(screen.getByRole("button", { name: /pendentes/i }));
 
      expect(document.cookie).toContain("task-filters=status%3Dpendente");
    });
 
    it("grava cookie vazio ao limpar", async () => {
      currentParams = new URLSearchParams("status=pendente");
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<TaskFilters counts={counts} />);
 
      await user.click(screen.getByRole("button", { name: /limpar filtros/i }));
 
      expect(document.cookie).toMatch(/task-filters=(;|$)/);
    });
  });
});
