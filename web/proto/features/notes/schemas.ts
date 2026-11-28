import { z } from "zod";
import type { ProjectRef, TaskRef } from "@/proto/features/time/types";
import type { Note, NoteInput, Todo, TodoInput } from "./api";
import { reminderInstant, reminderParts } from "./reminders";

/** Character limits (data model). */
export const NOTE_TITLE_MAX = 200;
export const NOTE_BODY_MAX = 10000;
export const TODO_TEXT_MAX = 500;

/** A new item's link, pre-filled from the page it's created on. */
export interface NoteLink {
  project: ProjectRef | null;
  task: TaskRef | null;
}
export const NO_LINK: NoteLink = { project: null, task: null };

const link = {
  project: z.custom<ProjectRef | null>(),
  task: z.custom<TaskRef | null>()
};

/** The link of a saved item, as picker values (a deleted one is none: its name shows separately). */
function linkOf(item: Pick<Note, "project" | "task">): NoteLink {
  const project = item.project?.id
    ? { id: item.project.id, title: item.project.title }
    : null;
  return {
    project,
    task:
      item.task?.id && project
        ? { id: item.task.id, title: item.task.title, project }
        : null
  };
}

const linkInput = (values: NoteLink) =>
  values.task
    ? { taskId: values.task.id }
    : { projectId: values.project?.id ?? null, taskId: null };

export const noteFormSchema = z.object({
  title: z.string().trim().max(NOTE_TITLE_MAX),
  body: z
    .string()
    .trim()
    .min(1, "Write something in the note.")
    .max(NOTE_BODY_MAX, "Keep the note under 10,000 characters."),
  ...link
});
export type NoteFormValues = z.infer<typeof noteFormSchema>;

export function noteFormDefaults(
  note: Note | undefined,
  preset: NoteLink
): NoteFormValues {
  return note
    ? { title: note.title ?? "", body: note.body, ...linkOf(note) }
    : { title: "", body: "", ...preset };
}

/** Sends the link only on create or when it changed (an unchanged deleted link keeps its name). */
export function toNoteInput(
  values: NoteFormValues,
  linkChanged: boolean
): NoteInput {
  return {
    title: values.title.trim() || null,
    body: values.body.trim(),
    ...(linkChanged ? linkInput(values) : {})
  };
}

export const NOTE_FIELD_MAP = {
  title: "title",
  body: "body",
  projectId: "project",
  taskId: "task"
} as const;

/** The reminder as the form holds it: a date and a minute after midnight in the user's time zone, both or neither. */
export interface RemindAtValue {
  date: string | null;
  minute: number | null;
}
export const NO_REMINDER: RemindAtValue = { date: null, minute: null };

export const todoFormSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Describe the to-do.")
    .max(TODO_TEXT_MAX, "Keep the to-do under 500 characters."),
  remind: z.custom<RemindAtValue>(),
  ...link
});
export type TodoFormValues = z.infer<typeof todoFormSchema>;

/** `tz` reads a saved reminder as a date and time; without one (the inline form) the reminder isn't part of the form. */
export function todoFormDefaults(
  todo: Todo | undefined,
  preset: NoteLink,
  tz?: string
): TodoFormValues {
  const remind =
    todo?.remindAt && tz ? reminderParts(todo.remindAt, tz) : NO_REMINDER;
  return todo
    ? { text: todo.text, remind, ...linkOf(todo) }
    : { text: "", remind, ...preset };
}

/** The reminder's instant (ISO 8601 UTC), or null without one. */
export function remindAtOf(remind: RemindAtValue, tz: string): string | null {
  return remind.date !== null && remind.minute !== null
    ? reminderInstant(remind.date, remind.minute, tz)
    : null;
}

/** `remindAt` is sent only when given (create, or a changed reminder): undefined leaves the saved one. */
export function toTodoInput(
  values: TodoFormValues,
  linkChanged: boolean,
  remindAt?: string | null
): TodoInput {
  return {
    text: values.text.trim(),
    ...(remindAt !== undefined ? { remindAt } : {}),
    ...(linkChanged ? linkInput(values) : {})
  };
}

export const TODO_FIELD_MAP = {
  text: "text",
  remindAt: "remind",
  projectId: "project",
  taskId: "task"
} as const;

/** True when the picked link differs from the saved one (or a deleted name was dropped). */
export function linkChanged(
  item: Pick<Note, "project" | "task"> | undefined,
  values: NoteLink,
  droppedDeleted: boolean
): boolean {
  if (!item) return true;
  const hadDeleted = [item.project, item.task].some((r) => r && !r.id);
  return (
    (hadDeleted && droppedDeleted) ||
    (values.project?.id ?? null) !== (item.project?.id ?? null) ||
    (values.task?.id ?? null) !== (item.task?.id ?? null)
  );
}
