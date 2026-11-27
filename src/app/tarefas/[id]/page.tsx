import { notFound } from "next/navigation";
import { createCaller } from "@/server/caller";
import { TaskForm } from "@/components/TaskForm";

export default async function EditTaskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const caller = createCaller();

  let task;
  try {
    task = await caller.task.byId({ id });
  } catch {
    notFound();
  }

  return (
    <TaskForm
      mode="edit"
      taskId={task.id}
      initialValues={{ titulo: task.titulo, descricao: task.descricao }}
    />
  );
}
