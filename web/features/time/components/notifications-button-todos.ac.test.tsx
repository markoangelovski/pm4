import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { createQueryClient } from "@/lib/query-client";
import type { Me } from "@/features/users/api";
import type { Todo } from "@/features/notes/api";
import { NO_LOG_LINK, setLastLogLink } from "../last-log-link";
import type { Day } from "../types";
import { NotificationsButton } from "./notifications-button";

const api = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PATCH: vi.fn(),
  PUT: vi.fn()
}));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/app",
  useSearchParams: () => new URLSearchParams()
}));

const toast = vi.hoisted(() =>
  Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() })
);
vi.mock("sonner", () => ({ toast }));

const desktop = vi.hoisted(() => ({
  showDesktopNotification: vi.fn(async (n: unknown) => void n),
  closeDesktopNotification: vi.fn(async (tag: string) => void tag)
}));
vi.mock("@/features/system/desktop-notifications", () => ({
  useDesktopNotifications: () => "off" as const,
  turnOnDesktopNotifications: vi.fn(async () => "on" as const),
  turnOffDesktopNotifications: vi.fn(),
  showDesktopNotification: desktop.showDesktopNotification,
  closeDesktopNotification: desktop.closeDesktopNotification,
  onDesktopNotificationClick: () => () => undefined
}));

const me: Me = {
  id: "0b6c7d2e-1f3a-4c5b-9d8e-7f6a5b4c3d2e",
  email: "marko@example.com",
  displayName: "Marko Angelovski",
  avatarUrl: null,
  timeZone: "Europe/Zagreb",
  dailyTargetMinutes: 420,
  createdAt: "2026-10-02T22:30:00.000Z"
};

const res = (status: number) => new Response(null, { status });

/** Due at 10:00 Zagreb, already notified at 10:10 (so it isn't a new alert at 10:20). */
const reminder: Todo = {
  id: "t1",
  text: "Call the bank",
  doneAt: null,
  remindAt: "2026-10-09T08:00:00.000Z",
  remindedAt: "2026-10-09T08:10:00.000Z",
  project: null,
  task: null,
  createdAt: "2026-10-01T08:00:00.000Z",
  updatedAt: "2026-10-01T08:00:00.000Z"
};

// No start time → no reminder to log time.
const day: Day = {
  workDate: "2026-10-09",
  startMinute: null,
  totalMinutes: 0,
  logs: []
};

type GetOptions = { params?: { path?: Record<string, string> } };

function routeGet() {
  api.GET.mockImplementation(async (path: string, options?: GetOptions) => {
    if (path === "/api/v1/me") return { data: me, response: res(200) };
    if (path === "/api/v1/workdays/{date}") {
      const date = options!.params!.path!.date;
      if (date !== day.workDate) throw new Error(`unexpected day ${date}`);
      return { data: day, response: res(200) };
    }
    if (path === "/api/v1/todos") {
      return { data: { items: [reminder] }, response: res(200) };
    }
    if (path === "/api/v1/projects" || path === "/api/v1/tasks") {
      return {
        data: { items: [], total: 0, page: 1, pageSize: 100 },
        response: res(200)
      };
    }
    throw new Error(`unexpected GET ${path}`);
  });
}

function renderBell() {
  const queryClient = createQueryClient();
  queryClient.setQueryData(["users", "me"], me);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return render(<NotificationsButton />, { wrapper });
}

describe("NotificationsButton to-do reminders (feat-todo-reminders, SCR-008)", () => {
  beforeEach(() => {
    // "Now" is 2026-10-09 10:20 in Zagreb; only Date is faked, timers stay real.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-09T08:20:00.000Z"));
    Object.values(api).forEach((fn) => fn.mockReset());
    routeGet();
    setLastLogLink(NO_LOG_LINK);
    document.title = "Dashboard - PM4";
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("AC-15 FR-NOTE-010 SCR-008: an active to-do reminder → Notifications (1 new), listed as To-do reminder, opens Edit to-do; the offer names to-do reminders", async () => {
    renderBell();
    fireEvent.click(
      await screen.findByRole("button", { name: "Notifications (1 new)" })
    );
    const item = await screen.findByRole("button", { name: /Call the bank/ });
    expect(within(item).getByText(/To-do reminder/)).toBeInTheDocument();
    expect(
      screen.getByText(
        "Get desktop notifications for logging time and to-do reminders."
      )
    ).toBeInTheDocument();

    fireEvent.click(item);
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Edit to-do" })
    ).toBeInTheDocument();
    expect(
      (within(dialog).getByLabelText("To-do") as HTMLTextAreaElement).value
    ).toBe("Call the bank");
  });
});
