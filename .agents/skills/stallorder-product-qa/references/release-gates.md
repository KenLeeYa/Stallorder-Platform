# StallOrder protected release gates

This is a fail-closed sequence. A green earlier run cannot substitute for evidence on the exact released revision.

## Authorization boundary

- A current user request to release authorizes the normal release workflow for the specified change and environments.
- It does not authorize bypassing branch protection, security gates, database Plan/Apply binding, external-provider writes, destructive cleanup, or unrelated changes.
- Historical chat approvals, old Plan digests, and old run IDs are never reusable.
- If a workflow requires an exact confirmation tied to a fresh immutable Plan, obtain or use only authorization that unambiguously names that current operation according to the repository contract.

## Gate 0 — preflight

- Apply the incident rules in `docs/incidents/2026-09-12-dr-production-outage.md`: record the live Primary project, deployment, alias, login, health and QR baseline; recheck them around provider mutations. A pilot with three merchants still requires these checks.
- Fetch/prune remote refs without altering user work.
- Record clean release worktree, branch, HEAD, tree, upstream, open PRs, and relevant worktrees.
- Reconcile other work by patch/tree equivalence; do not merge stale branches wholesale.
- Review the exact diff and migration set. Confirm no test artifacts, local secrets, generated caches, or unrelated files.
- Confirm `.codegraph` status and complete security/performance evidence for the exact revision.

## Gate 1 — local immutable revision

Run repository-declared commands for:

- lockfile install;
- formatting/diff check, lint, UI audit, typecheck;
- focused and full unit/component tests;
- fresh database rebuild, migration contract, pgTAP/RLS, DB lint;
- production guardrails, production build, dependency audit;
- affected Playwright/E2E roles and responsive matrix;
- Staff current/future order boards can coexist. Scope item/action assertions to the selected canonical order ID; a global pane test ID or arbitrary first match can inspect another order. Preserve workflow assertions and fail-on-flaky behavior.
- Staff list assertions must locate the current test's order card, verify selection, and scope visible item panes to that order ID. Hidden duplicate panes must not create locator ambiguity; a visible duplicate order remains an error, never pick an arbitrary first match.
- Business-warning assertions must identify the intended warning, not every `role=alert` on the page: Next.js also renders a route announcer. Preserve the warning text and strict duplicate-business-warning rejection; never select an arbitrary first match, remove accessibility announcements, or relax fail-on-flaky/deadline rules to clear CI.
- performance measurement and security scan/remediation.

Commit only reviewed paths. Re-run any invalidated evidence after merge/rebase/dependency or migration changes.

## Gate 2 — PR and ephemeral Preview

- Release PRs target main. Bind the source tuple and validate the paired ephemeral Preview.
- Required CI and hosted Preview use the same head SHA.
- Preview provisions isolated data, applies reviewed migrations, deploys required Edge Functions/config, and runs read-only plus synthetic smoke without live provider writes.
- Temporary external outage can be retried only with documented evidence and bounded attempts; do not change product code to mask an outage.
- Merge only after all required checks pass and head/base have not drifted.

## Gate 3 — source and Preview proof

Exercise the affected role journeys, scheduled jobs, Edge Functions, QR orders, KDS and printing on the paired Preview. Reconcile the protected main and staging source trees and verify the GitHub Preview run, actual tested tree, migration set and cleanup.

## Gate 4 — Production Plan and Apply

- Create a fresh Production read-only Plan bound to successful Preview rehearsal evidence and the exact main/staging tree.
- Re-run local gates and Production remote dry-run/lint before any write.
- Build an unbound deployment artifact first.
- Apply migrations, verify history/lint, deploy and verify Edge Functions, then promote the exact artifact.
- Execute transaction SQL files with `psql --no-psqlrc --set ON_ERROR_STOP=1 --file`; Supabase CLI 2.109.1 `db query --file` uses a prepared statement and rejects multi-command files. Verify the client is available in CI and exercise both successful Primary backfill and rejected DR backfill through the actual file executor before release.
- Production smoke covers public site/QR plus authenticated critical flows using approved non-destructive test strategy.
- On failure, stop before promotion where possible or execute the repository rollback contract. Never improvise destructive rollback.

## Completion criteria

Release is complete only when all are reconciled:

- PR/branch/tree and deployed artifact;
- migration set/history and remote lint;
- Edge Functions/jobs/config flags;
- Production live smoke;
- immutable Plan/Apply receipts;
- verified Primary recovery target and Preview rehearsal;
- no newly discovered high/critical security finding;
- no unresolved functional or responsive regression.

Report every `not evaluated` area. Workflow success alone is insufficient.
