# Star WebPRNT print timing pilot

## Controls and privacy

- Server default is off. All three server-only variables are required: `PRINT_TIMING_PILOT=true`, `PRINT_TIMING_PILOT_STALL=<exact synthetic or approved pilot slug>`, `PRINT_TIMING_PILOT_UNTIL=<UTC ISO timestamp>`. The remaining window must be positive and at most 48 hours. Only authorized staff with print-queue permission, excluding kitchen-only roles, see controls. Activate on the designated local Star browser tab only. No automatic opt-in after reload, logout or navigation.
- **開始列印計時 / 停止列印計時 / 匯出列印計時 CSV** controls are local to that tab. Stop immediately prevents new collection, but allows exporting that session's existing samples until the deadline. Samples expire or are lost on page reload. Export at the end of each shift before the deadline; at most 4,000 rows are retained per page. In a rollout emergency use device Stop; revoking an environment variable may require a new deployment and is not an instant browser-wide kill switch. The server ignores expired settings on every claim.
- Anonymous checkout and print-attempt UUIDs are generated separately. `trigger_ref` is a notification hint, not attribution. For real matching, the authenticated claim API echoes a keyed one-way tag for its selected job using a per-opt-in random key; the same tab compares locally, asynchronously, against bounded, short-lived tags for confirmed checkouts. No ID is sent *for measurement* by the browser other than that ephemeral key. No new query, log or uploads: the key, tag, raw order/device/staff IDs, receipt, amount, menu, IP and customer data never enter the CSV. The ACK API and existing diagnostics/audit continue unchanged. Web Crypto is required for opt-in.
- Keep the file on the approved device/analysis location and delete it after the pilot report. Do not post in issues or send screenshots containing receipts or customer details.

## Reading Print_Timing_Pilot.csv

| Stage | Interpretation |
| --- | --- |
| checkout_submit, checkout_success, notify | Elapsed from checkout submission in the same browser. Only confirmed, online staff POS checkout receives a matchable reference. Incomplete submissions are not zero-time successes; offline/QR/manual prints are not part of the matched POS cohort. |
| agent_start | Duration is notify-to-agent delay when there is a notification; the elapsed clock now starts from this print attempt. Wake indicates first sampled use, visibility return, pageshow, or steady state. It is not the hardware sleep state. |
| refresh, probe, drawer_probe, drawer, send | UI-gated fallback snapshot; then service probe, cash-specific probe/drawer and native print submission. Bridge wait, setup, native send-to-settlement (callback or timeout) are distinct. Cash drawer work can overlap other stages, so do not add its wall time to the total. Missing fields are not zero. |
| claim, claim_match | Browser fetch-to-parsed JSON and server breakdown; opt-in header is same-origin, with CSRF and staff admission unchanged. `server_txn_ms` is Prisma transaction wall time; `server_txn_body_ms` is callback wall time, not SQL execution in isolation. Their difference includes checkout/commit/driver overhead and is not a network measurement. Payload timing appears only when the stored draft payload was not reused. |
| ack_success, ack_fail | Request/response acknowledgement from the existing system; neither indicates the first sheet appearing. Error/timeout is distinct, including bridge quarantine. |

Join by `attempt_ref` to its `claim_match` row, then by actual `checkout_ref` to the checkout rows. For same-checkout triggered attempts only (`trigger_ref` equals the matched `checkout_ref`), estimated click-to-system-ACK is checkout `notify.elapsed_ms` + `agent_start.duration_ms` + `ack_success.elapsed_ms`; this is same-tab, not paper timing. Keep `older_or_other`, `ambiguous`, `unmatched`, `no_job`, retries and reprints out of the primary checkout latency cohort. `expected_copies` is configured copies, not observed output. Capture observed copies and physical first paper separately (one clock, checkout click to paper; use the anonymous short ref, never photograph ticket text). Separate awake/wake hints, device/pilot page build, cash/other and single/multiple copies. Record each stratum's valid n, median (average of the two central values if n is even) and nearest-rank p90 (ordered index ceil(0.9 × n)); missing measurements are omitted, not zero. Target ~30 matched, normal single-copy orders per comparable phase, with ≥10 per payment group and ≥20 matched physical observations per phase before comparing p90. Smaller subgroups are descriptive.

## Isolated checks

```sh
npm run prisma:generate
npm test -- src/lib/print-timing-pilot.test.ts 'src/app/api/stalls/[stallSlug]/print-jobs/route.test.ts'
npx playwright test --config playwright.webprnt.config.ts
```

The local Chromium/WebKit harness runs the real browser component and bundled Star SDK against a simulated iOS bridge/print queue. Neither connects to a merchant or printer. Route fixtures verify identical response body, same transaction/query count and scope guards. The ordinary Vercel Git-triggered deployment is disabled for this feature branch; do not use a default Git preview to test it. Any subsequent protected hosted validation must use only isolated fixtures and explicit per-deployment settings, without modifying a shared or production environment. Real Star app and physical-paper timings must be verified during a separately approved store trial.
