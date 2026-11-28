"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  closeDesktopNotification,
  onDesktopNotificationClick,
  showDesktopNotification
} from "@/proto/features/system/desktop-notifications";
import { useTodoReminders, useUpdateTodo, type Todo } from "./api";
import { isReminderActive, shouldNotify } from "./reminders";

/** A to-do reminder's notification tag: one notification per to-do. */
const TAG_PREFIX = "pm4-todo-reminder:";
export const todoReminderTag = (id: string) => `${TAG_PREFIX}${id}`;

/** How often the reminders are checked against the clock. */
const TICK_MS = 15_000;

/** The current time, re-read every 15 s while `enabled`. */
function useNow(enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    // Deferred (not synchronous) so the lint rule react-hooks/set-state-in-effect stays quiet.
    const t = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => {
      clearTimeout(t);
      clearInterval(id);
    };
  }, [enabled]);
  return now;
}

/** True while the user is looking at this page. */
function isPageInFocus(): boolean {
  return document.visibilityState === "visible" && document.hasFocus();
}

/**
 * The to-do reminders for the header bell: returns the active ones (time come, to-do open), oldest reminder first.
 * When one should notify (it just became active, or 24 h passed since its last notification), it alerts once: a toast
 * with **Open** while the user is looking at PM4, otherwise a desktop notification (when they're on); then it records
 * the notification (`reminded`), so other tabs and devices don't repeat it. A click on the notification or the toast
 * calls `onOpen` with the to-do's id. A handled reminder's notification closes.
 */
export function useTodoReminderAlerts(
  enabled: boolean,
  onOpen: (todoId: string) => void
): Todo[] {
  const reminders = useTodoReminders(enabled);
  const now = useNow(enabled);
  const update = useUpdateTodo();
  const active = (reminders.data ?? [])
    .filter((t) => isReminderActive(t, now))
    .sort((a, b) => (a.remindAt ?? "").localeCompare(b.remindAt ?? ""));
  const due = active.filter((t) => shouldNotify(t, now));
  const dueKey = due
    .map((t) => `${t.id}|${t.remindAt}|${t.remindedAt}`)
    .join(",");
  const activeKey = active.map((t) => t.id).join(",");

  // The latest values for the effects, which run only when the keys change.
  const latest = useRef({ due, onOpen, update });
  useEffect(() => {
    latest.current = { due, onOpen, update };
  });

  const alerted = useRef(new Set<string>());
  useEffect(() => {
    const { due: todos, onOpen: open, update: mark } = latest.current;
    for (const todo of todos) {
      const key = `${todo.id}|${todo.remindAt}|${todo.remindedAt}`;
      if (alerted.current.has(key)) continue;
      alerted.current.add(key);
      if (isPageInFocus()) {
        toast(todo.text, {
          description: "To-do reminder",
          duration: 10_000,
          action: { label: "Open", onClick: () => open(todo.id) }
        });
      } else {
        void showDesktopNotification({
          title: "To-do reminder",
          body: todo.text,
          tag: todoReminderTag(todo.id),
          key,
          onlyWhenAway: true
        });
      }
      mark.mutate({ id: todo.id, input: { reminded: true } });
    }
  }, [dueKey]);

  // A reminder that is no longer active (done, moved, removed) closes its notification.
  const shown = useRef<string[]>([]);
  useEffect(() => {
    const ids = activeKey ? activeKey.split(",") : [];
    for (const id of shown.current)
      if (!ids.includes(id)) void closeDesktopNotification(todoReminderTag(id));
    shown.current = ids;
  }, [activeKey]);

  useEffect(
    () =>
      onDesktopNotificationClick((tag) => {
        if (tag.startsWith(TAG_PREFIX))
          latest.current.onOpen(tag.slice(TAG_PREFIX.length));
      }),
    []
  );

  return active;
}
