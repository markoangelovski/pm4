// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ORIGIN = "https://pm4.example";
const SOURCE = readFileSync(
  fileURLToPath(new URL("./service-worker.js", import.meta.url)),
  "utf8"
);

type Listener = (event: unknown) => void;

interface FakeWindow {
  url: string;
  focus: ReturnType<typeof vi.fn>;
  postMessage: ReturnType<typeof vi.fn>;
}

let listeners: Map<string, Listener>;
let windows: FakeWindow[];
let self: {
  __PM4_BUILD: { version: string; urls: string[] };
  location: { href: string; origin: string };
  addEventListener: (type: string, listener: Listener) => void;
  skipWaiting: ReturnType<typeof vi.fn>;
  clients: {
    claim: ReturnType<typeof vi.fn>;
    matchAll: ReturnType<typeof vi.fn>;
    openWindow: ReturnType<typeof vi.fn>;
  };
  registration: {
    showNotification: ReturnType<typeof vi.fn>;
    getNotifications: ReturnType<typeof vi.fn>;
  };
};

function listener(type: string): Listener {
  const found = listeners.get(type);
  if (!found) throw new Error(`the worker has no ${type} listener`);
  return found;
}

/** Dispatches an event; returns the promise given to waitUntil, or undefined if it wasn't called. */
function dispatch(
  type: string,
  event: Record<string, unknown>
): Promise<unknown> | undefined {
  let pending: Promise<unknown> | undefined;
  listener(type)({
    ...event,
    waitUntil: (p: Promise<unknown>) => (pending = p)
  });
  return pending;
}

/** A PM4 window; `focus()` resolves to the window itself, as a WindowClient's does. */
const appWindow = (path: string): FakeWindow => {
  const window: FakeWindow = {
    url: ORIGIN + path,
    focus: vi.fn(async () => window),
    postMessage: vi.fn()
  };
  return window;
};

beforeEach(() => {
  listeners = new Map();
  windows = [];
  self = {
    __PM4_BUILD: { version: "0123456789abcdef", urls: [] },
    location: { href: `${ORIGIN}/sw.js`, origin: ORIGIN },
    addEventListener: (type, l) => listeners.set(type, l),
    skipWaiting: vi.fn(async () => {}),
    clients: {
      claim: vi.fn(async () => {}),
      matchAll: vi.fn(async () => windows),
      openWindow: vi.fn(async () => null)
    },
    registration: {
      showNotification: vi.fn(async () => {}),
      getNotifications: vi.fn(async () => [])
    }
  };
  new Function("self", "caches", "fetch", SOURCE)(self, {}, vi.fn());
});

const click = async (tag: string) => {
  const notification = { close: vi.fn(), tag, data: { url: "/app" } };
  const pending = dispatch("notificationclick", { notification });
  expect(notification.close).toHaveBeenCalledTimes(1);
  expect(pending).toBeDefined();
  await pending;
};

describe("service worker notification clicks (feat-note-todo-reminders)", () => {
  it("AC-17 FR-NOTE-010: a click with an /app window open focuses it and posts pm4-notification-click with the tag", async () => {
    const landing = appWindow("/");
    const app = appWindow("/app/notes");
    windows = [landing, app];
    await click("pm4-todo-reminder:d1");

    expect(app.focus).toHaveBeenCalledTimes(1);
    expect(app.postMessage).toHaveBeenCalledTimes(1);
    expect(app.postMessage).toHaveBeenCalledWith({
      type: "pm4-notification-click",
      tag: "pm4-todo-reminder:d1"
    });
    expect(landing.postMessage).not.toHaveBeenCalled();
    expect(self.clients.openWindow).not.toHaveBeenCalled();
  });

  it("AC-17 FR-NOTE-010: a click with no window opens /app and posts no message", async () => {
    windows = [];
    await click("pm4-todo-reminder:d1");

    expect(self.clients.openWindow).toHaveBeenCalledTimes(1);
    expect(self.clients.openWindow).toHaveBeenCalledWith("/app");
  });
});
