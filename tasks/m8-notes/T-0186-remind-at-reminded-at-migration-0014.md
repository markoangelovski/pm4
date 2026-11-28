---
id: T-0186
title: remind_at / reminded_at (migration 0014), the repository filter and the service rules
milestone: M8
app: api
status: review
size: S
tier: haiku
implementer: claude-code/claude-haiku-5-5
depends_on: []
feature_spec: specs/06-features/note-todo-reminders.md
spec_row: T1
ac_files:
  - { path: api/test/todo-reminders.ac.e2e-spec.ts, sha256: 0bbf04e43dead8c1bf0042967ed9580b9e05669d0effe952105d83339c7f3816 }
---

# T-0186: remind_at / reminded_at (migration 0014), the repository filter and the service rules

**Tier reason:** Every line is in *Database and service*; copies the `doneAt` path

Work from the brief: `node scripts/pm4.mjs brief T-0186`. Verify with `node scripts/pm4.mjs check T-0186`.

## Implementation notes
_Implementer: what changed, and anything the reviewer should look at._

- Added `remindAt` / `remindedAt` (timestamptz) after `doneAt` in `schema/notes.ts`; generated `0014_todo_reminders.sql` (two `ADD COLUMN`s) and its snapshot and journal entry; applied locally with `npm run db:migrate`.
- `todos.repository.ts`: `TodoValues`, `TodoRow`, `selectRows`, the `update` values type, and the `hasReminder` filter (open and with `remindAt`).
- `todos.service.ts`: `toTodoDto` maps the columns; `list` passes `hasReminder`; `create` stores `remindAt`; `update` applies the reset, `reminded` and the `updatedAt` rule as in the brief.
- AC-1…AC-8: `test/todo-reminders.ac.e2e-spec.ts` and `test/todos.ac.e2e-spec.ts` pass (26 tests).
- Scope FAIL in `pm4 check`: only `web/` files (T2 work by another agent in this worktree); none of the api files are out of scope.

`node scripts/pm4.mjs check T-0186`:
```
ac hashes: ok (1)
scope: FAIL (8 file(s)): web/* files belonging to T2 (another agent's concurrent web work)
api lint: ok · api format:check: ok · api typecheck: ok · api test: ok
api test:e2e: ok · api build: ok · api openapi:export: ok
```

### Attempts
| # | Agent | Result | Summary |
| --- | --- | --- | --- |
| 1 | `claude-code/claude-haiku-5-5` | done | Migration 0014, repository filter, service rules; `pm4 check` passes every gate (scope listed only T-0187's parallel web files and the spec) |

## Review
**Verdict: approve** (reviewer `claude-code/claude-opus-5-5`, 2026-11-28)

- Minor (follow-up, not fixed): `PATCH {reminded: true}` doesn't check which `remindAt` it alerted for. If one tab records an alert just after another device saves a new time, the new reminder counts as alerted and waits 24 h. Possible fix: send the alerted `remindAt` and ignore `reminded` when it no longer matches.

**Implementer assessment**

| Agent | Attempts | ACs first try | Rules kept | Blocks right | Code | Grade | Fit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `claude-code/claude-haiku-5-5` | 1 | yes (AC-1…AC-8) | yes | n/a | Exactly the spec's code; clean | A | right: every line was spelled out |
