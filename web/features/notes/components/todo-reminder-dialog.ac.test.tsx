import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from "@testing-library/react";
import { createQueryClient } from "@/lib/query-client";
import type { Me } from "@/features/users/api";
import type { Todo } from "../api";
import { TodoFormDialog } from "./todo-form-dialog";

const api = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PATCH: vi.fn(),
  PUT: vi.fn()
}));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/app/notes",
  useSearchParams: () => new URLSearchParams()
}));

const toast = vi.hoisted(() =>
  Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() })
);
vi.mock("sonner", () => ({ toast }));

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

/** "Now" is 2026-11-28 12:00 in Zagreb (UTC+1). */
const NOW = new Date("2026-11-28T11:00:00.000Z");

const todo = (over: Partial<Todo> = {}): Todo => ({
  id: "t1",
  text: "Call the bank",
  doneAt: null,
  remindAt: null,
  remindedAt: null,
  project: null,
  task: null,
  createdAt: "2026-11-20T08:00:00.000Z",
  updatedAt: "2026-11-20T08:00:00.000Z",
  ...over
});

function routeApi(saved: Todo) {
  api.GET.mockImplementation(async (path: string) => {
    if (path === "/api/v1/me") return { data: me, response: res(200) };
    if (path === "/api/v1/projects" || path === "/api/v1/tasks") {
      return {
        data: { items: [], total: 0, page: 1, pageSize: 100 },
        response: res(200)
      };
    }
    throw new Error(`unexpected GET ${path}`);
  });
  api.POST.mockResolvedValue({ data: saved, response: res(201) });
  api.PATCH.mockResolvedValue({ data: saved, response: res(200) });
}

function Harness({ todo: edited }: { todo?: Todo }) {
  const [open, setOpen] = useState(true);
  return <TodoFormDialog open={open} onOpenChange={setOpen} todo={edited} />;
}

function renderDialog(edited?: Todo) {
  const queryClient = createQueryClient();
  queryClient.setQueryData(["users", "me"], me);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return render(<Harness todo={edited} />, { wrapper });
}

const textField = () => screen.getByLabelText("To-do") as HTMLTextAreaElement;

/** The due banner's action buttons (the form has its own "Remove reminder" icon). */
const due = async () => {
  const banner = await screen.findByRole("status");
  expect(banner).toHaveTextContent("Reminder:");
  return banner;
};

const noDialog = () =>
  waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

/** Picks a Base UI select option (as log-form-dialog.ac.test.tsx). */
function pick(option: HTMLElement) {
  fireEvent.pointerDown(option);
  fireEvent.mouseDown(option);
  fireEvent.pointerUp(option);
  fireEvent.mouseUp(option);
  fireEvent.click(option);
}

describe("TodoFormDialog reminders (feat-todo-reminders)", () => {
  beforeEach(() => {
    // Only Date is faked, timers stay real.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    Object.values(api).forEach((fn) => fn.mockReset());
    toast.success.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("AC-13 FR-NOTE-010: a past reminder time is refused, Tomorrow at 09:00 is saved as remindAt, an untouched reminder isn't sent", async () => {
    routeApi(todo());
    renderDialog();
    expect(
      await screen.findByRole("heading", { name: "New to-do" })
    ).toBeInTheDocument();
    fireEvent.change(textField(), { target: { value: "Call the bank" } });

    // Today at 00:00 (12:00 now) → refused, nothing sent.
    fireEvent.click(screen.getByLabelText(/Remind me on/));
    const cell = await screen.findByRole("gridcell", { name: "28" });
    fireEvent.click(cell.querySelector("button") ?? cell);
    fireEvent.click(screen.getByLabelText("Reminder time"));
    pick(await screen.findByRole("option", { name: "00:00" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Reminder time")).toHaveTextContent("00:00")
    );
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(
      await screen.findByText("Pick a time in the future.")
    ).toBeInTheDocument();
    expect(api.POST).not.toHaveBeenCalled();

    // The quick pick → tomorrow 09:00 in Zagreb (UTC+1) = 08:00Z.
    fireEvent.click(screen.getByRole("button", { name: "Tomorrow at 09:00" }));
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(api.POST).toHaveBeenCalledTimes(1));
    const [path, options] = api.POST.mock.calls[0];
    expect(path).toBe("/api/v1/todos");
    expect(options.body).toMatchObject({ text: "Call the bank" });
    // The instant, whatever its offset form (the API accepts Z or an offset).
    expect(Date.parse(options.body.remindAt)).toBe(
      Date.parse("2026-11-29T08:00:00.000Z")
    );
    expect(screen.queryByText("Pick a time in the future.")).toBeNull();
  });

  it("AC-13 FR-NOTE-010: Edit to-do saved without touching the reminder sends no remindAt", async () => {
    const saved = todo({ remindAt: "2026-11-30T08:00:00.000Z" });
    routeApi(saved);
    renderDialog(saved);
    expect(
      await screen.findByRole("heading", { name: "Edit to-do" })
    ).toBeInTheDocument();
    // The saved reminder is in the form (30 Nov, 09:00 in Zagreb), untouched.
    expect(screen.getByLabelText(/Remind me on/)).toHaveTextContent("30 Nov");
    expect(screen.getByLabelText("Reminder time")).toHaveTextContent("09:00");
    fireEvent.change(textField(), { target: { value: "Call the bank today" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.PATCH).toHaveBeenCalledTimes(1));
    const [path, options] = api.PATCH.mock.calls[0];
    expect(path).toBe("/api/v1/todos/{id}");
    expect(options.body).toMatchObject({ text: "Call the bank today" });
    expect(options.body).not.toHaveProperty("remindAt");
  });

  describe("AC-14 FR-NOTE-010: Edit to-do of an active reminder", () => {
    const active = todo({
      remindAt: "2026-11-28T10:00:00.000Z",
      remindedAt: "2026-11-28T10:00:30.000Z"
    });

    it("AC-14 FR-NOTE-010: shows the due reminder; Remove reminder → PATCH remindAt null", async () => {
      routeApi(active);
      renderDialog(active);
      const banner = await due();
      fireEvent.click(
        within(banner).getByRole("button", { name: "Remove reminder" })
      );
      await waitFor(() => expect(api.PATCH).toHaveBeenCalledTimes(1));
      const [path, options] = api.PATCH.mock.calls[0];
      expect(path).toBe("/api/v1/todos/{id}");
      expect(options.body).toEqual({ remindAt: null });
      await noDialog();
    });

    it("AC-14 FR-NOTE-010: Snooze → In 1 hour → PATCH remindAt ≈ now + 1 h and the dialog closes", async () => {
      routeApi(active);
      renderDialog(active);
      const banner = await due();
      fireEvent.click(within(banner).getByRole("button", { name: "Snooze" }));
      fireEvent.click(
        await screen.findByRole("menuitem", { name: "In 1 hour" })
      );
      await waitFor(() => expect(api.PATCH).toHaveBeenCalledTimes(1));
      const { body } = api.PATCH.mock.calls[0][1];
      expect(Object.keys(body)).toEqual(["remindAt"]);
      expect(
        Math.abs(Date.parse(body.remindAt) - (Date.now() + 60 * 60_000))
      ).toBeLessThan(60_000);
      await noDialog();
    });

    it("AC-14 FR-NOTE-010: Mark done → PATCH done true", async () => {
      routeApi(active);
      renderDialog(active);
      const banner = await due();
      fireEvent.click(
        within(banner).getByRole("button", { name: "Mark done" })
      );
      await waitFor(() => expect(api.PATCH).toHaveBeenCalledTimes(1));
      expect(api.PATCH.mock.calls[0][1].body).toEqual({ done: true });
      await noDialog();
    });
  });
});
