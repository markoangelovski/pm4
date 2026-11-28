// Typed stub (feat-note-todo-reminders): T-0187 replaces it with the prototype's twin.
import type { Todo } from "./api";

export const REMIND_AGAIN_MS = 24 * 60 * 60 * 1000;

export const DEFAULT_REMIND_MINUTE = 9 * 60;

export function isReminderActive(
  todo: Pick<Todo, "doneAt" | "remindAt">,
  now: number
): boolean {
  void todo;
  void now;
  throw new Error("not implemented (feat-note-todo-reminders)");
}

export function nextNotificationAt(
  todo: Pick<Todo, "doneAt" | "remindAt" | "remindedAt">
): number | null {
  void todo;
  throw new Error("not implemented (feat-note-todo-reminders)");
}

export function shouldNotify(
  todo: Pick<Todo, "doneAt" | "remindAt" | "remindedAt">,
  now: number
): boolean {
  void todo;
  void now;
  throw new Error("not implemented (feat-note-todo-reminders)");
}

export interface ReminderParts {
  date: string;
  minute: number;
}

export function reminderParts(iso: string, tz: string): ReminderParts {
  void iso;
  void tz;
  throw new Error("not implemented (feat-note-todo-reminders)");
}

export function reminderInstant(
  date: string,
  minute: number,
  tz: string
): string {
  void date;
  void minute;
  void tz;
  throw new Error("not implemented (feat-note-todo-reminders)");
}

export function formatReminder(iso: string, tz: string): string {
  void iso;
  void tz;
  throw new Error("not implemented (feat-note-todo-reminders)");
}

export interface SnoozeChoice {
  label: string;
  /** ISO 8601 UTC. */
  at: (now: number, tz: string) => string;
}

export const SNOOZE_CHOICES: readonly SnoozeChoice[] = [];
