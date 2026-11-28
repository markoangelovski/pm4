"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { BellIcon, CalendarIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { formatWorkDate, today } from "@/lib/time";
import { formatClock } from "@/lib/time/clock";
import { cn } from "@/lib/utils";
import {
  DEFAULT_REMIND_MINUTE,
  reminderParts,
  SNOOZE_CHOICES
} from "../reminders";
import type { RemindAtValue } from "../schemas";

/** Every 15 minutes of the day. */
const QUARTERS = Array.from({ length: 96 }, (_, i) => i * 15);

/**
 * "Remind me on" (optional): a date in a popover (no past days), a 15-minute time select (an off-step saved time is
 * listed too), a clear button, and quick picks under it. Picking only a date sets 09:00.
 */
export function RemindAtField({
  idPrefix,
  value,
  onChange,
  timeZone,
  error,
  calendarOpen,
  onCalendarOpenChange
}: {
  idPrefix: string;
  value: RemindAtValue;
  onChange: (next: RemindAtValue) => void;
  timeZone: string;
  error?: { message?: string };
  /** The date popover, when the parent opens it (Snooze → Pick a date…). */
  calendarOpen?: boolean;
  onCalendarOpenChange?: (open: boolean) => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = calendarOpen ?? ownOpen;
  const setOpen = onCalendarOpenChange ?? setOwnOpen;
  const selected = value.date ? parseISO(value.date) : undefined;
  const minutes =
    value.minute !== null && !QUARTERS.includes(value.minute)
      ? [...QUARTERS, value.minute].sort((a, b) => a - b)
      : QUARTERS;
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={`${idPrefix}-remind-date`}>
        Remind me on{" "}
        <span className="font-normal text-muted-foreground">(optional)</span>
      </FieldLabel>
      <div className="flex items-center gap-2">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            render={
              <Button
                id={`${idPrefix}-remind-date`}
                type="button"
                variant="outline"
                aria-invalid={!!error || undefined}
                className={cn(
                  "min-w-0 flex-1 cursor-pointer justify-start rounded-md! font-normal",
                  !value.date && "text-muted-foreground"
                )}
              />
            }
          >
            <CalendarIcon data-icon="inline-start" />
            {value.date ? formatWorkDate(value.date) : "No reminder"}
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-0">
            <Calendar
              mode="single"
              selected={selected}
              defaultMonth={selected}
              disabled={{ before: parseISO(today(timeZone)) }}
              onSelect={(day) => {
                if (!day) return;
                // The local calendar day, never toISOString().
                onChange({
                  date: format(day, "yyyy-MM-dd"),
                  minute: value.minute ?? DEFAULT_REMIND_MINUTE
                });
                setOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
        {/* No `items`: the label comes from the value, as the list changes (an off-step time leaves it once another is picked). */}
        <Select
          value={value.minute}
          disabled={!value.date}
          onValueChange={(m) => {
            // Base UI reports null when the selected option leaves the list (an off-step time, once another is
            // picked); clearing is the × button's job, so a null keeps the time.
            if (m === null) return;
            onChange({ date: value.date, minute: m as number });
          }}
        >
          <SelectTrigger
            aria-label="Reminder time"
            aria-invalid={!!error || undefined}
            className="w-28 cursor-pointer rounded-md!"
          >
            <SelectValue>
              {(minute: number | null) =>
                minute === null ? (
                  <span className="text-muted-foreground">HH:mm</span>
                ) : (
                  formatClock(minute)
                )
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="max-h-64" alignItemWithTrigger={false}>
            {minutes.map((m) => (
              <SelectItem key={m} value={m} className="cursor-pointer">
                {formatClock(m)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {value.date ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Remove reminder"
            title="Remove reminder"
            onClick={() => onChange({ date: null, minute: null })}
            className="cursor-pointer"
          >
            <XIcon />
          </Button>
        ) : null}
      </div>
      <div
        role="group"
        aria-label="Quick reminder times"
        className="flex flex-wrap items-center gap-1.5"
      >
        <span className="text-xs text-muted-foreground">Quick:</span>
        {SNOOZE_CHOICES.map((o) => (
          <Button
            key={o.label}
            type="button"
            size="xs"
            variant="outline"
            onClick={() =>
              onChange(reminderParts(o.at(Date.now(), timeZone), timeZone))
            }
            className="cursor-pointer rounded-md!"
          >
            <BellIcon />
            {o.label}
          </Button>
        ))}
      </div>
      <FieldError errors={[error]} />
    </Field>
  );
}
