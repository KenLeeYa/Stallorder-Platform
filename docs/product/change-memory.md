## 2026-12-24 - Candidate: PR #485 responsive login and storefront ordering (P1-1 through P1-4, P2-1 through P2-6)

- Affected surfaces: Merchant and Staff [login](../LOGIN_BRAND_SCENE_20260909.md) use an auto-height card with document scrolling below 1000 CSS px. At 1000 CSS px and above, the tablet display scrolls internally. See `LOGIN-001` and `QA-LOGIN-01`.
- Storefront and shared UI: Product names wrap within responsive rows. The QR dialog opens outside the product query container. At heights up to 30rem, the header and options scroll together while the cart action stays visible. Sticky navigation offsets, touch targets, sold-out contrast, ordering guidance, fulfillment times and the public 404 home link are also covered.
- Verification: `src/components/viewport-safe-area.browser.test.ts` checks the last option and pinned cart action at 568×320, 667×320 and 1440×844. See the [project change ledger](../ARCHITECTURE_AND_FEATURE_CHANGELOG.md) for PR #485 verification and release evidence.
- Release evidence: Local candidate only. No Preview or Production deployment.
