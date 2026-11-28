"use client";

// Typed stub (feat-note-todo-reminders): T-0187 replaces it with the prototype's twin.
import type { Todo } from "./api";

export const todoReminderTag = (id: string): string => {
  void id;
  throw new Error("not implemented (feat-note-todo-reminders)");
};

export function useTodoReminderAlerts(
  enabled: boolean,
  onOpen: (todoId: string) => void
): Todo[] {
  void enabled;
  void onOpen;
  throw new Error("not implemented (feat-note-todo-reminders)");
}
