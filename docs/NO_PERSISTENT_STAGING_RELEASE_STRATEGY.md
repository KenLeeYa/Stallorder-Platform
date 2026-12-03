# No-Persistent-Staging Release Strategy

新版目標與切換順序見 [ADR-007](adr/ADR-007-main-pr-acceptance-and-production-approval.md)。各項切換須另經 KY 授權。在對應 gate 完成遷移前，依本手冊現行驗收及回復規則操作。

## Current status

StallOrder has completed the Preview handoff:

```text
Local Development
+ Paired Supabase and Vercel Preview validation
+ staging Git branch source-tree gate
+ Production
```

The `staging` Git branch remains the source-tree promotion gate, but
`staging.qidaigo.com` is no longer a required runtime validation environment.
The former Staging Supabase project is now Production DR and must never receive
synthetic Preview fixtures or act as an online Staging target.

Read-only inspection on 2026-09-01 found that the legacy hostname still had a
Cloudflare CNAME and a verified Vercel domain bound to Git branch `staging`, but
its health route returned `404 DEPLOYMENT_NOT_FOUND`. `dr.qidaigo.com` had no
DNS or Vercel binding. This is stale configuration, not a working Staging or DR
runtime.

## Target state

After the exit criteria in this document pass:

```text
Local Development
+ Ephemeral Release Validation
+ Production Primary
+ Production DR
```

The target does not remove validation. It replaces a permanently running test
site with isolated, data-less resources that exist only for a Pull Request or a
manual validation run.

## Pull Request validation flow

The workflow in `.github/workflows/ephemeral-preview.yml` provides the database
portion of the release gate:

```text
Same-repository Pull Request
-> install with Node 24
-> create or reuse a data-less Supabase Preview Branch
-> mask generated credentials
-> apply all reviewed migrations through session mode
-> load deterministic synthetic fixtures only after verifying the branch is not the parent
-> compare migration history
-> run pgTAP
-> run database lint
-> deploy Edge Functions to the isolated branch
-> generate Prisma Client
-> run TypeScript validation
-> build against isolated configuration
-> retain the branch while the Pull Request is open
-> delete it when the Pull Request closes
```

Database lint fails on warnings in the application-owned `public`,
`app_private` and `internal` schemas. Supabase- and extension-owned schemas are
excluded because their lifecycle and bundled function definitions are not
controlled by this repository.

Manual workflow runs always remove their branch at the end.

## Trust boundary

The cloud validation job runs only when:

- the Pull Request branch belongs to `KenLeeYa/Stallorder-Platform`; or
- an authorized operator starts `workflow_dispatch`.

The Supabase Personal Access Token is scoped to the `Preview` GitHub
Environment and is injected only into Supabase management steps. It is not
available to `npm` install, TypeScript or build steps.

Generated branch connection values are masked before they are written to
`GITHUB_ENV`. They must never be printed, uploaded as artifacts or copied into
Pull Request text.

Fork Pull Requests receive the ordinary local CI checks only and do not receive
cloud credentials.

## Data policy

Preview Branch creation must always use:

```text
with_data=false
```

Forbidden Preview data:

- Production customer orders
- Production Auth users
- Production Storage objects
- Production customer notes or phone numbers
- Production payment references
- Production sessions
- Production provider secrets

Only deterministic synthetic fixtures may be added. The local demonstration
seed must not be applied to Production Primary or Production DR.

## Migration policy

All migrations must be new, ordered files. Applied migration files are
immutable.

Release migrations use:

```text
expand
-> migrate/backfill
-> deploy compatible application
-> verify
-> contract in a later release
```

The application rollback window must remain compatible with the expanded
database schema. An application rollback is not a substitute for an incompatible
database rollback.

The 2026-07-29 feasibility run found that the Supabase automatic Branching
workflow stopped after migration 50. The repository workflow therefore performs
an explicit `db push --include-all` against the isolated session-mode endpoint
and then verifies the resulting history.

## Vercel Preview requirement

The repository workflow creates a Vercel Preview with the generated connection
values from the same Pull Request's data-less Supabase Preview Branch. It then
runs synthetic OAuth, webhook, order, KDS and payment checks before cleanup. A
Vercel Preview must never point to:

- Production Primary
- Production DR
- persistent Staging

Generated credentials are masked and remain inside the workflow environment;
they are not written to the repository, Pull Request or artifacts.

## Legacy hostname retirement

- Keep `app.qidaigo.com` as the sole customer-facing Production hostname.
- Reserve `dr.qidaigo.com` for protected operator-only DR validation after a
  DR-configured deployment, access protection, backend identity, epoch and
  fencing checks pass.
- Do not bind `dr.qidaigo.com` directly to Git branch `staging` and do not
  redirect `staging.qidaigo.com` to `dr.qidaigo.com`.
- Remove the old Vercel branch domain and Cloudflare DNS record only through a
  separately reviewed domain Plan/Apply with before-state and rollback.

See [ADR-005](adr/ADR-005-dr-hostname-and-environment-domain-policy.md).

## Feature rollout

New resilience behavior follows:

```text
database expansion
-> application deployed with flag disabled
-> system canary
-> selected internal Organization/Stall
-> measured percentage rollout
-> broader rollout
```

Emergency kill switches expire automatically and require a reason, actor and
audit event.

## System canary

No Production canary identity is created by this workflow.

When a canary is separately approved, it must be:

- hidden from public discovery;
- marked `is_test=true`;
- excluded from merchant revenue and billable usage;
- excluded from payout and payment reconciliation;
- prevented from sending customer notifications;
- restricted to a dedicated Stall, QR and payment method.

The existing `orders.is_test` behavior is reusable, but a dedicated canary
bootstrap and teardown procedure is still required.

## Promotion sequence

1. Local CI passes.
2. The Pull Request's paired Supabase and Vercel Preview validation passes.
3. The exact source tree is merged to the `staging` Git branch.
4. The Staging push repeats deterministic local readiness checks but does not
   connect to the Production DR candidate.
5. A `staging` to `main` Pull Request repeats CI and paired Preview validation.
6. The exact verified Staging tree is promoted to `main`.
7. Run the protected DR schema Plan/Apply and verify fenced DR first.
8. Run the Production Readiness Plan/Apply, bound to that DR schema run, to
   migrate Primary and promote compatible code while new feature writes remain
   disabled.
9. Run the upgrade-only replication Plan/Apply, bound to the successful
   Production run, then require snapshot/readiness success before canary or
   feature enablement.

The automatic `main` push only creates an early Production Plan signal; it does
not apply a database migration or deploy Production.

## Rollback

- Vercel application rollback uses a previously verified, schema-compatible
  deployment.
- A feature regression first disables its server-side flag.
- A migration regression follows the migration-specific forward-fix or restore
  runbook.
- Preview Branches may be deleted and recreated because they contain only
  synthetic data.
- Production Primary and Production DR are never reset by CI.

## Persistent Staging exit criteria

Persistent Staging may be removed only after all of the following are true:

1. At least three consecutive Pull Requests pass the ephemeral database
   workflow.
2. Vercel Preview uses the matching Preview Branch and never a Production URL.
3. Edge Functions deploy and smoke successfully on Preview.
4. Authentication uses a safe Preview configuration or approved OAuth mock.
5. QR, Staff, KDS, merchant and admin smoke tests pass on Preview.
6. Migration history and database lint pass.
7. Preview Branch deletion on Pull Request close is observed.
8. No Preview resource remains after a manual run.
9. GitHub `Preview` and `production` Environments have appropriate approval and
   branch protection.
10. Production rollback and incident procedures are exercised.
11. The user explicitly approves decommissioning persistent Staging.

## Current limitations

- GitHub Environment protection reviewers are not configured.
- Production DR is an existing standby. Bootstrap remains available only for a
  separately approved first-time creation or rebuild, not routine releases.
- A measured Production failover RTO/RPO does not exist until the protected DR
  drill succeeds.
- Primary and DR are both in Tokyo, so this design does not cover a complete
  regional outage.
