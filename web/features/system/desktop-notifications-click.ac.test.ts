import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { onDesktopNotificationClick } from "@/features/system/desktop-notifications";

/** The page's service worker container: it only receives the worker's messages. */
const worker = new EventTarget();
const original = Object.getOwnPropertyDescriptor(navigator, "serviceWorker");

const fromWorker = (data: unknown) =>
  worker.dispatchEvent(new MessageEvent("message", { data }));

describe("desktop notification clicks (feat-note-todo-reminders)", () => {
  beforeAll(() => {
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: worker
    });
  });
  afterAll(() => {
    if (original) Object.defineProperty(navigator, "serviceWorker", original);
    else Reflect.deleteProperty(navigator, "serviceWorker");
  });

  it("AC-16 FR-NOTE-010: a service-worker pm4-notification-click message calls the listener with its tag", () => {
    const listener = vi.fn();
    const off = onDesktopNotificationClick(listener);
    fromWorker({ type: "pm4-notification-click", tag: "t" });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith("t");
    off();
  });

  it("AC-16 FR-NOTE-010: a message of another type doesn't call the listener", () => {
    const listener = vi.fn();
    const off = onDesktopNotificationClick(listener);
    fromWorker({ type: "something-else", tag: "t" });
    expect(listener).not.toHaveBeenCalled();
    off();
  });

  it("AC-16 FR-NOTE-010: after the returned unsubscribe the listener isn't called", () => {
    const listener = vi.fn();
    const off = onDesktopNotificationClick(listener);
    fromWorker({ type: "pm4-notification-click", tag: "t" });
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    fromWorker({ type: "pm4-notification-click", tag: "t" });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
