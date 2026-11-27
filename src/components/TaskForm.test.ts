import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TaskForm } from "./TaskForm";
 
const createMutate = vi.fn();
const updateMutate = vi.fn();
const invalidate = vi.fn();
 
let createState = { isPending: false };
let updateState = { isPending: false };
let createOnError: ((err: any) => void) | undefined;
let createOnSuccess: (() => void) | undefined;
let updateOnError: ((err: any) => void) | undefined;
 
vi.mock("@/trpc/react", () => ({
  trpc: {
    useUtils: () => ({
      task: { list: { invalidate }, counts: { invalidate } },
    }),
    task: {
      create: {
        useMutation: (opts: any) => {
          createOnError = opts.onError;
          createOnSuccess = opts.onSuccess;
          return { mutate: createMutate, isPending: createState.isPending };
        },
      },
      update: {
        useMutation: (opts: any) => {
          updateOnError = opts.onError;
          return { mutate: updateMutate, isPending: updateState.isPending };
        },
      },
    },
  },
}));
 
describe("TaskForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createState = { isPending: false };
    updateState = { isPending: false };
  });
 
  describe("modo criação", () => {
    it("renderiza os campos vazios", () => {
      render(<TaskForm mode="create" />);
      expect(screen.getByLabelText(/título/i)).toHaveValue("");
      expect(screen.getByLabelText(/descrição/i)).toHaveValue("");
      expect(
        screen.getByRole("button", { name: /criar tarefa/i }),
      ).toBeInTheDocument();
    });
 
    it("bloqueia envio com título vazio e mostra erro", async () => {
      const user = userEvent.setup();
      render(<TaskForm mode="create" />);
 
      await user.click(screen.getByRole("button", { name: /criar tarefa/i }));
 
      expect(screen.getByText(/o título é obrigatório/i)).toBeInTheDocument();
      expect(createMutate).not.toHaveBeenCalled();
    });
 
    it("bloqueia envio com título só de espaços", async () => {
      const user = userEvent.setup();
      render(<TaskForm mode="create" />);
 
      await user.type(screen.getByLabelText(/título/i), "   ");
      await user.click(screen.getByRole("button", { name: /criar tarefa/i }));
 
      expect(screen.getByText(/o título é obrigatório/i)).toBeInTheDocument();
      expect(createMutate).not.toHaveBeenCalled();
    });
 
    it("envia com trim no título e descrição vazia como undefined", async () => {
      const user = userEvent.setup();
      render(<TaskForm mode="create" />);
 
      await user.type(screen.getByLabelText(/título/i), "  Comprar café  ");
      await user.click(screen.getByRole("button", { name: /criar tarefa/i }));
 
      expect(createMutate).toHaveBeenCalledWith({
        titulo: "Comprar café",
        descricao: undefined,
      });
    });
 
    it("inclui descrição quando preenchida", async () => {
      const user = userEvent.setup();
      render(<TaskForm mode="create" />);
 
      await user.type(screen.getByLabelText(/título/i), "Tarefa");
      await user.type(screen.getByLabelText(/descrição/i), "Detalhes");
      await user.click(screen.getByRole("button", { name: /criar tarefa/i }));
 
      expect(createMutate).toHaveBeenCalledWith({
        titulo: "Tarefa",
        descricao: "Detalhes",
      });
    });
 
    it("limpa o erro de campo ao reenviar com título válido", async () => {
      const user = userEvent.setup();
      render(<TaskForm mode="create" />);
 
      await user.click(screen.getByRole("button", { name: /criar tarefa/i }));
      expect(screen.getByText(/o título é obrigatório/i)).toBeInTheDocument();
 
      await user.type(screen.getByLabelText(/título/i), "Agora válido");
      await user.click(screen.getByRole("button", { name: /criar tarefa/i }));
 
      expect(
        screen.queryByText(/o título é obrigatório/i),
      ).not.toBeInTheDocument();
      expect(createMutate).toHaveBeenCalled();
    });
 
    it("mostra erro do backend vindo do Zod no campo título", async () => {
      const user = userEvent.setup();
      render(<TaskForm mode="create" />);
 
      await user.type(screen.getByLabelText(/título/i), "X");
      await user.click(screen.getByRole("button", { name: /criar tarefa/i }));
 
      createOnError?.({
        message: "Erro",
        data: { zodError: { fieldErrors: { titulo: ["Título muito longo."] } } },
      });
 
      await waitFor(() => {
        expect(screen.getByText("Título muito longo.")).toBeInTheDocument();
      });
    });
 
    it("mostra toast de erro quando o backend falha sem fieldErrors", async () => {
      const user = userEvent.setup();
      render(<TaskForm mode="create" />);
 
      await user.type(screen.getByLabelText(/título/i), "X");
      await user.click(screen.getByRole("button", { name: /criar tarefa/i }));
 
      createOnError?.({ message: "Falha de rede", data: null });
 
      await waitFor(() => {
        expect(screen.getByRole("status")).toHaveTextContent("Falha de rede");
      });
    });
 
    it("desabilita botões durante o envio", () => {
      createState = { isPending: true };
      render(<TaskForm mode="create" />);
 
      expect(screen.getByRole("button", { name: /salvando/i })).toBeDisabled();
      expect(screen.getByRole("button", { name: /cancelar/i })).toBeDisabled();
    });
  });
 
  describe("modo edição", () => {
    it("pré-preenche com os valores iniciais", () => {
      render(
        <TaskForm
          mode="edit"
          taskId="abc"
          initialValues={{ titulo: "Existente", descricao: "Desc" }}
        />,
      );
 
      expect(screen.getByLabelText(/título/i)).toHaveValue("Existente");
      expect(screen.getByLabelText(/descrição/i)).toHaveValue("Desc");
      expect(
        screen.getByRole("button", { name: /salvar alterações/i }),
      ).toBeInTheDocument();
    });
 
    it("envia update com o id correto", async () => {
      const user = userEvent.setup();
      render(
        <TaskForm mode="edit" taskId="abc" initialValues={{ titulo: "Antes" }} />,
      );
 
      await user.clear(screen.getByLabelText(/título/i));
      await user.type(screen.getByLabelText(/título/i), "Depois");
      await user.click(
        screen.getByRole("button", { name: /salvar alterações/i }),
      );
 
      expect(updateMutate).toHaveBeenCalledWith({
        id: "abc",
        titulo: "Depois",
        descricao: undefined,
      });
    });
 
    it("valida título vazio também na edição", async () => {
      const user = userEvent.setup();
      render(
        <TaskForm mode="edit" taskId="abc" initialValues={{ titulo: "Antes" }} />,
      );
 
      await user.clear(screen.getByLabelText(/título/i));
      await user.click(
        screen.getByRole("button", { name: /salvar alterações/i }),
      );
 
      expect(screen.getByText(/o título é obrigatório/i)).toBeInTheDocument();
      expect(updateMutate).not.toHaveBeenCalled();
    });
  });
});
