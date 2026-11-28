---
id: feat-note-todo-reminders
title: "To-do reminders: remind me on, the bell, toasts and desktop notifications"
status: approved
approved_by: claude-code/claude-opus-5-5
owner: Marko Angelovski
last_updated: 2026-11-28
milestone: M8
requirements: [FR-NOTE-010, FR-TLOG-022, SCR-008, SCR-072, API-TODO-001, API-TODO-002, API-TODO-003]
related: [req-notes, api-endpoints, api-data-model, web-screens, web-prototype, feat-note-todos, feat-tlog-desktop-notifications, OQ-266, OQ-315, OQ-316, OQ-317, OQ-318]
prototype: 99e4301
---

# To-do reminders: remind me on, the bell, toasts and desktop notifications

## Goal
A to-do can have a **Remind me on** date and time. Once it's due and the to-do is open, the header bell lists it, its row turns red, and it
alerts (a toast while PM4 has the focus, otherwise a desktop notification) once, then again every 24 h until it's done, moved or removed
(FR-NOTE-010, SCR-008, SCR-072). Local only, while PM4 is open (OQ-266).

## Decisions

| # | Decision | Source |
| --- | --- | --- |
| D1 | Data: `todos.remind_at` and `todos.reminded_at`, both nullable `timestamptz` | Owner, prototype `99e4301` |
| D2 | Active = open and `remind_at` ≤ now: the bell, the count, the tab title, the badge and the red row, until it's handled | Owner, prototype `99e4301` |
| D3 | Alerts when it first becomes active, then again 24 h after `reminded_at`. Only Done, a new time or Remove handles it; opening and closing Edit to-do doesn't | Owner, prototype `99e4301` |
| D4 | A new `remind_at` clears `reminded_at`. Done keeps `remind_at` | Owner, prototype `99e4301` |
| D5 | Toast while PM4 has the focus, else a desktop notification (when they're on) | Owner, prototype `99e4301` |
| D6 | The strip's Snooze saves at once and closes the dialog; the quick picks under the field only fill the form. A past time on save → "Pick a time in the future." | Owner, prototype `99e4301` |
| D7 | The bell's offer reads "Get desktop notifications for logging time and to-do reminders." | Owner, prototype `99e4301` |
| D8 | The client records an alert with `PATCH {reminded: true}` (sets `remindedAt` = now; not an edit), so other tabs and devices don't repeat it; a `remindAt` change bumps `updatedAt` | Prototype mock (`proto/mock/client.ts`) |
| D9 | The API accepts a past `remindAt` | assumed, OQ-315 |
| D10 | `hasReminder=false` = no filter | assumed, OQ-316 |
| D11 | No new index for the bell's list | assumed, OQ-317 |
| D12 | A notification click with no PM4 window open opens `/app` without the dialog; with one open, the worker posts `pm4-notification-click` to it | assumed, OQ-318 |
| D13 | The test step makes the contract (DTOs, `openapi.json`, `schema.d.ts`; the prototype back to the generated types), so T1 and T2 run independently. Five acceptance tests of feat-note-todos gain the two new `Todo` fields (their exact-shape assertions) | Agent, as feat-note-todos D5 |
| D14 | Production web = the prototype's twins (`sed` copy + Prettier); no `P` rows, because the test step's stubs sit at two of the paths | Agent, as feat-note-todos D8 |

## Dependencies
—

## Scope
**In:** `api/`: migration `0014`, `remindAt` / `remindedAt` on `Todo`, `remindAt` / `reminded` on the to-do input, `hasReminder` on the list.
`web/`: the prototype's reminder field, strip, row, bell and alert hook in production, and the service worker's click message.

**Test step (main session, before T1 and T2):** the DTO changes of *Interfaces → Contract*, `npm run openapi:export` (api), `npm run api:types`
(web); `web/proto/features/notes/types.ts` back to `git show 99e4301^:web/proto/features/notes/types.ts`; in `web/proto/mock/client.ts` the
`ProposedPaths` import removed, `paths` imported from `@/lib/api/schema` again and `createClient<paths>`; `rm web/proto/features/notes/proposed-types.ts`;
`remindAt: null, remindedAt: null` added to the `Todo` fixtures and the exact `Todo` body in `api/test/todos.ac.e2e-spec.ts`,
`web/features/notes/api.ac.test.tsx`, `web/features/notes/group.ac.test.ts`, `web/features/notes/components/notes-section.ac.test.tsx`,
`web/features/notes/components/notes-view.ac.test.tsx`; the stubs; then `pm4 hash` (this spec and feat-note-todos).

**Non-goals** (implementers must not touch these):
- Any `*.ac.*` test, and the files the test step writes (rows with `tests` only).
- Web Push, anything while PM4 is closed, a reminder on notes, recurring reminders, reminder sounds.
- The log reminder's behaviour in the bell (`LogReminderBell`'s log part), `components/ui/*`, `lib/api/client.ts`, the prototype's `mock/`.

## Read first

| Path | Why / copy this |
| --- | --- |
| `specs/03-api/endpoints.md#api-todo-003-update-a-to-do` | Contract, with *Reminders* (and API-TODO-001's `hasReminder`, *Shared note and to-do shapes* `Todo`) |
| `specs/03-api/data-model.md#todos` | `remind_at`, `reminded_at`, `updated_at` rule |
| `api/src/notes/todos.service.ts`, `api/src/notes/todos.repository.ts` | T1 extends both; `doneAt` is the pattern for the new columns |
| `api/src/database/schema/notes.ts` | `todos` table: T1 adds two columns after `doneAt` |
| `api/test/todos.ac.e2e-spec.ts` | E2e style and helpers |
| `web/proto/features/notes/api.ts` | The hooks (`useTodoReminders`, `noteKeys.todoReminders`); production's `features/notes/api.ts` is its twin |
| `web/proto/features/notes/use-todo-reminders.ts`, `web/proto/features/notes/reminders.ts` | The alert hook and the reminder rules |
| `web/sw/service-worker.js` | `focusApp` and the `notificationclick` listener T2 changes |
| `specs/04-web/prototype.md#twin-check` | What "equals its twin" means |

## Files

| App | File | C/M | Task | Notes |
| --- | --- | --- | --- | --- |
| api | `api/test/todo-reminders.ac.e2e-spec.ts` | C | tests | AC-1…AC-8 |
| api | `api/test/todos.ac.e2e-spec.ts` | M | tests | D13: AC-9's exact body gains the two fields |
| api | `api/src/notes/dto/todo-input.dto.ts`, `api/src/notes/dto/todo-response.dto.ts`, `api/src/notes/dto/list-todos-query.dto.ts` | M | tests | Complete in the test step (*Contract*) |
| api | `api/openapi.json` | M | tests | `npm run openapi:export` |
| api | `api/src/database/schema/notes.ts` | M | T1 | Two columns |
| api | `api/drizzle/0014_todo_reminders.sql`, `api/drizzle/meta/0014_snapshot.json`, `api/drizzle/meta/_journal.json` | C/M | T1 | `npm run db:generate -- --name todo_reminders` |
| api | `api/src/notes/todos.service.ts` | M | tests, T1 | `toTodoDto` gets `remindAt: null, remindedAt: null` placeholders in the test step, so it compiles; T1 maps the columns |
| api | `api/src/notes/todos.repository.ts` | M | T1 | |
| web | `web/lib/api/schema.d.ts` | M | tests | `npm run api:types` |
| web | `web/proto/features/notes/types.ts`, `web/proto/mock/client.ts` | M | tests | Back to the generated types |
| web | `web/proto/features/notes/proposed-types.ts` | D | tests | `rm` |
| web | `web/features/notes/api.ac.test.tsx`, `web/features/notes/group.ac.test.ts`, `web/features/notes/components/notes-section.ac.test.tsx`, `web/features/notes/components/notes-view.ac.test.tsx` | M | tests | D13: fixtures gain the two fields |
| web | `web/features/time/components/notifications-button.ac.test.tsx`, `web/features/time/components/notifications-button-desktop.ac.test.tsx` | M | tests | The bell's API mocks answer `GET /api/v1/todos` with no items; the desktop mock gains `onDesktopNotificationClick`; the offer's new copy (D7). Found in T-0187 (BLOCKED: test) |
| web | `web/features/notes/reminders.ac.test.ts` | C | tests | AC-9, AC-10 |
| web | `web/features/notes/use-todo-reminders.ac.test.tsx` | C | tests | AC-11, AC-12 |
| web | `web/features/notes/components/todo-reminder-dialog.ac.test.tsx` | C | tests | AC-13, AC-14 |
| web | `web/features/time/components/notifications-button-todos.ac.test.tsx` | C | tests | AC-15 |
| web | `web/features/system/desktop-notifications-click.ac.test.ts` | C | tests | AC-16 |
| web | `web/sw/service-worker-click.ac.test.ts` | C | tests | AC-17, node environment, as `service-worker-notifications.ac.test.ts` |
| web | `web/features/notes/reminders.ts`, `web/features/notes/use-todo-reminders.ts` | C | tests, T2 | Stubs, then the twins |
| web | `web/features/system/desktop-notifications.ts` | M | tests, T2 | Stub export, then the twin |
| web | `web/features/notes/api.ts`, `web/features/notes/schemas.ts`, `web/features/notes/components/remind-at-field.tsx`, `web/features/notes/components/reminder-due.tsx`, `web/features/notes/components/todo-form-dialog.tsx`, `web/features/notes/components/todo-row.tsx`, `web/features/time/components/notifications-button.tsx` | C/M | T2 | Twins (D14) |
| web | `web/sw/service-worker.js` | M | T2 | *Service worker* |

## Interfaces

### Contract (tests)
```ts
// api/src/notes/dto/todo-input.dto.ts: TodoInputDto gains (after `done`)
const REMIND_AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
/** The reminder's instant (ISO 8601 with Z or an offset); `null` removes it; absent keeps it (FR-NOTE-010). */
@ApiProperty({ type: String, format: "date-time", nullable: true, required: false })
@IsOptional() @Matches(REMIND_AT, { message: "must be a date and time with a time zone" }) @IsISO8601({ strict: true })
remindAt?: string | null;
/** `true`: the reminder just alerted (sets `remindedAt` to now; not an edit); not `null`. */
@ApiProperty({ type: Boolean, required: false })
@ValidateIf((o: TodoInputDto) => o.reminded !== undefined) @IsBoolean()
reminded?: boolean;

// api/src/notes/dto/todo-response.dto.ts: TodoResponseDto gains (after `doneAt`)
/** ISO 8601 UTC; `null` = no reminder. */
@ApiProperty({ type: String, nullable: true }) remindAt: string | null;
/** ISO 8601 UTC: when the reminder last alerted; `null` = not yet (reset by a new `remindAt`). */
@ApiProperty({ type: String, nullable: true }) remindedAt: string | null;

// api/src/notes/dto/list-todos-query.dto.ts: ListTodosQueryDto gains (decorators exactly as ListNotesQueryDto.unlinked)
/** `true`: only open to-dos with a reminder (the bell's list); `false` = no filter. */
hasReminder?: boolean;
```
Then `npm run openapi:export` (api) and `npm run api:types` (web). `toTodoDto` returns `remindAt: null, remindedAt: null` until T1; the service ignores the inputs until then.

### Database and service (T1)
- `schema/notes.ts`, `todos`, after `doneAt`: `remindAt: timestamp("remind_at", { withTimezone: true })`, `remindedAt: timestamp("reminded_at",
  { withTimezone: true })`. No index (OQ-317). Then `npm run db:generate -- --name todo_reminders` → `drizzle/0014_todo_reminders.sql` (two
  `ADD COLUMN`s only), and `npm run db:migrate` locally.
- `todos.repository.ts`: `TodoRow` gains `remindAt: Date | null; remindedAt: Date | null` (selected in `selectRows`); `TodoValues` gains
  `remindAt: Date | null`; the `update` values type gains `remindAt?: Date | null; remindedAt?: Date | SQL | null`; `TodoFilter` gains
  `hasReminder?: boolean` → `filter.hasReminder ? and(isNull(todos.doneAt), isNotNull(todos.remindAt)) : undefined` in `list`'s `where`.
- `todos.service.ts`:
  - `toTodoDto` adds `remindAt: row.remindAt ? row.remindAt.toISOString() : null` and the same for `remindedAt`, after `doneAt`.
  - `list` passes `hasReminder: query.hasReminder === true` in the filter.
  - `create` inserts `remindAt: dto.remindAt ? new Date(dto.remindAt) : null` (`reminded` is ignored on create).
  - `update`, before the `updatedAt` rule:
    ```ts
    const remindAt = dto.remindAt === undefined ? undefined : dto.remindAt === null ? null : new Date(dto.remindAt);
    const remindChanged = remindAt !== undefined && (remindAt?.getTime() ?? null) !== (row.remindAt?.getTime() ?? null);
    if (remindChanged) { values.remindAt = remindAt ?? null; values.remindedAt = null; }
    if (dto.reminded === true) values.remindedAt = sql`now()`;   // wins over the reset above
    ```
    and `updatedAt` is set when `textChanged || linkChanged || remindChanged`. `done` never touches `remindAt`.

### Web (T2)
From `web/`, the twins (none needs more than the import rewrite):
```bash
F="features/notes/api.ts features/notes/schemas.ts features/notes/reminders.ts features/notes/use-todo-reminders.ts \
   features/notes/components/remind-at-field.tsx features/notes/components/reminder-due.tsx \
   features/notes/components/todo-form-dialog.tsx features/notes/components/todo-row.tsx \
   features/system/desktop-notifications.ts features/time/components/notifications-button.tsx"
for f in $F; do sed -e 's#@/proto/mock/client#@/lib/api/client#g' -e 's#@/proto/#@/#g' "proto/$f" > "$f"; done
npx prettier --write $F
```
Production `features/notes/types.ts` already equals its twin after the test step. The production hook names and shapes are the prototype's:
`useTodoReminders(enabled?)` (`GET /api/v1/todos?hasReminder=true&sort=createdAt:asc`, key `noteKeys.todoReminders()` under `noteKeys.todos()`,
re-read every 5 min), `useTodoReminderAlerts(enabled, onOpen)`, `onDesktopNotificationClick(listener)`.

### Service worker (T2)
In `web/sw/service-worker.js`, replace `focusApp` and the `notificationclick` listener with the following (then Prettier). Only `self`, `URL` and
`Promise` as globals:
```js
const NOTIFICATION_CLICK = "pm4-notification-click";

/**
 * The PM4 window under /app, else any PM4 window, to the front, told which notification was clicked
 * (features/system/desktop-notifications.ts onDesktopNotificationClick). None → a new window at `url`, told nothing (OQ-318).
 */
async function openFromNotification(notification) {
  const windows = await windowClients();
  const app =
    windows.find((client) => new URL(client.url).pathname.startsWith(APP_URL)) ?? windows[0];
  if (!app) {
    await self.clients.openWindow(notification.data?.url ?? APP_URL);
    return;
  }
  const focused = (await app.focus()) ?? app;
  if (notification.tag) focused.postMessage({ type: NOTIFICATION_CLICK, tag: notification.tag });
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openFromNotification(event.notification));
});
```

## Acceptance criteria

| AC | Case → expected | Test | Task |
| --- | --- | --- | --- |
| AC-1 | `POST /todos {text, remindAt: "2026-12-01T09:00:00+01:00"}` → `201`, `remindAt: "2026-12-01T08:00:00.000Z"`, `remindedAt: null`; without `remindAt` → both `null` | `api/test/todo-reminders.ac.e2e-spec.ts` | T1 |
| AC-2 | `remindAt` `"2026-12-01"`, `"tomorrow"`, `"2026-12-01T09:00"` (no zone) or `42` → `400` naming `remindAt`; `reminded: null` or `"yes"` → `400` naming `reminded` | `api/test/todo-reminders.ac.e2e-spec.ts` | T1 |
| AC-3 | `PATCH {reminded: true}` → `remindedAt` ≈ now, `remindAt` and `updatedAt` unchanged; `{reminded: false}` → nothing changes | `api/test/todo-reminders.ac.e2e-spec.ts` | T1 |
| AC-4 | After an alert (`remindedAt` set): `PATCH` a different `remindAt` → it's saved, `remindedAt: null`, `updatedAt` later; the same instant in another offset → `remindedAt` and `updatedAt` unchanged | `api/test/todo-reminders.ac.e2e-spec.ts` | T1 |
| AC-5 | `PATCH {remindAt: null}` → `remindAt` and `remindedAt` `null`; `{remindAt: <new>, reminded: true}` → `remindedAt` ≈ now | `api/test/todo-reminders.ac.e2e-spec.ts` | T1 |
| AC-6 | `PATCH {done: true}` → `remindAt` kept; `{done: false}` later → still kept | `api/test/todo-reminders.ac.e2e-spec.ts` | T1 |
| AC-7 | A past `remindAt` (yesterday) on POST and PATCH → saved (OQ-315) | `api/test/todo-reminders.ac.e2e-spec.ts` | T1 |
| AC-8 | `GET /todos?hasReminder=true` → only the caller's open to-dos with a `remindAt`, due or future (not done ones, not without one, not another user's); combined with `projectId` it narrows further; `hasReminder=false` → every to-do; `hasReminder=maybe` → `400` | `api/test/todo-reminders.ac.e2e-spec.ts` | T1 |
| AC-9 | `isReminderActive`: open + past `remindAt` → true; future, `null`, or done → false. `shouldNotify` / `nextNotificationAt`: never alerted → at `remindAt`; alerted → 24 h after `remindedAt` (not before); done or none → `null` / false | `web/features/notes/reminders.ac.test.ts` | T2 |
| AC-10 | `reminderInstant("2026-03-29", 540, "Europe/Zagreb")` → the instant `2026-03-29T07:00:00Z` (after the DST change; compared as an instant, since the prototype writes it with its offset, which the API accepts) and `reminderParts` round-trips it; `formatReminder` → "Today, 14:30", "Tomorrow, 09:00", "Yesterday, 18:00", "2 Dec, 09:00", "2 Dec 2027, 09:00"; `SNOOZE_CHOICES` labels "In 1 hour", "Tomorrow at 09:00", "Next Monday at 09:00", and on a Monday the last is a week on | `web/features/notes/reminders.ac.test.ts` | T2 |
| AC-11 | `useTodoReminderAlerts(true, onOpen)`: `GET /api/v1/todos` with `hasReminder=true`; returns only the active ones, oldest `remindAt` first. A due, never-alerted one while the page has the focus → one `toast` with the text and an **Open** action (calls `onOpen(id)`), and `PATCH /api/v1/todos/{id}` `{reminded: true}`; a re-render doesn't repeat it | `web/features/notes/use-todo-reminders.ac.test.tsx` | T2 |
| AC-12 | The same while the page has no focus → `showDesktopNotification` with `title: "To-do reminder"`, the text, `tag: "pm4-todo-reminder:<id>"`, `onlyWhenAway: true`, no toast, and the `PATCH`; a reminder alerted under 24 h ago → nothing; a desktop click on tag `pm4-todo-reminder:<id>` → `onOpen(id)` | `web/features/notes/use-todo-reminders.ac.test.tsx` | T2 |
| AC-13 | **New to-do**, clock faked at 12:00 in the user's zone: **Remind me on** today at 00:00 (its date and **Reminder time** select) → "Pick a time in the future." and no `POST`; the quick pick **Tomorrow at 09:00** → `POST` with that instant as `remindAt`; **Edit to-do** saved without touching the reminder → no `remindAt` in the `PATCH` | `web/features/notes/components/todo-reminder-dialog.ac.test.tsx` | T2 |
| AC-14 | **Edit to-do** of an active reminder shows the due strip (`role="status"`, "Reminder: <when>"); **Remove reminder** → `PATCH {remindAt: null}`; **Snooze ▾ → In 1 hour** → `PATCH` with `remindAt` ≈ now + 1 h and the dialog closes; **Mark done** → `PATCH {done: true}` | `web/features/notes/components/todo-reminder-dialog.ac.test.tsx` | T2 |
| AC-15 | The bell with one active to-do reminder → label "Notifications (1 new)", the popover lists its text with "To-do reminder"; clicking it opens **Edit to-do** for it; the offer reads "Get desktop notifications for logging time and to-do reminders." | `web/features/time/components/notifications-button-todos.ac.test.tsx` | T2 |
| AC-16 | `onDesktopNotificationClick(listener)`: a service-worker `message` `{type: "pm4-notification-click", tag: "t"}` → `listener("t")`; another `type` → not called; after the returned unsubscribe → not called | `web/features/system/desktop-notifications-click.ac.test.ts` | T2 |
| AC-17 | `notificationclick` with an `/app` window open → it's focused and gets `postMessage({type: "pm4-notification-click", tag})`; with no window → `openWindow("/app")` and no message | `web/sw/service-worker-click.ac.test.ts` | T2 |
| AC-18 | No prototype proposed types left | `check` | T2 |

Typed stubs (created with the tests, so lint and typecheck pass while the tests fail), each body `throw new Error("not implemented (feat-note-todo-reminders)")`:
- `web/features/notes/reminders.ts`: the exports of `web/proto/features/notes/reminders.ts` with their signatures (`REMIND_AGAIN_MS`,
  `DEFAULT_REMIND_MINUTE` as the real constants; `SNOOZE_CHOICES` as `[]`).
- `web/features/notes/use-todo-reminders.ts`: `todoReminderTag(id: string): string`, `useTodoReminderAlerts(enabled: boolean, onOpen: (todoId: string) => void): Todo[]`.
- `web/features/system/desktop-notifications.ts`: add `NotificationClickMessage` and `onDesktopNotificationClick(listener: (tag: string) => void): () => void`.

## Checks

```bash
# AC-18: no prototype proposed types; no prototype import in production
test ! -e web/proto/features/notes/proposed-types.ts
! grep -rn "proposed-types\|@/proto/" web/features/notes web/features/system/desktop-notifications.ts web/features/time/components/notifications-button.tsx
```

## Tasks

| # | Task | App | Size | Tier | Why this tier | Depends on |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | `remind_at` / `reminded_at` (migration `0014`), the repository filter and the service rules | api | S | haiku | Every line is in *Database and service*; copies the `doneAt` path | — |
| T2 | The reminder twins and the service worker's click message | web | S | haiku | A `sed` copy by the command in *Web*; the worker code is spelled out | — |

## Agents

| Step | Agent | Date |
| --- | --- | --- |
| Prototype | `claude-code/claude-opus-5-5` | 2026-11-28 |
| Spec | `claude-code/claude-opus-5-5` | 2026-11-28 |
| Tasks (`pm4 tasks`) | `claude-code/claude-opus-5-5` | 2026-11-28 |
| Acceptance tests | `claude-code/claude-sonnet-5-5` (api, web ×2), checked by `claude-code/claude-opus-5-5`; fixes by `claude-code/claude-opus-5-5` (AC-10, AC-13 compare instants) | 2026-11-28 |

## Open questions
None. OQ-315…OQ-318 are assumed (*Decisions*).

## Run report
Run by `claude-code/claude-opus-5-5`, 2026-11-28, from prototype `99e4301`. Commits: `d1166b5` (spec, tasks, tests), `580e9e7` (T-0186),
`9620750` (test fixes), `6db2ad9` (T-0187), and this report.

**1. Test it.** API on http://localhost:3001 (log `/tmp/pm4-feat-todo-reminders-api.log`), web on http://localhost:3000 (log
`/tmp/pm4-feat-todo-reminders-web.log`), both from `.worktrees/feat-todo-reminders`, local DB migrated (`0014`). Sign in, then
http://localhost:3000/app/notes?tab=todos:
- **New to-do** / **Edit to-do**: set **Remind me on** (date + time, quick picks); a time earlier today → "Pick a time in the future.".
- Set one a minute or two ahead and wait: a toast with **Open** while PM4 has the focus; with desktop notifications on (bell → **Turn on**) and
  another window in front, a desktop notification. Clicking it opens **Edit to-do**.
- While active: the red row, the bell's count, "(n) " in the tab title, the badge; **Reminder due** strip: Mark done, Snooze ▾ (saves and closes),
  Remove reminder. Opening and closing the dialog leaves it active.
- The prototype at http://localhost:3000/proto/app/notes?tab=todos is unchanged.

**2. Assumed decisions** (confirm or change each):
- OQ-315: the API accepts a past `remindAt` (the dialog refuses one; the server doesn't, because of clock skew).
- OQ-316: `hasReminder=false` = no filter.
- OQ-317: no new index for the bell's list.
- OQ-318: clicking a notification with no PM4 window open opens `/app` without the to-do's dialog (the bell lists it there).

**3. Dependencies added:** none.

**4. Deviations:**
- The contract went in at the test step (D13). Existing acceptance tests that this feature breaks got the new fields or mocks: the `Todo` fixtures
  of feat-note-todos and feat-prj-lists (`d1166b5`), and the bell tests of feat-tlog-billable-reminder / feat-tlog-desktop-notifications (`9620750`:
  `GET /todos` answered, `onDesktopNotificationClick` mocked, the offer's new copy D7). Their hashes were refreshed. Re-hashing also updated three
  hashes that were already stale from earlier features (`notes.ac.e2e-spec.ts` in T-0103; `reminder.ac.test.ts`, `day-view.ac.test.tsx` in T-0134).
- AC-10 and AC-13 compare instants, not strings: the prototype writes `remindAt` with its offset (`…+01:00`), which the API accepts.
- AC-13's select pick uses the full pointer sequence (Base UI), changed after `pm4 hash` (`9620750`).

**5. Not done:**
- Owner action: apply migration `0014` on Neon (two nullable columns, expand-only) with the release.
- Review follow-ups (minor, not fixed): a `reminded` PATCH racing a new `remindAt` from another device can mark the new reminder as alerted (the
  client could send the `remindAt` it alerted for); with PM4 out of focus and desktop notifications off, an alert is recorded without being shown
  (as specified: confirm it's what you want); a comment in `notifications-button.tsx` (and its twin) overstates when the dialog closes by itself.

**6. Gates:** `pm4 check --feature`: PASS (7 AC hashes; scope; api lint, format, typecheck, test, test:e2e, build, openapi:export; web lint,
format, typecheck, test, build, api:types; AC-18; twins 171 equal). Review: T-0186 **approve**, T-0187 **approve** (`claude-code/claude-opus-5-5`),
no fix rounds. Implementers: T-0186 `claude-code/claude-haiku-5-5` (1 attempt, A); T-0187 `claude-code/claude-haiku-5-5` (1 attempt + a
main-session test fix, A).

## Changelog
- 2026-11-28: Initial version from prototype `99e4301` (OQ-266; assumed OQ-315…OQ-318).
- 2026-11-28: Approved by an autonomous run; the owner reviews it with the run report.
- 2026-11-28: Run report; review approve for T-0186 and T-0187.
