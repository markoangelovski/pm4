import { TZDate } from "@date-fns/tz";
import { addDays, format, parseISO } from "date-fns";
import { today } from "@/lib/time";
import type { Todo } from "./api";

/**
 * To-do reminders (feat-todo-reminders). A to-do's reminder is *active* once its time has come while the to-do is
 * open: the bell lists it and its row shows it in red until it's done, moved or removed. It *notifies* when it becomes
 * active, and again every 24 h after the last notification while it stays active (an ignored reminder comes back).
 */
export const REMIND_AGAIN_MS = 24 * 60 * 60 * 1000;

/** The time a reminder gets when only its date is picked: 09:00. */
export const DEFAULT_REMIND_MINUTE = 9 * 60;

/** True when the to-do is open and its reminder time has come. */
export function isReminderActive(
  todo: Pick<Todo, "doneAt" | "remindAt">,
  now: number
): boolean {
  return (
    todo.doneAt === null &&
    todo.remindAt !== null &&
    Date.parse(todo.remindAt) <= now
  );
}

/** When the reminder (next) notifies: its time, or 24 h after the last notification. Null without one or when done. */
export function nextNotificationAt(
  todo: Pick<Todo, "doneAt" | "remindAt" | "remindedAt">
): number | null {
  if (todo.doneAt !== null || todo.remindAt === null) return null;
  const at = Date.parse(todo.remindAt);
  return todo.remindedAt === null
    ? at
    : Math.max(at, Date.parse(todo.remindedAt) + REMIND_AGAIN_MS);
}

/** True when the reminder should notify now. */
export function shouldNotify(
  todo: Pick<Todo, "doneAt" | "remindAt" | "remindedAt">,
  now: number
): boolean {
  const at = nextNotificationAt(todo);
  return at !== null && at <= now;
}

/** A reminder's date (`YYYY-MM-DD`) and minute after midnight, in `tz`. */
export interface ReminderParts {
  date: string;
  minute: number;
}

export function reminderParts(iso: string, tz: string): ReminderParts {
  const at = new TZDate(iso, tz);
  return {
    date: format(at, "yyyy-MM-dd"),
    minute: at.getHours() * 60 + at.getMinutes()
  };
}

/** The instant (ISO 8601 UTC) of a date and minute in `tz`. */
export function reminderInstant(
  date: string,
  minute: number,
  tz: string
): string {
  const [y, m, d] = date.split("-").map(Number);
  return new TZDate(
    y,
    m - 1,
    d,
    Math.floor(minute / 60),
    minute % 60,
    0,
    tz
  ).toISOString();
}

/** A calendar date `days` after `date` (calendar arithmetic, no time zone). */
function addCalendarDays(date: string, days: number): string {
  return format(addDays(parseISO(date), days), "yyyy-MM-dd");
}

/** "Today, 14:30", "Tomorrow, 09:00", "Yesterday, 18:00", "2 Dec, 09:00", or with the year when it isn't this year. */
export function formatReminder(iso: string, tz: string): string {
  const { date } = reminderParts(iso, tz);
  const at = new TZDate(iso, tz);
  const time = format(at, "HH:mm");
  const now = today(tz);
  if (date === now) return `Today, ${time}`;
  if (date === addCalendarDays(now, 1)) return `Tomorrow, ${time}`;
  if (date === addCalendarDays(now, -1)) return `Yesterday, ${time}`;
  return date.slice(0, 4) === now.slice(0, 4)
    ? `${format(at, "d MMM")}, ${time}`
    : `${format(at, "d MMM yyyy")}, ${time}`;
}

/** A quick reminder time: its label and the instant it means from `now` in `tz`. */
export interface SnoozeChoice {
  label: string;
  /** ISO 8601 UTC. */
  at: (now: number, tz: string) => string;
}

/** Days from `date` to the next Monday (a week on when it is a Monday). */
function daysToNextMonday(date: string): number {
  const weekday = parseISO(date).getDay(); // 0 = Sunday
  return (8 - weekday) % 7 || 7;
}

/** The quick reminder times: in 1 hour, tomorrow at 09:00, next Monday at 09:00. */
export const SNOOZE_CHOICES: readonly SnoozeChoice[] = [
  {
    label: "In 1 hour",
    at: (now) => new Date(now + 60 * 60_000).toISOString()
  },
  {
    label: "Tomorrow at 09:00",
    at: (_now, tz) =>
      reminderInstant(addCalendarDays(today(tz), 1), DEFAULT_REMIND_MINUTE, tz)
  },
  {
    label: "Next Monday at 09:00",
    at: (_now, tz) => {
      const date = today(tz);
      return reminderInstant(
        addCalendarDays(date, daysToNextMonday(date)),
        DEFAULT_REMIND_MINUTE,
        tz
      );
    }
  }
];
