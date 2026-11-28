---
id: T-0187
title: The reminder twins and the service worker's click message
milestone: M8
app: web
status: ready
size: S
tier: haiku
implementer: —
depends_on: []
feature_spec: specs/06-features/note-todo-reminders.md
spec_row: T2
ac_files:
  - { path: web/features/notes/reminders.ac.test.ts, sha256: 3659aa549d9a1d6f16609c4d966ff2592f76fc877f3daf31848644e159d29c79 }
  - { path: web/features/notes/use-todo-reminders.ac.test.tsx, sha256: 54ee3f600d934d6e65080839e58675fb5501fb2b6d4ade7a59b2c08bd78f8628 }
  - { path: web/features/notes/components/todo-reminder-dialog.ac.test.tsx, sha256: e76e0427808e9b5f419fd067908aa4b469559786eb3ac0a833a36147fd8d3440 }
  - { path: web/features/time/components/notifications-button-todos.ac.test.tsx, sha256: 80c004b15b05e8a68b8fd93587d7508796fba87f551a9c38bd883529188ecbd2 }
  - { path: web/features/system/desktop-notifications-click.ac.test.ts, sha256: 0694fc77550866b8a19f1ac699b040afa7acd14a33c174b7f5d4908be4fa465e }
  - { path: web/sw/service-worker-click.ac.test.ts, sha256: d811849fa3fe708126c454351444e8f102fe84bd028311c22c3716ec4a8c285f }
---

# T-0187: The reminder twins and the service worker's click message

**Tier reason:** A `sed` copy by the command in *Web*; the worker code is spelled out

Work from the brief: `node scripts/pm4.mjs brief T-0187`. Verify with `node scripts/pm4.mjs check T-0187`.

## Implementation notes
_Implementer: what changed, and anything the reviewer should look at._

### Attempts
| # | Agent | Result | Summary |
| --- | --- | --- | --- |

## Review
_Filled in by `review-feature`._
