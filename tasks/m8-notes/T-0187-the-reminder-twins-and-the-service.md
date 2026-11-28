---
id: T-0187
title: The reminder twins and the service worker's click message
milestone: M8
app: web
status: review
size: S
tier: haiku
implementer: claude-code/claude-haiku-5-5
depends_on: []
feature_spec: specs/06-features/note-todo-reminders.md
spec_row: T2
ac_files:
  - { path: web/features/notes/reminders.ac.test.ts, sha256: 3659aa549d9a1d6f16609c4d966ff2592f76fc877f3daf31848644e159d29c79 }
  - { path: web/features/notes/use-todo-reminders.ac.test.tsx, sha256: 54ee3f600d934d6e65080839e58675fb5501fb2b6d4ade7a59b2c08bd78f8628 }
  - { path: web/features/notes/components/todo-reminder-dialog.ac.test.tsx, sha256: 1af1ef67db01895a85279dbd28023b3e3269cf2af884fa0223ea9aa748548a61 }
  - { path: web/features/time/components/notifications-button-todos.ac.test.tsx, sha256: 80c004b15b05e8a68b8fd93587d7508796fba87f551a9c38bd883529188ecbd2 }
  - { path: web/features/system/desktop-notifications-click.ac.test.ts, sha256: 0694fc77550866b8a19f1ac699b040afa7acd14a33c174b7f5d4908be4fa465e }
  - { path: web/sw/service-worker-click.ac.test.ts, sha256: d811849fa3fe708126c454351444e8f102fe84bd028311c22c3716ec4a8c285f }
---

# T-0187: The reminder twins and the service worker's click message

**Tier reason:** A `sed` copy by the command in *Web*; the worker code is spelled out

Work from the brief: `node scripts/pm4.mjs brief T-0187`. Verify with `node scripts/pm4.mjs check T-0187`.

## Implementation notes
_Implementer: what changed, and anything the reviewer should look at._

- Twins of the prototype (`sed` import rewrite + Prettier): `features/notes/{api,schemas,reminders,use-todo-reminders}.ts`, `components/{remind-at-field,reminder-due,todo-form-dialog,todo-row}.tsx`, `features/system/desktop-notifications.ts`, `features/time/components/notifications-button.tsx`.
- `sw/service-worker.js`: `focusApp` → `openFromNotification`, which posts `pm4-notification-click` with the tag to the focused window (OQ-318: none when it opens a new one).
- `pm4 check T-0187` (main session, after the test fixes): ac hashes ok (6), lint, format, typecheck, test, build, api:types ok, AC-18 ok, twins ok (171 equal); scope listed only the spec, committed separately.

### Attempts
| # | Agent | Result | Summary |
| --- | --- | --- | --- |
| 1 | `claude-code/claude-haiku-5-5` | BLOCKED: test | Twins and worker done; existing bell tests' mocks rejected `GET /todos`, AC-13 picked the select option with a bare click |
| 2 | `claude-code/claude-opus-5-5` | test fix | Main session fixed the acceptance tests (commit `9620750`, re-hashed); attempt 1's code, unchanged, passes `pm4 check` |

## Review
**Verdict: approve** (reviewer `claude-code/claude-opus-5-5`, 2026-11-28)

- Minor (owner to confirm): with PM4 out of focus and desktop notifications off, nothing shows, yet the alert is recorded (`reminded`), so the next toast comes 24 h later; the bell and the red row still show it. As specified (D5, the prototype).
- Minor (comment, twin of the prototype): `notifications-button.tsx` says the dialog closes when the to-do is handled meanwhile; that holds for toast and notification clicks, not for a click in the popover (which keeps a snapshot).

**Implementer assessment**

| Agent | Attempts | ACs first try | Rules kept | Blocks right | Code | Grade | Fit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `claude-code/claude-haiku-5-5` | 1 (+ a main-session test fix) | no: blocked by the acceptance tests, then passed with its code unchanged | yes | yes: `BLOCKED: test` was a real gap | Exact twins; worker as specified | A | right: a sed copy plus a spelled-out worker change |
