> **Superseded — 2026-12-02.** Kenny 決定刪除常駐 DR，改由每個 PR 的 Supabase Preview branch 與 Vercel Preview 驗證。現行決策見 [ADR-007](adr/ADR-007-retire-dr-preview-branch-only-staging.md)。下文保留歷史內容。

# Production DR Automation

## Scope

StallOrder uses one writable Supabase Primary project and one asynchronous,
read-only Supabase DR project. Both projects are currently in Tokyo
`ap-northeast-1`; therefore this protects against a project-level failure, not
a complete Tokyo regional outage. Vercel Functions remain in `hnd1`.

The persistent test environment has been replaced by the paired ephemeral
Preview workflow:

```text
Pull Request
-> data-less Supabase Preview Branch
-> reviewed migrations and synthetic fixtures
-> matching Vercel Preview
-> synthetic OAuth, webhook, order, KDS and payment checks
-> automatic cleanup when the Pull Request closes
```

Production DR operations never use a Preview Branch and may run only from the
verified `main` tree after it matches `staging`.

## Protected DR operator entry

For an already running `stallorder-dr` project, use the same workflow's separate
`plan-update` / `update` operations with `PLAN_DR_OPERATOR_UPDATE` /
`UPDATE_PROTECTED_DR_OPERATOR_ENTRY`. The Plan binds the existing project,
healthy recovery deployment, Primary snapshot, read-only runtime, DNS and Access
policy. It adds a designated-operator email requirement while retaining the
Cloudflare-account-member requirement. Candidate validation precedes policy
and alias changes; rollback restores only changes attributable to that update.
It never recreates or deletes the project, Access application or DNS.
See [health authorization and rollout order](HEALTH_ADMIN_DASHBOARD_20260916.md).
Primary availability probes now use the body-free `/api/connectivity`;
diagnostic health APIs require platform administrator authentication.

The following sequence describes first-time bootstrap only; its old
account-member policy is narrowed by the separate existing-project update.

`.github/workflows/production-dr-operator-entry.yml` is the independent
domain/runtime workflow for `dr.qidaigo.com`. It is not a database promotion
and must never move `app.qidaigo.com`.

1. Merge the exact change through `staging`, CI, paired Ephemeral Preview and
   Playwright, then promote the identical tree to `main`.
2. Dispatch `plan` with `PLAN_DR_OPERATOR_ENTRY`. The read-only job records the
   current Vercel/Cloudflare state, the exact commit/tree, DR database identity,
   read-only role, writer fence, epoch, rollback state, and Plan digest.
3. Review the one-day Plan artifact. Apply requires that Plan run ID plus
   `CREATE_PROTECTED_DR_OPERATOR_ENTRY`; current provider state and tree must
   still match its digest.
4. Plan fails closed unless the Cloudflare Zero Trust organization is already
   enabled and its Cloudflare identity provider is restricted to current
   Cloudflare account members. Apply creates a one-hour Access service token
   and a self-hosted `dr.qidaigo.com` application with separate account-member
   Allow and temporary Service Auth policies.
5. Apply creates a separate, Git-unlinked `stallorder-dr` Vercel project and
   reads back Standard protection (`all_except_custom_domains`) before linking
   or deploying. `vercel.dr.json` contains no Crons. The generated deployment
   URL remains protected by Vercel, while the custom hostname is protected by
   Cloudflare Access.
6. The exact deployment receives the Plan-bound Access team domain and
   application audience. Its proxy validates the `Cf-Access-Jwt-Assertion`
   signature, issuer and audience for `dr.qidaigo.com`; an unexpected custom
   hostname fails closed. This prevents a public-origin bypass from trusting a
   forged Access header.
7. Apply checks DR Auth and Storage health and lists every DR Edge Function as
   `ACTIVE`, binds the hostname, promotes the exact staged deployment to its
   custom domains, and creates the exact Cloudflare CNAME as DNS-only with the
   Plan-bound 60-second TTL; provider readback must confirm that TTL. A
   configured-domain flag is not treated as certificate readiness: Apply also
   performs a real HTTPS request while the record is DNS-only and requires the
   DR proxy's fail-closed `403`, `no-store`, and Vercel routing evidence. Only
   then does Apply update that same record ID to **proxied**, read back its identity and proxy state,
   prove unauthenticated edge denial, and run the operator probe with the
   temporary service token. The token and its Service Auth policy are then
   deleted and read back as absent.
8. Only after those checks pass does Apply retire the stale
   `staging.qidaigo.com` binding/record and prove `app.qidaigo.com` is healthy.

Any failure automatically restores the legacy staging state and deletes only
the exact Vercel project, DNS record, Access application and QA service-token
IDs created by that run. The rollback never changes a database writer role.
The Access application and DNS record are never created when Access is disabled,
the identity provider is not account-member restricted, the token lacks the
required permissions, or Standard deployment protection cannot be read back.

Apply `34648606836` exposed a Vercel project-isolation defect: writing a new
`.vercel/project.json` did not override the workflow-level
`VERCEL_PROJECT_ID`, so a DR deploy/promote could target the Production project
and move the Primary alias. Plan schema 3 closes that path by recording the
exact healthy `app.qidaigo.com` alias, deployment and health response. Every
Vercel CLI subprocess now explicitly receives the intended team and project
IDs; the generated deployment is read back from the Vercel API and must belong
to the new `stallorder-dr` project, be a ready Production deployment and match
the exact deployment hostname before promotion. Apply rechecks the Plan-bound
Primary before and after deployment and promotion and during final readback.
An existing deployment marked `backend_target=DR` is never accepted as a
Primary baseline, even if its health endpoint later returns HTTP 200.
Schema 2 Plan artifacts are invalid and must not be reused.

Rollback may restore the recorded Primary deployment only when the currently
bound deployment is attributable to that exact Plan (matching
`dr_plan_digest`, `source_commit`, `backend_target=DR`, source project and
alias/deployment identity). An unrelated Primary change is treated as a
concurrent Production release and stops with
`DR_ENTRY_PRIMARY_CONCURRENT_CHANGE`; it is never overwritten. A rollback is
complete only after the Primary alias, deployment identity and HTTP 200 health
state exactly match the Plan snapshot and all DR resources and legacy staging
state also pass readback.

The Create Project request contains only fields supported by Vercel's current
`/v11/projects` schema. Node.js `24.x` and Standard protection are set together
by Update Project after the created project ID is validated. A failed Apply
evidence file records only the internal failure stage and a short allowlisted
provider error code; it never records provider response text, service-token
credentials, authorization headers, JWTs or request payloads. The earlier
`All Deployments` design and its failed Apply evidence remain historical input;
they no longer define the DR access boundary.

The authenticated generated-deployment probe relies on the workflow-scoped
`VERCEL_TOKEN` environment variable. Do not pass `--token` to `vercel curl`:
Vercel CLI 56.3.1 forwards that option to the underlying curl process, which
rejects it before the probe runs. Apply `34557436938` demonstrated this failure
and completed its exact-resource rollback before the invocation was corrected.
Apply `34714729792` later deployed to the correct independent DR project but
stopped with `DR_ENTRY_PROBE_JSON_MISSING`. Its resources were rolled back and
independently read back as absent; the Primary alias and healthy deployment
remained unchanged. That receipt did not retain the HTTP response status, so it
does not establish whether the generated-deployment request was denied or
redirected. Local requests through the same CLI 56.3.1 reproduced the identical
old error for both an empty HTTP 403 and an empty HTTP 307.

The generated-deployment probe now passes native curl flags after `--`, captures
HTTP status and content type separately from the body, and requires HTTP 200
with JSON before checking DR readiness. It does not follow redirects or accept
an HTTP error merely because its body contains JSON. Failure evidence contains
only the status, an allowlisted content-type category, body byte count and the
probe stage; no body, cookies, redirect URL or credentials are retained. Missing
transport metadata and malformed JSON also fail closed. A fresh protected
Plan/Apply is still needed to determine and resolve any live provider/runtime
failure; this diagnostic correction alone is not a successful DR publication.

Apply `34721025820` identified HTTP 302 at the generated-deployment probe and
rolled back completely. Vercel account events show the DR automation credential
was created only after the build, at 21:52:34.348 UTC; the DR project was deleted
at 21:52:35.902 UTC after the failed request. The CLI waits only one second after
generating the credential. This establishes the problematic ordering, not the
provider's internal propagation delay or the redirect destination.

Apply now prepares the automation credential through the project-scoped
[Protection Bypass API](https://vercel.com/docs/rest-api/projects/update-protection-bypass-for-automation)
before building. It reads the credential back from the exact new DR project,
then supplies it only to the generated-deployment probe through the child
environment. An inherited automation credential from another project is never
used. The credential stays in memory and is not added to the Plan, evidence,
command arguments or application configuration. No extra retry, redirect
following or relaxation of HTTP/readiness/access gates is introduced. Failure
evidence classifies a redirect as `NONE`, `VERCEL_AUTH` or `OTHER` without saving
its URL or query. A fresh live Apply must still prove the corrected sequence.

Apply `34592363378` later proved why the direct HTTPS gate is necessary: Vercel
reported the custom domain configured before its origin certificate was ready,
so Cloudflare Access admitted the QA token but the proxied origin handshake
returned `525`. The corrected order waits for an actual DNS-only HTTPS handshake
and protected application response before enabling the Cloudflare proxy.
Apply `34607558544` then reached that gate and Vercel issued the certificate, but
the protected route never became ready because the deployment had intentionally
used `--skip-domain` and remained staged. Vercel's
[documented production flow](https://vercel.com/docs/cli/alias#preferred-production-commands)
requires an explicit `vercel promote` after `--prod --skip-domain`; Apply now
promotes only the exact deployment URL after the new project exposes the
Plan-bound DR hostname, before creating DNS or enabling Cloudflare proxying.
Apply `34624546397` then stopped immediately after the domain-add request when
the separate project-domain collection had not produced the required exclusive
readback. The promotion guard now retries a collection containing no custom
domain for a bounded period. Apply `34637017472` proved that Vercel's
[automatic `.vercel.app` project domain](https://vercel.com/docs/domains/working-with-domains)
is also present in that collection. The guard therefore permits Vercel-managed
`.vercel.app` domains while requiring exactly one custom domain equal to the
Plan-bound DR hostname. It still fails immediately for any other custom domain,
duplicate Plan hostname or malformed entry, and times out without promoting if
the Plan hostname never becomes visible.
Apply `34648606836` passed that readback and reached the direct Vercel TLS gate,
but exhausted its original 30 attempts before the origin certificate became
ready. Vercel documents that DNS convergence and automatic certificate issuance
can each take a few minutes. The direct HTTPS gate now makes 90 attempts
separated by ten seconds while retaining the exact `403`, `no-store` and Vercel
origin checks. The workflow remains bounded by its 45-minute job timeout.

## Protected workflow

`.github/workflows/production-dr-operations.yml` has five protected Plan/Apply
pairs: DR schema, incremental replication, bootstrap, drill and Storage canary.
All use the GitHub `production` environment and serialized concurrency.

Every write operation requires two separate workflow runs:

1. run the matching `plan-*` operation with `PLAN_PRODUCTION_DR`;
2. review the uploaded dry-run artifact;
3. run the matching Apply operation from the same `main` commit with the Plan
   run ID and its operation-specific confirmation.

The receipt expires after 24 hours and binds the repository, workflow, Plan
run, commit, exact Staging tree, operation and non-sensitive parameters.
Bootstrap also binds `resume_backup_run_id`. Apply is rejected for a failed,
expired, replay-self, cross-workflow, cross-commit or non-owner Plan.

### Routine additive release order

1. Complete local and paired Preview QA.
2. Run `plan-dr-schema`, then `dr-schema` with
   `APPLY_PRODUCTION_DR_SCHEMA` and the reviewed Plan run ID.
3. Run `Production Readiness` Plan/Apply with that successful DR schema run ID.
4. Keep new feature writes disabled after the compatible application deploy.
5. Run `plan-incremental-replication` with the successful Production run ID,
   then `incremental-replication` with its Plan run ID and
   `UPGRADE_PRODUCTION_DR_REPLICATION`.
6. Enable a canary or feature only after snapshot/readiness verification.

`dr-schema` performs the DR migration list, fail-closed additive SQL check,
exact pending-file/content digest, `db push --dry-run`, and database lint again
before Apply and compares their immutable digest with the Plan. It
pushes only ordinary pending migrations, then repeats list, dry-run and lint.
It never resets, seeds, uses `--include-all`, or tears down replication.

Incremental replication is upgrade-only. It requires a successful immutable
Primary-migration evidence artifact and existing reviewed publication and
subscription objects. Its live Plan and Apply validate exact relation/column
scope, replica identities, subscription flags and endpoint identity. They also
require every published table/column to exist physically on DR, forbid
`hostaddr`, and require `sslmode=require` plus `row_security=off`. The approved
Plan is reconfirmed byte-for-byte immediately before mutation.

Incremental release receipts also bind `syncPublicOrderRuntime: true`. After
replication catches up, the same approved revision synchronizes the three
verified original public-order secrets from Primary to DR, derives allowed
origins from `APP_BASE_URL`, and reads back all eight runtime setting digests.
It then deploys the reviewed DR Edge Functions and verifies their ACTIVE
state before declaring readiness. This runtime-only operation does not change
Primary secrets, database/provider credentials, Auth settings, project names,
or application domains, and never resets or seeds DR. The source originals
must match Primary metadata before the first write; target readback failure
stops readiness. Artifacts contain verification results and function metadata,
never secret values or masking directives.

### `bootstrap`

Plan operation: `plan-bootstrap` with `PLAN_PRODUCTION_DR`

Confirmation: `CREATE_PRODUCTION_DR`

Bootstrap is retained only for first-time creation or a separately approved DR
rebuild. Routine schema releases must use `dr-schema` followed by the
upgrade-only incremental replication operation; they must not reset DR.

1. Require the exact verified Staging tree.
2. Create encrypted logical backups of Primary and the former Staging project,
   including public data plus Auth and Storage metadata.
   Before any reset, require identical Primary/DR Storage object inventories
   and one healthy `MIRRORED` manifest with matching checksums for every live
   object. An empty inventory passes the same proof.
3. Restore-test both public data backups against the reviewed migrations,
   restoring their matching `auth.users` dependency first, and validate every
   archive before encryption.
4. Upload only encrypted backup artifacts.
5. Remove incomplete logical replication, reset the former Staging project's
   application schema, then prove that the Supabase-managed Storage object
   inventory and its pre-reset digests are unchanged before continuing.
   Project-owned `app_private` and `internal` schemas, extensions and `public`
   routines, views, relations, sequences and types are dropped one statement
   per autocommit before the CLI reset. Locks are released between statements
   instead of exhausting shared lock memory; Supabase-managed Auth and Storage
   schemas are not pre-dropped.
6. Configure DR Auth redirects, Edge secrets and Edge Functions.
7. Enable database writer fencing.
8. Create the least-privilege logical-replication role, publication and
   subscription. The `profiles` publication excludes the Primary-only
   `auth_user_id`; DR resolves its own Auth users through
   `profile_auth_identities`.
9. Wait for every relation to reach ready state and prove LSN/canary catch-up.
10. Reserve DR sequences and run the readiness gate.

If bootstrap fails after the encrypted backup artifact was uploaded and after
the former Staging conversion began, rerun `bootstrap` with
`resume_backup_run_id` set to that verified workflow run. The workflow accepts
the artifact only when:

- it belongs to an ancestor of the current verified `main` commit;
- its metadata records a successful former Staging restore test and encryption;
- all three former Staging encrypted dump checksums pass;
- all three archives decrypt with the protected key and pass PostgreSQL 17
  archive validation;
- the recorded former Staging Storage inventory was empty under the legacy
  contract, or the artifact contains a complete mirror proof with equal object
  inventories, matching manifest checksums and no pending/invalid manifest;
- the current Primary object and manifest digests still match that proof.

Resume mode creates and restore-tests a fresh Primary backup. It reuses only the
verified, encrypted former Staging backup and does not treat a partially reset
DR candidate as a new recovery source.

### `drill`

Plan operation: `plan-drill` with `PLAN_PRODUCTION_DR`

Confirmation: `MEASURE_PRODUCTION_DR`

1. Prebuild Primary, DR and Primary-failback Vercel deployments without moving
   domains.
2. Promote the DR-aware Primary deployment and verify it.
3. Write and replicate a final RPO canary.
4. Freeze Primary writes and capture the authoritative freeze timestamp.
5. Wait until DR replay reaches the post-freeze WAL LSN.
6. Disable the one-way subscription and capture a business-table write
   fingerprint.
7. Promote the DR database, then promote the prebuilt DR Vercel deployment.
8. Poll the public availability endpoint to measure actual RTO.
9. Run only read-only Production smoke tests.
10. Prove the DR business fingerprint did not change.
11. Freeze DR, reconcile drill audit events, restore Primary, re-enable
    replication and validate Primary.

The workflow refuses automatic failback if DR business data changed. This
prevents silent loss of DR-era writes.

### `storage-canary`

Plan operation: `plan-storage-canary` with `PLAN_PRODUCTION_DR`

Confirmation: `PROVE_STORAGE_DR`

1. Require the exact verified Staging tree.
2. Build temporary protected Primary and DR database connections through the
   authenticated Supabase Management API.
3. Export current Primary and DR Storage credentials without printing them.
4. Run and record a no-write dry-run plan.
5. Upload one random JSON object containing no customer data to the dedicated
   `system-canary/storage` prefix.
6. Create the normal manifest and replication outbox job.
7. Wait for the deployed Production replication cron to mark the manifest
   `MIRRORED`.
8. Download both objects and compare their SHA-256 checksums.
9. Delete both objects and the Primary manifest/outbox records.
10. Wait for the manifest deletion to replicate to DR.

The canary fails if byte checksums differ, the outbox reaches `FAILED`, the
timeout is exceeded or cleanup is incomplete. Its artifact contains only a
random canary identifier, checksums, duration, high-level status and cleanup
result.

## RTO and RPO definitions

- RTO starts at the committed Primary write-freeze timestamp and ends when the
  public Production availability endpoint reports the DR backend and expected
  promotion epoch.
- Database RPO is zero only when DR replay is at or beyond the post-freeze
  Primary WAL LSN and the canary row is present.
- Canary replication latency is reported separately from RPO.
- Failback time starts at the committed DR freeze timestamp and ends when the
  public Production endpoint reports the restored Primary epoch.

No report may claim measured RTO or RPO until the workflow artifact contains
`production-dr-result.json`.

## Required protected configuration

GitHub `production` environment secrets:

- `SUPABASE_ACCESS_TOKEN`
- `DR_SUPABASE_DB_PASSWORD`
- `PRIMARY_REPLICATION_PASSWORD`
- `DR_BACKUP_ENCRYPTION_KEY`
- `VERCEL_TOKEN`
- `CLOUDFLARE_API_TOKEN`

GitHub `production` environment variables:

- `PRIMARY_SUPABASE_PROJECT_REF`
- `DR_SUPABASE_PROJECT_REF`
- `APP_BASE_URL`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_ZONE_ID`

The Cloudflare API token is least privilege and must cover only the selected
account/zone with `Access: Apps and Policies Write`, `Access: Service Tokens
Write`, `Access: Organizations, Identity Providers, and Groups Read`, and DNS
Edit. Enabling a Zero Trust organization or accepting provider terms is a
one-time account-owner prerequisite, not an implicit side effect of DR Apply.

Values must never be committed or printed. Database URLs are assembled at run
time and masked before use. The workflow retrieves each project's current
Supavisor and database endpoints from the authenticated Supabase Management
API; it does not hard-code a regional Pooler hostname. Primary administrative
connections use the PAT through Supabase Temporary Access with a two-hour
`postgres` mapping that is renewed per operation. Production application
connections continue using Vercel's existing encrypted database variables;
the DR workflow does not reset or disclose that password.

## Recovery

Before DR database promotion, any failed step:

1. restores the Primary writer fence,
2. re-enables the DR subscription,
3. closes the time-bounded failover flag,
4. promotes the previously verified Primary deployment, and
5. waits for the public endpoint to report Primary.

After DR traffic is active, automatic Primary failback is allowed only after
the before/after business fingerprint matches. Otherwise keep the current
writer fenced and follow `PRODUCTION_FAILBACK_RUNBOOK.md`.

## Artifacts

Bootstrap uploads AES-256-CBC encrypted logical backups and SHA-256 files.
It permits non-empty Storage only when the manifest/outbox mirror proves every
live object is present on both projects with matching checksums. Because the
remote reset targets the application schema while Supabase-managed Storage is
retained, the workflow records object and manifest digests before reset and
requires the exact same digests immediately afterward. It stops before DR
configuration if any count, path, status or digest changes. The protected
`storage-canary` operation proves real object bytes and cleanup independently
of database row replication.
DR schema Apply uploads `production-dr-schema-evidence.json`. A successful
Production release consumes that evidence and uploads
`production-primary-migration-evidence.json`; incremental replication consumes
the latter before it can create its live Plan or Apply. These files contain
only immutable run, commit, tree, operation and completion evidence.
Drill uploads sanitized JSON and Markdown evidence, including measured RTO,
RPO, failback time, deployment URLs, smoke results and replication state.

## DNS-only 到 Cloudflare Proxy 的連線交接

`DOMAIN-DR-PROBE-009` / `QA-REL-05`：2026-09-13 Apply `34728920286`
已通過獨立 DR generated deployment、唯讀 operator probe 與 Vercel 憑證驗證，
之後在 custom-domain Access probe 回傳 `403`，並完成精確資源回復。
Primary 部署、67 項設定、登入及 health 維持不變，舊 staging 未退役。

確定可重現的流程缺陷：Node fetch 的同來源連線池可在 DNS-only 改為 proxied
後繼續使用先前直連 Vercel 的 TCP 連線；原匿名保護檢查只看拒絕狀態，會把
來源站因缺少 Access JWT 而回傳的 `403` 誤當成 Cloudflare 已生效，再將 service
token 送往仍直連的來源站。實際 Node fetch、兩個 loopback 位址及受控 DNS 的
fixture 可重現完整流程的同一 `DR_ENTRY_CLOUDFLARE_ACCESS_PROBE_403`。
原線上失敗收據未保留 server/Ray 資訊，且該時段 Access 登入查詢沒有事件；
因此不把本機重現或空白查詢單獨當作原次 HTTP 路徑的直接證明。

修正於 direct TLS 與 proxy 探測使用 `Connection: close`，在送出 QA 憑證前
確認回應有 Cloudflare server 與 Ray header，避免把來源站拒絕當作 proxy
就緒。維持原有 30 次、10 秒間隔的等待上限；實際 Access 拒絕仍立即失敗，
不重試憑證、不自動跟隨轉址、不放寬 issuer/audience/signature 驗證。
Hop header 只辨識路由，origin 的 JWT 驗證仍是必要安全控制。

Cloudflare probe 只接受 `200 application/json`，失敗證據包含固定 stage、
HTTP 狀態、型別、長度、是否到達 Cloudflare 與 server 分類；不保存回應
內容、Ray 值、Cookie、轉址 URL、service token 或其他秘密。
7 個 regression cases 覆蓋即時／延遲 DNS、永久直連來源、真實 Access 403、
缺少 edge 資訊及非 JSON；修正前 7 fail，修正後全數通過。
仍須由新 Staging/CI/Preview、fresh Plan/Apply 與獨立線上讀回完成發布驗證。

官方參考：[Undici 連線池](https://github.com/nodejs/undici/blob/main/docs/docs/getting-started.md)、
[Cloudflare Access authentication logs](https://developers.cloudflare.com/cloudflare-one/insights/logs/dashboard-logs/access-authentication-logs/)、
[Access 非身分登入事件查詢](https://developers.cloudflare.com/analytics/graphql-api/tutorials/querying-access-login-events/)。

### DNS 快取須早於代理交接等待到期

`DOMAIN-DR-PROBE-010` / `QA-REL-06`：Apply `34733701078` 的新診斷證據
顯示代理已啟用，但等待結束時仍回傳 `403`、空 body、`server=VERCEL`、
`probeReachedCloudflare=false`。Apply 與獨立 provider 讀回確認完整回復，
Primary 維持原部署。沒有取得 resolver 封包或首次 lookup 的精確時間。

原 DNS-only CNAME 使用 `ttl=1`（Auto）。[Cloudflare TTL 文件](https://developers.cloudflare.com/dns/manage-dns-records/reference/ttl/)
定義 Auto 為 300 秒，可能超過原本 30 輪、10 秒間隔的交接等待。
Plan schema 4 明確綁定 `dnsOnlyTtlSeconds=60`；建立時送出 60，並核對同一
DNS record 的身分、DNS-only 狀態和 TTL，才進行 TLS 驗證與 proxy 切換。
Proxied 階段由 Cloudflare 使用 Auto TTL；不把 60 秒條件錯套到最終代理紀錄。
既有匿名拒絕、Cloudflare ingress、JWT、重試上限與精確 rollback 保持不變。

回歸 fixture 執行實際建立 payload、provider readback 和探測程式，使用真實
TCP 與依 TTL 到期的受控 DNS；虛擬時間只依正式程式的 retry delay 推進。
原 Auto 300 會重現交接 timeout，60 秒可在原時限內完成。另驗證 provider
回傳 Auto／300／缺值、Plan 錯誤 TTL／缺值／舊 schema 都必須停止。
此 fixture 不驗證真實 DNS 供應商或 TLS 憑證；仍需新 Plan/Apply 線上驗證。
