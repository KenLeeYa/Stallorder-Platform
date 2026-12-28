# StallOrder QA matrix

Use this matrix to select tests before changing code. Add or update automated tests in the repository where practical; this document is not a substitute for executable coverage.

## Login presentation acceptance

| ID | Requirements | Pass condition |
| --- | --- | --- |
| `QA-AUTH-LINE-01` | `AUTH-LINE-001` | Valid Web HS256 token succeeds; wrong secret, nonce, issuer, audience, expired, unsigned and RS256 tokens fail; non-LINE HS256 fails. Retain state/PKCE/session tests. Real LINE authorization and callback establish a browser session with a matching isolated identity/completed transaction; no identity value or token enters evidence. |
| `QA-AUTH-LINE-02` | `AUTH-LINE-002` | Exact branch opt-in, incomplete credentials, non-Preview/Production, stale callback and ordinary Preview negatives pass. Read back paired deployment project/Git/run/resource/build-runtime environment names and non-parent DB; preserve synthetic Google and LINE mock 404. Fixture guard plus write is one DO statement and runs through the actual hosted prepared-statement executor. Verify exact-resource cleanup and Primary invariance; absent human-authentication evidence is not a pass. |

| ID | Requirements | Pass condition |
| --- | --- | --- |
| `QA-LOGIN-01` | `LOGIN-001`, `ADM-005`, `ADM-007` | Both login routes load the full-viewport scene. At 320/390/768px verify the auto-height card uses document scrolling. At 1440px verify the tablet stays inside the viewport and scrolls internally as needed. Across layouts require 44px targets, no horizontal overflow and a fully reachable password button, including at 360×740px with Google configured. Retain keyboard/dialog and authenticated session tests. Verify configured providers, six locales, dark theme and 200% text separately on the final candidate. `e2e/login-smoke.spec.ts`. |

## 2026-09-07 local order-experience acceptance

| ID | Requirements | Pass condition |
| --- | --- | --- |
| `QA-EXP-01` | `NOT-001`, `NOT-003` | Browser audio observer increments for a new order, never for edits, checkout, completion, known-order reappearance or due reminders; retain visible notices and report iPad hardware verification separately. |
| `QA-EXP-02` | `QR-026` | Default off, takeaway/delivery only, note-length guard and six-language labels; real create/edit preserves preference and free text, unchecking removes only the preference. |
| `QA-EXP-03` | `QR-027` | Add a closure after an order exists; future banner, pickup-day modal, dismiss without repeated polling popup, announcement removal and unchanged order state. Include timezone date boundaries and special opening windows. |
| `QA-EXP-04` | `QR-028`, `STAFF-019` | With an existing cart, simulate maintenance and recovery; submission blocks and cart survives. Three-pane board fills 768/1024/1440 viewport, independent overflow works and below-board tools remain reachable. |

## Universal preflight

- `QA-STAGING-01` (`REL-STAGING-001`): exact-project/URL/alias negatives, unchanged backup fingerprints and original file bytes, original constraints plus remote reset rehearsal, zero live credentials/queues/replication, protected Preview canonical origin, real owner/Staff/KDS login and QR order, image upload/read/deletion and tenant denial. Require hosted identity readback, temporary-token cleanup, actual human Access login and Primary invariance; neither mock tests nor service-token QA alone completes conversion.
- `QA-STAGING-02` (`REL-STAGING-001`): actual authenticated backup roundtrip preserves password bytes; incorrect keys/tampered bytes remain rejected. Provider-boundary Preview SSO fixture must reach origin JWT denial through only the exact Staging alias exception. Primary/generated hosts, Production targets, source/JWT/project drift and broad bypass bodies fail before a write; anonymous-origin exposure revokes the exception and restores the proxy. Hosted Access and direct/generated-origin probes remain mandatory.

- Local integrated acceptance is recorded in `docs/LOCAL_ALL_FEATURES_QA_20260907.md`. Run browser mutation cases sequentially against the dedicated local QA database; run the complete transactional SQL suite in a separate freshly migrated database so retained manual examples do not invalidate seed-only assumptions.
- `QA-LOT-04`: master disabled with saved active spend/holiday campaigns; Node and Edge responses and client checkout agree. Live table draw → idempotent retry → zero-price gift → KDS → checkout; gift discount eligibility stays false. Database coverage: `lottery_dine_in_channel.test.sql`.
- `QA-PAY-LOCAL-01`: configure network failure and retry; seven mock outcomes, request lost before commit, response lost after commit, one transaction per attempt, refund state and explicit reconciliation case. `e2e/payment-workflow-local.spec.ts`.
- `QA-CAP-LOCAL-01`: twelve real local orders, queue-based wait quotes, automatic pause/resume, held-session rejection, manual pause and close/open, final stock and Staff/Kitchen examples. `e2e/operations-surge-local.spec.ts`.
- `QA-TIME-LOCAL-01`: compare Edge same-table last-addition time with the database ISO instant and render it in Asia/Taipei. `public-order-contract.test.ts` and `e2e/dine-in-order-flow.spec.ts`.
- `QA-MODAL-LOCAL-01`: session failure and degraded status must produce one operable error dialog. Closing it exposes the persistent retry action; successive expired/context failures rotate identities only when required. `e2e/qr-degraded-mode.spec.ts`.

| ID | Check | Pass condition |
|---|---|---|
| `QA-PRE-01` | Repository identity | Exact repo, branch, HEAD, upstream, worktree path, and dirty state recorded. |
| `QA-PRE-02` | Worktree safety | Existing dirty/untracked user files remain untouched; integration/release work uses a clean worktree. |
| `QA-PRE-03` | Concurrent work | Open PRs and local/remote branches reconciled by commit/tree/patch equivalence; no accidental omission or duplicate merge. |
| `QA-PRE-04` | CodeGraph | Query current `.codegraph` first when present; otherwise label source fallback and do not silently rebuild. |
| `QA-PRE-05` | Baseline | Focused reproduction is red before a defect fix, or existing behavior is recorded before an intentional change. |
| `QA-PRE-06` | Serving worktree | The process serving the local URL is mapped to its actual worktree/revision; concurrent writers have agreed file ownership and the revision is stable before build or browser evidence. |

## Required viewport and interaction matrix

Test each affected page at:

- `320x568`: narrow phone and worst-case wrapping.
- `390x844`: common phone.
- `768x1024`: tablet/portrait.
- `1440x900`: desktop.

For responsive shell, modal, toolbar, dashboard, catalog, or reporting changes, verify:

| ID | Check | Pass condition |
|---|---|---|
| `QA-UI-01` | Overflow | No unintended page-level horizontal scroll; intentional tool strips remain usable and do not hide logout/confirm actions. |
| `QA-UI-02` | Touch | Interactive targets are at least 44x44 CSS px or have equivalent hit area. |
| `QA-UI-03` | Text | No character-by-character compression, clipped label, overlapping icon, or unreadable ellipsis for critical actions. |
| `QA-UI-04` | Modal | Centered, bounded width/height, body scrolls, header/footer remain reachable, focus enters/restores, Escape/close behaves safely. Global save feedback traps focus until acknowledged; field errors remain inline and receive focus after dismissal. |
| `QA-UI-05` | Toolbar | Required order is preserved, controls do not duplicate, accessible name/tooltip exists for icon-only actions. |
| `QA-UI-06` | Dashboard | Cards select a safe column count for viewport; values/labels do not overflow and keyboard/screen-reader order matches visual order. |
| `QA-UI-07` | States | Loading, empty, success, validation, authorization, offline, retry, timeout, and unexpected failures render without layout collapse. |
| `QA-UI-08` | Navigation | Back/return restores origin route, query, filters, selection, and unsaved state when policy permits. |
| `QA-UI-09` | Localization | Traditional Chinese and one enabled non-Chinese locale cover static UI, dynamic catalog names, closure/status messages, errors, accessibility labels, and new feature copy without mixed-language leakage. |
| `QA-UI-10` | Compact action rows | Phone/tablet icon controls remain one orderly scrollable row with equal visual size, complete borders, reachable final actions, and no page-level horizontal overflow. |
| `QA-UI-11` | `X-009` | Ordering checkmarks stay compact while their card/label hit areas remain at least 44px. Preserve native/custom selection, required consent, disabled fields, same-name values, reset, label/Space activation and selection limits. Test 320/390/768/1440 px, senior/dark/high-contrast, QR/takeaway/delivery and Staff modifiers; settings outside ordering keep their existing presentation. In Staff three-pane/mobile rows assert separation from item text/actions and hidden controls in print. |

## Role and permission journeys

| ID | Persona | Required journey |
|---|---|---|
| `QA-ROLE-01` | Customer | Open QR/public link → establish secure session → locale/catalog/closure translation → required contact → customize copies → submit → automatic status sync → ready sound/code → permitted modify/cancel → cache-safe return to Menu. |
| `QA-ROLE-02` | Staff | Login → configured group/product order → service mode → customized copies → schedule → discount/manager authorization → pickup-code pre-checkout → cash checkout → complete with KDS off → completed search/reprint/payment correction audit. |
| `QA-ROLE-03` | Kitchen | Login → one-row toolbar → orders/items/workstation flow → status updates → KDS/print interactions → refresh/SSE/network failure recovery. Pure Kitchen sees no unauthorized mode/stall switching. |
| `QA-ROLE-04` | Merchant | Login → multi-stall dashboard → one-vs-many stall selection → catalog/notes/bundles/publish → settings → reports → Staff/Kitchen authorized mode switching → return context. |
| `QA-ROLE-05` | Platform Admin | Login → responsive admin dashboard → open-beta/billing visibility → plan/entitlement Chinese labels → integration health → audit records. |
| `QA-ROLE-06` | Unauthorized | Cross-organization/stall IDs, direct URLs, hidden UI actions, and stale sessions are rejected by the server without existence leaks. |

## Functional regression packs

### QR and cart

| ID | Requirements | Assertion |
|---|---|---|
| `QA-QR-01` | `QR-001`,`QR-002` | Session succeeds or produces bounded retryable error; no infinite secure-session spinner. |
| `QA-QR-02` | `QR-003`–`QR-005` | Dine-in has no pickup selector; takeout/delivery and Staff scheduling follow their configured rules and five-minute steps. |
| `QA-QR-03` | `QR-006` | Pre-expiry and expired centered modals work; valid cart restores, invalid lines are explained. |
| `QA-QR-04` | `QR-007`,`QR-008`,`STAFF-008` | Edit changes the same line; add-another creates independent customization in both QR and Staff. |
| `QA-QR-05` | `QR-010`,`LOT-005` | Hot badge is compact; no rank text; popularity excludes invalid orders. |
| `QA-QR-06` | `QR-013`,`QR-014` | Success and modification flows preserve order integrity and return JSON errors. |
| `QA-QR-07` | `QR-016`–`QR-018` | Missing name/phone is rejected; a takeout/delivery amendment restores and preserves the original name and phone; takeout customer memory stores only bounded stall-scoped name/phone; Staff status changes arrive without reload; ready uses a centered code plus sound/visual fallback when autoplay is blocked. |
| `QA-QR-08` | `QR-019`,`QR-020` | Return-to-Menu revalidates availability/version. Three successive pre-confirm edits (unchanged quantity, increased quantity, unchanged again) preserve order identity/contact. Merchant confirmation before entry or while editing blocks changes with a clear message. Sold-out edits preserve the prior order. Simulate application/canonical device-hash drift; recovery requires exact canonical device/origin/IP/protocol/operation validation and fails closed otherwise. |
| `QA-QR-11` | `QR-025` | Takeout create → Staff proposal → customer decline → new proposal → accept; stale version, duplicate response, expiry, wrong device, cancelled/completed order, canonical validation outage, and real canonical Edge recovery under a deliberately wrong application hash. No duplicate response event or committed-time overwrite on refusal. |
| `QA-ENV-ORDER-01` | `ENV-ORDER-001` | Export only verified original secrets; reject API digest-as-input, mismatched value, and absent source before exporting anything. DR origins use configured URLs, never a secret digest. Incremental DR Plan explicitly binds runtime sync; same-source target is rejected, source checks precede writes, target readback and reviewed Edge deployment precede readiness, and runtime-only mode cannot change Auth/project/domain settings. |
| `QA-QR-09` | `LOC-001`–`LOC-004` | Device locale and manual override resolve category/group/product/closure/order copy consistently; cache invalidation follows locale and catalog version. Public Menu and QR session offer identical stall-enabled locale allowlists (zh-TW always, disabled/unknown excluded). Check five enabled foreign locales with mixed valid, absent and blank product/description/category/group/note/bundle option translations, local UI copy, source fallback, translated option quantity/price, and retained completeness diagnostics. |
| `QA-QR-10` | `QR-021` | Draft restore is scoped and bounded; valid unfinished lines/orders restore after navigation or rescanning, while terminal tracked orders clear recovery state and next-day/version/price/sold-out changes are explained and cannot submit stale data. |
| `QA-QR-11` | `QR-022` | Delivery notice appears once in a centered localized dialog only for delivery when configured; empty/plain-text/500-character boundaries and markup escaping pass. |
| `QA-QR-12` | `QR-011`,`STAFF-016` | Published/enabled sold-out items stay visible in public Menu/QR/takeout/delivery with grayscale image and localized label; all customer add/customize controls and stale submission are blocked, while authorized Staff onsite ordering retains the item. Disabled and unpublished controls remain hidden. |
| `QA-QR-13` | `QR-023` | Module and per-product recommendation default off; the large per-product switch is inside the stall product-detail dialog and the shared editor provides one switch per assigned stall below the lottery control. Both persist only on save and are not duplicated on catalog rows. Enabling both shows eligible recommendations once before checkout, skip/add/customization work, and cart-existing, sold-out, disabled, missing, or cross-stall candidates are excluded by UI and server validation. |
| `QA-QR-14` | `QR-024` | Commit an order but drop its first response; verify the exact same payload and operation ID retries once, returns the committed order, opens tracking, and creates no duplicate or false failure. Force a reorder transport timeout and verify localized guidance plus a working retry with no raw timeout text. Delay the first post-cancel read, verify confirmed cancellation renders immediately, and verify the stale read cannot restore the active state. Run the same tracking contract for QR, takeout, and delivery orders. |
| `QA-QR-15` | `QR-017`, `QR-025` | Decline, re-propose, then idle for six real minutes without clearing rate counters. Exercise Node/Edge shared read limits, independent orders on shared Wi-Fi, invalid devices, cooldown plus manual/queued/visibility/reconnect refresh, and a mutation during read cooldown. Background failures stay inline; automatic recovery and cleanup must complete. |
| `QA-QR-16` | `QR-025` | Actual Staff tablet dialog and Customer phone complete three proposal rounds. Two tabs cannot overwrite one answer; delayed reads cannot revive buttons; expired, lost-response and terminal paths preserve events/stock. Reproduce cancellation holding the DB row lock while Staff PROPOSE and CONFIRM_REQUESTED wait; stale writes return 409 without a new proposal/event. New versions hide old success feedback. |

### Pickup codes and checkout

| ID | Requirements | Assertion |
|---|---|---|
| `QA-ORD-01` | `ORD-001`–`ORD-004` | Concurrent allocations never duplicate an active same-day code; rollover and completed reuse behave; Staff lookup opens the intended order. |
| `QA-ORD-02` | `STAFF-003`,`STAFF-004` | Cash/tender/change and discount totals are recomputed server-side; excluded products remain undiscounted. |
| `QA-ORD-03` | `STAFF-005`–`STAFF-007`,`X-002` | Payment correction success/failures are JSON, authorized, audited, and reports reconcile. Reject completed cancellation on either paid or pending payment status, including concurrent changes. Empty OTHER detail must allow dismissal and prevent confirmation. |
| `QA-ORD-04` | `ORD-006` | Duplicate client requests/timeouts, including a lost response after commit, reuse one operation ID and result in one order with stable replay semantics. |
| `QA-ORD-05` | `STAFF-009`,`STAFF-010` | Staff uses configured group/product order without duplicated category/group navigation; required pickup code is entered in the centered pre-checkout flow. |
| `QA-ORD-06` | `STAFF-011`,`STAFF-012` | Completed orders default today, reprint is idempotent, manager code protects high-risk actions, and payment correction cannot mutate item lines. |
| `QA-ORD-07` | `STAFF-013`,`STAFF-014` | Staff toolbar icons are equal, bordered, one row, and reachable; redundant helper panels are absent while safety/offline/validation messages remain. |
| `QA-ORD-08` | `STAFF-015`,`QR-017`,`PRN-012` | Pre-production unpaid adjustment preserves the order identity and existing line prices/options, validates new modifiers/bundles, reconciles stock/KDS and audits atomically. Public takeout requires a reason/message. Test original PENDING/PRINTING/SUCCESS/FAILED, quantity increase/decrease, deletion, configured additions, a second amendment, duplicate retry, stale version, stock rollback, and paid/production-started denial. Customer tracking receives the change. |
| `QA-ORD-09` | `STAFF-003`,`STAFF-010`,`STAFF-018` | Confirm a real QR order, collect cash before production, and verify it remains active as `PAID` with `completedAt=null`; finish KDS/manual production, verify pickup, then confirm the explicit terminal request alone removes and completes the order. Payment, cash drawer, configured print job, pickup verification, and completion remain independently auditable. |
| `QA-ORD-10` | `STAFF-019`,`MER-013` | At tablet/desktop widths, queue, selected item detail, and action rail appear left-to-right; all three panes independently scroll, the item pane contains item/price/fulfillment controls without repeating the selected order identity or fulfillment summary, and the page has no horizontal overflow. The left inner grid must not exceed its pane; long names/statuses wrap without clipping at 320/390/768/820/1024/1440/1920 in standard and senior modes, Chromium and WebKit. Checkout, print, edit, status, and cancellation remain reachable in the right rail under their existing permission/state gates. Phone keeps a single-column order-first flow with reachable detail and centered action dialogs. |
| `QA-ORD-11` | `STAFF-DELIVERY-001` | Immediate/scheduled × pay-now/pay-later with valid, omitted, empty, whitespace and out-of-range contacts; pre-submit and API 400 field codes; no order/payment/print on rejection; one translated error plus request ID; optional takeout/dine-in and contact-free provider import regressions. |
| `QA-PUSH-01` | `STAFF-PUSH-001` | Exercise opt-in/permission denial/HTTPS capability, CSRF/auth/role/endpoint negatives, encryption and endpoint ownership, new-order idempotency, no UPDATE alerts, concurrent claims, logout/version revocation, terminal order skips, 410 removal, bounded retry/expiry, display receipt validation and SW tag deduplication/click safety. Delayed test must run on the server. Keep provider/device/audio claims separate; actual iPad and Android lock/background/Focus/offline cases remain a hardware gate. |
| `QA-MENU-ANN-01` | `MENU-ANNOUNCEMENT-001` | Merchant save/preview/validation/conflict and unauthorized writes; active/future/expired/disabled announcements, plaintext injection protection, tab dismissal/reopen/new revision, special-closure-first sequencing, Escape/focus/scroll, light/dark and phone/tablet/desktop plus a non-Chinese locale. Keep order eligibility unchanged. |

### KDS and printing

| ID | Requirements | Assertion |
|---|---|---|
| `QA-KDS-01` | `KDS-001`,`KDS-002` | All four KDS/printing combinations reach the correct terminal state and leave no hidden active task/job. |
| `QA-KDS-02` | `KDS-003`–`KDS-006` | Exact one-row icon order and permission visibility pass all viewports; no duplicate chef/production control. |
| `QA-KDS-03` | `KDS-007` | Settings back returns to exact prior context. |
| `QA-KDS-04` | `KDS-008` | Retry/callback/manual reprint is idempotent and copy counts/content are correct. |
| `QA-KDS-05` | `KDS-001`,`QR-017`,`QR-018` | With KDS off, confirmation still exposes Staff completion; completion—not confirmation—moves the public order to ready and triggers customer alert. |
| `QA-KDS-06` | `KDS-009`,`KDS-010` | Proxy checkout has one primary action; packaging is conditional; sticky group navigation works across Staff/QR/takeout/delivery without obscuring content. |
| `QA-KDS-07` | `STAFF-017` | Enable wake lock, navigate through a Staff/Kitchen internal tool, simulate browser sentinel release while visible, and return through visibility/focus/pageshow. A fresh `navigator.wakeLock.request()` succeeds and the active control returns without another user toggle; disable and background/foreground paths remain correct. A browser without the API reports unsupported rather than active. |
| `QA-KDS-08` | `KDS-011` | Seed multiple active orders and verify 768/1440 px use queue → selected items → kitchen actions left-to-right with independently scrollable panes. Selection and task/whole-order actions remain state-correct; Kitchen exposes no checkout/payment action. At 320/390 px the workflow stacks without page overflow and all 44px controls remain reachable. |
| `QA-PRN-01` | `PRN-001`,`PRN-002` | Device/printer capability reports supported/setup/unsupported accurately; preloaded Star SDK becomes ready, script `onReady` becomes ready, load failure becomes actionable failure, and no path stays at loading indefinitely. Paired Bluetooth or cable alone never produces a false success. |
| `QA-PRN-02` | `PRN-003`–`PRN-006` | MCP31LB/57mm physical test covers compact content, no `[A1]` markers, auto/reprint retry, disconnect/paper-out, cutter/buzzer support, and cash-drawer outcome separately from payment. |
| `QA-PRN-03` | `PRN-007` | Create and rotate two printer credentials; verify stable distinct URLs, one-time raw passwords, hash-only persistence, immediate old-password rejection, cross-printer denial, no secret in URL/logs, and copyable no-overflow setup at 320/390/768/1440 px. |
| `QA-PRN-04` | `PRN-008`,`STAFF-018` | A reachable iPad webPRNT printer with no enabled auto-print rule reports setup required and does not promise output. Adding an enabled rule permits matching jobs; printing a QR receipt never removes the active order, while payment and eligible drawer opening remain successful if printing is absent or fails. |
| `QA-PRN-05` | `PRN-009`,`MER-014` | At 390/768/1440 px, stall/table A4, A5, and A6 controls keep paper size and 「印刷版」 on two intentional lines, open only the selected print layout, and invoke browser print/save-PDF. Tablet QR management renders QR/print left and unified-link/actions right without overflow. |
| `QA-PRN-06` | `PRN-010` | Turn general notes off with an explicit utensils request; kitchen/receipt text and bytes retain it once per routed copy at 58/80 mm and every font scale. Ordinary notes follow the setting, legacy data invents no preference, and retry/reprint reuse the exact stored payload. |
| `QA-PRN-07` | `PRN-011`,`PRN-008` | Cancel a failed primary ticket, fail/cancel a reprint, then successfully reprint that reprint. Paid CONFIRMED counter orders recover tablet/mobile manual completion without new charges/jobs; paid READY orders auto-complete once. Original failures remain recorded. Unrelated receipt/routing success, unpaid orders, QR/KDS/external orders and duplicate callbacks never bypass their gates. |
| `QA-PRN-08` | `PRN-012` | Freeze original documents, print only delta quantities with clear stop/add instructions at 58/80 mm, preserve modifiers and reprint bytes, and require every amendment family to succeed. Test category moves, a rule moved to another printer, disabled old rules and removal of items added by an earlier amendment. Hardware transport remains a separate physical acceptance check. |
| `QA-PRN-09` | `PRN-013`,`PRN-008`,`STAFF-013` | Probe success/failure/recovery changes the existing print icon. Test paper-out, cover-open, offline, timeout, missing printer/rule and unsupported browser; errors stay visible and the healthy banner uses no layout height. Verify light/dark, phone/tablet/desktop and senior-menu touch targets. Overflowing tablet toolbar controls must remain scrollable and clickable. Simulated transport cannot count as physical print evidence. |
| `QA-MER-AVAIL-01` | `X-010`,`QR-011`,`STAFF-016` | Test today/cutoff/date/minute expiry, legacy sold-out defaults, permanent hidden state, numeric zero stock, stale public checkout, availability cache refresh, bulk ownership/CSRF/date validation, metadata preservation, and nested dialog close/Escape at 320/390/768/1024/1440 px. Preserve Staff onsite policy and independent schedule/closure gates. |

### Catalog, notes, bundles, and image upload

| ID | Requirements | Assertion |
|---|---|---|
| `QA-CAT-01` | `CAT-001`–`CAT-003`,`CAT-010` | Responsive tool grouping, group collapse, collapsible product translation, global single toggle, and menu publication icon remain reachable. |
| `QA-CAT-02` | `CAT-002` | Bundle publish makes it visible/orderable in QR and Staff; price and group constraints are server-authoritative. |
| `QA-CAT-03` | `CAT-004`–`CAT-006` | Phone shows two large note entries and centered searchable overlays. Tablet/desktop immediately exposes an inline group/option board with compact entry actions; search/select/edit/save/reload retain group context. Single notes, translations, multi-add, sorting, deduplication and import/export remain reachable. |
| `QA-CAT-04` | `CAT-007` | Numeric zero placeholder clears correctly and invalid numeric values identify the field. |
| `QA-CAT-12` | `CAT-019`,`MER-007`,`MER-013` | At 320/390/768/1440, open a reusable note from a filtered/scrolled navigator and close its actions/editor with X or Escape; verify the original list, query, scroll and focus remain without reopening the entry. Check create/save, reorder, enable/disable, deletion cancellation, in-use deletion rejection, successful deletion and API failure. Test helpers may explicitly close the list to switch workflows, but must never reopen it to conceal a failed return. |
| `QA-CAT-05` | `CAT-008`,`CAT-009` | Valid image uploads and invalid type/size/dimension failures return JSON; processed media meets bounds. |
| `QA-CAT-06` | `CAT-011`,`CAT-012` | With 120+ assigned products, the lottery settings page remains compact and opens a bounded category → product-group → product picker with search, persistent disclosure state, group select/clear, and a 100-item counter/limit. Stall-scoped IDs persist only through the lottery module; unassigned/bundle/disabled products are rejected when saving, while selected sold-out products remain configured but are excluded from draw/order commit until restored. IDs are deduplicated, no-extra-discount flags persist through create/edit/import/assignment/publish, and the shared product editor has no lottery eligibility switch. |
| `QA-CAT-07` | `CAT-013`,`STAFF-009`,`LOC-002` | Category/group/product order and translated names match Merchant, public Menu/QR, Staff, KDS/print, and reports. |
| `QA-CAT-08` | `CAT-014`,`CAT-015` | Product and promo images preview, pan/zoom/crop, save, reload, render responsively, delete, and show JSON-backed success/failure; promo placement does not lengthen the page top. |
| `QA-CAT-09` | `CAT-004`,`CAT-016`,`MER-021` | Shared-catalog/note icons form one row with distinct category/group controls; single-note/group overlays and stall-product assignment remain reachable at phone/tablet sizes, and desktop panes scroll independently. |
| `QA-CAT-10` | `CAT-017`,`X-003` | Upload/assignment/publication/translation/order actions are reachable and provide immediate success/failure feedback without duplicate submission. |
| `QA-CAT-11` | `CAT-018` | At 320/390/768/1440 widths, empty virtual ungrouped buckets are absent, real empty groups stay editable, a real ungrouped product can be assigned and leaves the bucket on reload, and category/group filters show matching products. Note group/option search, empty results and real note edit/save/reload work through sidebar or phone hierarchy without overflow. Shared E2E navigation waits for a visible desktop or phone entry before selecting its path, including delayed cold loads. See `docs/CATALOG_HIERARCHY_TEST_ORDERS_20260907.md`; local seed replay preserves the same 10 test orders and user progress. Inline-board follow-up: `catalog-inline-board-local.spec.ts` measures equal pane bottoms (within 2 px) at 768/1440 and verifies inline notes, independent scroll and phone fallback at 320/390. |

### Lottery, capacity, and reservations

| ID | Requirements | Assertion |
|---|---|---|
| `QA-LOT-01` | `LOT-001`–`LOT-004` | Probability config validates; draw result modal works; once-per-day token is privacy-safe and repeat draw is blocked. |
| `QA-LOT-02` | `LOT-005`,`LOT-006` | Recommendation uses eligible sellable popularity and shows “推薦你點”. |
| `QA-LOT-03` | `LOT-007` | Create, edit, disable, remove, reload, and template-copy multiple named holiday periods with independent dates and product pools. Enabled overlaps, duplicate names, invalid ranges, and empty enabled pools fail at API/database boundaries without partial save; disabled overlapping drafts remain editable. Live QR/takeout selects the active business-date period, uses its name in the centered final-submit eligibility alert, and draws only from that period's pool, while delivery/preorder payloads suppress eligibility and fail before the draw RPC. The zero-priced item snapshots campaign provenance and is idempotent under retries. |
| `QA-CAP-01` | `CAP-001`,`CAP-002` | Wait range changes with configured base/prep/queue inputs; no client hard-coded 13–18 fallback is mislabeled as live estimate. |
| `QA-CAP-02` | `CAP-003`,`CAP-004` | Pickup/delivery scheduling and merchant-proposed delivery change require valid windows and explicit customer decision. |
| `QA-CAP-03` | `CAP-005`,`CAP-006` | Five-minute takeout lead is consistent across DB/API/UI; customer-present override honors KDS-ready boundaries, clears the pending proposal, audits the action, and still requires pickup/payment checks. |
| `QA-NOT-01` | `NOT-001`–`NOT-003` | Reminder lead time, presets/custom media validation, audio unlock, bounded repeats, acknowledgement, background/offline recovery, and visual fallback pass Staff/Kitchen viewports. |

### Merchant/Admin shell and reports

| ID | Requirements | Assertion |
|---|---|---|
| `QA-MER-01` | `MER-001`,`MER-002` | Activated merchant lands on overview; exactly one stall routes to QR management; multiple stalls open selector modal. |
| `QA-MER-02` | `MER-003`–`MER-006` | Header, trend row, dashboards, and filters pass the responsive matrix. Stall-report and operating-profit Apply/Export actions immediately follow Custom in the same row; phone actions are accessible icons and tablet/desktop show labels. Audit filters match the paired phone and three-column desktop reference arrangement. |
| `QA-MER-03` | `MER-007`,`MER-013`,`MER-023` | Return state and all centered overlays preserve usability/focus; completed transactional actions and global failures across settings, catalog/notes, print, reports, workforce, operations, and cash handoff use the shared feedback dialog. Field validation remains inline and persistent offline/loading/hardware states do not trigger repetitive modals. |
| `QA-MER-04` | `MER-008`,`ADM-003` | Operator-facing names are Traditional Chinese; raw keys remain available in detail where useful. |
| `QA-MER-05` | `MER-010`–`MER-012` | Floors/table shapes/single-page settings/group placement persist and remain usable. |
| `QA-MER-06` | `MER-015`,`QA-PERF-04` | Reports, print history, cash handoff, and workforce history default to the local current day and use today/yesterday/week/month/custom with date fields only for custom. Audit/operations defaults to today but always shows start/end dates with day/week/month shortcuts. Every preset produces the matching bounded server query and invalid or overlong ranges are rejected. |
| `QA-MER-07` | `MER-016` | Authorized report entry appears on desktop/mobile for one and many stalls; direct route authorization remains enforced and only page-internal multi-stall controls are conditional. |
| `QA-MER-08` | `MER-017`,`MER-018` | Server pagination defaults to five; login devices have no size selector; order/print/cash date filters and collapsible product analyses retain query state across pages. |
| `QA-MER-09` | `MER-019`–`MER-022` | Metric cards, compact action rows, grouped non-accordion settings, independent scroll panes, and compact headers pass all viewports without page-level horizontal overflow. |
| `QA-MER-10` | `MER-014`,`PRN-009` | QR management remains bounded on desktop, full-width two-column on tablet, single-column on phone, and all A4/A5/A6 print actions stay visible and operable. |
| `QA-MER-11` | `MER-024`,`MER-023` | At 320/390/768/1440, navigate all LINE setup steps and preserve drafts; verify external-console links, Provider guidance, environment Callback/Webhook paths, local warning, masked fields, save error/retry/focus, secret clearing after success and reopening setup. Check clipboard success and denial/manual fallback, real invalid-input and role denial, plus the customer LINE entry and Menu return. Mock success is not live verification. |
| `QA-ADM-01` | `ADM-001`–`ADM-004` | Responsive admin billing/plan UI, open-beta, and merchant billing visibility follow server flags. |
| `QA-ADM-02` | `ADM-005`,`ADM-006`,`ADM-011` | The fixed-port launcher proves the expected worktree/HEAD/origin, refuses collision/remote DB, disables stale development service workers, and the four local roles plus public Menu, successful QR/takeout session creation, and cash smoke work on that same origin. The guarded OAuth-policy bypass remains absent/inert in Production and all origins fail closed outside local config. |
| `QA-ADM-03` | `ADM-007`–`ADM-010` | Login methods reflect policy plus configured credentials; incomplete modules stay hidden/direct APIs closed; phone header/theme, simple copy, and privacy-safe device labels pass. |
| `QA-ADM-04` | `ADM-012`, `ADM-005` | Disable passwords with a legacy Google administrator without identity migration or account changes. Public Merchant/Staff forms disappear; direct password login returns 403; guarded local roles still verify credentials. Reject unlinked actors, last-method removal, unconfigured LINE and temporary/scoped policies. Exercise current and expiring fallback states, concurrent removal and audit rollback in PostgreSQL. Verify cancel/confirm/success/failure/reload, six locales, 44px controls and 320/390/768/1440 widths. Configured LINE is not real Production login or OA authorization evidence. |

### Integrations and mobile

| ID | Requirements | Assertion |
|---|---|---|
| `QA-INT-01` | `INT-001`,`INT-002` | Provider flags off fail closed; retries/dedup/reconciliation work in mock/Preview without external write. |
| `QA-INT-02` | `INT-003` | Webhook signature/replay, ledger, refund, and secret redaction tests pass. |
| `QA-INT-03` | `INT-004` | Translation is server-only, cached, budgeted, and secret-free in client bundles/logs. |
| `QA-INV-01` | `INV-001`–`INV-003` | Merchant-order and platform-billing invoices remain separate; tenant FK/RLS, idempotent state transitions, disabled live flags, and mock/contract behavior pass. Staff POS invoice preferences must commit with the order, stay out of drafts and prevent offline fallback. |
| `QA-MOB-01` | `MOB-001`–`MOB-004` | Native API/session boundaries are distinct from browser cookies; RBAC/tenant tests and feature flags pass. |

### Protected releases

Production migrations require the same successful owner-run PR Preview, attempt, release tree, migration tree and pending additive SQL in Plan and Apply. Run the affected-flow and rollback checks on Primary at release.

### Historical DR cases (superseded by ADR-007)

| ID | Requirements | Assertion |
|---|---|---|
| `QA-REL-01` | `REL-DR-VERCEL-01` | Create payload omits `ssoProtection` and leaves the exact project ID unlinked/domainless; PATCH and read-back require `all` before link/deploy/domain/DNS. PATCH/read-back failure deletes that exact ID, verifies rollback, stops, and never falls back to `all_except_custom_domains`. |
| `QA-REL-02` | `REL-DR-STORAGE-01` | Replication snapshot and standalone Storage verification share the canonical mirror proof. A valid completed `DELETED` tombstone with `deleted_at` and null checksums passes without inflating active manifest counts; missing/extra objects, missing active manifests, pending states, checksum mismatches, and every malformed tombstone fail closed. |
| `QA-REL-03` | `DOMAIN-DR-PROBE-007` | Generated DR probe: actual curl preserves empty 403 and 307 status, rejects 503 JSON and 200 HTML/malformed JSON, accepts only 200 JSON for subsequent readiness validation, and excludes body/cookies/redirect tokens from failure evidence. Missing transport metadata fails closed. |
| `QA-REL-04` | `DOMAIN-DR-PROBE-008` | Prepare the DR automation credential before build; verify exact project and credential scope, reject missing/mismatched readback, drop unrelated ambient credentials, and pass only the verified secret to the probe child environment. HTTP 302 remains rejected with a fixed redirect category and no URL/query leakage. Live protected readiness and Primary invariance remain mandatory. |
| `QA-REL-05` | `DOMAIN-DR-PROBE-009` | Real fetch/TCP fixture switches DNS from origin to edge with immediate and delayed answers. Close old connections, require Cloudflare server/Ray evidence before credentials, reject a persistent origin 403 within the unchanged 30 attempts, and reject actual Access denial, missing edge evidence and non-JSON success. Keep only status/type/length/server category in failure evidence. Header-based hop identification never replaces origin JWT verification. |
| `QA-REL-06` | `DOMAIN-DR-PROBE-010` | Run actual DNS creation/readback and probe code with real TCP and a TTL-controlled DNS cache. Auto 300 must reproduce the handoff timeout; Plan-bound 60 expires within the unchanged retry limit. Reject provider TTL Auto/300/missing and invalid, absent or legacy Plan TTL contracts before TLS/proxy mutations. Final proxied Auto TTL remains valid. |

## Data, API, and security matrix

| ID | Check | Pass condition |
|---|---|---|
| `QA-SEC-01` | Tenant isolation | Cross-organization/stall reads and writes fail at service/API/database layers; client tenant IDs cannot override principal scope. |
| `QA-SEC-02` | Server totals | Product/bundle price, options, discount, tax, payment, and status transitions are recalculated from server records. |
| `QA-SEC-03` | Auth/session | Rotation, revocation, CSRF/origin, rate limit, cookie/native-token scope, and role permissions have positive and negative tests. Application/Edge public-order token/hash values agree, including protected DR synchronization for replicated-order continuity; Primary/DR database and provider credentials remain separate. Values never appear in logs or evidence. |
| `QA-SEC-04` | Input/output | Schema validation, content type, upload parser limits, output encoding, safe logs, and JSON error contracts pass. Unknown client/server exception events carry a bounded random correlation ID plus allowlisted route/surface/type only and reject oversized/cross-origin/private payloads. |
| `QA-SEC-05` | DB | Fresh migration rebuild, pgTAP/RLS/policies, grants, functions/search_path, remote lint, and history/dry-run pass. |
| `QA-SEC-06` | Supply chain | Lockfile install, dependency audit, secret scan, SAST/deep scan, build provenance, and artifact evidence pass or have an explicit bounded exception. |
| `QA-SEC-07` | Abuse/privacy | Pickup code, lottery token, public order, upload, and provider endpoints resist enumeration/replay/rate abuse without invasive device fingerprinting. |

## Performance evidence

| ID | Check | Pass condition |
|---|---|---|
| `QA-PERF-01` | Reproducibility | Before/after uses same commit basis, data fixture, local/hosted environment, warm/cold policy, concurrency, and sample count. |
| `QA-PERF-02` | Server paths | Report p50/p95/p99 and error rate for QR bootstrap/menu/session, Staff board, Kitchen board/SSE, Merchant dashboard/catalog, Admin dashboard, and touched mutations. |
| `QA-PERF-03` | Browser | Report navigation/TTFB and Core Web Vitals or repository-declared equivalents for affected views at phone/tablet/desktop. |
| `QA-PERF-04` | Database | Capture query count/duration and explain/index evidence for changed hot queries; prove no N+1 or cross-tenant overfetch. |
| `QA-PERF-05` | Regression | Repository budgets are authoritative. If no budget exists, do not claim improvement without repeated measurements and disclose variance; any material regression blocks release pending owner decision. |

## Catalog operations local acceptance

| ID | Layer | Required evidence |
| --- | --- | --- |
| `QA-OPS-01` | Database/API | New/reserved stock allocation, edit delta, replay, zero-stock unchanged edit, simultaneous last portion, atomic failure and manual-restock version conflicts. |
| `QA-OPS-02` | Database/API | Pre-production return once; started order/item/KDS and paid/completed flows do not return stock; unlimited-to-counted excludes legacy orders. |
| `QA-OPS-03` | Calendar | Inclusive local day N, N+1 denial, 30-day cap, special opening/closure, overnight cutoff and no reopening after closing; Node and Edge canonical gates preserved. |
| `QA-OPS-04` | QR/RBAC | Printed table URL survives enable/rotate/pause-close-open; warning before printing when disabled; revoked credentials stay revoked; removing final role denies an existing login while history remains. |
| `QA-OPS-05` | UI | Real stock save and bulk sold-out, 320/390/768/1440 widths, readable dialog and no horizontal overflow, desktop group board and phone navigator, explicit stall scope. |

## Completion evidence template

```text
Revision / tree:
Environment and data fixture:
Requirements covered:
QA case IDs passed:
Focused reproduction/control:
Full local gates:
Responsive/browser evidence:
Performance before/after:
Security scans and findings:
Skipped / not evaluated:
Preview / Production receipts:
Live smoke and rollback state:
```
