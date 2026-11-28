"use client";

import { BellRing, Check, ChevronDown, Clock, X } from "lucide-react";
import { toast } from "sonner";
import { toastError } from "@/proto/features/system/rate-limit";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { useUpdateTodo, type Todo } from "../api";
import { formatReminder, SNOOZE_CHOICES } from "../reminders";

/**
 * At the top of Edit to-do while its reminder is active: when it was due, and one-click **Mark done**, **Snooze ▾**
 * (in 1 hour, tomorrow at 09:00, next Monday at 09:00, each saved at once; **Pick a date…** opens the reminder's
 * date in the form instead) and **Remove reminder**. Each saved action closes the dialog.
 */
export function ReminderDue({
  todo,
  timeZone,
  onSaved,
  onPickDate
}: {
  todo: Todo;
  timeZone: string;
  onSaved: () => void;
  onPickDate: () => void;
}) {
  const update = useUpdateTodo();
  const save = (
    input: Parameters<typeof update.mutate>[0]["input"],
    done: string
  ) =>
    update.mutate(
      { id: todo.id, input },
      {
        onSuccess: () => {
          toast.success(done);
          onSaved();
        },
        onError: (error) => toastError(error, "Couldn't save the to-do.")
      }
    );
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 dark:bg-destructive/10"
    >
      <p className="flex min-w-0 flex-1 items-center gap-2 text-sm">
        <BellRing className="size-4 shrink-0 text-destructive" />
        <span>
          Reminder:{" "}
          <span className="font-medium">
            {todo.remindAt ? formatReminder(todo.remindAt, timeZone) : null}
          </span>
        </span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={update.isPending}
          className="cursor-pointer rounded-md!"
          onClick={() => save({ done: true }, "To-do done")}
        >
          <Check data-icon="inline-start" />
          Mark done
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={update.isPending}
                className="cursor-pointer rounded-md!"
              />
            }
          >
            <Clock data-icon="inline-start" />
            Snooze
            <ChevronDown data-icon="inline-end" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {SNOOZE_CHOICES.map((o) => (
              <DropdownMenuItem
                key={o.label}
                className="cursor-pointer"
                onClick={() => {
                  const at = o.at(Date.now(), timeZone);
                  save(
                    { remindAt: at },
                    `Reminder moved to ${formatReminder(at, timeZone)}`
                  );
                }}
              >
                {o.label}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="cursor-pointer" onClick={onPickDate}>
              Pick a date…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={update.isPending}
          className="cursor-pointer rounded-md!"
          onClick={() => save({ remindAt: null }, "Reminder removed")}
        >
          <X data-icon="inline-start" />
          Remove reminder
        </Button>
      </div>
    </div>
  );
}
