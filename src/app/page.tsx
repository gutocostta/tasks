import { cookies } from "next/headers";
import { createCaller } from "@/server/caller";
import { TaskList } from "@/components/TaskList";
import {
  parseFilters,
  deserializeFilters,
  isDefaultView,
  type UrlFilters,
} from "@/lib/filters";

export const dynamic = "force-dynamic";

const COOKIE_NAME = "task-filters";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(COOKIE_NAME)?.value;

  const urlFilters = parseFilters(params);
  const filters: UrlFilters = isDefaultView(urlFilters)
    ? deserializeFilters(rawCookie)
    : urlFilters;

  const caller = createCaller();

  const [initialData, initialCounts] = await Promise.all([
    caller.task.list({
      limit: 10,
      search: filters.search || undefined,
      status: filters.status,
      ordem: filters.ordem,
    }),
    caller.task.counts({ search: filters.search || undefined }),
  ]);

  return (
    <TaskList
      initialData={initialData}
      initialCounts={initialCounts}
      initialFilters={filters}
    />
  );
}
