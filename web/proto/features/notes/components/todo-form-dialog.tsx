"use client";

import { useState } from "react";
import { useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { toastError } from "@/proto/features/system/rate-limit";
import { Button } from "@/components/ui/button";
import { draftKey, useDraftForm } from "@/proto/features/system/form-drafts";
import { DraftNotice } from "@/proto/features/system/components/draft-notice";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { applyFieldErrors, isApiError } from "@/lib/api/problem";
import { useMe } from "@/proto/features/users/api";
import { useCreateTodo, useUpdateTodo, type Todo } from "../api";
import { isReminderActive } from "../reminders";
import {
  linkChanged,
  NO_LINK,
  remindAtOf,
  TODO_FIELD_MAP,
  TODO_TEXT_MAX,
  todoFormDefaults,
  todoFormSchema,
  toTodoInput,
  type NoteLink,
  type TodoFormValues
} from "../schemas";
import { LinkFields } from "./link-fields";
import { RemindAtField } from "./remind-at-field";
import { ReminderDue } from "./reminder-due";

/** The browser's time zone, until the user's has loaded. */
const BROWSER_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** True when the instant has passed. */
function isPast(iso: string): boolean {
  return Date.parse(iso) <= Date.now();
}

/** True when two reminders (ISO or null) fall in the same minute: the form keeps minutes only. */
function sameReminder(a: string | null, b: string | null): boolean {
  if (a === null || b === null) return a === b;
  return (
    Math.floor(Date.parse(a) / 60_000) === Math.floor(Date.parse(b) / 60_000)
  );
}

/**
 * New to-do (no `todo`; `preset` pre-fills the link) or Edit to-do. Mounts its form only while open. An active
 * reminder shows ReminderDue on top (its actions save at once and close the dialog).
 */
export function TodoFormDialog({
  open,
  onOpenChange,
  todo,
  preset = NO_LINK
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  todo?: Todo;
  preset?: NoteLink;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-md! sm:max-w-2xl!">
        {open ? (
          <TodoForm
            todo={todo}
            preset={preset}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function TodoForm({
  todo,
  preset,
  onDone
}: {
  todo?: Todo;
  preset: NoteLink;
  onDone: () => void;
}) {
  const create = useCreateTodo();
  const update = useUpdateTodo();
  const pending = create.isPending || update.isPending;
  const timeZone = useMe().data?.timeZone ?? BROWSER_TZ;
  // When the dialog opened: whether the reminder is active doesn't change while it's open.
  const [openedAt] = useState(() => Date.now());
  const [pickingDate, setPickingDate] = useState(false);
  const {
    form: {
      control,
      register,
      handleSubmit,
      setValue,
      setError,
      clearErrors,
      formState: { errors }
    },
    draft
  } = useDraftForm<TodoFormValues>(draftKey("todo", todo?.id), {
    resolver: zodResolver(todoFormSchema),
    defaultValues: todoFormDefaults(todo, preset, timeZone)
  });
  const [project, task, remind] = useWatch({
    control,
    name: ["project", "task", "remind"]
  });
  // A restored draft that relinked the item has already dropped the deleted names.
  const [keepDeleted, setKeepDeleted] = useState(
    () =>
      !draft.restored ||
      ((project?.id ?? null) === (todo?.project?.id ?? null) &&
        (task?.id ?? null) === (todo?.task?.id ?? null))
  );

  const onSubmit = handleSubmit(async (values) => {
    const remindAt = remindAtOf(values.remind, timeZone);
    const remindChanged = !sameReminder(remindAt, todo?.remindAt ?? null);
    if (remindChanged && remindAt !== null && isPast(remindAt)) {
      setError("remind", { message: "Pick a time in the future." });
      return;
    }
    const input = toTodoInput(
      values,
      linkChanged(todo, values, !keepDeleted),
      !todo || remindChanged ? remindAt : undefined
    );
    try {
      if (todo) await update.mutateAsync({ id: todo.id, input });
      else await create.mutateAsync(input);
      draft.clear();
      toast.success(todo ? "To-do saved" : "To-do added");
      onDone();
    } catch (error) {
      if (applyFieldErrors(error, setError, TODO_FIELD_MAP)) return;
      if (isApiError(error, 404)) {
        setError("task", { message: "This item no longer exists." });
        return;
      }
      toastError(error, "Couldn't save the to-do.");
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{todo ? "Edit to-do" : "New to-do"}</DialogTitle>
        <DialogDescription className="sr-only">
          {todo ? "Change this to-do." : "Add something to do."}
        </DialogDescription>
      </DialogHeader>
      <DraftNotice draft={draft} />
      {todo && isReminderActive(todo, openedAt) ? (
        <ReminderDue
          todo={todo}
          timeZone={timeZone}
          onSaved={() => {
            draft.clear();
            onDone();
          }}
          onPickDate={() => setPickingDate(true)}
        />
      ) : null}
      <FieldGroup>
        <Field data-invalid={!!errors.text}>
          <FieldLabel htmlFor="todo-text">To-do</FieldLabel>
          <Textarea
            id="todo-text"
            rows={2}
            autoFocus
            maxLength={TODO_TEXT_MAX}
            placeholder="What needs doing?"
            {...register("text")}
            onKeyDown={(e) => {
              // Enter saves, Shift+Enter is a new line (the text stays short).
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void onSubmit();
              }
            }}
            aria-invalid={!!errors.text || undefined}
          />
          <FieldError errors={[errors.text]} />
        </Field>
        <RemindAtField
          idPrefix="todo"
          value={remind}
          timeZone={timeZone}
          onChange={(next) => {
            setValue("remind", next, { shouldDirty: true });
            clearErrors("remind");
          }}
          error={errors.remind}
          calendarOpen={pickingDate}
          onCalendarOpenChange={setPickingDate}
        />
        <LinkFields
          idPrefix="todo"
          value={{ project, task }}
          deleted={{
            project:
              keepDeleted && todo?.project && !todo.project.id
                ? todo.project.title
                : null,
            task:
              keepDeleted && todo?.task && !todo.task.id
                ? todo.task.title
                : null
          }}
          onChange={(next) => {
            setKeepDeleted(false);
            setValue("project", next.project);
            setValue("task", next.task);
          }}
          error={errors.task}
        />
      </FieldGroup>
      <DialogFooter className="rounded-b-md">
        <DialogClose
          render={
            <Button
              variant="outline"
              type="button"
              className="cursor-pointer"
              onClick={draft.clear}
            />
          }
        >
          Cancel
        </DialogClose>
        <Button type="submit" disabled={pending} className="cursor-pointer">
          {pending ? "Saving…" : todo ? "Save" : "Add"}
        </Button>
      </DialogFooter>
    </form>
  );
}
