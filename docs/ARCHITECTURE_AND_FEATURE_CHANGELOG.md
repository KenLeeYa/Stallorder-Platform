## 2027-01-02 - Implemented locally: refresh the Production Plan pin for 20ce147d  

- Refresh the serving Primary pin from `21d4ddc6` to `20ce147d` (deployment `dpl_Fhy4U8swqAdppwBXnLHS2tageXit`, Plan 53125320947, requestedAt 1798800299311) after the KY-authorized promote in Apply 53126205315. Qualified recovery deployment unchanged.

## 2026-12-31 - Implemented locally: refresh the Production Plan pin for 21d4ddc6

- Refresh the serving Primary pin from `ce614f19` to `21d4ddc6` (deployment `dpl_7jsUtYbexdvLpoj1bezacMufP7PJ`, Plan 52964100084, requestedAt 1798725320869) after the KY-authorized promote in Apply 52965170014. Qualified recovery deployment unchanged.

## 2026-12-31 - Implemented locally: refresh the Production Plan pin for ce614f19

## 2026-12-31 - LINE Pay disclosure address and effective policy

- KY confirmed address 台中市北區一中街112號 and policy effective; removed draft/placeholder wording from `/legal/line-pay-disclosure`, updated tests and disclosure doc. No payment/order/printing/DB/auth change; merge, deployment and LINE Pay submission require separate authorization.


- Refresh the serving Primary pin from `8643780e` to `ce614f19` (deployment `dpl_5zkFiz6PGjEUj2MDh5krGMPFHNkx`, Plan 52924988823, requestedAt 1798704678962) after the KY-authorized promote in Apply 52927128527. Qualified recovery deployment unchanged.

## 2026-12-31 - Implemented locally: refresh the Production Plan pin for 8643780e

- Refresh the serving Primary pin from `e1f6b686` to `8643780e` (deployment `dpl_G4oQ151oTVbUx4HsyVgYhnNQ3BND`, Plan 52731054813, requestedAt 1798628809752) after Plan 52913946168 failed RELEASE_PRIMARY_CHANGED. Qualified recovery deployment unchanged.

## 2026-12-31 - Draft #505: fill owner-provided contact details

- KY provided the disclosure contact details on 2026-12-31: telephone 0912947310, email ada76145@gmail.com, LINE ID kenleeya. The page now shows them in store information and the cancellation/refund section; the merchant/registered address remains 【待填】 and policy wording remains a non-effective draft pending merchant confirmation. No order/payment/printing/DB/auth changes; no merge, deployment or LINE Pay submission authorized by this entry.

## 2026-12-30 - Draft #505: address independent disclosure review

- KY approved the review correction and removal of only commit `f6f0527c`'s extra Preview CI exception; a normal revert restores the previous workflow/binding/config tests exactly. PR remains Draft. No changes to PR389, authorized source gates, production settings, or resource lifecycle.
- Page visibly labels policies as a non-effective draft, retains four disclosures and all four contact placeholders; removes categorical no-return/pre-acceptance-only cancellation, same-day defect notice, implied consent and unilateral immediate effect. Preserves statutory consumer rights and conditions any withdrawal exception on lawful eligibility and advance disclosure. Tuesday closed, other days 14:00-19:00 (KY 12/29); closure announcements remain authoritative. [Policy verification and outstanding owner decisions](LINE_PAY_DISCLOSURE.md).
- Tests: RED three policy assertions failed on the old page; GREEN 114/114 focused storefront/disclosure/i18n/resolver/Preview-binding tests, including existing unavailable/missing QR entrance assertions. Full local and hosted checks tracked in agent-ops Issue #8; never interpret this draft as approval for release or LINE Pay submission. No order/payment/printing/DB/auth changes.

## 2026-12-30 - Proposed Draft PR #505: isolate Yizhong LINE Pay disclosures

- Scope the link to the server-resolved canonical code `viet-food-yc` rather than all storefronts. The menu/pickup/delivery links for other merchants must not point to the Yizhong merchant's terms; preserve their pickup schedule link. No order, payment, printing, schema, or deployment changes.
- [LINE Pay disclosure draft](LINE_PAY_DISCLOSURE.md) records pending owner verification; address, phone and Email explicitly marked `【待填】`; cancellation contact remains pending. This supersedes the prior unconfirmed address entry and does not establish that policy or contact details are owner-approved.
- Regression tests reproduced four failures (three wrong-merchant links and unconfirmed address/contact fields); after the fix, 39/39 focused storefront/disclosure/localization/resolver tests, changed-file ESLint, and TypeScript passed. Broader unit and hosted CI results are tracked in agent-ops Issue #8. No merge, production deployment, isolated Preview approval or LINE Pay submission.

## 2026-12-30 - Implemented locally: LINE Pay disclosure page for 越好吃一中店

- Add the proposed public `/legal/line-pay-disclosure` page for 越好吃一中店, including shopping notes, cancellation/refund and service terms summary. See the later corrections for address and other unconfirmed contact fields (【待填】), business hours, and draft policy wording; the page is not confirmed merchant-provided legal text.
- Link the page from the unified storefront footer (menu, pickup and delivery views) via the localized `linePayDisclosureLink` message in all six application locales. No payment, printing, database schema, authentication or deployment change.
- Verification: focused Vitest for the disclosure page, the public message catalog and the storefront page, plus ESLint on changed files and typecheck (results in the local commit). Status: Implemented locally; hosted CI, push, PR and deployment remain MJ's separate release sequence. Release evidence for LINE Pay review: the merged page URL once deployed.

## 2026-12-31 - Implemented locally: js-yaml and ws audit fix

- Add js-yaml override 4.3.3 (GHSA-2xrw-5p2q-h55j) and update ws override 8.23.1 to 8.23.4 (GHSA-rx28-c24h-x234, GHSA-w7p6-25gg-jppr, GHSA-8862-65x6-997w, GHSA-25qv-j4h4-x525). No runtime, schema, payment, printing or deployment change; npm audit fix --force not used.
- npm audit --audit-level=moderate reports 0 vulnerabilities. Hosted CI pending.

## 2026-12-30 - Implemented locally: minimatch audit fix

- Update minimatch override 11.0.10 to 11.0.25 (GHSA-p9q2-3w37-w9wr) and brace-expansion 5.0.12 to 5.1.6; update dependency-security contract test. No runtime, schema, payment, printing or deployment change.
- npm audit --audit-level=moderate reports 0 vulnerabilities. Dependency-security Vitest 34/35 locally; lint-rules case timed out locally. Hosted CI pending.

## 2026-12-30 - Implemented locally: refresh the Production Plan for e1f6b686

- Refresh the [serving Primary](PRODUCTION_ROLLBACK.md#current-serving-primary) from `affa5c7f` to `e1f6b686` after Plan #77 and Apply #78. Pin the exact public order client from #502. The three Edge entries and qualified recovery deployment remain unchanged.
- Local replay reproduced the protected source mismatch on `f8612dba` and the stale Primary rejection in the fixture. The updated checks passed against Git objects and Vercel readback. All 229 recovery and workflow tests and 34 client tests passed, along with lint and typecheck. No new hosted Plan, Apply or deployment.

## 2026-12-30 - Implemented locally · QA-SCHEDULE-20261230-01

- [Targeted schedule concurrency](QR_ORDERING_PHASE_0_3_CHECKLIST.md) reserves only its test schedule with a key-share lock before making the deadline visible. A competing minute-boundary worker skips the fixture. The controlled scheduler still locks the due schedule after the capacity and session workers queue. The database functions, cron settings, lock timeouts and final state assertions are unchanged.
- Reproduced the missing wait with an independent scheduler on an isolated PostgreSQL 17 database. Both cases passed 12 times each without retries, plus three additional runs of both cases with a competing scheduler in the cron scenario. Hosted CI remains pending.

## 2026-12-29 - Implemented locally · PERF-20261229-01

- [Staff and kitchen streams](MULTI_STALL_REALTIME.md) share polling and cleanup while retaining independent permissions and events. The preloaded staff board reconciles on the server baseline with a one-second initial fallback. Reconnect keeps the fallback until the new baseline arrives. Removed the unused refresh controller.
- [Performance measurements and acceptance cases](PERFORMANCE_BUDGETS.md) cover tracking reads, device-specific availability, the opt-in POS response, QR grouping and a synthetic PostgreSQL capacity probe. No transaction, schema, payment, printing or deployment change.
- The local simulation reduced startup order reads from two to one and removed 20 configuration requests per 20 successful polls. Simulated 503 fallback p95 increased from 178.5 to 272.7 ms. Focused tests and Chromium/WebKit fixtures covered startup, delayed reconnect, QR search and category links. Hosted [paired Preview](GITHUB_PREVIEW_ENVIRONMENT.md), authenticated journeys and live latency remain unverified.

## 2026-12-28 - Draft: refresh the Production Plan for affa5c7

- Plan #76 failed the recovery source check after #481 changed two pinned Edge files and their query-plan test. Pin all three exact Git entries and refresh the serving Primary from `82a18dac` to `affa5c7f`. Keep the qualified recovery artifact unchanged. See [Production rollback](PRODUCTION_ROLLBACK.md).
- Local replay on `69bdada2` reproduced source incompatibility and the stale Primary rejection independently. The updated checks accepted the same Git tree and current Vercel promotion metadata. No hosted rerun, Apply or Edge deployment. Live QR locale behavior remains unverified.

## 2026-12-28 - Draft: reconcile #479 with merged #481

- Merge current main `65831a17` into the existing #479 branch; keep source, ownership, Ready, same-repository, main, SHA and provider-isolation guards unchanged. Exact #478, #479 and #481 PR/ref pairs remain independently bound; no broader `feat/` or `fix/` prefix is allowed. Preserve both previous changelog entries and all negative tests; add the cumulative exact-pair and cross-pair rejection regression.
- Verification: 299 focused Vitest cases across 34 files, 128 Node delivery Preview tests, repository typecheck, changed binding ESLint and git diff --check passed locally. Prior isolated validation receipts apply to prior revisions only. New hosted CI and isolated validation remain for MJ's separately authorized release sequence; Draft, no Production deployment or PR389 changes.

## 2026-12-28 - Draft: isolate the QR locale Preview for #481

- [Preview source policy](GITHUB_PREVIEW_ENVIRONMENT.md) admits only the exact #481 and `fix/qr-locale-fallback-20261219` pair in the workflow and app binding. The four general prefixes, #478 exception, Ready and owner requirements, Preview approval, PR389 delivery binding, exact source identities and resource isolation remain unchanged.
- Hosted runs 52236278282 and 52242230565 rejected the source before any provider access because the non-allowlisted branch entered the fixed PR389 gate. Local regressions reproduced both routing and binding failures before the fix; afterward 117 CI Vitest cases, 186 Node delivery Preview cases, changed-file ESLint and git diff --check passed, including the exact pair, run-specific resource, and rejection of unauthorized or borrowed sources.
- Local candidate only. Hosted validation and cleanup remain unverified; remove the exception after #481 closes.

## 2026-12-28 - Candidate: #481 enabled QR/public Menu locales with per-field fallback

- Reconciled the existing draft b00ae52a with main 3e9f57dd; retain main's translated bundle-option names and numbered localized headings. Server public menu and create-order-session share the same enabled-locale allowlist (zh-TW always; no unknown/disabled locale). Catalog completeness diagnostics remain independent. The prior all-or-nothing gating is superseded by KY's 2026-12-19 decision, including the [catalog translation rules](AI_CATALOG_TRANSLATION.md) and LOC-002/QA-QR-09.
- Existing valid translations take precedence; missing/blank product name, description, category, group, notes and bundle-option labels use source text while system messages remain localized. Both QR controller and static public Menu use the same name-fallback helper. No data, price, order, payment or printing contract changes.
- Verification: five foreign-locale public Menu SSR cases reproduced blank-name regressions before the fix. Local focused Vitest passed 166 tests across 16 files, including actual SSR QR-controller locale/label probes, public menu, QR session application/query plan and menu/cart/bundle regressions. Prisma client generation, typecheck, changed-file ESLint and UI-control audit (361 TSX files) passed.
- Candidate only. Full suite, browser/real-device QA and hosted Edge runtime remain unverified; no database or production access, push, Preview, merge of the PR, or deployment.

## 2026-12-28 - Draft: isolate the offline POS and push Preview for #479

- [Preview source policy](GITHUB_PREVIEW_ENVIRONMENT.md) now admits only the exact #479 and `feat/app-offline-push-skeleton-20261219` pair in the workflow and the application binding. Previously the branch prefix was outside the allowed list and would fall through to the protected PR389 delivery path, which correctly rejects the source. All existing source, Ready, owner, environment approval and resource isolation/cleanup checks remain unchanged.
- Local regression tests failed at both application source admission and workflow routing before the fix. Afterward 98 application binding, docs-only and workflow permission tests and 128 Node delivery Preview tests passed.
- Candidate only; hosted validation and per-run cleanup remain unverified. KY authorized one isolated data-less Preview validation while temporarily Ready, followed by returning to Draft. No change to PR389 or Production. Remove this exception after #479 closes.

## 2026-12-28 — Candidate: #479 APP-D4A 重試上限與 Web Push 訂閱防護

- Status: KY 授權續作 Draft #479，本機獨立候選已同步 main `3e9f57dd`；未推送、合併 PR、部署、套用 migration 或啟用正式功能。
- Affected surfaces: [APP-D4A 離線佇列與店員 Web Push 骨架](OFFLINE_POS_ARCHITECTURE.md#app-d4a-離線佇列與店員-web-push-骨架)、
  IndexedDB sync_queue／offline_orders、同步協調器、六語系佇列狀態與既有店員 PushManager 訂閱生命週期。
- Behavior: 訂單與現金事件在取得處理租約時持久化一次嘗試（上限 8），失敗不重複計數；
  瀏覽器中斷後仍受上限限制，遲到的失敗不覆蓋回條或新租約。未同步資料及 idempotency key 保留；
  混合佇列中已達上限的警示不因其他記錄成功而消失，僅剩達上限記錄時停用立即同步。
  VAPID 公開金鑰先驗證有效 P-256 公開點再解除既有訂閱；新訂閱寫入被拒且瀏覽器回滾失敗時保留原始錯誤。
- Verification: 新增 10 個可重現的單元失敗與 1 個隔離 Chromium 畫面失敗，修正後均通過。
  相關 Vitest 26 檔／125 項通過，另 flag／availability／PWA 與重跑佇列測試 6 檔／27 項通過；
  repository typecheck 及本 PR 16 個 TS／TSX 檔 ESLint 通過。
- Release evidence: 本機候選而已；無 hosted CI、Preview、正式 DB 或鎖屏實機驗收。全庫 Vitest 與需本機隔離資料庫的 Playwright E2E 未執行。
  `OFFLINE_POS_ENABLED` 與 `WEB_PUSH_ENABLED` 預設關閉，正式 VAPID、cron、canary 設定均未異動。

## 2026-12-19 — Candidate: APP-D4A-20261219 離線佇列與店員 Web Push 骨架

- Status: 本機候選；尚未 commit、push、開 PR、部署、套用 migration 或啟用正式推播。
- Affected surfaces: 既有 P5 IndexedDB enqueue／dequeue、重試截止與同步狀態；
  店員 Notification／PushManager 訂閱生命週期、推播 payload 型別、Service Worker
  契約測試，以及預設關閉的店員 Playwright 回歸。
- Behavior: 沿用既有單一 `OFFLINE_LEADER`、現金／人工付款、idempotency、回條與
  衝突型別。每筆佇列最多自動嘗試 8 次並保留未同步資料；Web Push 設定缺漏時
  仍優雅降級。供應商付款、退款、跨攤位與新網路訂單邊界不變。
- Detail: [APP-D4A 離線佇列與店員 Web Push 骨架](OFFLINE_POS_ARCHITECTURE.md#app-d4a-離線佇列與店員-web-push-骨架)。
- Verification: targeted Vitest 21 檔、109 項通過；TypeScript 通過；ESLint
  0 errors／8 個既有 warnings。全庫 Vitest 為 3,881 項通過、199 項略過、2 項失敗，
  另有 6 個 browser suite 因 sandbox 上層目錄存取而建置失敗；Git verifier 另受
  dubious ownership 阻擋，未修改測試或安全設定。新增 Playwright 案例為 `NOT_RUN`：
  現有 config 會讀取本項禁止存取的 `.env.local`／`.env`。實機鎖屏與正式驗證未執行。
- Release evidence: 無；本項沒有遠端寫入，`vercel.json` cron、正式 env 與資料庫不變。
  正式 VAPID、cron worker、逐攤位 canary 與實機鎖屏送達仍待 KY 決策。

## 2026-12-28 - Draft: isolate the customer entry Preview for #478

- [Preview source policy](GITHUB_PREVIEW_ENVIRONMENT.md) now admits the exact #478 and `feat/app-pwa-customer-entry-20261219` pair in both the workflow and app binding. The four general prefixes, Ready and owner requirements, Preview approval, delivery binding and resource isolation remain unchanged.
- Runs 1512 and 1513 rejected the source before provider access. Run 1510 used an allowed `codex/` branch. Local regression tests reproduced both gate failures before the fix. Afterward 77 app binding and docs-only tests and 128 Node delivery Preview tests passed.
- Local candidate only. Hosted validation and cleanup on a freshly synchronized #478 remain unverified. Remove the exception after #478 closes.

## 2026-12-28 - Candidate: refresh the Production Plan for 82a18dac

- [Plan 52133958748](https://github.com/KenLeeYa/Stallorder-Platform/actions/runs/52133958748) failed the source comparison before checking the stale e81dfd6 Primary. Bind the [serving Primary](PRODUCTION_ROLLBACK.md#current-serving-primary) to its settled promotion and require exact Git entries for the two bundle translation files from 9a4af27f. Keep the qualified recovery artifact, config, health and seed pins unchanged.
- Local verification passed the Git source comparison against ded6d871, changed-file ESLint, typecheck and 288 release and menu tests with one worker after one parallel menu timeout. Regression cases reject the previous promotion and drift in either translation file.
- Vercel and the live version endpoint confirmed 82a18dac. No new hosted Plan, Apply or Edge deployment. Live QR translation behavior remains unverified.

## 2026-12-27 - Draft: Merchant dashboard refresh and immediate report presets

- The [dashboard and reporting guide](MULTI_STALL_DASHBOARD.md) covers the compact mobile refresh control, the last successful overview timestamp and immediate GET submission across six reports and operating profit. Presets use Asia/Taipei and retain the selected stalls. Custom dates still require confirmation.
- Local verification passed changed-file ESLint, typecheck, UI audit (355 TSX files) and 42 focused Vitest cases. Isolated Chromium component checks with intercepted responses passed at 320 and 390 px, including the 45-second update across midnight, 44 px refresh control, date navigation and custom confirmation.
- Playwright discovered nine cases in `e2e/merchant-dashboard-report-presets.spec.ts`. Authenticated E2E remains unverified because the local Supabase configuration and running Docker engine were unavailable. Worktree draft only. No hosted verification or deployment.
- PR #497 follow-up: the mobile overview test now checks that the single-stall form has no visible stall selector and carries the same hidden stall ID in FormData as the CSV export request. Isolated Chromium checks passed at 320, 390 and 768 px for the form, intercepted export and immediate preset GET. ESLint, typecheck and 18 focused Vitest cases passed. Authenticated Playwright remains blocked by missing local Supabase configuration.

## 2026-12-27 - Candidate: Shared catalog mobile controls (Batch C)

- The [catalog manager](CATALOG_HIERARCHY_TEST_ORDERS_20260907.md) groups translation, CSV and version tools under More on mobile. The batch board displays a single stall as text. Editor switches expose stable names, checked states and visible state labels.
- Local verification covered 27 focused Vitest cases and a Chromium component fixture with synthetic stalls. At 320, 375 and 390 CSS px the five controls fit one row. Keyboard checks covered disclosure dismissal, focus return and switch state changes.
- Authenticated Playwright tests remain drafts. No local database was configured for this run. No hosted verification or deployment.
- PR #496 follow-up: the navigation test opens More when needed and clicks the visible catalog versions link. An isolated Chromium toolbar fixture reproduced the hidden desktop link at 390 px and verified navigation at 320, 375, 390, 768 and 1440 px. The authenticated spec was blocked by missing local Supabase configuration.

## 2026-12-27 - Proposed: Batch A mobile login overflow

- Merchant and Staff [login](LOGIN_BRAND_SCENE_20260909.md) retain document scrolling on short screens. Mobile controls gain scroll margins and the password form uses responsive horizontal padding.
- Local SSR component fixtures with Google and password enabled passed six Chromium and WebKit layout cases, including 320/390/768px widths and 200% text. Ten focused unit tests passed. A separate WebKit keyboard smoke test failed at the first Tab on the skip link.
- Draft only. No authenticated session, hosted verification or deployment.

## 2026-12-27 - Candidate: GJ P1 Staff POS and kitchen usability

- [PR scope and exclusions](gj-p1-scope.md) cover held-order confirmations, pending-sync dialogs, 44px Staff POS/KDS actions and [board refresh recovery](KDS_PRODUCTION_BOARD.md). A failed read keeps the current orders visible and offers a read-only retry.
- Local verification passed changed-file ESLint, typecheck, UI audit across 357 TSX files and 128 Vitest tests across 24 files. Chromium component fixtures covered cancellation of draft replacement, deletion and focus return, both offline guards, board errors and recovery, and sampled button sizes. Authenticated database E2E and physical devices remain unverified.
- Local candidate based on 82a18dac. No push, merge, Preview or Production deployment. The Production login pages responded and Vercel reported Ready. Protected health required authentication. Backend identity and deployed commit were not verified.

## 2026-12-27 - Candidate: CJ P1-01 through P1-03, localized sets and QR layout

- P1-01: Public menu and QR session catalogs carry translated component names. The [catalog rules](AI_CATALOG_TRANSLATION.md) exclude locales missing side names. Foreign-language set headings use localized numbered labels because groups have no translation field. Traditional Chinese retains merchant headings.
- P1-02 and P1-03: The tablet menu gives names more space and keeps amounts intact. Narrow configurators put the full cart action below quantity controls.
- Local verification: Changed-file ESLint, typecheck and UI audit (355 TSX files) passed. Focused Vitest passed 144 tests, including five foreign locales. All 43 Chromium viewport fixture tests passed, including 768px names and prices and the 320×568 set action in six locales.
- Release evidence: Local candidate only. No live QR order, hosted Edge verification, merge or deployment.
## 2026-12-27 - Candidate: Delivery and QR language menu

- The shared language listbox now opens above the sticky category row and below the storefront mode header. See [customer ordering UI](UI_UX_SYSTEM_AUDIT.md). The QR language test checks pointer access near the bottom of each available option.
- Local browser checks reproduced blocked Thai clicks before the fix. With the shared components and simulated overlap, Chromium and WebKit at 320, 390 and 1024 CSS px passed Thai selection, Escape dismissal, stable category placement, sticky scrolling and horizontal overflow checks. Changed-file ESLint, UI audit (355 TSX files) and 60 focused Vitest tests passed.
- Local only. The database-backed QR test and full delivery page were not run. No push, merge or deployment.

## 2026-12-24 - Candidate: Staff checkout and WebPRNT latency

- Affected surfaces include Staff order POST, checkout approval, WebPRNT agent and bridge. See [print timing pilot](PRINT_TIMING_PILOT.md). Prepare once inside the serializable transaction, avoid a duplicate read of order relations, retain capacity refresh and transactional payment before confirmation, and defer the best-effort success audit. Direct claims may reuse recent bridge health. Schedule the drawer behind printing while retaining FIFO claims, quarantine and manual recovery for unknown results.
- Verification on local fixtures included delivery HTTP 400 before creation, cash payment, idempotency, confirmation failure, discount policy drift, competing claims, health expiry and invalidation, drawer ordering, lost ACK and native timeout. Focused Vitest passed 311 tests. Chromium and WebKit passed 38 component cases with simulated queue and native callbacks. TypeScript, ESLint and UI audit passed.
- Release evidence is limited to local candidate work based on 1077ef30. No hosted change, database migration, live transaction test, physical printer test or measured Production latency improvement.
## 2026-12-24 - Candidate: PR #485 responsive login and storefront ordering (P1-1 through P1-4, P2-1 through P2-6)

- Affected surfaces: [Merchant and Staff login](LOGIN_BRAND_SCENE_20260909.md) use an auto-height card and document scrolling below 1000 CSS px. Wider screens retain the tablet display and internal scrolling. Updated `LOGIN-001` and `QA-LOGIN-01`, toolbar safe-area spacing and the Staff Google hint in six locales.
- Storefront and shared UI: QR product rows adapt to card width and wrap long names. The product dialog sits outside the query container so the overlay covers the viewport. At heights up to 30rem the header and options scroll together above the cart action. Cart and checkout offsets account for sticky navigation. Also adjusted category and theme touch targets, sold-out contrast, mode guidance, fulfillment time choices and the public 404 home link.
- Verification: Changed-file ESLint, typecheck, UI audit (353 TSX files) and 139 focused Vitest tests across 10 files passed locally. The 667×320 Chromium regression simulated layout containment, reproduced the card-sized overlay before the fix and verified viewport coverage, last-option visibility and cart button actionability afterward. Native iOS Safari and authenticated login E2E remain unverified.
- Release evidence: local review fixes on `codex/ui-p1p2-20261224` based on `e6ee3010`. No push, merge, Preview or Production deployment for this revision. No backend, database, payment or printing changes.

## 2026-12-23 - Candidate: Staff delivery contact validation P0

- Affected surfaces: Staff order composer, staff create contract/API, six-locale error mapping, and [delivery order flow](DELIVERY_PLATFORM_ORDER_FLOW.md). Staff-owned DELIVERY requires a trimmed, valid 6–30-character phone and 1–300-character address before transaction for ASAP/scheduled and pay-now/pay-later. Invalid contacts return HTTP 400 with a specific safe code and request ID; no raw customer input is logged. Keep takeout/dine-in and provider-imported contact-free behavior; no migrations, permission, provider, payment or printing changes.
- Verification: red tests reproduced the optional-contact and message-map defects; final focused Vitest suite passed 46/46 across 7 files. Added route-side assertions before entitlement/create plus browser/API matrix in the existing synthetic Staff E2E suite. Local full-suite run and hosted CI/E2E are separate evidence; cloud has no Docker for local isolated DB E2E.
- Release evidence: candidate based on main c0f9dcdc; draft PR only. Production incident 12/23 14:13/14:17 (Taipei), SQLSTATE 23514, orders_delivery_fields_check. No Preview approval, merge, deployment or production DB changes.

## 2026-12-19 — Candidate: APP-PWA-D6A-20261219 PWA 與顧客未登入入口

- Status: 本機候選；尚未 commit、部署或執行實機驗收。
- Affected surfaces: `/launch`、顧客安裝提示、最近店家、全站公開店面 route tracker、
  PWA manifest／Service Worker 契約測試，以及 `e2e/login-smoke.spec.ts`。
- Behavior: 未登入 PWA 起點改落顧客入口，不撞商家登入牆；已登入角色導向不變。
  manifest 與 SW 既有正確實作不重寫，補上欄位與敏感回應不快取驗證。安裝提示新增
  七天冷卻與 iOS 手動說明；最近店家只存三個公開店碼。
- Detail: [APP 階段 1：PWA 與 D6A 顧客入口](OFFLINE_POS_ARCHITECTURE.md#app-階段-1pwa-與-d6a-顧客入口)。
- Verification: targeted Vitest 53 項通過，typecheck 通過，lint 0 errors／8 個既有 warnings。
  全庫 Vitest 3,873 項通過、199 項略過、3 項失敗；其中 browser fixture 上層目錄存取與
  Git dubious ownership 為 sandbox 限制，dependency-security 逾時案例單獨重跑 35 項通過。
  Playwright 已收錄 4 個本項案例，但本機 webServer 於 120 秒 timeout，執行狀態 `BLOCKED`。
  Android 平板安裝、鎖屏、藍牙及正式環境驗證均為 `NOT_RUN`。
- Release evidence: 無；本項沒有遠端寫入或正式環境設定變更。

## 2026-12-19 — Candidate: APP-CAP-SCAFFOLD-20261219 Capacitor Android 預先骨架

- Status: 本機候選（部分阻擋）；僅 scaffold，未安裝 Capacitor 套件、未產生
  `android/`、未 commit、push、部署或啟用 FCM／Star SDK／原生登入。
- Affected surfaces: 根目錄 `capacitor.config.ts`、`.gitignore`、Capacitor 路線
  文件與 config 契約測試；既有 PWA／網頁行為不變。
- Behavior: `appId` 使用非正式 placeholder、`appName` 對齊 manifest
  `short_name`、`webDir` 指向僅供 CLI 驗證的 `public` placeholder、
  `androidScheme: "https"`、`cleartext: false`，沒有硬編碼 `server.url`。
  SSR 遠端載入限制、WebView 登入、Play 封閉測試 14 天與 Billing、Star／FCM
  後續階段、移除步驟及 stage-0 閘門均已入文件。
- Detail: [Capacitor Android 預先骨架](CAPACITOR_ANDROID_SCAFFOLD.md)。
- Verification: `npm run lint` 0 errors（8 個既有 warnings）、`npm run typecheck`
  通過；targeted Vitest（`capacitor-scaffold.test.ts` + `manifest.test.ts`）3/4
  通過，其中 scaffold 2/3；唯一失敗為 `package.json` scripts 斷言，原因是本機
  沙箱拒寫 `package.json` 且升級要求無法核准，未刪測試。`@capacitor/*` 未安裝；
  Android 實機、Play 與原生功能驗證均為 `NOT_RUN`。
- Release evidence: 無；未遠端寫入。`package.json` 三個 `cap:*` scripts 待
  runner／KY 補上；appId、Play 帳號類型、Capacitor／TWA／Expo 路線與 stage-0
  閘門仍待 KY 決策。

## 2026-12-17 - Candidate: vite critical audit fix (GHSA-p4f5-76q4-ffq7)

- Affected surfaces: `package.json` overrides and `package-lock.json` only. The `vite` override moves 8.2.4 -> 8.2.6, the first fixed 8.2-line release published to npm (the advisory floor 8.2.5 was never published to npm), clearing critical GHSA-p4f5-76q4-ffq7 / CVE-2026-140097 (network-exposed Vite dev server RCE, affected 8.2.0-8.2.4) that failed the PR #477 verify Dependency audit step. The lockfile diff stays inside the vite/rolldown tree: rolldown 1.2.7 -> 1.2.19 (carries the Rolldown 1.2.17 fix), @rolldown/pluginutils 1.0.1 -> 1.1.2, @oxc-project/types 0.148.0 -> 0.156.0, @napi-rs/wasm-runtime 1.1.6 -> 1.2.6, plus the new @rolldown/binding-wasm32-wasi optional binding. Vite is a dev-only transitive dependency of vitest/@vitest/mocker; no production runtime code changes.
- Verification: lockfile regenerated with the repository-pinned npm 11.16.0; `node scripts/run-npm-audit.mjs` passes locally (exit 0, 0 critical/high/moderate), `npm ci --dry-run` resolves cleanly, and `npx vitest run src/lib/print-queue.test.ts` passes 10/10 on vite 8.2.6.
- Release evidence: local candidate only on codex/cj-speed-20261216. Not pushed; Preview approval, merge and deployment each require separate KY authorization. Print pilot remains paused.

## 2026-12-16 - Candidate: refresh the Production recovery Plan pin for the 7ca9ed2 promotion

- Affected surfaces: recovery Plan pin, regression fixture, and Production operating docs. Bind the existing gate to the settled 7ca9ed2 promotion under Plan 49711371950.
- Verification: both scripts passed Node syntax checks. Local assertions accepted the 7ca9ed2 receipt and rejected the 2055676 receipt and mismatched inputs.
- Release evidence: the pin lagged the 7ca9ed2 promotion, which MJ verified through Vercel and the serving version endpoint. Production Plan and Apply for this candidate remain pending and require separate KY authorization.

## 2026-12-16 - Candidate: semver ReDoS audit fix (GHSA-rfgr-cjwv-66j6)

- Affected surfaces: `package-lock.json` only. Transitive `semver` 6.3.1 (dev toolchain: Babel/ESLint) is bumped to 6.3.2 and `semver` 7.8.5 (typescript-estree, is-bun-module, and production `sharp`) to 7.8.6, both within the existing dependency ranges, so `package.json` and overrides are unchanged. This clears the moderate ReDoS advisory GHSA-rfgr-cjwv-66j6 (affected 6.0.0-6.3.1 and 7.0.0-7.8.5) that failed the Production Readiness `npm audit --audit-level=moderate` gate on main after PR #474 merged.
- Verification: lockfile regenerated with the repository-pinned npm 11.16.0 (`npm update semver --package-lock-only`); the diff touches only the four `semver` lock entries, and `npm ci --dry-run` resolves cleanly. The local VM registry policy blocks the audit endpoint, so the audit verdict itself is left to hosted CI / Production Readiness.
- Release evidence: local candidate only. No deployment was run; merge requires owner authorization, then Production plan/apply deploys main before the 12/19 print pilot, which remains off.

## 2026-12-15 - Candidate: bounded poll and per-field diagnostics for the Production runtime gate

- Affected surfaces: `scripts/production-application-target.mjs` and its tests. The promoted and recovered runtime readbacks now poll up to 19 attempts 5 seconds apart (90 seconds between first and last read) instead of failing on a single read, so alias propagation lag or a transient degraded connectivity probe after a settled promotion no longer triggers an immediate rollback. A failed public probe (`RELEASE_RUNTIME_REQUEST_FAILED`) is also retried within the same bound; other reader errors still fail fast. Baseline, candidate and unchanged checks remain single-read.
- Diagnostics: a final `RELEASE_RUNTIME_DRIFT` now carries an allowlisted per-field mismatch line (attempts plus each drifted field's observed and expected value). Enum-like fields print only when they match a strict shape, revision only as a full commit SHA, numbers only as safe integers; anything else is reported as `other` or `missing`, so raw response content never reaches the release log. The CLI prints this diagnostic line after the error code.
- Verification: local Node syntax checks and dependency-free assertions for the poll, bound, retry and diagnostic sanitization; hosted CI and Preview approval remain pending for this candidate.
- Release evidence: local candidate only. No deployment was run; Production plan/apply is a separate step after merge.

## 2026-12-15 - Candidate: exclude CLAUDE.md from docs-only Preview skip (Batch 3 item10)

- Affected surfaces: `scripts/ci/preview-docs-only.mjs` now treats `CLAUDE.md` (any directory, case-insensitive basename) like `SKILL.md` and `AGENTS.md`, so agent-instruction changes never skip Preview `validate`; tests in `scripts/ci/preview-docs-only.test.mjs` cover root, nested and lowercase `CLAUDE.md` plus mixed docs+`CLAUDE.md` cases. The exclusion list is synced in `docs/GITHUB_PREVIEW_ENVIRONMENT.md`, `docs/PRODUCTION_ENVIRONMENT_VARIABLES.md` and the stallorder-product-qa skill note. This completes the D2 exclusion list (`SKILL.md`/`AGENTS.md`/`CLAUDE.md`/`.agents/**`/`.github/**`, fail-closed) already implemented on main; superseded PR #459 is closed in favour of this change.
- Verification: local Node assertions for the classifier; hosted CI and Preview approval remain pending for this candidate.
- Release evidence: local candidate only. No deployment was run.

## 2026-12-15 - Candidate: Batch 3 item9 S3 notifications/reports from PR #366

- Scope includes the unused inbox return-path helper, report delivery validation contracts, and their unit tests. Both modules have no application consumers in this candidate.
- Deferred: wiring, inbox and report services, API and cron routes, pages and UI, E2E coverage, artifacts, optimization and QA/backfill scripts, and changes to existing main files. Mobile (S5), LINE platform notifications (S4), and all other slices are excluded. `docs/NOTIFICATION_INBOX.md` is deferred because it describes services, routes, and tables absent from main.
- All migrations are deferred, including `20260927020000_line_platform_notifications.sql`, `20261001120000_personal_notification_inbox.sql`, `20261001160000_report_delivery_execution.sql`, `20261001163000_report_delivery_attempt_zero.sql`, `20261001164500_report_delivery_claim_conflict.sql`, `20261001171500_report_delivery_claim_code.sql`, and `20261001211500_legacy_notification_execution.sql`. A Production database check remains pending before any migration work.
- Local verification covers source and lockfile import resolution, TypeScript syntax, and seven dependency-free Node assertions for scope returns and URL encoding. Vitest, full typecheck, lint, and report schema execution await a dependency-equipped checkout or CI.
- Release evidence is limited to local preparation. No migration, hosted verification, or deployment was run.

## 2026-12-14 - Candidate: Batch 3 item9 S1 privacy governance from PR #366

- Scope includes unused governance and request contracts, pure contact retention timing, privacy messages, unit test cases, and draft [privacy notice](security-compliance/PRIVACY_NOTICE_DRAFT.md) and [retention design](security-compliance/RETENTION_AND_DELETION.md). The application does not activate governance. The deletion design defaults to dry-run. Schema, migrations, services, API routes and UI are deferred.
- Local verification covers import resolution against the source tree and lockfile, TypeScript syntax, and six dependency-free Node assertions for retention timing and locale fallback. Vitest, typecheck and lint await a dependency-equipped checkout.
- Release evidence is limited to local preparation. No migration, hosted verification or deployment was run.

## 2026-12-14 - Candidate: refresh the Production recovery Plan pin for the 2055676 promotion

- Affected surfaces: recovery Plan pin, regression fixture, and Production operating docs. Bind the gate to the settled 2055676 promotion under Plan 49236824074.
- Verification: both scripts passed Node syntax checks. Local assertions accepted the 2055676 receipt and rejected the #455 receipt and mismatched inputs.
- Release evidence: the pin lagged the 2055676 promotion, which MJ verified through Vercel and the serving version endpoint. Production Plan and Apply for this candidate remain pending and require separate KY authorization.

## 2026-12-14 - Documented: ADR-009 supplement for Batch 3 item7 (#450 and #451)

- Affected surfaces: [ADR-009](adr/ADR-009-single-path-production-deploy.md) records the #450 shadow source receipt and #451 Plan receipt v2 proposal for future reference. This is a docs-only change with no application, release workflow, or CI behavior changes.
- Verification: documentation checks only, including source comparison, whitespace, conflict markers, and relative links.
- Release evidence: local documentation commit only.

## 2026-12-14 - Candidate: refresh the Production application recovery Plan Primary pin

- Affected surfaces: recovery Plan pin, regression fixture, and Production operating docs. Bind the gate to the settled #455 promotion under Plan 48639119223.
- Verification: Vitest passed all 72 recovery Plan tests and 22 production workflow contract tests. The local assertion accepted the #455 receipt and rejected the previous pin with `RELEASE_PRIMARY_CHANGED`.
- Release evidence: run 49199570234 failed against the previous pin. MJ verified the current target and serving revision. Production Plan and Apply for this candidate remain pending.

## 2026-12-14 - Candidate: correct Production application recovery source pins

- Affected surfaces: the application recovery Plan source gate and rollback runbook. Pin `vercel.json` to the qualified artifact and allow only the pinned health-authorization cleanup and Vercel Production demo-seed guard within the protected source paths.
- Verification: the local Git source comparison passed with both pinned exceptions. All 72 recovery Plan tests and 22 production workflow contract tests passed, including rejection of seed blob drift.
- Release evidence: run 49132745850 failed on the prior source gate. The candidate has local evidence only. Production Plan, Apply and deployment were not run.

## 2026-12-13 - Candidate: opt-in Star WebPRNT print timing pilot

- Default-off, exact-stall and role-scoped timed window plus local device opt-in. Measures POS checkout, the Star bridge and existing print claim/ACK path; an on-device CSV links random checkout and print-attempt references, without adding a database migration, growing the audit log, or changing retry/print decisions.
- Affected: staff POS and print agent, Star native bridge and print-jobs route. See [pilot runbook](PRINT_TIMING_PILOT.md) for privacy and timing definitions.
- Verification: route and browser fixtures assert no diagnostics when disabled, unchanged operation results, oldest-ticket mismatch, configured copies, page wake, and native timeout with no automatic replay. No production or merchant activation in this PR. A provider-hosted Preview requires a separate cost/approval check.


## 2026-12-12 — Proposed: Preview branch allowlist and docs-only Preview skip (ADR-009 D1 + D2)

- Status: proposed in PR #462 (head before this ledger commit 7b2380466c4b769f9c6b2bc12f0c0d5fd37f266f); not merged; Preview validate approval and merge pending owner action.
- Affected surfaces: .github/workflows/ephemeral-preview.yml (APP_PREVIEW allowlist codex/, ux/, docs/, ci/; new changes job with contents: read; validate needs changes with the fail-closed if), scripts/ci/app-preview-binding.mjs (PREVIEW_BRANCH_PREFIXES and allowlist regex, appPreviewEvent(event, env) unchanged signature and all other gate conditions kept), new scripts/ci/preview-docs-only.mjs (isDocsPath, classifyDocsOnly, previewSkip), docs/GITHUB_PREVIEW_ENVIRONMENT.md, docs/PRODUCTION_ENVIRONMENT_VARIABLES.md, the stallorder-product-qa skill note. Required checks verify, validate and Vercel unchanged; no paths filters; concurrency group stallorder-preview-pr389-writer and delivery fallback unchanged.
- Verification: local lint, typecheck, Vitest (563 files passed, 2 skipped; 3,676 tests passed, 9 skipped) and production:check each passed on their first run for 7b23804; new tests in scripts/ci/preview-docs-only.test.mjs and scripts/ci/app-preview-binding.test.mjs cover the allowlist, fork, non-owner, draft, non-allowlisted prefix, agent files, .github and mixed docs+code cases. Hosted for 7b23804: changes job passed with skip_preview=false, CodeQL, JavaScript and TypeScript, Vercel passed. Note: one first-run timing failure in the untouched delivery-database-executor.capture.test.mjs during a targeted delivery test run passed on rerun; it is not one of the four pre-push checks.
- Pending release evidence: hosted verify and Preview validate for the final head, owner Preview approval, merge, then main CI / Production Readiness / Source security scan on the merge commit; a first real docs-only owner PR showing validate skipped and a code PR showing validate running.

## 2026-12-03 — 平台後台用語、語言預設與台北日期

狀態為本機候選版本。後台沿用有效語言 cookie，首次進入且未保存語言時顯示繁體中文。商家申請清單、審核明細、帳務、訂閱、帳單、電子發票及健康頁使用共用顯示規則。申請排序名稱反映現行風險優先順序。電子發票保留可展開的技術代碼。操作用語見《UI/UX 與輸入安全基準》末節。

驗證範圍包含離線 Chromium 的 390 與 1440 px 畫面、雙語代碼、台北日期跨日及無效值。合成資料 Chromium 28/28 通過（基線 `22dd1251` 為 26 失敗、2 通過）；聚焦測試共 164/164，完整測試 4,112 通過、9 略過。lint、typecheck 與 build 均以 0 結束。尚未部署。

## 2026-12-03 - Proposed dependency audit fix

Pin minimatch to 11.0.10, ws to 8.23.1 and cross-spawn to 7.1.2 across the npm dependency tree. Update the minimatch version assertion in the dependency security test. The local CI audit reports zero vulnerabilities. Clean installation, lint, typecheck, unit tests, build and the status Worker dry run passed. The local Docker engine was unavailable, so E2E verification is deferred to GitHub CI.

## 2026-12-02 — Proposed: retire persistent DR from CI and rehearse migrations on paired Preview

Kenny approved ADR-007. Production migration Plan/Apply bind the successful PR Preview run, attempt, source and migration tree while retaining immutable approval, additive SQL review and Primary availability checks. Application release uses the qualified Primary recovery path. Remove DR-only automation and keep historical documents for incident review. See [inventory](qa/dr-retirement-inventory-20261202.md) and [ADR-007](adr/ADR-007-retire-dr-preview-branch-only-staging.md). Local lint, typecheck, Vitest (3,612 passed, 9 skipped), Production readiness guardrails (146 migrations), workflow YAML and shell syntax passed. The draft PR records the commands and limitations. Hosted rehearsal, deployment and provider deletion are outside this change.

## 2026-12-02 — Production guards for local QA flags

Proposed. With `VERCEL_ENV=production`, the password login API keeps rate limiting and the demo seed rejects execution before reading the database URL. Local Playwright runs using `next start` can still opt out of login rate limiting with an HTTP loopback or private IPv4 app URL and a loopback database.

Local verification passed lint (nine warnings), typecheck and all 25 security and login route tests. The full Vitest run passed 3,951 tests and skipped nine opt-in database replay cases. Production readiness checked both guards. With no database URL, the seed entry point exited with code 1 at the opt-in check when the flag was off and at the Production check when it was on. Hosted verification and release are pending.

## 2026-12-03 — Merchant business hours and payment settings

Implemented locally on `22dd1251`. Business hours keep the closed label on one line and provide 44 px time fields, checkbox labels and save targets. Existing payment rows use 44 px actions. Deletion opens a localized confirmation with Cancel focused. Cancel, Escape and backdrop dismissal preserve edits and restore focus. Confirmation uses the existing payment deletion command and success feedback.

Isolated Chromium with synthetic data reproduced the English label wrap at 640–1440 px, 40 px controls and the native payment prompt. All 31 regression cases passed after the change. No hosted verification or deployment.

## 2026-12-03 — 店員看板進場與現金結帳

Phase 1F 本機變更。打卡與現金開班改為工具列下方的提示，對話框由店員開啟。現金結帳共用當前攤位的班次狀態，單筆與合併結帳保留伺服器錯誤碼。工具列依 KDS 開關與角色權限顯示廚房看板，新捷徑導向原廚房頁面。404 的工作頁連結沿用 `/launch`。本機驗收通過 40 個 Chromium 案例（390 與 1440 px，合成訂單與模擬 API）及 1 個 KDS 轉址測試。全庫測試 3,989 項通過、9 項跳過，建置通過。尚未部署。

## 2026-12-02 — Merchant-owned LINE official accounts

Accepted by Kenny. Each merchant owns the OA and Provider used for its order notifications. LINE Login and Messaging API channels belong to the same merchant Provider. Consent is scoped to the order and notification integration. Platform membership requires independent identity verification. ADR-008 supersedes the platform OA and member-login designs in PRs #365 and #427. The notification schema and merchant setup guide were checked against this decision. This documentation change has no runtime deployment. [ADR-008](adr/ADR-008-merchant-owned-line-official-accounts.md)

## 2026-11-14 — Proposed old-App credential handoff and Preview deployment correction

Actual Preview baseline43607895322 passed cold database authentication but failed before deployment. Vercel-token normalization differed between access verification and the new producer; the mask-all loop also rendered JSON booleans and source/origin evidence unusable. Normalize only the provider token, retain its verified bytes through a masked job-local handoff, and mask an explicit credential allowlist. Database password bytes and all existing target/source guards remain exact. Add bounded failure-stage labels and regression coverage for the complete handoff, readback and evidence preservation.

Independent review found a second deployment blocker in the pinned CLI: `--skip-domain` is rejected for Preview. Keep the supported Preview target, remove that flag, and check the complete project-domain inventory and all three original Production routes before and after the deployment attempt. Newly generated Preview aliases are permitted; Production routing must remain unchanged. Readback is not atomic isolation or proof that a timed-out deployment has settled. Add negative and failed-deployment regressions without introducing a new deployment API adapter.

The failed baseline was reconciled with the original Preview password, unchanged fixture beforeimages, zero owned rows and zero deployments. Only its two newly created Preview secrets were removed after exact metadata checks; unrelated secrets were preserved. Encrypted recovery and failed-run evidence were verified and archived. This is safe closure, not rehearsal acceptance. PR409 installation, a new actual rehearsal and separately qualified Primary maintenance remain pending. No Primary password, production credential, alias or billing setting changed.

## 2026-11-14 ??Exact old-App Preview credential rehearsal controls

The owner accepts rehearsal-first short maintenance for Primary credential rotation. Add a protected owner/main-only workflow that builds the immutable current Production source into the existing isolated Preview, verifies the synchronized GitHub database password through both native pooler endpoints, and performs actual merchant/staff login and QR checkout. Pin both public and server-side upstream configuration; keep application secrets stable across credential phases. The restore path must identify the original baseline deployment, not another successful phase.

Owned fixture identities and beforeimage digests must come from a durable local coordinator. Browser or database writes with unknown outcomes prevent automatic cleanup. Atomic cleanup preserves foreign references and shared counters/rate effects. Three actual Preview SQL transaction tests passed and rolled back, including rejection of an unexpected print-job reference. Local tests and source controls are preparation evidence only; coordinator orchestration, hosted rehearsal, maintenance scheduling and Production release remain pending. PR408 admission is confined to the existing installation branch and resource. No new infrastructure or billing setting is introduced.

## 2026-11-05 ??PR390 synthetic credential handoff alignment

Control CI 42022142261 reproduced three synthetic CLI failures because its fixture still used completed PR389. Only the fixture event number changes to the separately reviewed PR390. Root reproduced all three failures before the correction; combined access/binding tests passed 88/88 afterward. Actual invocation/target/token guards and the shared pr-389 resource remain unchanged. Hosted full CI and Preview must pass again; no release authorization or merchant reopening.

## 2026-11-05 ??PR390 exact installation admission

PR389 and promotion PR387 have merged. Transfer only the fixed installation PR number from389 to390 for the same owner repository, existing codex/conversion-source-checks-20261023 branch and staging target. Retain the exact existing pr-389-oauth-delivery resource, all project/parent/region/config checks, source guards and shared writer queue. Old PR389 and arbitrary other PR numbers are rejected. The reproducing two cases failed before the one-literal change;58 binding tests and lint now pass. Fresh hosted qualification is required. No new resource, product release, protection change or merchant reopening.

## 2026-11-05 ??Protected Primary executor diagnostics

The first protected capture on main3259 (run42020275493/job127220999098) failed during the read-only database-password probe with a generic error; encrypted Edge capture was skipped. No Production mutation or merchant reopening occurred. Add fixed failing-stage and native-error categories without printing connection strings, credentials, arbitrary stderr, exception messages or causes. Preserve all exact target, source, function/ACL, role, time and read-only requirements. 52 focused regression cases and lint passed; remote cause is not yet established. Product0d2 remains unchanged. New protected installation and actual capture remain required.

## 2026-11-05 ??Exact Run17 protected read-only evidence capture

- PR389 control `7d43d1eac4143c08fe4aadff7cd1f5eed58d228c` passed full CI, source-security, required Vercel and isolated Preview. Hosted actual database principal, QR/session, responsive checkout, tracker and owned cleanup passed; skipped read-only smoke checks remain skipped. The product stays `0d2b27144fcf589bb887e669c09e82158e3de7a2`, tree `e3c02e6b0ecf37526a77ff9c6eb4eb2111411ef0`, 50 paths.
- Rebind protected read-only Primary executor and encrypted five-Edge capture to genuine Run17 evidence, its complete independently reviewed scan and the current product. Include the already tested principal-check and delivery SSE verifier changes. Original failed CodeQL status and bounded adjudications remain intact; no validity timestamp is extended.
- Preserve manual owner dispatch, protected production environment, public hosted Ubuntu runner, exact current-main identity, clean checkout, identical verified staging tree and all capture checks. This installs evidence controls only; no Production migration, Edge mutation, deployment or merchant delivery reopening occurs on merge.
- Actual Primary password-role/preimage capture, durable isolated replay/restore and protected DB/Edge/App Plan/Apply remain required. `releaseAuthorized=false`, `productionReleased=false`.

## 2026-11-05 ??Atomic Preview principal cleanup

- Exact product remains `0d2b27144fcf589bb887e669c09e82158e3de7a2`. Control54e full CI and source security passed; its hosted principal checks completed before default Prisma cleanup failed with P2028. The failure remains recorded.
- Replace cleanup round trips with one source-bound SQL statement in the same Serializable transaction and unchanged default timeout. Retain ownership, exact session hash, all inbound-reference refusal, foreign-bucket preservation and final zero-residue guards. No role or acceptance assertion is relaxed.
- Validation: 42 focused tests and lint pass; independent source review found no blocking defect. Seven real isolated PostgreSQL SQL cases passed with rolled-back fixtures; post-readback is zero. This does not substitute for the pending real Prisma transport and hosted Preview acceptance.
- Reconciled run41995267475 owned four-row residue using exact preimages at09:15Z, followed by independent zero readback. No Production release or merchant delivery reopening.

## 2026-11-05 ??Preview principal failure and cleanup diagnostics (Candidate)

- Exact product remains `0d2b27144fcf589bb887e669c09e82158e3de7a2`. The latest Preview deployed that product, but its actual-principal stage failed with only a generic message; no acceptance assertion or role permission is changed.
- Add fixed, allowlisted diagnostic stages and error codes. Preserve the original failure when browser, fixture or database cleanup also fails; attempt all existing cleanup operations and fail on any cleanup error. Never print tokens, query text, response bodies or arbitrary exception messages.
- Validation: 37 focused principal/cleanup/fixture tests pass and the five changed TypeScript files lint clean. Actual hosted revalidation and exact leftover-fixture reconciliation remain open; Production is unchanged and merchant delivery remains paused.
## 2026-11-05 ??Preview QA credential placeholder correction

CI run41985749061/job127105956495 failed the unchanged Production credential guard on a synthetic principal-test password. Mark only that fake URI password explicitly as example-preview-placeholder; no runtime, secret, target, assertion, scanner or product changes. Focused principal/fixture regression26/26 passed and independent byte review confirmed the one-literal diff. Frozen product0d2b27144fcf589bb887e669c09e82158e3de7a2 remains unchanged; new control CI and hosted acceptance are still required.

## 2026-11-05 ??Exact delivery successor and hosted principal isolation

Product `0d2b27144fcf589bb887e669c09e82158e3de7a2` / tree `e3c02e6b0ecf37526a77ff9c6eb4eb2111411ef0` is frozen over unchanged Production4e95. Diagnostic rate limiting retains180/5min and active cardinality while preserving other identities expired buckets. Real paired Preview probes the deployed Next SQL role, anonymous/nonadmin/revoked access denials, source revision, foreign bucket digest and exact synthetic session/audit/profile cleanup. Reusable hours/printer fixtures receive conflict-safe byte-precise restoration.

Prior b043 Preview41977723506 and control889 fullCI41977723521 passed; those runs do not qualify this successor. Fresh product/native/control/security/Preview and protected executor/recovery/PlanApply/live checks remain required. No Production product update, merchant reopening, new project or billing change. Root preserves local dirty work and existing shared services.

## 2026-11-05 ??Proposed: native password executor qualification

## 2026-11-05: Clipboard credential boundary correction

Run41971413154 stopped at PREVIEW_VERCEL_INPUT before any network request or provider write. The corrected input adapter removes clipboard boundary whitespace only; embedded whitespace/control characters and wrong targets still fail. A reproducing regression first failed, then30/30 tests and lint passed. This does not retry an authorization denial: the earlier new-token attempt never contacted Vercel. Provider access still requires real successful GETs; deployment/acceptance gates are unchanged.


## 2026-11-05: Preview credential preflight and reviewed Edge recovery controls

Status: Proposed protected installation; product b9a98a0b remains unchanged. Replace the late optional token-presence check with mandatory fixed-team/project GET verification using the same Preview token, before any provider write. Preserve environment approval, writer queue, exact product readback and all acceptance gates. Install reviewed inert Edge recovery controls and their required pure suites. Local414/414 control cases and independent26/26 permission review pass; actual provider access/recovery/release remain unproven. No timestamp extension or secret-value collection. See [source and acceptance boundaries](DELIVERY_PREVIEW_ACCESS_REVIEW.md).


The delivery release control entry gains a fixed-Primary, GET-only endpoint discovery and a native read-only psql role/ACL/version/preimage probe bound to exact product b9a98a0b. Password percent encoding and complete receipt time ordering were independently reviewed and regression-tested (50 executor tests). CI executes these controls explicitly. Actual protected execution, same-authentication Apply, isolated Edge restoration, and Production acceptance remain incomplete. Store delivery stays paused. See docs/DELIVERY_ISOLATED_RELEASE_QUALIFICATION.md.

# StallOrder Architecture and Feature Change Ledger

## 2026-11-05 ??PR389 existing-only delivery qualification controls (Proposed)

Bound the frozen delivery product and separately qualified control checkout to the existing paired Preview resource. Replaced obsolete create/delete workflow assertions with exact binding, stable DB, real deployment-source and owned-cleanup checks; added credential-free connection diagnostics while preserving endpoint restrictions. The complete local workflow contract passed 31 tests, binding tests passed 55. Hosted control verification and actual Preview acceptance remain required; no Production release or store reopening is claimed. See [qualification control](DELIVERY_ISOLATED_RELEASE_QUALIFICATION.md).


## 2026-10-27 synthetic cleanup and retained-session observation candidate

PR389 predecessor 1777673f37ffd86dee1d37ae06f8e8549b5c1779 (tree 72a67d94daa18b12d43cf3f0dc49af4100daf244; same-tree test merge 62e5fe2c5e56b46e6486ebf56cfa877768276e1e) reached a new isolated Preview cleanup failure. Paired run 40484703290, job 122123469176, completed the synthetic OAuth/delivery assertions, including replay protection, canonical order creation, KDS linkage and payment-reconciliation protection. Its finally cleanup then raised Prisma 6.19.3 P2028 at authSession.deleteMany inside cleanupSyntheticState. The separate final fixture-cleanup step succeeded, but hosted browser QA did not run and no browser artifact exists; this run remains failed.

The candidate retains the same owned identifiers, provider/synthetic filters and deletion order, and submits the deletions as one atomic Prisma array transaction instead of an interactive callback transaction. It does not raise timeouts, retry the failed operation, swallow cleanup errors or change the application runtime. The existing finally disconnect remains. A source-bound regression executes the actual cleanup/finally code with the real installed Prisma 6.19.3 client and a replaced query-engine boundary. The original script reproduces P2028 when that boundary invalidates the interactive ID; the candidate removes that lifecycle dependency. This proves the focused mechanism, not the precise remote cause or a successful real-database cleanup. The next source must obtain its own complete CI, security and paired Preview results.

The focused regression also covers simulated atomic failure/no retry (not a real PostgreSQL rollback), owned-data isolation, canonical-order lookup failure, partial OAuth state, empty state, other providers and non-synthetic orders. RED: 7 passed / 1 failed. GREEN: 8/8; combined existing regressions: 68/68, no skips. Syntax and lint pass. The engine boundary is simulated. The installed client is Prisma 6.19.3, but its generated schema blob differs from the official candidate schema, so this is not same-schema or real PostgreSQL validation. Other local installed dependencies differ from the locked candidate where previously recorded; no local Docker, dependency installation or remote schema repair was performed.

Ordinary Codex in-app browser QA on the V5 deployment dpl_C4oYDHoX5BqAJTt9vCnd1K2XKysn used only its existing synthetic backend. With KDS already open, newly confirmed owned order 261027-015 appeared automatically; KDS start/complete updated the customer READY dialog, and Staff cancellation dismissed that dialog without a reload. Its exact unprinted job was cancelled; active print jobs returned to zero, cancelled history was retained, and no payment, cash shift or physical print occurred. The earlier V4 empty-board observation remains unexplained; this successful controlled run is not a claim that a KDS bug was fixed.

Deployment-bound old/new service-worker upgrades, worker-controlled live API/cache behavior and positive SSE headers/frames/reconnection remain incomplete. UI updates and connected badges do not establish those technical facts. Support case #18390247 has no confirmed supported remedy or technical handoff; the owner did not retain the existing Feedback ID, and support was asked to locate the prior submission or accept evidence that requires no reproduction. No denied Full CDP or prior process operation was retried. Protected staging/main checks, fresh immutable Plan/Apply, compatible recovery evidence and Production affected-flow QA remain required. Production is still revision 4e95d2ea, NORMAL_PRIMARY/PRIMARY epoch 3; releaseQualified=false. PR366 and DR conversion remain separate unfinished work.

The predecessor CI 40484703292 also failed the kept-open closure case's final raw POST counter (1 expected, 2 observed in both attempts), after closure creation/edit/withdrawal and retained-document assertions. Existing capacity refresh legitimately uses the same create-order-session endpoint after 60 seconds with the retained request ID and includeMenu:false. The log shows initial 201 then 200 about 60.16 seconds later, but has no identity payload, so it does not retrospectively prove those requests shared one session. CI passed 3828 units (9 skipped), 146 migrations, 1619 pgTAP assertions and 8 WebPRNT cases; executed E2E had 210 passes, 25 skips and one failure. Last shard, resilience and audit did not run; hosted Supabase cleanup succeeded. Security40484703246 and CodeQL122124470366 passed.

The E2E successor retains exactly one initial request/201 and exactly one creation overall, waits every captured response, and requires unchanged request-ID hash, token hash and expiry for successful 200/includeMenu:false reuse. It accepts only the source-proven 409/STALL_SPECIAL_CLOSURE rejection during the owner-requested closure window, with the same request ID, includeMenu:false, and no token/expiry fields; all other failures, malformed data and identity changes fail. This observes the existing contract instead of raising the expected raw count to two. UI assertions, timeouts, document identity, owned-hours restoration and application runtime remain unchanged. Final original-source identity RED: 16 passed/11 failed; combined GREEN: 95/95, no skips (previous 68 retained plus 27 identity cases). Strict E2E typecheck and lint pass. The harness executes actual E2E observation and capacity-lifecycle code using simulated clock/request boundaries, not live HTTP/DB proof. The existing capacity lifecycle stops after a closure409; no automatic refresh recovery on reopening is claimed.

Evidence is under artifacts/primary-hotfix-pr366-20261026/: pr389-alternative-release/paired-40484703290-final.json, iab-v5-functional-acceptance.json, production-during-v5-qa-20261027.json, and pr389-closure-refresh-20261027/v6/. Earlier sections below are historical.

## 2026-10-27 closure edit locator correction and current Preview evidence

CI 40477392620 on source 3e4e061afe36850b517fd266b81a96b7cab1f572 failed only the kept-open closure case: the edit dialog renders the exact button label ?摮??氯? while the test selected the create label ?摮? Both attempts timed out at e2e/staff-kds-print-closure-flow.spec.ts:897. The successor changes that single edit locator; creation still uses ?摮? Application runtime, assertions, timeout, session counts, business-hours restoration and workflows are unchanged.

A source-bound regression executes the actual E2E click against the real component's create/edit labels: the predecessor has one pass and one failure; the correction and prior focused cases pass 60/60, with zero failures or skips. Strict extracted E2E TypeScript and lint pass. Browser/Prisma boundaries in this local harness are mocked; installed Node 24.18.0, Next 16.4.0 and Vitest 4.1.11 do not qualify the candidate's clean build or hosted E2E. Fresh hosted checks and independent review are required before qualification.

The failed predecessor CI passed 3828 unit tests (9 skipped), all 146 distinct migrations, 1619 pgTAP assertions across 72 files, build and 8 WebPRNT cases. Executed E2E shards recorded 210 passes, 25 skips and one failure; the final shard, resilience and dependency audit did not run. Hosted Supabase cleanup succeeded. Security 40477392676 and independent CodeQL check 122099976568 succeeded.

Paired Preview 40477392645 succeeded with owned fixture cleanup. Its test merge 1aae2d8a34254247fe89cb1e187c7d5d12a57677 has the complete 3e4e061a tree d01628f91bbf5265ddbf0013be4a97abb07c7484. Deployment dpl_5Qx1wR7LfB7Kv8zKu6mKvYK8dfvB uses the existing isolated teunnvfakbfzmodajqjz backend. Original artifact 12723230204 is 325360 bytes, SHA256 4a4b0f30e2a1d03f8081428d69ed8331574388a8d55f3c63fa42e71ea7a64d13. Its 320/390/768/1440 viewport images were inspected; its real browser session/order-tracker result explicitly blocks service workers and disables physical printing. Infrastructure remains retained, not deleted.

Ordinary Codex in-app browser acceptance on that same deployment passed synthetic owner login and fresh-document role persistence; same-document Menu/QR closure creation, edit and withdrawal; QR disabled state during closure and restored ordering with the original cart/session. The owned closure was deleted. Synthetic unpaid order 261027-013 progressed through Staff acceptance, making and ready; customer READY dialog appeared and automatically disappeared after the exact order was cancelled. The test print job was cancelled, active print jobs returned to zero, and cancelled audit history remains. No payment, physical print or cash shift was created.

KDS showed an empty board during that order and is NOT_QUALIFIED. Subsequent read-only UI confirms KDS enabled, DEFAULT station enabled and order mode selected; the empty board after cancellation is expected but does not explain the prior observation. No KDS setting was changed. A connected-status label is not positive SSE wire evidence.

Required deployed SW upgrade/controller, worker-controlled live API/cache and positive SSE acceptance remain incomplete. The saved full_cdp denial was not retried; support case 18390247 has no confirmed supported remedy or technical handoff. Protected staging/main checks, immutable Plan/Apply and Production affected-flow QA remain mandatory. Production was freshly read as 4e95d2ea, NORMAL_PRIMARY/PRIMARY epoch 3 and the existing dpl_4v5acoGZU8tkbTAnb6uEwuN5AjJQ. No Production, local Docker/carpool or billing change occurred. releaseQualified=false; PR366/DR restoration and conversion remain independent unfinished gates.

## 2026-10-27 closure-refresh E2E business-hours prerequisite

The 39cc1be5 CI run 40468536191 failed the new kept-open closure case before creating a closure: the initial QR product selector was disabled. The source-bound seed is open 17:00??3:00 Asia/Taipei and closed on Monday; the failing attempt was at approximately 16:14 Taipei. Public-menu ordering correctly uses those hours. The backend-target supersession case now passed.

This test-only successor captures the seven existing business-hour IDs for the owned synthetic stall, opens those rows for this case, and restores their original opensAt, closesAt, lastOrderAt and isClosed values in a finally transaction. Prisma updatedAt advances normally. Both browser contexts are closed even if restoration fails. No application runtime, assertion, timeout, session-count expectation, workflow or release protection changes.

Four source-bound fixture lifecycle regressions fail against the predecessor and pass with the candidate: outside-hours/Monday setup, browser failure, setup unknown/partial outcome and context-close failure. Together with the unchanged 54 focused cases, local validation is 58 passed, zero failed or skipped; strict extracted E2E typecheck and lint pass. Prisma and browser boundaries are mocked in this local lifecycle harness. Installed Next 16.4.0/Vitest 4.1.11 differ from the candidate dependency versions, so this is not clean-build or hosted E2E qualification. Fresh hosted checks remain required for this successor.

For predecessor 39cc1be5, security 40468536119 and paired Preview 40468536255 succeeded. CI recorded 3828 unit passes/9 skips, 1619 pgTAP passes, eight WebPRNT passes, and 210 E2E passes/25 skips/one failure before the final shard; final-shard E2E, resilience and dependency audit did not run. Hosted Supabase and paired owned-fixture cleanup succeeded; the paired infrastructure remains retained.

Ordinary Codex in-app browser acceptance on test merge 810fabb9 (the identical 39cc1be5 full tree), deployment dpl_B4Q8rFN5LGmwSEEX7d7vXLEALsc7, passed closure creation, title update and withdrawal on the same open Menu/QR documents without reload. QR controls blocked during closure, then reopened while the original session remained valid; the one-item cart was preserved. The owned closure/cart were removed and the three owned tabs stopped; no order, payment or shift was created. This verifies ordinary UI behavior of the unchanged runtime, not Service Worker controller/live API/positive SSE technical acceptance.

Saved full_cdp denial remains unresolved; no denied operation or permission change was attempted. Required technical acceptance, protected staging/main source checks, immutable Plan/Apply and Production affected-flow verification remain open. releaseQualified=false. PR366 and DR conversion/restore gates are independent and incomplete.

## 2026-10-27 backend-target session supersession correction

CI on c1d9200e exposed a real QR regression: the closure refresh pending guard prevented the second session start required when the backend target changed. Both the initial E2E attempt and its retry failed. The minimal correction invalidates the old attempt immediately when its identity rotates, clears only the obsolete session token/readiness on a target change, and allows only the current attempt to release its pending guard. A closure still defers session creation; reopening starts once, preserving the cart and draft.

The four-file source-bound candidate adds six regressions (RED: 17 passed / 6 failed; GREEN: 54 passed / 0 failed / 0 skipped). Focused lint and strict extracted-source TypeScript pass. This is local harness evidence with the disclosed installed dependency versions, not a claim that hosted E2E passed. Independent review and fresh successor CI/security/paired acceptance are required. No test is disabled or timeout relaxed.

Predecessor c1 CI 40463782852 passed 3822 unit tests (9 skipped), 1619 pgTAP checks and 8 WebPRNT tests, but its executed E2E shards had 182 passed / 11 skipped / 1 failed. Later shards, resilience smoke and audit did not run; hosted Supabase cleanup succeeded. Paired 40463782773 and security/CodeQL succeeded. Ordinary Codex in-app browser on the source-bound paired deployment passed retained-document closure create/update/remove with cart preservation; normal expired-session refresh also restored the draft. The exact owned closure and cart were cleared, with no order/payment/shift created. These receipts retain their original source and do not qualify changed v3 runtime bytes.

Release remains incomplete: fresh successor tests, required technical service-worker/live API/positive SSE proof, protected staging/main promotion, immutable Plan/Apply and Production affected-flow QA remain mandatory. Official support supplied read-only follow-up questions; no supported saved-denial reset has been confirmed and no denied operation was retried. Production remains on 4e95d2ea. No local Docker/carpool operation or new paid resource occurred.


## 2026-10-27 full-suite contract correction

The first hosted successor CI (40462715519, source 34817a6f) passed installation, lint, UI control audit and typecheck, then reported 3821 unit passes, one failure and nine skips. The sole failure was the existing special-hours UI source contract still locating MenuNoticeDialogs in the server view after its client-boundary extraction. The contract now follows PublicMenuView to PublicMenuLiveContent to MenuNoticeDialogs and retains the existing reminder, storage, localization and QR assertions; no test is skipped or disabled. The original contract reproduced locally with three passes and one failure; the corrected contract plus the prior 44 affected regressions passed 48/48 with zero skips. Runtime implementation bytes are unchanged from the reviewed v1. Fresh hosted checks and actual retained-document E2E remain required.

## 2026-10-27 reviewed closure-freshness correction

Scope limit: live closure refresh requires the canonical public store identifier. The reproduced special-closure flow retains that identifier even while closed. The pre-existing degraded path that loads with businessStatus CLOSED or orderingState PAUSED can return no initial menu; a later full Edge session omits stall.code, so that path is not covered by this refresh correction. It is not a regression introduced here, must not be counted as accepted, and must not use a guessed slug as a public code. Completing it requires a separately reviewed canonical-identity contract; this successor does not change Edge or the recovery compatibility scope.

The nine source/test postimages in closure-refresh freeze v1 received separate correctness/spec and standards reviews with no remaining required correction. The local focused suite passed 44 tests with zero failures or skips; all nine candidate files passed ESLint with zero errors or warnings, and strict TypeScript checking of the extracted source closure passed. Three original consumer regressions and two delayed recovery cases first reproduced the defect. The shared refresh preserves existing cart/session state, and recovery completes before an initially closed QR can start its first session.

The source-bound local harness used installed Next 16.4.0 and Vitest 4.1.11; it is not a clean build of the candidate Next 16.4.2 and Vitest 4.1.12 dependencies. The actual retained-document browser regression is added but has not run locally. Fresh hosted CI/security/paired Preview and normal kept-open Menu/QR acceptance remain mandatory on this successor. Previous green checks and the failed deployed UI observation belong only to the predecessor. This review does not authorize bypassing a denied operation or declare release qualification.

## 2026-10-27 ??Existing-page Menu/QR closure freshness defect

Normal in-app browser acceptance on paired 0facbae found that an owned closure
remained visible and QR ordering stayed disabled approximately 99 seconds after
successful merchant deletion. Both pages had been observed visible; normal reload
restored them. Source review confirmed missing closure synchronization in Menu
server props and QR initial state. Tracker-only polling and prior new-page E2E
coverage do not establish existing-page correctness. No order or payment was
created, and the exact synthetic closure was removed.

The sanitized official support continuation was referred to a specialist; this
is not permission-reset proof. Ordinary UI work and a source-bound repair proceed
without denied-operation retries, local Docker, new costs or Production writes.
Release qualification remains false; predecessor CI badges cannot qualify the
successor. See the [QA record](qa/pr389-alternative-release-20261026.md).

## 2026-10-27 ??Implemented, release blocked: PR389 alias validation and exact CI evidence

CI `40369697084` and paired Preview `40369697018` passed for source `4d50033d77671ff45f7cee4348511c9da39697f9`; tested merge `d140ca53dd9f30329227eff4999c4845928dcd92` has the identical full tree `4fd9b0b5f1781536c0a4189f2b603b1db60153ee`. Actual CI records 3790 unit passes / 9 skips, 146 migration rebuilds, 1619 pgTAP passes, 8 WebPRNT passes, 216 E2E passes / 40 skips, 8 resilience passes and zero dependency audit vulnerabilities. These totals overlap where noted in the QA record. Hosted Supabase stop and Preview fixture reset/cleanup succeeded; the existing Preview infrastructure remains retained.

The security workflow executed successfully, but the separate CodeQL analysis check `121737883699` failed with two high and four medium alerts. Do not describe this as a passing security gate. The high reports concern hostname membership: the prior receiver was an array with exact-element equality, not exploitable substring matching. The bounded correction validates canonical DNS alias elements and persisted baseline arrays, rejects malformed/duplicate aliases, and makes exact equality explicit. Twenty added cases produced 17 expected failures before the change; all 198 focused recovery tests pass after it, with zero pending. Focused lint and syntax checks pass; installed Vitest 4.1.11 still differs from candidate 4.1.12. Independent review accepted the two-file correction; fresh hosted checks remain required after publication.

The four medium reports cover approved-plan identifiers in fixed-origin provider GETs and validated provider metadata in JSON receipts. They remain subject to evidence-based security review; no rule suppression, status forgery or protection change is part of this correction. The actual CI SW/offline-new-document tests reduce the local evidence gap but do not prove the deployed Preview SW update, successful SSE frames or all authenticated affected flows. The saved raw-CDP denial remains unresolved and untried. No Production merge or deployment is qualified by these results.

This ledger is the durable entry point for owner-approved architecture and product-function changes. It prevents a new task from relying only on chat history or rediscovering an already changed contract.

## Source-of-truth order

1. Current code, migrations, configuration, and executable tests define observed behavior.
2. The affected architecture document, ADR, runbook, or product requirement explains the intended contract.
3. This ledger records what changed, its status, and where to find the detail and evidence.
4. The `stallorder-product-qa` Skill routes future tasks to the right documents and preserves durable invariants. It must not duplicate the full design.
5. Historical tasks and downloaded prompts are provenance only. They are not current behavior or authorization.

## Required entry contract

Add one row before merging an architecture or feature change. Use these statuses:

- `Proposed`: evaluated or designed, but no implementation or remote mutation has occurred.
- `Implemented`: code/configuration is committed and locally verified, but not released.
- `Released`: the exact revision has completed the protected release workflow and has immutable evidence.
- `Superseded`: a newer accepted entry replaces the decision; retain both entries and link them.

Every entry must identify the affected user roles, routes/services/data/environment, detailed document or ADR, executable verification, release evidence when applicable, and any superseded rule. Never place credentials, customer data, callback secrets, or connection strings here.

## Ledger

| Date | ID | Status | Change | Affected surfaces | Detail and verification |
| --- | --- | --- | --- | --- | --- |
| 2026-11-23 | `APP-HEALTH-RATE-LIMIT-ISOLATION-20261123` | Implemented; hosted verification pending | Health diagnostic traffic retains its request budget while preserving other identities??rate-limit buckets. | Protected App health API and isolated Preview browser qualification | [Scope](DEPENDENCY_HOTFIX_20261122.md); rate-limit and protected health regressions; hosted Preview pending |
| 2026-11-23 | `APP-HOTFIX-ISOLATED-PREVIEW-20261123` | Implemented; hosted qualification pending | Bind integrated App Preview to the reviewed release tree and its run-owned resources. | GitHub Preview validation, a data-less Supabase child, Vercel Preview and release evidence | [Scope and lifecycle](DEPENDENCY_HOTFIX_20261122.md); binding and workflow contract checks; hosted validation and cleanup pending |
| 2026-11-22 | `APP-DEPS-HOTFIX-20261122` | Implemented; Preview pending | Upgrade Next.js, Undici and Zod from the serving application baseline and patch Prisma Config? Effect dependency, the shared Minimatch override and the Vitest toolchain. | Next.js runtime, HTTP dependency, validation and matching lint configuration | [Scope and checks](DEPENDENCY_HOTFIX_20261122.md); clean install, dependency contract and paired Preview required |
| 2026-10-25 | `QA-CLOSURE-BARRIER-001` | Proposed; uncommitted test-only candidate, locally verified | Keep the closure-response barrier installed through the queued refresh; delay only the first real snapshot and continue later requests. Product source, assertion deadline, retry and flaky gates unchanged. | Existing local customer closure-notice E2E; no application, dependency, schema, workflow or remote mutation | [Diagnosis and evidence limits](LOCAL_ORDER_EXPERIENCE_20260907.md#2026-10-25-摨??文?皜祈岫??撠耨鋆?; original local case 4 pass/1 fail, repaired final file 2 pass with retries 0, queue-removal negative control fails as expected, 51 focused unit passes, build/type/lint/guardrails pass; independent review zero unresolved. Original CI cause not conclusively proven; no publication or hosted QA. |
| 2026-10-25 | `STAGING-PLAN-EVIDENCE-RECOVERY-001` | Proposed; uncommitted workflow/full-proof wiring, independently reviewed and locally verified | Explicit historical mode preserves original ZIP/run/source/job/backup pins and original approval window; both consumers revalidate raw bundles. Default current-artifact/expiry checks unchanged; no automatic fallback or consumed-Plan renewal. | Protected readonly workflow and proof/entry/backup composition, shared GET transport, tests and docs; no remote secret provisioning, application, DR or Primary mutation | [Wiring and evidence limits](qa/dr-staging-plan-evidence-recovery-20261025.md#protected-workflow-and-complete-partial-proof-wiring-2026-10-25); 151 focused, 45 original-byte offline cases, 3612 unit passes/9 existing skips; two independent reviews zero unresolved after caller-clock fix and caught mutation. No upload, commit/push, protected execution, original decrypt/live equivalence or conversion qualification. |
| 2026-10-23 | `STAGING-PARTIAL-READONLY-001` | Proposed; uncommitted candidate with two-axis code review, not protected execution | Connect partial-proof readers behind a separate owner/main/manual production-environment diagnostic with fixed raw archives, current safety readback, no remote mutations and false full-proof/Plan qualification. Narrow source-check Git child environments without changing source-gate semantics. | Read-only diagnostic entry/workflow, existing reader composition and receipt privacy; exact fresh isolated-copy cleanup, no Primary deployment or DR continuation | [Composition review and limits](qa/dr-to-staging-20261021.md#composition-review-follow-up-2026-10-23-1657z);16entry/receipt/actual-shell-fixture cases;3578unit passes/9skips, build101pages/audit0. Shape-valid drift mutation regression and exact OCI index/amd64 config guard verified. Native local CLI rejects invocation; no protected positive execution, original decrypt/live equivalence, real protected cleanup or CF absence claim. |
| 2026-10-23 | `STAGING-PARTIAL-PROOF-001` | Proposed; provenance, backup, isolated replay, remaining-table data/catalog, combined statement, current-global inventory partial-isolation authenticated-entry and current-source slices locally verified, uncommitted | Authenticate original-backup/failed-Apply/Plan ZIPs and exact six-checkpoint receipts; isolated copy preserves original constraints and encrypted-only parent exception. Validate restored Storage graph, replay completed retirement and derive remaining data for fixed read-only comparison. Current globals/DB/Auth/Edge/entry observations are private, not historical equivalence, fresh-credential or sequence-quiescence authority. Always diagnostic-only. | New evidence/backup/restore/data/schema/snapshot/security/isolation/entry/sources modules and tests; no protected workflow, hosted reset, helper activation or provider write | [Provenance](qa/dr-to-staging-20261021.md#partial-state-proof-provenance-candidate-2026-10-23-1249z), [isolated adapter](qa/dr-to-staging-20261021.md#isolated-restore-adapter-candidate-2026-10-23-1314z), [backup boundary](qa/dr-to-staging-20261021.md#authenticated-original-backup-adapter-2026-10-23-1332z), [offline replay](qa/dr-to-staging-20261021.md#restored-storage-graph-and-offline-metadata-replay-2026-10-23-1354z), [remaining data](qa/dr-to-staging-20261021.md#remaining-table-data-comparison-slice-2026-10-23-1416z), [catalog/sequence](qa/dr-to-staging-20261021.md#remaining-catalog-and-sequence-slice-2026-10-23-1444z), [current globals](qa/dr-to-staging-20261021.md#current-global-security-inventory-2026-10-23-1521z), [partial isolation](qa/dr-to-staging-20261021.md#current-partial-isolation-observation-2026-10-23-1532z), [current entry](qa/dr-to-staging-20261021.md#authenticated-current-entry-candidate-2026-10-23-1554z), [current source](qa/dr-to-staging-20261021.md#current-source-and-main-remote-readiness-binding-2026-10-23-1612z);13 provenance,17 restore,9 backup,6 data,5 schema,4 snapshot,5 current-security,5 current-isolation,5 current-entry,5 current-source cases; actual ZIP tamper and native synthetic probes. One row/catalog SELECT is not atomic sequence proof. Full qualification remains false; backup-bound inputs unchanged; original encrypted/live equivalence NOT_RUN. |
| 2026-10-23 | `STAGING-RESET-DIAGNOSTIC-001` | Proposed; local correction verified, uncommitted | Preserve the exact sanitized subprocess failure code through the existing Apply allowlist; retain every target, ordering, deadline and release guard. Partial-state continuation remains a separate unimplemented design. | Conversion subprocess boundary and tests only; no hosted reset, provider change or Primary deployment | [Failed Apply, red/green regression and continuation constraints](qa/dr-to-staging-20261021.md#failed-conversion-subprocess-diagnosis-2026-10-23); five failures reproduced before fix,30 focused and3487 unit passes/9 skips; native boundary probe3 passed; full audit0. Consumed Plan/Apply remain unusable and hosted recovery is not qualified. |
| 2026-10-23 | `NEXT-SECURITY-1642-001` | Local regression and independent review passed; hosted QA pending | Owner-authorized minimal Next.js and eslint-config-next16.4.2 upgrade with matching release-contract pins; preserve React/sharp/overrides and all release gates. | Framework and lint dependency graph only; no direct Primary deployment | [Approval, regression and isolated-harness evidence](qa/dr-to-staging-20261021.md#approved-minimal-framework-security-upgrade-2026-10-23); native audit0,3482 unit passed/9 skipped,50 focused passed, build/72 SQL files1619 assertions/DB lint/WebPRNT8 passed; full E2E204 passed40 environment skips and resilience8 passed; both review axes resolved the diagnostic summary P2, normal PR/hosted QA remain required |
| 2026-10-23 | `STAGING-SOURCE-DIAGNOSTIC-001` | Implemented candidate; protected diagnosis not dispatched | Preserve exact source-gate query/selection/assertions while exposing sanitized failed predicates; add a source-only operation in the same protected caller, explicitly incapable of qualifying a Plan. | Conversion script, protected workflow and tests only; no Primary/DR data or provider mutation | [Mechanism reproduction and current gaps](qa/dr-to-staging-20261021.md#protected-conversion-source-gate-diagnosis-2026-10-23); four original failure fixtures lose all detail, diagnostic tests red-to-green and redaction mutation caught; dependency blocker addressed by NEXT-SECURITY-1642-001; historical hosted predicate still unknown |
| 2026-10-22 | `QR-PRINT-QA-ALERT-001` | Implemented; fresh hosted QA pending | Scope the existing disabled-dine-in print warning assertion to its business message, excluding the unrelated Next.js route announcer while preserving strict rejection of duplicate business warnings. | Catalog printed-table-QR E2E only; no product, schema, workflow policy, provider or runtime change | [Post-merge failure and browser reproduction](qa/dr-to-staging-20261021.md#printed-qr-warning-locator-2026-10-22); actual E2E assertion red-to-green in Chromium; missing/wrong/duplicate-warning controls remain negative; full source-bound cloud gates still required |
| 2026-10-22 | `CLOSURE-REFRESH-001` | Implemented; hosted QA pending | Coalesce visibility refreshes during an in-flight closure read, preserving hidden/unmount guards and original polling/deadlines. Add a real-response barrier to the original preorder regression. | Customer order tracking closure notice only; no order mutation, payment, notification or printing change | [PR382 failures and regression](qa/dr-to-staging-20261021.md#pr382-database-readiness-and-closure-refresh-2026-10-22); real component effect red-to-green; original browser case still requires fresh hosted pass |
| 2026-10-22 | `PREVIEW-DB-DIAGNOSTIC-001` | Implemented; hosted diagnosis pending | On existing DB readiness exhaustion, emit a fixed error category only; retain all original probe counts, spacing, success requirements and failure gates. | Paired Preview workflow diagnostics, not provider configuration | [PR382 database evidence](qa/dr-to-staging-20261021.md#pr382-database-readiness-and-closure-refresh-2026-10-22); actual CLI redaction regression; runner connectivity cause remains unresolved |
| 2026-10-22 | `PREVIEW-STORAGE-DIAGNOSTIC-001` | Implemented; hosted diagnosis pending | Preserve only allowlisted HTTP failure metadata for the isolated Storage key lookup; retain single-attempt fail-closed behavior and secret redaction. | Preview QA script/tests only; no application, workflow policy, provider configuration or schema change | [Repeated failure and real-fetch regression](qa/dr-to-staging-20261021.md#pr381-storage-lookup-diagnostics-2026-10-22); PR381 Preview39766797866 attempts1/2 failed without HTTP status; four red-to-green diagnostics and seven focused tests; no third retry or root-cause-fixed claim |
| 2026-10-22 | `DR-BACKUP-PATH-003` | Implemented; hosted validation pending | Preserve original Storage object paths separately from encrypted filenames; verify exact restored metadata mapping and file readback. | DR archive and disposable offline restore only; no hosted writes | [Recovery evidence](qa/dr-to-staging-20261021.md#original-storage-path-recovery-2026-10-22); failing-then-passing backup mapping regression, eight tests and lint passed |
| 2026-10-21 | `DR-TO-STAGING-RUNTIME-002` | Implemented; hosted qualification pending | Plan-bound optional Primary DR runtime retirement: verify the exact prestate, deploy tested Primary-only Storage behavior, smoke before removing only Production-only DR bindings; preserve unrelated settings and explicit recovery artifact. | Application release workflow, Primary Storage cleanup, DR retirement prerequisite; no DB/Edge mutation | [ADR-006 prerequisite](adr/ADR-006-dr-retirement-independent-staging.md), [QA evidence and missing Preview marker correction](qa/dr-to-staging-20261021.md); target and approval/workflow regression tests; no remote Apply yet |
| 2026-10-21 | `DR-TO-STAGING-001` | Implemented in progress; not released | Owner-approved retirement of old DR into synthetic independent Staging; backup/actual restore precedes only-DR cleanup. Database subscription and orphaned slot removed; encrypted backup candidate and Primary-only Storage cleanup prepared. | Existing DR Supabase/Vercel/Access, replication, Storage cleanup, release environment contract; preserve Primary and all other worktrees | [ADR-006](adr/ADR-006-dr-retirement-independent-staging.md), [execution and verification gaps](qa/dr-to-staging-20261021.md); no Staging readiness claim until restore, isolation and live flow QA pass |
| 2026-10-21 | `WEBPRNT-RELEASE-002` | Implemented; release pending | Bind the native fixture to its Star browser user agent under every test configuration; add explicit Chromium/WebKit CI coverage without skipping the default suite. Owner explicitly waived pre-release physical testing for this urgent candidate only. | WebPRNT regression/CI and release evidence; no additional product or provider change | [Reproduced CI failure and bounded waiver](WEBPRNT_OVERNIGHT_RECOVERY_20261021.md); CI 39567727485 failed before this correction; fresh automated gates required. Physical output remains not run, not passed. This row supersedes the physical prerequisite of the two historical rows below for this release only. |
| 2026-10-21 | `DEPSEC-WEBPRNT-001` | Implemented; local QA passed, not released | Upgrade vulnerable shared dependencies; replace unpatched braces lint path with a bounded tinyglobby adapter; disable implicit install scripts and explicitly generate Prisma in the application Plan without weakening audit/lint | Next runtime, image processing, HTTP client, test/lint/build toolchain; isolated WebPRNT release candidate only | [Versions, replacement contract and QA](DEPENDENCY_SECURITY_WEBPRNT_20261021.md); zero native audit findings, 22 dependency and 22 browser regressions; hosted release and physical-device evidence remain required |
| 2026-10-21 | `WEBPRNT-RECOVERY-001` | Implemented; not released | Separate SDK readiness from device connectivity; classify Star failure codes; serialize native bridge calls with bounded timeout/no replay; record safe preflight/test diagnostics | Staff auto-print, Print Center, tenant-scoped print API/audit; no schema, payment, provider or printer-setting change | [Investigation and QA](WEBPRNT_OVERNIGHT_RECOVERY_20261021.md); actual vendor SDK unit regressions, Chromium/WebKit component QA, typecheck/build. Physical MCP31LB/iPad and authenticated Staging verification pending |
| 2026-09-16 | `HEALTH-ADMIN-001` | Implemented; not released | Restrict health diagnostics to platform administrators or designated Cloudflare DR operators; add Chinese read-only dashboards and separate body-free public connectivity. Add Plan-bound existing DR updates without rebuilding resources. | Health API/pages, PWA connectivity, Status Worker, release probes and DR Access policy; no schema, Edge, DNS or order change | [Boundaries, QA and rollout order](HEALTH_ADMIN_DASHBOARD_20260916.md); real four-role/revoked-session QA, responsive CUA, JWT and isolated-update regression. 2026-09-17: retain real browser Secure-cookie semantics in billing/health E2E after CI exposed the API client mismatch; fresh CI and live release evidence remain required |
| 2026-09-17 | `HEALTH-ADMIN-002` | Implemented; not released | Preserve the health dashboard destination through parent-layout authentication and keep browser redirects on the current origin instead of the internal server host. | Admin layout/proxy and Primary/DR health redirects; preserve platform-admin, DR, merchant and login-origin authorization | [Hosted entry regression](HEALTH_ADMIN_DASHBOARD_20260916.md); failing-then-passing layout/proxy/route regression; browser E2E starts from `/api/health/` and checks the full origin. Fresh hosted QA and release receipts pending |
| 2026-09-13 | `DOMAIN-DR-PROBE-010` | Implemented; not released | Bind DNS-only TTL 60 in Plan schema 4 and validate provider readback so the origin DNS cache expires within the existing proxy handoff wait. | DR release Plan, DNS creation and regression tests; no application, schema, Primary or access-policy change | [DNS cache handoff](PRODUCTION_DR_AUTOMATION.md#dns-敹怠???潔誨?漱?亦?敺??; Apply 34733701078 retained Vercel-origin timeout evidence and fully rolled back; real TCP plus TTL-controlled DNS regression; fresh Plan/Apply required |
| 2026-09-13 | `DOMAIN-DR-PROBE-009` | Implemented; not released | Close direct-origin probe connections across the DNS proxy transition, require actual Cloudflare ingress before QA credentials, and preserve safe failure metadata. | DR release transport and tests only; application JWT verification, schema, Primary targets, timeouts and policies unchanged | [DNS proxy handoff](PRODUCTION_DR_AUTOMATION.md#dns-only-??cloudflare-proxy-???鈭斗); Apply 34728920286 rolled back after custom-domain 403; real Node fetch/TCP fixture reproduces pooled-origin routing and rejects false readiness; fresh Plan/Apply required |
| 2026-09-13 | `QA-SURGE-PANE-SCOPE-001` | Implemented; not released | Locate the retained surge test's canonical order card and selected visible items instead of a global Staff pane. Preserve every capacity, manual closure, recovery, stock and responsive assertion. | E2E test only; application, schema and release thresholds unchanged | [Failure and selector regression](LOCAL_FEATURES_RELEASE_20260912.md#撠陸瘚???摰??桀?雿?; CI 34723800581 stopped promotion; 16 Chromium/WebKit selector fixtures cover different visible orders and hidden duplicate panes; full CI required |
| 2026-09-13 | `DOMAIN-DR-PROBE-008` | Implemented; not released | Prepare and read back the isolated DR automation credential before building, explicitly bind the protected probe credential and retain a safe redirect category on failure. | DR release script and child environment only; no application, schema, Primary target or access-policy change | [Credential timing evidence and release contract](PRODUCTION_DR_AUTOMATION.md); Apply 34721025820 returned HTTP 302 and fully rolled back; credential isolation/readback and actual curl regressions; fresh live Plan/Apply required |
| 2026-09-13 | `DOMAIN-DR-PROBE-007` | Implemented; not released | Preserve the generated-deployment HTTP status before parsing JSON, reject redirects and error responses, and retain only bounded non-sensitive failure metadata. | DR operator release probe and evidence only; application, database, access policy and Primary target unchanged | [Failure and diagnostic contract](PRODUCTION_DR_AUTOMATION.md); Apply 34714729792 rolled back with independent readback; actual curl regression was 1 pass / 6 fail before correction and 7 pass after; live failure cause remains pending a fresh Plan/Apply |
| 2026-09-13 | `QA-PREORDER-PANE-SCOPE-001` | Implemented; not released | Scope cross-role preorder assertions to the canonical order ID when current and future Staff boards coexist; assert the selected card and retain every workflow assertion and flaky-test gate. | E2E test only; application, schema and SQL unchanged | [Failure and selector regression](LOCAL_FEATURES_RELEASE_20260912.md#頝刻??脤?蝝皜祈岫摰?靽格迤); CI 34703696898 stopped before Apply; Chromium/WebKit dual-pane fixtures reproduce the old failure and verify both target positions |
| 2026-09-12 | `AVAILABILITY-BACKFILL-EXECUTOR-001` | Implemented; not released | Execute the existing transactional availability backfill with PostgreSQL SQL-file mode and stop on SQL errors; verify the client in CI. Preserve the original SQL, writer fence, timeouts and application/schema scope. | Production release workflow only; no application, schema or provider-target change | [Failure and regression evidence](LOCAL_FEATURES_RELEASE_20260912.md#甇???‵?瑁??其耨甇?; Apply 34699557366 stopped before Edge deployment/promotion; fresh release gates required |
| 2026-09-12 | `LOCAL-FEATURES-RELEASE-001` | Implemented; not released | Integrate compact selections, timed availability, printed-order amendments, responsive Staff panes, Menu announcements and Web Push. Separate the Primary-only legacy-row backfill from schema-only DR Apply, fence new operational tables, and bind compatible function/index replacements to exact reviewed SQL. Preserve the DR project-isolation incident repair. | Local release candidate, three new migrations, Primary workflow and DR replication scope; DR operator publication stays paused | [Scope, migration contracts, incident boundary and evidence](LOCAL_FEATURES_RELEASE_20260912.md); fresh full local/CI/Preview, DR schema and Production Plan/Apply required |
| 2026-09-12 | `STAFF-PUSH-SOUND-SCOPE-002` | Implemented, local only | Clarify that Merchant sounds apply to foreground board new-order alerts, while Web Push and the delayed test use device/browser notification tones. The owner identified Chrome silent notifications and subsequently reported the default App tone. | Merchant six-locale sound guidance and Staff push-dialog guidance; no playback, order, subscription, backend or schema change | [Device finding and sound scope](STAFF_PRINTER_INDICATOR_PUSH_SOUND_20260912.md); `STAFF-PUSH-001`/`QA-PUSH-01`; focused audio/SW/locale checks and typecheck/lint; device sound is user-reported; no remote release |
| 2026-09-12 | `STAFF-PRINTER-PUSH-SOUND-001` | Implemented, local only | Show confirmed printer connectivity in the existing toolbar icon, retain fault guidance, keep narrow toolbar actions reachable and preserve senior dialog openers. Explicitly request non-silent Web Push and reject tests using a stale active worker. | Staff toolbar, shared senior action menu, push controls/root Service Worker; no backend, schema or provider configuration change | [Cause, regression and device retest](STAFF_PRINTER_INDICATOR_PUSH_SOUND_20260912.md); `PRN-013`/`QA-PRN-09`, 74 focused tests, Chromium/WebKit local flows, typecheck/lint/build and HTTPS worker capability; OPPO sound remains awaiting physical retest; no remote release |
| 2026-09-11 | `STAFF-PUSH-MENU-ANNOUNCEMENT-001` | Implemented, local only | Remove min-content clipping from the responsive three-pane Staff board; add opt-in server Web Push for new orders and a merchant-configured timed Menu announcement. | Staff devices, order INSERT trigger, session authorization, encrypted subscriptions, job worker/root SW, Menu/closure dialogs, Merchant settings, LAN HTTPS QA and one additive local migration | [Contract and physical-device guide](STAFF_PUSH_MENU_ANNOUNCEMENTS_20260911.md); `STAFF-019`, `STAFF-PUSH-001`, `MENU-ANNOUNCEMENT-001`; 106 focused tests, five Chromium flows, WebKit layout, DB concurrency and HTTPS/SW verified; iPad/Android delivery pending; no remote release |
| 2026-09-11 | `CATALOG-AVAILABILITY-AMENDMENT-001` | Implemented, local only | Replace catalog sliders with compact selection/status controls; expire temporary sold-out states by stall service day without replenishing counted stock. Permit eligible printed-order edits on the same order and issue immutable cancellation/addition delta tickets with idempotency, version checks and original destination routing. | Merchant shared/stall catalog, customer Menu/QR/takeout/delivery/reorder, Staff edits, KDS/stock, print queue and two additive local migrations | [Contract, causes and QA](CATALOG_AVAILABILITY_AND_ORDER_AMENDMENTS_20260911.md); `STAFF-015`, `PRN-012`, `X-009`/`X-010`; local 3018 / DB 55722 only; supersedes the prior printing lock in `STAFF-015`; no remote release |
| 2026-09-11 | `LOCAL-QA-LOGIN-002` | Implemented, local only | Restore the checkbox UI manual QA environment with four one-click role entries; use each fixed demo account's destination when no explicit next is supplied. | Local /login and /staff/login, shared login form, QA launcher and retained DB 55722 / app 3018; server auth and Production policy unchanged | [Runtime and acceptance](LOCAL_QA_QUICK_LOGIN_20260911.md); 7 browser login cases, public session/cash readiness, 24 focused unit tests, 4 viewport checks, lint and typecheck; no remote release |
| 2026-09-11 | `PRINT-RECOVERY-001` | Implemented; release candidate | Resolve successful manual reprints as primary-ticket output across Staff reads, completion API and post-print callback; retain original failed history and QR/KDS/payment gates. | Staff desktop/tablet/mobile, order completion, print queue; no schema/Edge/provider changes | [Cause and acceptance](PRINT_COMPLETION_RECOVERY_20260911.md); `PRN-011`, `QA-PRN-07`; failing-before/passing-after serialization, reprint-family and callback tests, real API/UI regression; fresh Staging/main CI/Preview and Application Plan/Apply required |
| 2026-09-10 | `TOGGLE-UTENSILS-RELEASE-001` | Implemented; release candidate | Integrate the verified local toggle, utensils-printing, attendance-form and Staff item-layout fixes through the existing application-only release path. | Customer, Merchant, Staff, attendance and printing presentation; no schema, Edge or provider configuration changes | [Release scope and evidence contract](TOGGLE_UTENSILS_RELEASE_20260910.md); `X-009`, `PRN-010`, `QA-UI-11`, `QA-ORD-10`, `QA-PRN-06`; fresh CI, paired Preview, exact staging/main tree and immutable Production Plan/Apply required |
| 2026-09-10 | `LOCAL-TEST-SERVICES-001` | Implemented, local only | Make test-service startup demand-driven and stop owned services after testing; retain only explicitly active dependencies. Restore the two authorized supply environments, stop unused stacks and the failing log collector, and preserve Docker data. | Local Docker/WSL runtime, project AGENTS and QA handoff rules; no application, database schema or remote changes | [Inventory and lifecycle](LOCAL_TEST_SERVICE_LIFECYCLE.md), [socket recovery](LOCAL_DOCKER_DESKTOP_RECOVERY.md); 16 allowed containers, 14 configured healthchecks healthy, 4 origin healthchecks and 2 DB reads pass, all 50 volumes and mounts preserved |
| 2026-09-09 | `STAFF-ITEM-TOGGLE-LAYOUT-001` | Implemented, local only | Reserve a real grid column for item-selection switches in the three-pane board and mobile tickets; keep item details and production actions clear when controls grow in senior mode. | Staff item presentation only; selection, production, pickup, permissions and server contracts unchanged | [Cause and regression](TOGGLE_CONTROLS_UTENSILS_QA_20260909.md); `QA-UI-11`, `QA-ORD-10`; failing-before/passing-after Chromium/WebKit six-width, theme/mode and keyboard checks; 23 focused unit tests; no remote deployment |
| 2026-09-09 | `EMPLOYEE-LEAVE-LAYOUT-001` | Implemented, local only | Size the employee leave panel by its available container width, keep date fields and reason within their form, and match native controls to the selected light/dark theme. | Staff/Kitchen attendance entry and shared employee workforce panel; existing request API and authorization unchanged | [Reproduction and responsive checks](TOGGLE_CONTROLS_UTENSILS_QA_20260909.md); `QA-UI-01`?QA-UI-03`; Chromium/WebKit five-width layout and 33 workforce/attendance regressions; no remote deployment |
| 2026-09-09 | `TOGGLE-UTENSILS-001` | Implemented, local only | Present native checkboxes and custom product multi-select marks as switches while preserving form/selection semantics; separate explicit utensils requests from optional general notes in kitchen/receipt payloads. Correct narrow senior-form and QR category overflow. | Customer, Staff, Kitchen, Merchant, Admin controls and shared print formatting; no API/schema/provider change | [Inventory, root cause and local verification](TOGGLE_CONTROLS_UTENSILS_QA_20260909.md); `X-009`, `PRN-010`, `QA-UI-11`, `QA-PRN-06`; no remote deployment |
| 2026-09-09 | `LOGIN-RELEASE-QA-001` | Implemented | Wait for an actual shared-catalog navigation entry before choosing the desktop/mobile E2E path, fixing a reproduced cold-load race that blocked the login release. | Shared E2E helper only; product operations and assertions unchanged | [Failure and reproduction](LOGIN_BRAND_SCENE_20260909.md); delayed desktop/mobile navigation verified; full CI required |
| 2026-09-09 | `LOGIN-RELEASE-DEPS-001` | Implemented | Resolve the dependency audit blocker found before the login release by updating Next.js/eslint-config-next, sharp, Vitest and the compatible js-yaml lockfile entry; preserve the moderate audit gate. | Application framework/image processing and development dependencies; no schema or provider-policy change | [Advisories and required regression](LOGIN_BRAND_SCENE_20260909.md); fresh dependency audit, full lint/unit/build, isolated CI and paired Preview required |
| 2026-09-09 | `LOGIN-BRAND-SCENE-001` | Implemented | Place real Merchant/Staff login controls inside the tablet display of a full-viewport brand scene; provide portrait/landscape assets, internal scrolling with padding to prevent fractional-pixel button clipping, and accessible password-dialog controls. | `/login`, `/staff/login`, shared login presentation and six-locale image text; no API, database, OAuth policy or Edge change | [Layout contract and release scope](LOGIN_BRAND_SCENE_20260909.md); `LOGIN-001`, `QA-LOGIN-01`; existing auth contracts and responsive login smoke; protected application-only release evidence required before marking Released |
| 2026-09-08 | `FUNCTIONAL-RELEASE-20260908` | Implemented; release candidate | Integrate completed local order, stock, calendar, QR, catalog, note-navigation, tablet-board and LINE setup changes while preserving the production runtime recovery fixes and separate redesign branch. | Application, six additive migrations, public-order Edge and DR schema/replication; no QA fixture import to Production | [Scope and release sequence](FUNCTIONAL_RELEASE_20260908.md); fresh full local/Preview/CI checks and immutable DR/Production Plan/Apply evidence required |
| 2026-09-08 | `LINE-MERCHANT-SETUP-001` | Implemented | Guide merchants through OA, same-Provider LINE Login, notification settings, and Webhook/manual delivery checks; preserve drafts across steps and focus invalid fields after shared feedback. Saving never claims live verification. | Merchant LINE page and six-locale copy; existing RBAC/Vault API unchanged; local only | [Setup contract and limits](LINE_NOTIFICATIONS_AND_REORDER.md); `QA-MER-11`; responsive guide E2E, existing LINE permissions/customer regression, focused LINE unit tests; no remote writes or live LINE delivery |
| 2026-09-07 | `ORDER-DR-RUNTIME-003` | Implemented | Include verified original public-order runtime synchronization, digest readback and reviewed Edge deployment in the current protected incremental DR release before readiness; repair confirmed digest-as-secret propagation to DR. | Incremental DR Plan/Apply and runtime-only project configuration | [DR procedure](PRODUCTION_DR_AUTOMATION.md), [incident evidence](CUSTOMER_ORDER_HOTFIX_20260907.md); source/target/confirmation/readback failure tests and workflow ordering contract; no remote Apply yet |
| 2026-09-07 | `ORDER-SECRET-RECOVERY-002` | Implemented | Bind temporary recovery authorization to the exact service-role JWT retrieved from the trusted management API, because the built-in runtime service key digest differs; retain gateway JWT verification, nonce, TTL, original digests and encrypted delivery. | Protected public-order secret recovery only | [Failure and correction](CUSTOMER_ORDER_HOTFIX_20260907.md); failed Apply `34084006656`, deletion readback confirmed; failing-then-passing runtime-key drift tests; fresh Plan/Apply required |
| 2026-09-07 | `CATALOG-HIERARCHY-QA-001` | Implemented | Distinguish category/group/item navigation, omit empty virtual ungrouped buckets, align note-group tablet/desktop management with the product board, and retain 10 idempotent local test orders for manual Staff/Kitchen QA. | Merchant catalog/notes presentation; dedicated local 3018/55721/55722 test fixtures; no schema or remote change | [Cause, UX and order manifest](CATALOG_HIERARCHY_TEST_ORDERS_20260907.md); `QA-CAT-11`; responsive real edit/save/reload tests and local-only seed guard |
| 2026-09-07 | `CUSTOMER-ORDER-FUNCTIONAL-QA-001` | Implemented | Separate authenticated tracking reads from mutation quotas, honor retry deadlines without background dialogs, preserve proposal-version feedback and authoritative replies, reject Staff time writes racing with cancellation, and preserve deliberate denial statuses during audit recording. | Customer tracker, Staff time coordination, Node/Edge tracking APIs, per-order DB rate gate; local 3018/API 55721/DB 55722 only | [Root causes, workflow matrix and verification](CUSTOMER_ORDER_FUNCTIONAL_QA_20260907.md); `QA-QR-15`/`QA-QR-16`; migration `20260907190000`; 3038 unit/contract and 1589 DB assertions; no remote release |
| 2026-09-07 | `LOCAL-UI-BRANCH-SPLIT-001` | Implemented | Preserve the complete responsive redesign on its own branch and restore local 3018 to the pre-redesign presentation with all catalog/order functional additions retained. | Local 3018 Merchant/Staff/Kitchen/Customer/Admin presentation; no database or remote change | [Branch identities, retained scope and current verification](LOCAL_UI_BRANCH_SPLIT_20260907.md); application source equals functional baseline `fd86e43`; redesign remains at `0cb5540` |
| 2026-09-07 | `CATALOG-OPERATIONS-LOCAL-001` | Implemented | Add counted stall SKU stock, grouped/bulk catalog management, inclusive pickup horizon and special opening windows, QR cutoff and dependency notices; isolate main QR rotation from printed table QR, resume paused codes on OPEN, clarify membership revocation. | Merchant catalog/settings/print, Staff/POS/KDS, customer QR/takeout/delivery, stock/order tables, canonical preflight; isolated local 3018 only | [Scope, invariants and acceptance](CATALOG_OPERATIONS_LOCAL_20260907.md); `QA-OPS-01`?QA-OPS-05`; additive local migrations 20260907151000 / 20260907151100; no remote release |
| 2026-09-07 | `ORDER-EXPERIENCE-LOCAL-001` | Implemented | Restrict Staff sound to new arrivals, default tablet tickets to the full viewport, add a note-backed utensils choice, existing-preorder closure notices and ordering-outage overlay. | Customer QR/takeout/tracker, Staff board, public store closure metadata; local only | [Local acceptance and limits](LOCAL_ORDER_EXPERIENCE_20260907.md); `QA-EXP-01`?QA-EXP-04`; no remote deployment or migration |
| 2026-09-07 | `QR-HOTFIX-20260907` | Implemented | Repair runtime secret digest misuse and canonical validation for customer time responses; lock customer edits after merchant confirmation; add a protected encrypted original-secret recovery operation. | Public QR/takeout/tracker, Staff proposal API, Edge prepare-reorder, Production/DR secret export | [Root cause and QA](CUSTOMER_ORDER_HOTFIX_20260907.md); `QA-QR-08`, `QA-QR-11`, `QA-ENV-ORDER-01`; local development and production-build lifecycle passed; no Production release receipt |
| 2026-09-01 | `GOV-001` | Implemented | Require architecture and product-function changes to update repository Markdown, this ledger, and applicable Skill invariants in the same change. | All StallOrder implementation, review, QA, and release work | `AGENTS.md`; global `stallorder-product-qa/references/change-governance.md`; Skill validation required before handoff |
| 2026-09-01 | `DOMAIN-DR-001` | Proposed | Retire the stale `staging.qidaigo.com` runtime alias and reserve `dr.qidaigo.com` for protected operator-only DR validation. Keep `app.qidaigo.com` as the sole customer-facing Production hostname during Primary and DR operation. No DNS or Vercel mutation has been applied. | Cloudflare DNS, Vercel domains/deployments, Production/DR runtime configuration, OAuth, Passkeys, CSRF/CORS, Turnstile, callbacks, monitoring, failover/failback | [ADR-005](adr/ADR-005-dr-hostname-and-environment-domain-policy.md); read-only DNS/Vercel/HTTP evidence dated 2026-09-01 |
| 2026-09-01 | `DOMAIN-DR-002` | Implemented | Add the fail-closed protected DR operator endpoint and a separate immutable Plan/Apply workflow that creates `stallorder-dr`, verifies Vercel Authentication, DR database/Supabase/Auth/Storage/Edge identity, binds `dr.qidaigo.com`, and retires the legacy alias. Provider state remains unchanged until a reviewed Plan is explicitly applied. | `/api/health/dr/operator`, `vercel.dr.json`, Vercel project/domain API, Cloudflare DNS API, GitHub Production environment, DR Supabase project | [ADR-005](adr/ADR-005-dr-hostname-and-environment-domain-policy.md); `.github/workflows/production-dr-operator-entry.yml`; `scripts/manage-dr-operator-entry.mjs`; focused unit/contract tests and full release gates |
| 2026-09-01 | `DOMAIN-DR-003` | Implemented | Correct the Vercel provider sequence so the Git-unlinked project is created first, then `All Deployments` authentication is applied through Update Project and read back before any link, deployment, domain, or DNS mutation. | `scripts/manage-dr-operator-entry.mjs`, protected DR operator Apply and rollback | [PRODUCTION_DR_AUTOMATION.md](PRODUCTION_DR_AUTOMATION.md); failing-then-passing Production workflow contract test; failed Apply `33459478404` proved rollback complete before this correction |
| 2026-09-01 | `DOMAIN-DR-004` | Implemented | Align the Vercel project bootstrap with the current provider schema: keep `nodeVersion` out of Create Project, set Node.js `24.x` together with `All Deployments` through Update Project, and retain only a safe failure stage plus allowlisted provider error code in failed Apply evidence. | `scripts/manage-dr-operator-entry.mjs`, DR operator evidence artifact, Vercel Create/Update Project APIs | [PRODUCTION_DR_AUTOMATION.md](PRODUCTION_DR_AUTOMATION.md); focused unit/contract tests; failed Apply `33466252565` and read-only rollback audit `33466495876` |
| 2026-09-01 | `DOMAIN-DR-005` | Implemented | Replace the unavailable Vercel `All Deployments` DR boundary with Cloudflare Access on the proxied custom hostname, Vercel Standard protection on generated deployment URLs, and Plan-bound Access JWT verification at the DR origin. Human access is limited to current Cloudflare account members; automated Apply QA uses a one-hour service token that is deleted after verification. No remote resource is created until a fresh immutable Plan passes. This supersedes the protection mechanism in `DOMAIN-DR-002` through `DOMAIN-DR-004` while retaining their historical evidence. | `dr.qidaigo.com`, Next.js proxy, Cloudflare Access application/policies/service token, proxied DNS, Vercel DR project, protected Plan/Apply and rollback | [ADR-005](adr/ADR-005-dr-hostname-and-environment-domain-policy.md); [PRODUCTION_DR_AUTOMATION.md](PRODUCTION_DR_AUTOMATION.md); Cloudflare Access JWT and DR workflow contract tests |
| 2026-09-11 | `DOMAIN-DR-006` | Implemented | Keep the Vercel credential in the workflow environment during the generated-deployment probe instead of forwarding `--token` through the beta `vercel curl` command, where CLI 56.3.1 passes it to the underlying curl binary and aborts the protected probe. | Protected DR operator Apply probe only; no application, database, DNS, Access-policy or writer-state change | [PRODUCTION_DR_AUTOMATION.md](PRODUCTION_DR_AUTOMATION.md); failing-then-passing workflow contract test; failed Apply `34557436938` and independently verified complete rollback |
| 2026-09-04 | `ORDER-QR-001` | Implemented | Separate onsite QR payment from fulfillment completion: Staff may collect payment after confirmation while the order remains active; configured print rules and cash drawer stay independent; print success or pickup verification cannot silently close the order; explicit completion remains the terminal gate. | Customer QR tracking, Staff checkout/KDS, order and payment transaction, pickup verification, print routing, cash drawer; local only | `STAFF-018`, `PRN-008`, `QA-ORD-09`, `QA-PRN-04`; focused Vitest coverage and real local QR/KDS/cash/pickup Playwright flow |
| 2026-09-04 | `PWA-WAKE-001` | Implemented | Reacquire an operator-requested Wake Lock after internal Next.js navigation as well as initial load and visibility restoration, without showing active state until a new sentinel is granted. | Global PWA runtime, Staff and Kitchen operational pages; local only | `STAFF-017`, `QA-KDS-07`; focused contract test and Playwright route-away/release/return assertion |
| 2026-09-04 | `PUBLIC-ORDER-EDIT-001` | Implemented | Keep QR/takeout/delivery amendments bound to the original order and service-mode Menu, restore and preserve takeout contact data, normalize scheduled instants, and align deployed application/Edge token secrets so update and cancel actions authenticate consistently. | Public Menu/cart/tracking, Circuit B/RPC/Edge order creation, Production/DR application workflows; local only | `QR-014`, `QR-016`, `QR-020`, `QR-024`, `QA-QR-06`?QA-QR-08`, `QA-QR-14`, `QA-SEC-03`; focused contracts plus real local QR and takeout edit/cancel Playwright flows |
| 2026-09-04 | `QR-PRINT-RESP-001` | Implemented | Make A4/A5/A6 QR print actions visually unambiguous and operable, and use a full-width left-QR/right-actions tablet layout while retaining bounded desktop and single-column phone presentation. | Merchant stall/table QR management and isolated print pages; local only | `PRN-009`, `MER-014`, `QA-PRN-05`, `QA-MER-10`; responsive contract and Playwright print/layout checks |
| 2026-09-05 | `PUBLIC-ORDER-RECOVERY-002` | Implemented | Recover QR/takeout/delivery modify and cancel across application/Edge device-hash drift only after canonical device/origin/network/operation validation; retry a lost create response with the same idempotency identity; clear terminal recovery state and remember only bounded takeout name/phone. | Public order create/tracking/amend/cancel, canonical Edge validator, customer recovery storage; local only | `QR-016`, `QR-020`, `QR-021`, `QR-024`, `ORD-006`; focused validator, circuit, controller, recovery, and contact-memory tests plus read-only Production log diagnosis |
| 2026-09-05 | `LOTTERY-CAMPAIGN-001` | Implemented | Move lottery reward-product selection from the shared product editor into a stall-scoped campaign flow with a custom campaign name and explicit eligible product IDs. Preserve the legacy product flag only as an empty-list migration fallback. | Stall lottery settings/API, public Menu campaign copy, draw pool and database trigger; local only, migration not applied | `CAT-011`, `LOT-007`, `QA-CAT-06`, `QA-LOT-03`; strict contract/API tests and additive/DR migration gates |
| 2026-09-05 | `OPS-FEEDBACK-RESP-001` | Implemented | Standardize one-time operational success/global failure on the centered accessible feedback dialog; keep field validation and persistent offline/loading/hardware status in their correct nonmodal contexts. Add collapsible catalog/note translations, shared date-query presets, and responsive Staff master-detail order management. | Merchant catalog/notes/settings/reports, workforce/operations/cash/print, Staff order board, LINE in-app tracker layout; local only | `CAT-003`, `CAT-004`, `MER-015`, `MER-017`, `MER-023`, `STAFF-019`; contract/characterization tests and responsive QA matrix |
| 2026-09-05 | `OBS-EXCEPTION-001` | Implemented | Add bounded privacy-safe client render and server request exception telemetry using random event IDs and allowlisted context while rejecting raw message, stack, tokens, request payloads, and customer data. | Root/global error boundaries, same-origin client error endpoint, Next request instrumentation; local only | `X-002`, `QA-SEC-04`; focused payload/redaction tests and type/build gates |

| 2026-09-08 | `LOCAL-ALL-FEATURES-QA-001` | Implemented, local only | Align catalog pane bottoms; render note groups/options inline on tablet and desktop. Fix recoverable payment feedback and lost-response idempotency, master lottery gating and live-table draw/commit consistency, free-gift discount snapshots, UTC table-addition timestamps, and competing session/degraded error dialogs. | Merchant catalog/notes/payments, customer QR, Edge/Node, draw/order RPCs, item snapshot trigger, local QA runtime and retained examples; three migrations applied to local labs only | `CAT-004`, `CAT-018`, `LOT-008`, `CAP-007`, `CAP-008`; [local report](LOCAL_ALL_FEATURES_QA_20260907.md), independent SQL regression, responsive and fault-injection journeys; no remote release |

| 2026-09-08 | `LOCAL-NOTE-NAVIGATION-001` | Implemented, local only | Keep the reusable-note navigator, query and scroll mounted beneath item actions/editors; isolate foreground keyboard handling and restore list focus after feedback. Replace tests that silently reopened the list with direct return assertions. | Merchant shared catalog / notes; no API or schema change | `CAT-019`, `QA-CAT-12`; [local correction report](REUSABLE_NOTE_NAVIGATION_FIX_20260908.md), responsive navigation and note CRUD/error regressions |

## ?餃?孵???OA ????嚗?026-09-14嚗?

| Date | ID | Status | Decision | Scope | Evidence |
| --- | --- | --- | --- | --- | --- |
| 2026-09-14 | `AUTH-METHOD-POLICY-001` | Implemented locally; not released | Separate password-method disabling from full OAuth migration; preserve existing accounts/legacy Google, enforce actor recovery with serialized permanent policy writes and atomic audit; visible confirmation and feedback. | Admin control/API, Merchant/Staff login; no schema, account, Edge or DR change | [Contract and verification](AUTH_LOGIN_METHOD_POLICY_20260914.md); `ADM-012`, `QA-ADM-04`; exact-head release gates pending |
| 2026-09-14 | `LINE-OA-AUTHORIZATION-001` | Assessed; Module not implemented | Personal LINE Login does not confer OA management. Retain one-time credential setup; separately assess approved corporate Module authorization rather than promising automatic linking. | Documentation only; no provider write or commercial application | [Official sources and limits](AUTH_LOGIN_METHOD_POLICY_20260914.md#?振-line-?餃銝隞?-oa-蝞∠???) |

2026-09-13 follow-up evidence for the prior Preview entry: head `feec6611f399e6320de2053e77fccde60194b142` passed CI `34754202670`, paired Preview `34754202684` and security `34754202707`; actual LINE authorization/callback created a matching isolated identity and active session. Temporary resources were cleaned up. This historical pass does not certify the new password-policy revision or activate Production.

## LINE Preview follow-up (historical)

| Date | ID | Status | Change | Affected surfaces | Detail and verification |
| --- | --- | --- | --- | --- | --- |
| 2026-09-13 | `AUTH-LINE-LIVE-PREVIEW-001` | Implemented; not released | Correct Web LINE ID-token verification to strict HS256; isolate real LINE QA to an exact-branch-selected paired PR Preview. Keep the auth-flag guard/write in one prepared SQL statement after synthetic gates. | Merchant/Staff OAuth start/callback and session, provider config, PR workflow and disposable Preview flags; no Production/DR activation or schema change | [OAuth contract](OAUTH_IDENTITY_ARCHITECTURE.md#line-web-?餃撽?), [Preview runbook](GITHUB_PREVIEW_ENVIRONMENT.md#???撖?line-login-撽); `AUTH-LINE-001/002`, `QA-AUTH-LINE-01/02`; Draft PR #359; prior head e53760e full CI 34752843423 passed; Preview 34752843405 fixture failure reproduced red and locally corrected; fresh hosted and real-login evidence still required |

## DR recovery qualification follow-up

| Date | ID | Status | Change | Evidence |
| --- | --- | --- | --- | --- |
| 2026-10-21 | `DR-TO-STAGING-002` | Implemented; restore QA pending | Preserve the original encrypted DR snapshot and separately capture exactly three missing print-rule parents through read-only Primary access for archival recovery only. Validate original constraints, original rows and supplemental rows separately; never seed Staging from these artifacts. | [ADR-006 recovery closure](adr/ADR-006-dr-retirement-independent-staging.md#recovery-only-reference-closure), [QA](qa/dr-to-staging-20261021.md); seven focused tests pass, fresh Cloudflare readback run 39621513322 passes; no hosted data or runtime change |

| 2026-10-21 | `DR-TO-STAGING-003` | Supplemented data restore passed; conversion incomplete | Verified 239 original tables, 42 actual files and three separate recovery-only references without disabling constraints. Preserve the encrypted archive; do not clear DR until Storage/runtime isolation passes. Explicit placeholders resolve the test-fixture credential guard failure without weakening the scanner. | [Current QA receipt](qa/dr-to-staging-20261021.md#backup-restoration-passed-2026-10-21-2310-asiataipei); backup run 39622637596 on f723fa03508faef492bbdd7b2d19ebb7927ff622, artifact 12356096664. This supersedes only the pending restore status in DR-TO-STAGING-002; not full provider recovery or Staging readiness. |

| 2026-10-21 | `DR-TO-STAGING-004` | Implemented; hosted QA pending | Add real isolated Storage upload/read/cancel/delete qualification before retiring DR mirroring. Reject Primary, old DR, parent or mismatched API/DB targets; use only an in-process branch key and clean up exact synthetic resources. | [QA](qa/dr-to-staging-20261021.md); target guard red/green tests, typecheck and lint; no hosted or release success implied. |

## Maintenance rule

Do not rewrite an old row to make a later rollout look complete. Append a new row when status changes, include the exact commit/tree and protected evidence, and mark the prior row superseded only when the new decision is accepted.

The successful preflight masks the canonical credential and passes it only through GitHub GITHUB_ENV to the deployment step. Both GETs and every subsequent Vercel CLI call consume the same bytes; no output/artifact contains the credential. Failed preflight emits no handoff.

## 2026-11-05 Exact Preview origin successor

The frozen delivery product is b043052d564f102945aef72bb866a08d831e335f (tree bab38fe323aa9888737f1476c955a23eff1e57f9), 45 paths over Production4e95. Six source/test paths bind Preview proxy and tracking validation to canonical provider VERCEL_URL while preserving Production env semantics and strict Edge allowlisting. Paired deployment41972431491 demonstrated repaired Vercel credentials but exposed the previous loopback Origin403; its failed result is retained. Fresh full native qualification/security and paired acceptance are required for this new product. Local31/31 product tests and independent review pass; no Production release, merchant reopening or fee change.

## 2026-11-05 Fresh Run18 protected delivery capture

The production DB secret was updated by the owner; its value is not read or copied. The previous read-only capture stopped before DB access because Run17 evidence exceeded its original six-hour limit. Bind the fresh exact-product Run18 functional verification and independently reviewed full SARIF; preserve raw failure/14 and all bounded false-positive conditions. Explicit expiry diagnostics keep the same six-hour creation-time boundary and do not renew old evidence. Protected main/staging tree identity, owner-only manual capture, actual DB session privilege probe and encrypted five-Edge archive remain unchanged. This control install does not deploy product, change DB/Edge behavior or reopen merchant delivery. Product 0d2b27144fcf589bb887e669c09e82158e3de7a2 remains frozen; all live/recovery release gates remain required.

## 2026-11-06 Paired five-Edge interruption recovery control installation

The protected control candidate adds staged paired Edge snapshot/replay/usage/restoration and an independent interrupted-run restoration entry. Both fixed workflows are inert until a separate protected installation records the provider-created workflow IDs; dispatch is not authorized by this source installation. Product 0d2b27144fcf589bb887e669c09e82158e3de7a2 and the active Production deployment remain unchanged.

The independent recovery path binds complete original run history, immutable source digests, encrypted preimages and exact operation/version receipts. Its final verification compares all five Edge postimages before original-fixture cleanup in a Serializable transaction with parent/session/attempt locks, canonical ownership, inbound references and zero-owned-row readback. Unknown request settlement and shared rate/history effects remain unknown; scoped recovery cannot qualify ordinary five-call usage or authorize release.

Validation: 640 pure Edge control tests passed with zero skips, scoped lint passed; independent entry/history/owned-cleanup reviews and injected failure cases completed without an unresolved source finding. Native provider replay, restoration, actual DB cleanup and product release remain unverified. No Docker or shared service was started for these checks.

PR393 installed fresh Run18 diagnostic controls after protected CI/Preview/security checks. The actual Primary read-only attempt 42064184213 with the updated production DB secret failed authentication before SQL. No DB/Edge/App production write occurred; the affected merchant delivery remains paused. The owner must correct or clarify the existing credential before another attempt. Original qualification expiry remains 2026-11-05T20:04:09Z.


## 2026-11-14 - Proposed fresh delivery qualification and native Apply candidate

PR398 merged to main be018da4 and its CI, security and readiness passed. Add the native transaction candidate qualified in synthetic PostgreSQL17.6 run43546722437, preserving actual Primary capture, unknown-outcome settlement, Edge/App compatibility and protected combined release as open gates. The source-security verifier now requires complete coverage for CodeQL Actions extraction records alongside JavaScript and TypeScript; missing files and all unknown/error diagnostics still fail closed. Two new cases reproduced the prior rejection; eight security tests and22 native tests pass. Production remains4e95d2; no product release. See [native evidence and boundaries](qa/delivery-native-apply-20261114.md).

### 2026-11-14 ??Fresh delivery qualification admission candidate

Run19 verifies frozen product0d2b27144fcf589bb887e669c09e82158e3de7a2, including actual ten-minute expiry and full browser regressions. Bind its actual execution and independent full14-finding security review; preserve the source scan failure. Recognize native Actions expected-extraction diagnostics while requiring complete extraction and retaining fail-closed unknown/warning handling. Native outcome regression now has29 passing unit cases and actual PostgreSQL17.6 before/after-COMMIT disconnect evidence (43549144514), independently reviewed with owned cleanup. The source is a candidate, not a Primary executor, hosted compatibility result or Production release.

Actual hosted admission43550093585 passed on5bef38e1 with exact-source reconstruction,99 tests,118 functional checks and14 independently reviewed false positives; raw source failure and original08:30:52Z expiry remain unchanged. This main-based candidate also runs29 native recovery unit tests in ordinary control CI. Owner-supplied included-credit usage is USD10.83/USD20, interpreted as approximately USD9.17 remaining. Promotion uses the existing conversion branch and paired Preview resources, without billing changes; no required protection or provider gate is bypassed. Protected installation, updated-secret authentication and actual combined release remain unverified.

PR399 was created for the existing conversion branch targeting staging. Pin that actual installation PR and reject superseded PR397; existing fixed resource identity and staging-to-main promotion remain unchanged. Regression first rejected399/accepted397, then passed the corrected admission. This binding grants neither schema qualification nor Production release authority.

Complete CI surfaced a remaining synthetic Preview credential-handoff event pinned to397. Update only that fixture to399; all965 control tests now pass with source identity checks unchanged. Cancel obsolete owned Preview execution through its normal cleanup before validating the corrected head.

### 2026-11-14 ??Bound delivery Preview to no additional provider spend

Inherited global Azure Preview configuration would activate an optional translation-provider smoke unrelated to delivery. Disable that optional call under the owner's no-additional-cost instruction, preserving actual affected-flow checks and target guards. Replace14-day artifact storage with bounded fixed-path QA JSON summaries/hashes in the existing run log; screenshots remain ephemeral. The new paired Preview deployment sets the translation feature flag false at build and runtime. No credential, global/project variable, Production runtime, provider billing setting, resource identity or required delivery acceptance is changed. Existing31 workflow-contract tests and YAML parsing pass; actual corrected-head Preview remains required.

### 2026-11-14 ??Complete native preimage capture and admission

Add a bounded one-shot read-only collector, AES-GCM/HKDF encrypted run-log archive, protected capture step and authenticated immutable GitHub source/run/job loader. Preserve the existing native password transport and owner/main/production-environment gates. Reject source, endpoint, runner, timing, raw state and final-readback drift. The frozen product and actual Production deployment remain unchanged. All 1,036 local control tests, 31 workflow contracts and scoped lint pass; owned encrypted roundtrip 43556249771 and independent source/hosted review pass with zero owned leftovers. Actual Primary capture, the mutating native executor, Edge/old-App compatibility and combined release remain separate unfinished gates. Details and receipt digests: `docs/qa/delivery-native-preimage-20261114.md`.

Pin the actual native-preimage installation PR401 on the existing conversion branch; reject superseded PR399 and preserve staging-to-main promotion and the fixed PR389 paired resource. Update both invocation and credential-handoff fixtures together. The unrelated-number negative now increments its fixture number to avoid colliding with a future real PR. Full control regression: 1,036 passed.

Hosted PR401 CI exposed a production-readiness false positive on the new synthetic connection fixture. Label its fake password explicitly as a placeholder, matching the established executor fixture; preserve the production credential scanner unchanged. The original failure is retained. The complete readiness scan and 28 native preimage/transport tests pass after the fixture correction.


## 2026-11-14: Native postimage source and terminal Edge admission

Added the exact public source template from owned PostgreSQL run 43558854329 and a read-only terminal consumer for the completed eight-job paired Edge rehearsal. The template retains no original history, OIDs or credentials; the consumer authenticates original source, operation/usage/cleanup evidence and final readback without granting Production authority. See `docs/qa/delivery-combined-preparation-20261114.md` for evidence and remaining Primary authentication, old-App compatibility and combined release gaps.


## 2026-11-14: Bounded Primary authentication diagnosis

After owner confirmation of the raw Primary DB password and matching Supavisor rejection logs, added an owner/main-only read-only diagnostic to distinguish direct network/authentication results from one independent transaction-pooler result. It uses the existing production environment/writer lock, fixed SQL/targets and redacted statuses; no reset, JIT access, retries, provider writes or release authority. See `docs/qa/delivery-auth-diagnostic-20261114.md`.

The actual follow-up installation is PR402. Its Preview admission is pinned to that exact PR and rejects the merged PR401; the fixed PR389 resource and protected staging-to-main route remain unchanged. Final local control tests pass 1,116/1,116 with no skips.

## 2026-11-14: Transaction lease settlement and archived session behavior

Add a transaction-scoped advisory lease around the unchanged native Apply transaction. A verified same-session handshake precedes its sole mutation remainder; after actual client exit, a separate READ COMMITTED READ ONLY transaction waits for that lease before taking a fresh full snapshot. Actual owned PostgreSQL run 43565893480 passed idle-timeout, before/after-COMMIT orphan outcomes, complete baseline restoration and zero-owned-row cleanup. No new backend signals or automatic retries are used. Protected remote execution and Primary qualification remain incomplete. See `docs/qa/delivery-native-settlement-20261114.md`.

Correct paired session acceptance for the independently verified original v35 binary: its response must omit the new orderingOpenNow field, while the frozen candidate must return true. Reject unknown archive identities, versions and digests before isolated mutation; retain all five-call, status, ownership, cleanup and recovery requirements. See `docs/qa/delivery-edge-session-contract-20261114.md`. The first paired rehearsal and actual old-App compatibility remain separate pending gates.

Prepare a separate pure source/deployment-metadata validator for the original 4e95 App, preserving the candidate 0d2 policy. It pins the original tree/package/lockfile and existing Preview project/team/backend, while explicitly retaining false origin, artifact-equivalence, backend-compatibility and release claims. All 24 new cases and independent immutable-source review pass; review receipt SHA256 is `7b6fd4b431841677c32ca8a859a865adb9920dce96fa8cd92f1b2cfb39a70fe9`. No producer workflow, browser harness or compatibility loader is installed by this preparation. The actual protected authentication diagnostic remains rejected as recorded in `docs/qa/delivery-auth-diagnostic-20261114.md`.


## 2026-11-14: Proposed coordinated Primary credential rotation

The owner authorized a password reset with GitHub/Vercel synchronization and service continuity. Add an owner/main-only, existing-Preview capability probe for a temporary login role: bind PR389, refuse existing CLI roles, issue once, read actual native session identity, remove only the returned owned role, and verify cleanup. Secrets stay in process memory; no Primary write, privilege grant, password reset or Vercel operation is included. The result never qualifies rotation or release. Sixteen focused tests pass; protected installation, hosted capability checks, overlap application/recovery acceptance and actual rotation remain pending. See `docs/qa/primary-credential-rotation-20261114.md`.

The next existing-branch installation candidate is pinned to PR404, pending provider confirmation when created. The previous PR402 is rejected, both invocation/credential-handoff fixtures are synchronized, and staging-to-main promotion remains unchanged. The focused binding suite passes94 tests after reproducing the two expected pre-change failures.

## 2026-11-14: Proposed PR406 protected ancestry synchronization

PR404 installation passed CI/security/hosted Preview and merged into staging. Promotion PR405 requires the current main ancestor; the provider rejected direct staging update under its PR-only rules. Preserve those rules and add main/staging ancestry through the existing conversion branch, with identical content before the exact installation binding advances404 to406. Add rejection of completed PR404 and synchronize both invocation fixtures. The Primary password, GitHub secret, Vercel Production environment and live App remain unchanged. See docs/qa/primary-credential-rotation-20261114.md.

## 2026-11-14: Managed temporary-role cleanup before credential issuance

Pre-execution review found that Supabase-managed CLI roles cannot be removed by the existing postgres SQL DROP ROLE path. No credential was issued. Replace it with one fixed Preview management deletion, allowed only after an initially empty inventory and a fresh inventory containing exactly the returned role. Any scope mismatch or cleanup request failure prevents success, even after an empty readback. The single-writer requirement includes callers outside GitHub; the provider batch endpoint has no per-role CAS. Preserve all Primary prohibitions and the original rotation/application gates. Advance the protected installation binding to PR407 and reject completed PR406. See docs/qa/primary-credential-rotation-20261114.md.

### 2026-11-23 ??霅瑟??函?撘撣???

- ??????甇?main 蟡?甇瑕嚗蒂??#414 ??撠?∟???Supabase Preview Git 蝬??ercel 隞蝙??GitHub ??雿萄撽???
- ?儔嚗???撠???皝?霅??詨??曇? Vercel redeploy 靘??迤撘身摰葉蝜潸???
- 撽?嚗耨鋆?PR ??#414 ??????霅?Preview ???迤撘撣??誑 main ??Plan ?箸???

### 2026-11-23 Report date filters retain the selected stall

- Status: Candidate extracted from PR #366. Report filter submissions retain an explicitly narrower stall scope when the stall selector is hidden.
- Verification: Component regression covers a restricted selection, all stalls, and the visible multi-stall picker. Protected Preview and release evidence are pending.

### 2026-11-23 Production promotion evidence query

- Status: Candidate. Request Vercel rollback metadata so the settlement guard can read the provider job. The next Plan verifies the exact active deployment and existing recovery candidate.
- Verification: Provider readback and focused release tests. Protected Preview and next Plan remain pending.

### 2026-11-23 甇???儔蝔??洵銝??QR 鋆?

- ?????pply 45169140104 撌脣?甇??蝡???`bdd968cf`??5/26 ??嚗???QR 撌脤??敺?擗???
- ?儔蝔??孵璅∠?頛敺???CLI?葫閰血?撖阡? CLI 撽?蝻箏??詨? Plan ????????
- 憓?撠鋆?撌乩?嚗摰蝙?刻府甈⊿蝵脩???蝣潸?甇??蝡??冽葫閰行雿?璆剜???霅??擗?session???嗥??蝙?函蝡?run 閮???

### 2026-11-23 QR menu search

- Status: Candidate extracted from PR #365. Localized menu search preserves the current category anchors and active product configuration. The field becomes interactive after hydration.
- Verification: Browser regression covers delayed hydration and no matches. Protected hosted verification is pending.

### 2026-11-25 QR search release qualification

- Candidate PR #417 isolates menu search from #365. The protected Preview searches a real menu item, checks the empty result and clears the field before placing and tracking its synthetic order. Promotion requires its own Preview and dedicated Git binding.
- The application Plan checks the serving bdd968cf provider receipt. The owner-dispatched live browser check verifies the exact main revision and Primary epoch before and after search on the dedicated QR. Hosted acceptance and release receipts are pending.
- Preview 45608074652 received HTTP 201 and stopped during session response validation, before menu search. The owned resources were removed. Read the browser response when it arrives, retain the token, expiry and mode checks, and report only fixed failure categories.

### 2026-11-23 Staff checkout print queue wake-up

- Status: Candidate. A successful online checkout wakes the same-stall WebPRNT agent immediately. Concurrent wake-ups are coalesced; the existing claim and print confirmation still control printing.
- Verification: The Chromium and WebKit regression suite passed all 10 cases. In the local timing check, a synthetic same-stall checkout reached the simulated WebPRNT success callback in 12??6 ms with the change, compared with 1.72??.78 s on serving source `bdd968cf`. Each version was measured six times at three positions in the polling interval. Every sample claimed and acknowledged one job. Physical paper timing and rollout are pending.

### 2026-11-25 Checkout print release preparation

The candidate is integrated with the verified QR menu tree. The ten Chromium and WebKit cases and sixteen focused print tests passed on the integration. An isolated Preview must qualify this source and its promotion. Actual iPad/MCP31LB checkout-to-paper time and ticket counts at the dedicated test stall remain to be measured.

## 2026-11-27 - Defer the checkout print pilot from the next two releases

Status: Proposed. The candidate restores the staff composer, order-board controller, print agent, WebPRNT acceptance test and print-center documentation to the serving revision `750d205f`. The print pilot remains available at Staging commit `62f473c9` and PR #424. Reintroduce its reviewed changes with a separate protected PR after physical device acceptance. The new Preview binding checks this candidate against the serving tree, allows only documented release-control changes, and requires the head approved for the protected Preview environment.

The next Production Plan must read the current serving deployment `dpl_J642A7cixC1LJC11hzybjr55FoAb` and Plan receipt `45622833145`; the recovery deployment stays `dpl_B7LAHBYDBE2gtZrmo3upDMFERZ6M`. Validation covers Preview source identity, unchanged application bytes relative to Production, and the recovery plan contract. Hosted acceptance and deployment require their own receipts.

## 2026-11-27 - Web operations contracts and administrator merchant applications

Status: Proposed. Source: PR #366 at `15345a7e`. The web workspace uses Zod 4.6.6 and exposes versioned operations and inbox contracts. The merchant application list and details consume scoped responses with private caching and retain the existing review mutation. Tests cover schema projection, normalized inputs, request retries and stale-authority handling. The remaining web features will ship in independently accepted batches. The native app and checkout print pilot are outside this release. Hosted CI, dedicated Preview, production Plan and live checks each need their own receipt.

## 2026-11-27 - Wake the counter printer after online checkout

Status: Tested locally on the tree serving at `a835e3c9`. The staff order composer and single-order checkout notify the same stall's WebPRNT agent once the server confirms payment. The agent coalesces notifications received during an active refresh. Other devices continue to poll every five seconds.

The timing regression submitted one synthetic ticket just after a poll. On the serving source, Chromium acknowledged the simulated print after 4,917 ms. With the fix, Chromium took 26 ms and WebKit took 59 ms; each claimed and acknowledged one ticket and sent its payload once. Physical iPad/MCP31LB paper timing and Production release are pending.

## 2026-11-27 - Checkout print release qualification

PR #429 passed its protected checks. The owner moved physical paper timing and copy confirmation to the first natural checkout after deployment. The application release Plan now validates the settled a835e3c9 deployment against Apply 45961928193. The 70 recovery checks passed locally.

## 2026-11-28 - WebPRNT automatic claim latency

Proposed. The first staff POS checkout observed after #429 took 5,495 ms from queue to claim and 3,176 ms from claim to device acknowledgement. The automatic agent now folds its heartbeat into the existing claim and requests only the ticket after the claim. The physical paper timing and Production acceptance of this change remain pending.

## 2026-11-27 - Web catalog list and editor from PR #366

Status: Proposed. The second web batch adds the scoped catalog list and editor APIs and connects the existing catalog management screen to paginated results. It keeps the selected product and list position across editing; successful saves and cancellations return to the list and failed saves keep the editor open. The acceptance matrix covers search, pagination, stock changes and editing at 320, 390, 768 and 1440 CSS pixels. Dependencies and shared web contracts come from the administrator applications batch. Hosted acceptance, resource cleanup and Production receipts are pending.

## 2026-11-28 - Catalog integration after WebPRNT release

The catalog candidate incorporates the released WebPRNT fix. Pre-integration catalog Preview 46116737173 passed. Production Apply 46125092610 and provider readback identify a55e5ff8 as the current serving version. The integrated catalog must pass its own Preview and application release checks.

## 2026-11-28 - Direct automatic ticket selection after checkout

Proposed. Field feedback identified a delay after checkout completed. Three staff POS tickets after #433 had a median 4.291 seconds from enqueue to claim. The connected agent now requests the next eligible ticket directly, including after successful table checkout, and avoids dashboard reads on acknowledgements. Physical timing and release acceptance are pending.

## 2026-12-02 ??Merchant workspace connection status and account name (X-2)

Implemented locally on the merchant header. The scrolling tools leave the connection indicator and logout reachable at phone widths. Each connection state keeps its localized name and distinct signal icon. Hover or keyboard focus reveals the connection details, and Escape dismisses them. The single-line label appears from 1536 CSS pixels. From 1024 CSS pixels the account name can occupy up to 144 pixels and exposes the full name by title.

Local Chromium verification covers zh-TW and en, three connection states, five widths from 320 to 1920 pixels, and four zoom levels from 110% to 175%. The 54 cases exercise the real header and global CSS offline. Release evidence is limited to this worktree.

## 2026-12-02 ??Merchant application review notes

Implemented locally. Each review action owns its draft. Approval, rejection, platform withdrawal and source blocking preview the submitted text and its consequences in a keyboard-accessible dialog. The admin component's Chromium tests cover draft isolation, cancellation, focus, failed submissions and PATCH payloads. The existing review API and applicant notifications are unchanged. Release remains pending.

## 2026-12-03 — 行動安全區與預設邊框（A-4、X-3）

狀態為本機工作樹修正。Tailwind 基礎邊框使用既有主題色票。根 viewport 啟用 cover，平台管理、商家、店員、廚房、PWA 與消費者點餐的貼邊控制項依安全區配置。以離線 Vitest／Chromium 對照原版與修正版，核對雙主題計算樣式、Next viewport 標籤及操作項的位置。完整案例在 `src/components/viewport-safe-area.browser.test.ts`。發布證據僅涵蓋本機建置與測試，部署狀態為未發布。

## 2026-12-16 — PERF-20261216-01 店員連續列印與商家操作反應

狀態為本機候選版，基線為 4abd5365。店員平板以精簡摘要更新佇列，偵測新待印單後喚醒列印。每批最多接續五張，逐張領取與確認。商戶功能列標示切換進度，商品編輯並行載入程式和資料，供應狀態共用計時器。報表總覽按日及週分組，先傳送已授權的總計，再補上時段與取消分析。詳見 [整合列印中心](INTEGRATED_PRINT_CENTER.md) 與 [效能預算](PERFORMANCE_BUDGETS.md)。

本機驗證涵蓋列印 API、前景及背景狀態、成功回報遺失、連續出單、選單回饋、商品供應狀態與報表串流。WebPRNT 模擬測試在 Chromium 和 WebKit 共通過 28 例。Next.js 建置通過。Vitest 首輪有失敗，分批重跑失敗檔案後通過，另有兩個跳過的測試檔。本機結果不包含實體出紙、兩台平板的現場聯測或受保護環境驗收。未推送或發布。

## 2026-12-25 — Batch 3 限流、成員停權與後端角色

基準為 1077ef30。[S2-01](SECURITY.md) 與 [S3-01](OFFLINE_SECURITY.md) 為本機候選版。
Next.js 限流器縮小 scope 鎖使用範圍，成員 PATCH 在交易內撤銷相應 Permit，訂單與廚房 SSE 重新查核授權。
[S1-01](MULTI_STALL_RLS.md) 狀態為 Proposed，僅記錄角色風險及驗收程序。

本機相關 Vitest 19 檔 83 例通過。獨立 PostgreSQL 17.12 簡化資料表驗證 20 次競爭放行 5 次、
8 次租約競爭取得 2 筆、9,999 筆下 8 個新 key 僅新增 1 筆、有效 key 不等待 scope 鎖及清理上限。
尚未驗證完整 Supabase、實機離線與正式連線角色。無 migration、遠端異動或發布。

## 2026-12-25 — Candidate · StallOrder batch 1 UX

- UX4-01：列印中心改用遮罩欄位。取消或按 Esc 不送授權請求。詳見 [手動開錢櫃](INTEGRATED_PRINT_CENTER.md)。
- UX4-02：共用登出按鈕先確認，保留離線待同步檢查。網路例外或非成功回應顯示本地化錯誤並允許重試。
- UX2-01：KDS 完成品項或整單前先核對單號，取消不送 PATCH。背景讀取失敗保留原畫面並顯示警示，讀取成功後清除。開始製作及原有狀態轉換不變。
- 本機驗證通過。變更檔 ESLint、typecheck、ui:audit（353 個 TSX 檔）、相關 Vitest（12 檔 96 例）。Chromium 元件測試使用模擬 API 和印表機，涵蓋取消、重試及輪詢恢復。尚未執行資料庫整合 E2E 或實體錢櫃驗證。
- 發布狀態僅限本機候選，基準為 1077ef30。未推送、合併或部署。

## 2026-12-25 — Candidate · PR 488 操作確認

- UX4-02、UX2-01：登出、[KDS 品項及整單完成](KDS_PRODUCTION_BOARD.md) 共用 ExperienceDialog。兩個操作鍵最小高度為 56 px，取消預設取得焦點，保留鍵盤循環、關閉後焦點返回、離線檢查及原有請求內容。
- 本機驗證：變更檔 ESLint、typecheck、ui:audit（354 個 TSX 檔）及 diff 檢查通過。Vitest 首輪 4,072 例通過、9 例跳過，3 個檔案在關閉瀏覽器時逾時，原逾時設定下以單一 worker 重跑這 3 檔，93 例全部通過。
- Chromium 元件測試使用模擬 API，在 320、390、768、1440 px 驗證按鈕尺寸、焦點、取消及確認請求，另驗證離線阻擋、登出失敗及重試。已更新 Playwright 案例，未跑資料庫整合或 Staging E2E。
- 僅限本機候選，基準 54084967。未推送、合併或部署。

## 2026-12-25 — 店員取消訂單與 POS 發票偏好（S1-02、UX1-01、UX1-02）

狀態為本機候選版，基線為 1077ef30。已完成訂單如有已付款或待對帳紀錄，查詢面板和 API 均阻擋直接取消。具現金交班權限的店員可從現金付款訂單前往交班頁，核對原付款後另行退款。進行中訂單的取消視窗提醒退款與發票處理，必填欄位只限制確認，不妨礙返回。

線上 POS 建單沿用電子發票設定、選項驗證及載具加密。買受人偏好與訂單一起寫入，不存入草稿，已選填時禁止轉成離線單。詳見 [付款操作手冊](PAYMENT_RUNBOOK.md)。

本機驗證涵蓋 QA-ORD-03 與 QA-INV-01 的相關案例。Vitest 分批通過 311 例，含 Chromium 模擬操作、付款競爭更新及發票偏好測試。型別與 UI 控制項稽核通過。全專案 ESLint 有 8 個警告、0 個錯誤。未驗證真實資料庫交易、金流退款或發票開立、作廢與折讓。未推送、合併或部署。

## 2026-12-26 — Batch 3 滿額租約與停權邊界

本機候選版。[S2-01](SECURITY.md) 對快照中已滿額的有效租約直接拒絕。
[S3-01](OFFLINE_SECURITY.md) 補記停權與簽發交錯的風險，尚待真實帳號與離線裝置驗證。
[S1-01](MULTI_STALL_RLS.md) 仍為 Proposed，新增有效角色的唯讀檢查，未變更角色或政策。

隔離 PostgreSQL 17.12 簡化資料表以 Prisma 執行實際限流器。持有 scope 鎖時，
16b08792 等待 1.2 秒仍未返回，本版在解鎖前拒絕且計數不變。租約取得 2/8，
請求放行 5/20，剩一個名額時新增 1/8，清理 100/120。相關 Vitest 14 檔 55 例通過。
未驗證正式連線角色或實際負載。無 migration、遠端變更或發布。

## 2026-12-27 - Candidate: print first, then one cash drawer command per checkout

- PR #498 follow-up on f3553dc9. A poll could finish printing before the foreground checkout response and acknowledge the ticket without drawer consent. Pay-now, single and merged cash checkouts now coordinate that acknowledgement within the existing 60-second window. Only a matching committed SUCCESS claim permits one kick before later tickets. The catalog E2E helper now waits for the management entry or toolbar after reload and reveals collapsed translation and CSV controls where needed.
- Follow-up checks passed locally. The poll race reproduced before the fix. Chromium and WebKit passed 64 simulated WebPRNT cases including delayed SUCCESS and unknown print results. Vitest passed 155 cases across 10 files. ESLint, typecheck and UI audit passed. A delayed-render Chromium fixture reproduced the old navigation timeout and passed after the fix at 375 and 1280 px. Five catalog specs listed 11 tests. Authenticated Supabase E2E and CI remain unverified.
- KY's decision covers staff pay-now, single and merged-table cash checkout, WebPRNT claim and SUCCESS, offline import audit and [operator recovery](INTEGRATED_PRINT_CENTER.md). The first eligible ticket from this transaction now precedes the drawer and remaining tickets. Existing print jobs and append-only audit IDs scope one claim to the payment or checkout group. No schema change or migration. Offline, no-ticket and interrupted checkouts require manual handling. An uncertain send is never automatically replayed.
- Local verification on base 55b28e0e reproduced the prior batch delay in both event orders. Changed-file ESLint, typecheck, UI audit (357 TSX files), git diff --check, 564 focused Vitest cases across 29 files including delivery HTTP 400 and 48 staff-entry browser cases passed. The isolated WebPRNT suite passed 60 Chromium/WebKit cases with simulated API and native callbacks. The suite and timing runbook were checked for obsolete batch-drain expectations.
- Unverified: live PostgreSQL transaction and trigger binding, authenticated multi-device checkout, real Star/iPad/drawer behavior and Production latency. Proposed targets only: warm single click-to-paper p50 ≤ 2.0 s / p95 ≤ 3.0 s, recorded SUCCESS to drawer command ≤ 0.4 / 0.8 s, click-to-open ≤ 3.0 / 4.0 s, zero duplicate paper or drawer actions. Database idempotency cannot prove physical exactly-once behavior.
- Local draft only. No migration applied, push, PR creation, merge, deployment or Production access.

## 2026-12-28 - Draft: isolate the Capacitor scaffold Preview for #480

- [Preview source policy](GITHUB_PREVIEW_ENVIRONMENT.md) admits only the exact #480 and `feat/app-capacitor-scaffold-20261219` pair in both the workflow and app binding, in addition to the existing #478 exception. The four general prefixes, Ready, owner, same-repo/main and source SHA gates, Preview approval, PR389 and per-run resource/cleanup guards remain unchanged.
- Local RED: 2 expected routing failures; GREEN: 98 app binding, docs-only and workflow-permissions tests and 128 Node delivery Preview tests passed. Exact pair, Draft/fork/wrong source rejection and PR389/Primary/with-data isolation are covered.
- Local candidate only; hosted CI, isolated Preview validation and cleanup are not yet verified. Restore Draft after the authorized validation and remove the #480 exception after closure. No Production deployment or provider writes.

## 2027-01-02 - Implemented locally, verification incomplete — dining floor snapshot (#1 + #4)

- Based on `20ce147d4958eac3af68caff70459efa6f310056`. The staff floor page and orders GET floor view share the authorized, scoped active dine-in projection documented in `DATABASE_QUERY_OPTIMIZATION.md`. Removed the initial 50-order cutoff. General orders GET, five-second reconciliation, grouping, checkout and printing are unchanged.
- RED reproduced 51 and 100 orders returning 50. GREEN passed 50 focused Vitest tests and changed-file ESLint. Membership fixtures exercised real authorization for foreign organizations and sibling stalls. Offline Chromium exercised selection, notes, options and refresh in 24 width/locale combinations (320/390/768/1440, zh-TW/en/ja/ko/vi/th) with mocked transport and logout.
- Synthetic mixed-order GET comparison (30 pairs, 98 active, 51 eligible) returned 75,777 vs 15,700 uncompressed JSON bytes with mocked storage. No database, RLS, production, full session or first-render P95 verification. Type checking blocked by missing local dependencies including @tanstack/react-query. Pending GJ review. No push, merge or deployment.
