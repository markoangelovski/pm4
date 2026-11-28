import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  formatReminder,
  isReminderActive,
  nextNotificationAt,
  reminderInstant,
  reminderParts,
  shouldNotify,
  SNOOZE_CHOICES
} from "./reminders";

const TZ = "Europe/Zagreb";
const HOUR = 60 * 60 * 1000;
const at = (iso: string) => Date.parse(iso);

describe("to-do reminders (feat-note-todo-reminders)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("AC-9 FR-NOTE-010: isReminderActive is true for an open to-do whose reminder time has passed, false for future, none or done", () => {
    const now = at("2026-11-28T12:00:00.000Z");
    expect(
      isReminderActive(
        { doneAt: null, remindAt: "2026-11-28T11:00:00.000Z" },
        now
      )
    ).toBe(true);
    expect(
      isReminderActive(
        { doneAt: null, remindAt: "2026-11-28T13:00:00.000Z" },
        now
      )
    ).toBe(false);
    expect(isReminderActive({ doneAt: null, remindAt: null }, now)).toBe(false);
    expect(
      isReminderActive(
        {
          doneAt: "2026-11-28T11:30:00.000Z",
          remindAt: "2026-11-28T11:00:00.000Z"
        },
        now
      )
    ).toBe(false);
  });

  it("AC-9 FR-NOTE-010: shouldNotify and nextNotificationAt: never alerted → at remindAt; alerted → 24 h after remindedAt, not before; done or none → null / false", () => {
    const remindAt = "2026-11-28T08:00:00.000Z";

    // Never alerted: at remindAt.
    const fresh = { doneAt: null, remindAt, remindedAt: null };
    expect(nextNotificationAt(fresh)).toBe(at(remindAt));
    expect(shouldNotify(fresh, at(remindAt) - 1)).toBe(false);
    expect(shouldNotify(fresh, at(remindAt))).toBe(true);
    expect(shouldNotify(fresh, at(remindAt) + HOUR)).toBe(true);

    // Alerted: 24 h after remindedAt.
    const remindedAt = "2026-11-28T09:00:00.000Z";
    const alerted = { doneAt: null, remindAt, remindedAt };
    expect(nextNotificationAt(alerted)).toBe(at(remindedAt) + 24 * HOUR);
    expect(shouldNotify(alerted, at(remindedAt) + 24 * HOUR - 1)).toBe(false);
    expect(shouldNotify(alerted, at(remindedAt) + 24 * HOUR)).toBe(true);

    // Done: nothing.
    const done = {
      doneAt: "2026-11-28T10:00:00.000Z",
      remindAt,
      remindedAt: null
    };
    expect(nextNotificationAt(done)).toBeNull();
    expect(shouldNotify(done, at(remindAt) + 48 * HOUR)).toBe(false);

    // No reminder: nothing.
    const none = { doneAt: null, remindAt: null, remindedAt: null };
    expect(nextNotificationAt(none)).toBeNull();
    expect(shouldNotify(none, at(remindAt) + 48 * HOUR)).toBe(false);
  });

  it("AC-10 FR-NOTE-010: reminderInstant gives the instant after the DST change and reminderParts round-trips it", () => {
    const iso = reminderInstant("2026-03-29", 540, TZ);
    // The instant, whatever its offset form (the API accepts Z or an offset).
    expect(Date.parse(iso)).toBe(Date.parse("2026-03-29T07:00:00.000Z"));
    expect(reminderParts(iso, TZ)).toEqual({ date: "2026-03-29", minute: 540 });
  });

  it("AC-10 FR-NOTE-010: formatReminder reads Today, Tomorrow, Yesterday, a date this year, and a date with the year", () => {
    // 2026-11-28 13:00 in Zagreb (UTC+1).
    vi.setSystemTime(new Date("2026-11-28T12:00:00.000Z"));
    expect(formatReminder("2026-11-28T13:30:00.000Z", TZ)).toBe("Today, 14:30");
    expect(formatReminder("2026-11-29T08:00:00.000Z", TZ)).toBe(
      "Tomorrow, 09:00"
    );
    expect(formatReminder("2026-11-27T17:00:00.000Z", TZ)).toBe(
      "Yesterday, 18:00"
    );
    expect(formatReminder("2026-12-02T08:00:00.000Z", TZ)).toBe("2 Dec, 09:00");
    expect(formatReminder("2027-12-02T08:00:00.000Z", TZ)).toBe(
      "2 Dec 2027, 09:00"
    );
  });

  it("AC-10 FR-NOTE-010: SNOOZE_CHOICES are In 1 hour, Tomorrow at 09:00 and Next Monday at 09:00", () => {
    expect(SNOOZE_CHOICES.map((c) => c.label)).toEqual([
      "In 1 hour",
      "Tomorrow at 09:00",
      "Next Monday at 09:00"
    ]);
    const choice = (label: string) =>
      SNOOZE_CHOICES.find((c) => c.label === label)!;
    // The instant a choice means (the spec fixes the instant, not its string form).
    const instant = (label: string, now: Date) =>
      Date.parse(choice(label).at(now.getTime(), TZ));

    // Saturday 2026-11-28, 13:00 in Zagreb.
    const saturday = new Date("2026-11-28T12:00:00.000Z");
    vi.setSystemTime(saturday);
    expect(instant("In 1 hour", saturday)).toBe(
      Date.parse("2026-11-28T13:00:00.000Z")
    );
    expect(instant("Tomorrow at 09:00", saturday)).toBe(
      Date.parse("2026-11-29T08:00:00.000Z")
    );
    expect(instant("Next Monday at 09:00", saturday)).toBe(
      Date.parse("2026-11-30T08:00:00.000Z")
    );

    // On a Monday (2026-11-30) the last is a week on.
    const monday = new Date("2026-11-30T12:00:00.000Z");
    vi.setSystemTime(monday);
    expect(instant("Next Monday at 09:00", monday)).toBe(
      Date.parse("2026-12-07T08:00:00.000Z")
    );
  });
});
