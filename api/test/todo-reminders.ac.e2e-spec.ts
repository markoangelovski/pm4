import { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { createTestApp } from "./create-test-app.js";
import {
  accessTokenFor,
  closeTestClients,
  deleteTestUsers,
  insertUser,
  type UserRow
} from "./support/auth-test-utils.js";
import { insertProject } from "./support/project-test-utils.js";

interface TodoBody {
  id: string;
  text: string;
  doneAt: string | null;
  remindAt: string | null;
  remindedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Any response body these tests read: a to-do, the list or a Problem. */
interface Body extends TodoBody {
  items: TodoBody[];
  errors?: { field: string; message: string }[];
}

interface Res {
  status: number;
  body: Body;
}

async function send(req: request.Test): Promise<Res> {
  const response = await req;
  return { status: response.status, body: response.body as Body };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** How far from the test's clock "≈ now" may be. */
const NEAR_MS = 5000;

const DAY_MS = 24 * 60 * 60 * 1000;

describe("To-do reminders API (feat-note-todo-reminders)", () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers();
    await closeTestClients();
    await app.close();
  });

  /** Supertest with `user`'s bearer token; resolves to a typed response. */
  const as = (user: UserRow) => {
    const server = app.getHttpServer();
    const auth = `Bearer ${accessTokenFor(user.id)}`;
    return {
      get: (url: string) =>
        send(request(server).get(`/api/v1${url}`).set("Authorization", auth)),
      post: (url: string, body?: object) =>
        send(
          request(server)
            .post(`/api/v1${url}`)
            .set("Authorization", auth)
            .send(body)
        ),
      patch: (url: string, body: object) =>
        send(
          request(server)
            .patch(`/api/v1${url}`)
            .set("Authorization", auth)
            .send(body)
        )
    };
  };

  const fieldsOf = (body: { errors?: { field: string }[] }) =>
    (body.errors ?? []).map((e) => e.field);

  /** Creates a to-do for `user` over the API and returns it. */
  const createTodo = async (
    user: UserRow,
    fields: Record<string, unknown> = {}
  ): Promise<TodoBody> => {
    const response = await as(user).post("/todos", {
      text: "To-do",
      ...fields
    });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    return response.body;
  };

  /** `PATCH /todos/{id}` → 200; the to-do. */
  const patch = async (user: UserRow, id: string, body: object) => {
    const response = await as(user).patch(`/todos/${id}`, body);
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    return response.body;
  };

  /** `GET /todos{query}` → 200; the ids of the items, sorted. */
  const ids = async (user: UserRow, query = "") => {
    const response = await as(user).get(`/todos${query}`);
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    return response.body.items.map((t) => t.id).sort();
  };

  const expectNear = (iso: string | null) => {
    expect(iso).not.toBeNull();
    expect(Math.abs(Date.now() - Date.parse(iso!))).toBeLessThan(NEAR_MS);
  };

  const iso = (offsetMs: number) =>
    new Date(Date.now() + offsetMs).toISOString();

  it("AC-1 FR-NOTE-010: POST /todos {text, remindAt} → 201 with the instant in UTC and remindedAt null; without remindAt both null", async () => {
    const a = await insertUser();

    const withReminder = await as(a).post("/todos", {
      text: "Call",
      remindAt: "2026-12-01T09:00:00+01:00"
    });
    expect(withReminder.status, JSON.stringify(withReminder.body)).toBe(201);
    expect(withReminder.body.remindAt).toBe("2026-12-01T08:00:00.000Z");
    expect(withReminder.body.remindedAt).toBeNull();

    const without = await as(a).post("/todos", { text: "Plain" });
    expect(without.status, JSON.stringify(without.body)).toBe(201);
    expect(without.body.remindAt).toBeNull();
    expect(without.body.remindedAt).toBeNull();
  });

  describe("AC-2 FR-NOTE-010: invalid remindAt and reminded → 400", () => {
    it.each<[string, unknown]>([
      ["a date only", "2026-12-01"],
      ["a word", "tomorrow"],
      ["a time without a zone", "2026-12-01T09:00"],
      ["a number", 42]
    ])(
      "AC-2 FR-NOTE-010: remindAt %s → 400 naming remindAt",
      async (_, value) => {
        const a = await insertUser();
        const todo = await createTodo(a);

        const created = await as(a).post("/todos", {
          text: "x",
          remindAt: value
        });
        expect(created.status).toBe(400);
        expect(fieldsOf(created.body)).toContain("remindAt");

        const patched = await as(a).patch(`/todos/${todo.id}`, {
          remindAt: value
        });
        expect(patched.status).toBe(400);
        expect(fieldsOf(patched.body)).toContain("remindAt");
      }
    );

    it.each<[string, unknown]>([
      ["null", null],
      ["a string", "yes"]
    ])(
      "AC-2 FR-NOTE-010: reminded %s → 400 naming reminded",
      async (_, value) => {
        const a = await insertUser();
        const todo = await createTodo(a);

        const response = await as(a).patch(`/todos/${todo.id}`, {
          reminded: value
        });

        expect(response.status).toBe(400);
        expect(fieldsOf(response.body)).toContain("reminded");
      }
    );
  });

  it("AC-3 FR-NOTE-010: PATCH {reminded: true} sets remindedAt to now, not remindAt or updatedAt; {reminded: false} changes nothing", async () => {
    const a = await insertUser();
    const todo = await createTodo(a, { remindAt: "2026-12-01T08:00:00Z" });
    await sleep(15);

    const alerted = await patch(a, todo.id, { reminded: true });
    expectNear(alerted.remindedAt);
    expect(alerted.remindAt).toBe("2026-12-01T08:00:00.000Z");
    expect(alerted.updatedAt).toBe(todo.updatedAt);

    const no = await patch(a, todo.id, { reminded: false });
    expect(no.remindedAt).toBe(alerted.remindedAt);
    expect(no.remindAt).toBe("2026-12-01T08:00:00.000Z");
    expect(no.updatedAt).toBe(todo.updatedAt);

    const fresh = await createTodo(a, { remindAt: "2026-12-01T08:00:00Z" });
    const none = await patch(a, fresh.id, { reminded: false });
    expect(none.remindedAt).toBeNull();
    expect(none.remindAt).toBe("2026-12-01T08:00:00.000Z");
    expect(none.updatedAt).toBe(fresh.updatedAt);
  });

  it("AC-4 FR-NOTE-010: a different remindAt is saved, clears remindedAt and bumps updatedAt; the same instant in another offset changes nothing", async () => {
    const a = await insertUser();
    const todo = await createTodo(a, { remindAt: "2026-12-01T08:00:00Z" });
    await sleep(15);
    const alerted = await patch(a, todo.id, { reminded: true });
    expect(alerted.remindedAt).not.toBeNull();
    await sleep(15);

    const sameInstant = await patch(a, todo.id, {
      remindAt: "2026-12-01T09:00:00+01:00"
    });
    expect(sameInstant.remindAt).toBe("2026-12-01T08:00:00.000Z");
    expect(sameInstant.remindedAt).toBe(alerted.remindedAt);
    expect(sameInstant.updatedAt).toBe(todo.updatedAt);

    const moved = await patch(a, todo.id, { remindAt: "2026-12-02T08:00:00Z" });
    expect(moved.remindAt).toBe("2026-12-02T08:00:00.000Z");
    expect(moved.remindedAt).toBeNull();
    expect(Date.parse(moved.updatedAt)).toBeGreaterThan(
      Date.parse(todo.updatedAt)
    );
  });

  it("AC-5 FR-NOTE-010: {remindAt: null} clears both; {remindAt: <new>, reminded: true} sets remindedAt to now", async () => {
    const a = await insertUser();
    const todo = await createTodo(a, { remindAt: "2026-12-01T08:00:00Z" });
    await patch(a, todo.id, { reminded: true });

    const removed = await patch(a, todo.id, { remindAt: null });
    expect(removed.remindAt).toBeNull();
    expect(removed.remindedAt).toBeNull();

    const both = await patch(a, todo.id, {
      remindAt: "2026-12-05T08:00:00Z",
      reminded: true
    });
    expect(both.remindAt).toBe("2026-12-05T08:00:00.000Z");
    expectNear(both.remindedAt);
  });

  it("AC-6 FR-NOTE-010: done true and later done false keep remindAt", async () => {
    const a = await insertUser();
    const todo = await createTodo(a, { remindAt: "2026-12-01T08:00:00Z" });

    const done = await patch(a, todo.id, { done: true });
    expect(done.doneAt).not.toBeNull();
    expect(done.remindAt).toBe("2026-12-01T08:00:00.000Z");

    const reopened = await patch(a, todo.id, { done: false });
    expect(reopened.doneAt).toBeNull();
    expect(reopened.remindAt).toBe("2026-12-01T08:00:00.000Z");
  });

  it("AC-7 FR-NOTE-010: a past remindAt (yesterday) is saved on POST and PATCH", async () => {
    const a = await insertUser();
    const yesterday = iso(-DAY_MS);
    const earlier = iso(-2 * DAY_MS);

    const created = await createTodo(a, { remindAt: yesterday });
    expect(created.remindAt).toBe(yesterday);

    const todo = await createTodo(a);
    const patched = await patch(a, todo.id, { remindAt: earlier });
    expect(patched.remindAt).toBe(earlier);
  });

  it("AC-8 FR-NOTE-010: GET /todos?hasReminder=true lists only the caller's open to-dos with a remindAt; narrows with projectId; false is no filter; maybe → 400", async () => {
    const a = await insertUser();
    const b = await insertUser();
    const p = await insertProject(a.id, { title: "Website" });

    const due = await createTodo(a, { text: "Due", remindAt: iso(-DAY_MS) });
    const future = await createTodo(a, {
      text: "Future",
      remindAt: iso(DAY_MS)
    });
    const onP = await createTodo(a, {
      text: "On P",
      remindAt: iso(DAY_MS),
      projectId: p.id
    });
    const done = await createTodo(a, {
      text: "Done",
      remindAt: iso(-DAY_MS),
      done: true
    });
    const plain = await createTodo(a, { text: "Plain" });
    const bTodo = await createTodo(b, { text: "B", remindAt: iso(-DAY_MS) });

    expect(await ids(a, "?hasReminder=true")).toEqual(
      [due.id, future.id, onP.id].sort()
    );
    expect(await ids(a, `?hasReminder=true&projectId=${p.id}`)).toEqual([
      onP.id
    ]);
    expect(await ids(a, "?hasReminder=false")).toEqual(
      [due.id, future.id, onP.id, done.id, plain.id].sort()
    );
    expect(await ids(b, "?hasReminder=true")).toEqual([bTodo.id]);

    const maybe = await as(a).get("/todos?hasReminder=maybe");
    expect(maybe.status).toBe(400);
    expect(fieldsOf(maybe.body)).toContain("hasReminder");
  });
});
