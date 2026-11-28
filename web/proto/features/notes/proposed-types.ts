// To-do reminders (feat-todo-reminders): the API shapes the prototype needs that `schema.d.ts` doesn't have yet.
// The build's API task adds them to the API; `npm run api:types` then replaces this file (types.ts aliases the schema again).
import type { components, operations, paths } from "@/lib/api/schema";

type S = components["schemas"];

/** A to-do with its reminder. */
export type TodoDto = S["TodoResponseDto"] & {
  /** ISO 8601 UTC; `null` = no reminder. */
  remindAt: string | null;
  /** ISO 8601 UTC: when a notification for this reminder last showed; `null` = not yet. Reset when `remindAt` changes. */
  remindedAt: string | null;
};
export type TodoListDto = { items: TodoDto[] };
/** Create and update. */
export type TodoInputDto = S["TodoInputDto"] & {
  /** Sets the reminder (and clears `remindedAt`); `null` removes it. Absent = unchanged. */
  remindAt?: string | null;
  /** `true`: a notification for the reminder just showed (sets `remindedAt` to now; not an edit, `updatedAt` stays). */
  reminded?: boolean;
};

type Json<T> = {
  headers: { [name: string]: unknown };
  content: { "application/json": T };
};
type Body<T> = { content: { "application/json": T } };

type ListOp = operations["TodosController_list"];
type CreateOp = operations["TodosController_create"];
type UpdateOp = operations["TodosController_update"];

type ListTodosOp = Omit<ListOp, "parameters" | "responses"> & {
  parameters: Omit<ListOp["parameters"], "query"> & {
    query?: NonNullable<ListOp["parameters"]["query"]> & {
      /** `true`: only open to-dos with a reminder (the bell's list). */
      hasReminder?: boolean;
    };
  };
  responses: Omit<ListOp["responses"], 200> & { 200: Json<TodoListDto> };
};
type CreateTodoOp = Omit<CreateOp, "requestBody" | "responses"> & {
  requestBody: Body<TodoInputDto>;
  responses: Omit<CreateOp["responses"], 201> & { 201: Json<TodoDto> };
};
type UpdateTodoOp = Omit<UpdateOp, "requestBody" | "responses"> & {
  requestBody: Body<TodoInputDto>;
  responses: Omit<UpdateOp["responses"], 200> & { 200: Json<TodoDto> };
};

/** The to-do routes with the reminder fields. */
export type TodoPaths = {
  "/api/v1/todos": Omit<paths["/api/v1/todos"], "get" | "post"> & {
    get: ListTodosOp;
    post: CreateTodoOp;
  };
  "/api/v1/todos/{id}": Omit<paths["/api/v1/todos/{id}"], "patch"> & {
    patch: UpdateTodoOp;
  };
};

/** The API as the prototype calls it: the generated paths with the to-do routes above. */
export type ProposedPaths = Omit<paths, keyof TodoPaths> & TodoPaths;
