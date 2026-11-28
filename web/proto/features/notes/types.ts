// The notes and to-dos API types (M8, req-notes): aliases of the generated OpenAPI schema
// (`npm run api:types`), named as the prototype and the screens use them.
import type { components, paths } from "@/lib/api/schema";
import type { ProposedPaths } from "./proposed-types";

type S = components["schemas"];

/** A link to a project or task. `id` is null once it's deleted: the name stays (like a time log's). */
export type NoteRefDto = S["RefDto"];
export type NoteDto = S["NoteResponseDto"];
export type NoteListDto = S["NoteListResponseDto"];
/** Create and update. On update, absent `projectId`/`taskId` keep the link (or the deleted names). */
export type NoteInputDto = S["NoteInputDto"];
/** Create (text required) and update (any subset). `done` sets or clears `doneAt`. With the reminder fields: proposed-types.ts. */
export type { TodoDto, TodoInputDto, TodoListDto } from "./proposed-types";

/** The Notes tab's sorts; `title:asc` is the default. */
export const NOTE_SORTS = [
  "title:asc",
  "updatedAt:desc",
  "updatedAt:asc",
  "createdAt:desc",
  "createdAt:asc"
] as const;
export type NoteSort = (typeof NOTE_SORTS)[number];

/**
 * The To-dos tab's sorts. `parent:asc` (the default) is the page's own: the groups A–Z by name, General among them,
 * oldest to-do first in a group (GET /todos with `createdAt:asc`). The date sorts keep General first.
 */
export const TODO_SORTS = [
  "parent:asc",
  "updatedAt:desc",
  "updatedAt:asc",
  "createdAt:desc",
  "createdAt:asc"
] as const;
export type TodoSort = (typeof TODO_SORTS)[number];

/** GET /notes: filter, search, sort, date range and paging. */
export type NoteListQuery = NonNullable<
  paths["/api/v1/notes"]["get"]["parameters"]["query"]
>;
/** GET /todos: the notes query without paging. */
export type TodoListQuery = NonNullable<
  ProposedPaths["/api/v1/todos"]["get"]["parameters"]["query"]
>;
/** List filter: a project's items (its tasks' included), one task's, or (`unlinked`) those with no project. Absent = everything. */
export type NoteFilterQuery = Pick<
  NoteListQuery,
  "projectId" | "taskId" | "unlinked"
>;
