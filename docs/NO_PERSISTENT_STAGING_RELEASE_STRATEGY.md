# No-Persistent-Staging Release Strategy

## Current policy (2026-12-02)

Kenny approved Production Primary plus per-PR, data-less Supabase and Vercel Previews. The Git `staging` ref supplies the existing source-tree check. There is no persistent Staging or DR runtime in the target architecture. Provider retirement is tracked separately. See [ADR-007](adr/ADR-007-retire-dr-preview-branch-only-staging.md).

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
-> exercise the paired Vercel deployment and verify cleanup of both owned resources
```

Database lint fails on warnings in the application-owned `public`,
`app_private` and `internal` schemas. Supabase- and extension-owned schemas are
excluded because their lifecycle and bundled function definitions are not
controlled by this repository.

Only the run that owns a dedicated resource may delete it. The historical shared delivery rehearsal has a separate retention contract.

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
seed must not be applied to Production Primary.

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
- persistent Staging

Generated credentials are masked and remain inside the workflow environment;
they are not written to the repository, Pull Request or artifacts.

## Retired hostnames

Remove the exact obsolete DNS records, Vercel domains and Cloudflare Access resources for `staging.qidaigo.com` and `dr.qidaigo.com` during the separately authorized retirement. Verify the Primary project, aliases, backend and real public paths before and after that operation.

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

Open the release PR against `main`. Bind its reviewed base and head to the protected Preview environment as described in ADR-007. Run database and affected user journeys on its paired Preview. The Production workflow checks the same main/staging Git tree and verifies the owner-run Preview migration receipt before obtaining temporary Primary database access. An approved manual Apply must use the same successful Preview run and attempt, pending SQL and immutable Production Plan. Main pushes run local verification only.

## Rollback

- Vercel application rollback uses a previously verified, schema-compatible
  deployment.
- A feature regression first disables its server-side flag.
- A migration regression follows the migration-specific forward-fix or restore
  runbook.
- Preview Branches may be deleted and recreated because they contain only
  synthetic data.
- Production Primary is never reset by CI.

## Release evidence

Record the exact Preview run and artifact, matching source and migration trees, protected Plan and Apply IDs, deployed revision, live Primary login, valid QR/order and other affected flows. Use the incident and rollback runbooks for recovery.
