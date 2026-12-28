# GJ P1 PR description — Staff POS and kitchen usability

## Included

- Held orders use the existing confirmation dialog for deletion and for restoration over unsaved input. An empty composer still restores directly. Cancel receives initial focus. Escape returns focus to the trigger without changing the draft.
- Pending offline work still blocks logout and mode changes. The existing localized feedback dialog shows the count. No queue, session or navigation rules changed.
- Staff ticket, table, batch, production, edit and checkout controls use a 44 CSS pixel minimum at the default root size. This includes the Staff KDS view and cash presets. The dedicated kitchen board already used 44px task controls.
- Staff and kitchen boards retain the last snapshot when a refresh fails. A persistent polite live region announces the error. Retry reads the board again and is disabled during a manual refresh. A successful snapshot clears the warning. Falling back to polling alone does not indicate a failed read.

## Excluded P1 architecture work

These are scope boundaries for this PR. No numbered GJ architecture checklist was present in the repository.

- Keep the current board controllers, SSE, Realtime, polling intervals and request coordination. Unifying transports or changing backoff, deduplication and stale-response handling needs separate concurrency tests.
- Keep POS checkout, payment, printing, KDS transitions and offline reconciliation unchanged. Retry never repeats a write. Offline recovery cancellation and conflict decisions retain their existing confirmations pending transaction-specific QA.
- Defer a global dialog service, a shared control migration and board decomposition. Merchant and admin settings, station management and browser navigation guards are outside the Staff operating flows covered here.

## Verification and release

Local Chromium component checks used synthetic orders and mocked requests. They covered draft deletion and Escape, pending-work guards, failed refresh and successful retry on both boards, and sampled Staff buttons at 320, 390 and 768 CSS pixels. The authenticated POS Playwright scenario was updated but was not run against a database. Screen-reader speech and physical touch devices remain unverified.

This is a local candidate only. No merge, deployment, schema migration or provider write.
