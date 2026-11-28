---
id: T-0186
title: remind_at / reminded_at (migration 0014), the repository filter and the service rules
milestone: M8
app: api
status: ready
size: S
tier: haiku
implementer: —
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

### Attempts
| # | Agent | Result | Summary |
| --- | --- | --- | --- |

## Review
_Filled in by `review-feature`._
