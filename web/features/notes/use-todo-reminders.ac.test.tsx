import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createQueryClient } from "@/lib/query-client";
import type { Todo } from "./api";
import { useTodoReminderAlerts } from "./use-todo-reminders";

const api = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PUT: vi.fn(),
  PATCH: vi.fn(),
  DELETE: vi.fn()
}));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

const toast = vi.hoisted(() =>
  Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() })
);
vi.mock("sonner", () => ({ toast }));

const desktop = vi.hoisted(() => ({
  clickListener: null as ((tag: string) => void) | null,
  showDesktopNotification: vi.fn(async (n: unknown) => void n),
  closeDesktopNotification: vi.fn(async (tag: string) => void tag),
  unsubscribe: vi.fn()
}));
vi.mock("@/features/system/desktop-notifications", () => ({
  showDesktopNotification: desktop.showDesktopNotification,
  closeDesktopNotification: desktop.closeDesktopNotification,
  onDesktopNotificationClick: (listener: (tag: string) => void) => {
    desktop.clickListener = listener;
    return desktop.unsubscribe;
  }
}));

const HOUR = 60 * 60 * 1000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const ahead = (ms: number) => new Date(Date.now() + ms).toISOString();

const todo = (id: string, fields: Partial<Todo> = {}): Todo => ({
  id,
  text: `Call ${id}`,
  doneAt: null,
  remindAt: null,
  remindedAt: null,
  project: null,
  task: null,
  createdAt: "2026-10-01T08:00:00.000Z",
  updatedAt: "2026-10-01T08:00:00.000Z",
  ...fields
});

const res = (status: number) => new Response(null, { status });

const hasFocus = vi.spyOn(document, "hasFocus");
const setPageFocus = (focused: boolean) => {
  hasFocus.mockReturnValue(focused);
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => "visible"
  });
};

/** What the server returns for `GET /todos?hasReminder=true`. */
const serve = (items: Todo[]) =>
  api.GET.mockResolvedValue({ data: { items }, response: res(200) });

function setup(onOpen = vi.fn()) {
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return {
    onOpen,
    ...renderHook(() => useTodoReminderAlerts(true, onOpen), { wrapper })
  };
}

/** Lets pending timers and requests run, so a "nothing happens" check means something. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 100));
  });

describe("to-do reminder alerts (feat-note-todo-reminders)", () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    toast.mockClear();
    desktop.showDesktopNotification.mockClear();
    desktop.closeDesktopNotification.mockClear();
    desktop.clickListener = null;
    api.PATCH.mockResolvedValue({ data: todo("d1"), response: res(200) });
    setPageFocus(true);
  });
  afterEach(() => {
    hasFocus.mockReset();
  });

  it("AC-11 FR-NOTE-010: useTodoReminderAlerts reads hasReminder=true and returns only the active reminders, oldest remindAt first", async () => {
    serve([
      todo("late", { remindAt: ago(1 * HOUR), remindedAt: ago(30 * 60_000) }),
      todo("future", { remindAt: ahead(2 * HOUR) }),
      todo("early", { remindAt: ago(5 * HOUR), remindedAt: ago(30 * 60_000) }),
      todo("done", {
        remindAt: ago(3 * HOUR),
        doneAt: ago(2 * HOUR)
      }),
      todo("none"),
      todo("mid", { remindAt: ago(3 * HOUR), remindedAt: ago(30 * 60_000) })
    ]);
    const { result } = setup();
    await waitFor(() => expect(result.current).toHaveLength(3));
    expect(result.current.map((t) => t.id)).toEqual(["early", "mid", "late"]);
    expect(api.GET).toHaveBeenCalledWith(
      "/api/v1/todos",
      expect.objectContaining({
        params: { query: { hasReminder: true, sort: "createdAt:asc" } }
      })
    );
  });

  it("AC-11 FR-NOTE-010: a due, never-alerted reminder while the page has the focus → one toast with an Open action, and PATCH {reminded: true}; a re-render doesn't repeat it", async () => {
    serve([todo("d1", { text: "Call Ana", remindAt: ago(HOUR) })]);
    const { onOpen, rerender } = setup();

    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1));
    expect(toast).toHaveBeenCalledWith(
      "Call Ana",
      expect.objectContaining({
        action: expect.objectContaining({ label: "Open" })
      })
    );
    const options = toast.mock.calls[0][1] as {
      action: { onClick: () => void };
    };
    options.action.onClick();
    expect(onOpen).toHaveBeenCalledWith("d1");

    await waitFor(() => expect(api.PATCH).toHaveBeenCalledTimes(1));
    expect(api.PATCH).toHaveBeenCalledWith(
      "/api/v1/todos/{id}",
      expect.objectContaining({
        params: { path: { id: "d1" } },
        body: { reminded: true }
      })
    );
    expect(desktop.showDesktopNotification).not.toHaveBeenCalled();

    rerender();
    await settle();
    expect(toast).toHaveBeenCalledTimes(1);
    expect(api.PATCH).toHaveBeenCalledTimes(1);
  });

  it("AC-12 FR-NOTE-010: the same while the page has no focus → showDesktopNotification (To-do reminder, the text, tag, onlyWhenAway), no toast, and the PATCH", async () => {
    setPageFocus(false);
    serve([todo("d1", { text: "Call Ana", remindAt: ago(HOUR) })]);
    setup();

    await waitFor(() =>
      expect(desktop.showDesktopNotification).toHaveBeenCalledTimes(1)
    );
    expect(desktop.showDesktopNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "To-do reminder",
        body: "Call Ana",
        tag: "pm4-todo-reminder:d1",
        onlyWhenAway: true
      })
    );
    await waitFor(() => expect(api.PATCH).toHaveBeenCalledTimes(1));
    expect(api.PATCH).toHaveBeenCalledWith(
      "/api/v1/todos/{id}",
      expect.objectContaining({
        params: { path: { id: "d1" } },
        body: { reminded: true }
      })
    );
    expect(toast).not.toHaveBeenCalled();
  });

  it("AC-12 FR-NOTE-010: a reminder alerted under 24 h ago → nothing", async () => {
    setPageFocus(false);
    serve([todo("d1", { remindAt: ago(3 * HOUR), remindedAt: ago(HOUR) })]);
    const { result } = setup();

    await waitFor(() => expect(result.current).toHaveLength(1));
    await settle();
    expect(desktop.showDesktopNotification).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
    expect(api.PATCH).not.toHaveBeenCalled();
  });

  it("AC-12 FR-NOTE-010: a desktop click on tag pm4-todo-reminder:<id> → onOpen(id)", async () => {
    serve([todo("d1", { remindAt: ago(3 * HOUR), remindedAt: ago(HOUR) })]);
    const { onOpen, result } = setup();
    await waitFor(() => expect(result.current).toHaveLength(1));
    await waitFor(() => expect(desktop.clickListener).not.toBeNull());

    act(() => desktop.clickListener!("pm4-todo-reminder:d1"));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith("d1");
  });
});
