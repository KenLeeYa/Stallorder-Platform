# DR 退役盤點

基準 `22dd1251fa04fa909f72532aa5ce9255934db404`，2026-12-02。行號對應變更前版本。僅記錄路徑與行號，保留歷史檔案可供回查。

```sh
rg --hidden -g '!.git' -n -o 'daeqwtpaxcebmtwxqdkj|stallorder-dr|prj_GOSwYN5rKhSuD3d4gPJEVtmKt7b3|staging\.qidaigo\.com|dr\.qidaigo\.com|DR_|REPLICATION|retire_dr|dr_schema' .
```

## workflow

- `.github/workflows/dr-staging-backup.yml` — 29, 46, 51, 60, 64
- `.github/workflows/dr-staging-conversion.yml` — 27, 48, 72, 124, 155, 161, 173
- `.github/workflows/dr-staging-partial-proof.yml` — 70, 72
- `.github/workflows/production-application-release.yml` — 23, 110, 116, 213, 217, 230, 236, 284, 289, 290, 329, 338, 386, 390
- `.github/workflows/production-dr-operations.yml` — 53, 140, 149, 150, 197, 201, 206, 208, 224, 234, 243, 326, 330, 339, 405, 406, 409, 410, 442, 458, 462, 467, 469, 493, 499, 501, 508, 517, 542, 543, 544, 545, 546, 559, 560, 569, 625, 626, 631, 648, 664, 678, 680, 697, 718, 719, 720, 721, 722, 734, 735, 770, 771, 776, 793, 808, 817, 869, 905, 999, 1022, 1023, 1091, 1098, 1106, 1116, 1345, 1360, 1390, 1397, 1407, 1411, 1447, 1457, 1461, 1462, 1467, 1475, 1483, 1484, 1485, 1486, 1487, 1488, 1500, 1501, 1502, 1503, 1504, 1506, 1507, 1508, 1509, 1510, 1572, 1577, 1578, 1592, 1593, 1594, 1600, 1608, 1624, 1632, 1633, 1634, 1635, 1641, 1650, 1652, 1653, 1654, 1655, 1656, 1660, 1661, 1662, 1663, 1664, 1665, 1666, 1670, 1671, 1672, 1673, 1676, 1677, 1678, 1679, 1692, 1710, 1714, 1720, 1722, 1738, 1748, 1750, 1761, 1769, 1770, 1776, 1813, 1815, 1823, 1828, 1835, 1837, 1846, 1859, 1869, 1875, 1884, 1911, 1912, 1913, 1918, 1920, 1931, 1937, 1941, 1981, 1987, 1990, 1995, 1997, 2052, 2084, 2085, 2098
- `.github/workflows/production-dr-operator-entry.yml` — 16, 34, 39, 70, 71, 73, 77, 118, 130, 133, 135, 138, 176, 177, 179, 218, 264, 286, 287, 293
- `.github/workflows/production-readiness.yml` — 31, 135, 152, 167, 176, 197, 205, 208, 215, 240

## scripts

- `scripts/apply-dr-staging-conversion.mjs` — 25
- `scripts/backup-dr-for-staging.mjs` — 7, 51, 54, 87, 95, 96, 144, 221, 224, 229, 233, 237, 243, 245, 295, 320, 322, 336
- `scripts/capture-dr-business-fingerprint.mjs` — 6
- `scripts/check-dr-readiness.mjs` — 21, 37, 38, 45
- `scripts/ci/delivery-reviewed-run19-scan.json` — 243
- `scripts/configure-dr-replication.mjs` — 107, 108, 112, 113, 168, 223, 480
- `scripts/configure-production-dr-project.mjs` — 6, 17, 19, 20, 58, 68, 82, 89, 124, 125
- `scripts/control-dr-subscription.mjs` — 18, 26, 27, 28, 39
- `scripts/convert-dr-to-staging.mjs` — 3, 24, 36, 64
- `scripts/dr-staging-conversion-plan.mjs` — 13, 16, 20, 105, 178, 225, 325
- `scripts/export-dr-database-urls.mjs` — 17, 37, 39, 46, 55, 72, 84, 85, 86
- `scripts/export-dr-runtime-environment.mjs` — 10, 30, 31, 32, 33
- `scripts/initialize-production-dr.mjs` — 29, 35, 37, 107, 123, 135, 233, 283, 296, 323, 374
- `scripts/inspect-dr-access.mjs` — 4
- `scripts/lib/additive-migration-plan.mjs` — 27, 1195
- `scripts/lib/dr-failover-operations.mjs` — 54, 89, 388, 398, 411, 415, 419, 426, 441, 442, 443, 444, 445, 496, 505, 522, 523, 524, 525, 526, 527
- `scripts/lib/dr-operator-entry.mjs` — 9, 10, 12, 13, 27, 39, 53, 56, 60, 63, 83, 96, 154, 157, 175, 182, 190, 210, 211, 231, 243, 246, 249, 254, 255, 256, 258, 260, 274, 278, 279, 285, 286, 287, 290, 293, 295, 327, 328, 331, 334, 338, 339, 340, 355, 362, 365, 367, 368, 371, 374, 376, 377, 384, 387, 390, 396, 399, 402, 405, 408, 414, 417, 420, 423, 427, 430, 434, 437, 444, 447, 450, 469, 470, 477, 484, 490, 493, 496, 499
- `scripts/lib/dr-operator-update.mjs` — 6, 12, 14, 16, 22, 26, 28, 34, 36, 38, 41, 52, 53, 55, 75, 79, 84
- `scripts/lib/dr-replication-publication.mjs` — 135, 172, 218, 221, 224, 289, 294, 299, 304, 309, 436, 441, 447, 515, 519, 528, 536, 553
- `scripts/lib/dr-replication-scope.mjs` — 139, 148, 154
- `scripts/lib/dr-reset-lock-release.mjs` — 9, 92, 95, 104, 111
- `scripts/lib/resilience-game-day.mjs` — 40, 48, 84, 87, 94, 98, 105, 108
- `scripts/manage-dr-operator-entry.mjs` — 8, 31, 32, 40, 44, 47, 48, 49, 50, 54, 58, 66, 96, 99, 100, 103, 108, 110, 122, 125, 126, 134, 137, 149, 161, 165, 176, 179, 184, 195, 227, 231, 242, 243, 252, 255, 256, 261, 275, 285, 288, 295, 312, 319, 344, 347, 401, 420, 483, 484, 496, 498, 517, 520, 524, 562, 607, 619, 621, 646, 669, 675, 680, 684, 689, 692, 707, 709, 710, 711, 712, 716, 717, 718, 729, 730, 731, 732, 733, 744, 750, 768, 774, 778, 790, 792, 793, 806, 812, 827, 844, 847, 853, 890, 895, 896, 897, 908, 917, 922, 925, 939, 940, 941, 972, 975, 987, 990, 1006, 1019, 1029, 1054, 1059, 1074, 1080, 1095, 1109, 1120, 1129, 1139, 1152, 1159, 1170, 1177, 1194, 1211, 1260, 1280, 1281, 1282, 1283, 1291, 1294, 1302, 1303, 1305, 1312, 1321, 1362, 1462, 1546, 1564, 1568, 1569
- `scripts/prepare-dr-failover.mjs` — 30, 45, 48, 53, 122
- `scripts/prepare-primary-failback.mjs` — 38, 44, 47, 52, 68, 81, 128
- `scripts/production-application-recovery-plan.mjs` — 73
- `scripts/qa-primary-only-storage.ts` — 12, 58, 59, 60, 83
- `scripts/read-backend-runtime-state.mjs` — 15
- `scripts/reconcile-readonly-drill-events.mjs` — 18, 22, 23, 28, 152
- `scripts/refresh-dr-replication-snapshot.mjs` — 15, 53, 119, 334
- `scripts/rehearse-dr-staging-reset.mjs` — 16, 59
- `scripts/release-dr-reset-locks.mjs` — 13, 15, 19, 32
- `scripts/repair-dr-billing-feature-flag-conflict.mjs` — 24, 30, 34, 37, 42, 63, 125, 138, 157, 172, 186, 198, 233, 243
- `scripts/reserve-dr-sequences.mjs` — 12, 13
- `scripts/retire-primary-dr-runtime.mjs` — 11, 12, 13, 26, 28, 30, 45, 54, 56, 67, 68, 80, 112, 113, 114, 115, 127, 128, 129, 130, 131, 134, 139, 141, 160, 167, 173, 174
- `scripts/run-dr-readonly-smoke.mjs` — 8, 19
- `scripts/run-storage-replication-canary.mjs` — 35, 45, 48, 97, 145, 148
- `scripts/set-dr-failover-flag.mjs` — 24, 25, 49, 60
- `scripts/staging-access-entry.mjs` — 42
- `scripts/staging-data-conversion.mjs` — 44, 69, 155
- `scripts/staging-partial-retirement-entry.mjs` — 85, 89
- `scripts/staging-partial-retirement-isolation.mjs` — 4, 5, 9, 10
- `scripts/staging-partial-retirement-readonly.mjs` — 53
- `scripts/staging-plan-history.mjs` — 40
- `scripts/staging-retired-entry.mjs` — 33, 37
- `scripts/staging-runtime.mjs` — 34, 59, 78, 82
- `scripts/switch-active-backend.mjs` — 37, 53, 93
- `scripts/verify-dr-storage-mirror.mjs` — 15, 83

## src 執行期

- `src/app/api/assets/offline-menus/[...objectPath]/route.ts` — 21
- `src/app/api/assets/product-images/[...objectPath]/route.ts` — 31, 32
- `src/app/api/health/dr/operator/route.ts` — 13, 30, 43
- `src/app/api/health/dr/route.ts` — 15
- `src/app/api/merchant/organizations/[organizationId]/catalog/image/route.ts` — 181
- `src/app/api/merchant/stalls/[stallId]/cover-image/route.ts` — 175, 176
- `src/components/health-dashboard.tsx` — 26, 33, 147
- `src/lib/audit-log-labels.ts` — 67, 252
- `src/lib/cloudflare-access.ts` — 10, 11, 24, 27
- `src/lib/report-data.ts` — 71, 155, 190, 269, 324, 368, 408, 434
- `src/lib/security.ts` — 106, 107, 108, 109, 110
- `src/server/database/read-router.ts` — 12, 31, 32, 35, 39, 58, 59, 70, 81, 119, 136, 155, 163, 177, 179
- `src/server/resilience/availability-config-service.ts` — 38, 79
- `src/server/resilience/database-targets.ts` — 16, 21, 25
- `src/server/resilience/dr-operator-authorization.ts` — 13, 14, 18, 23
- `src/server/resilience/dr-operator-readiness.ts` — 50
- `src/server/resilience/feature-flag-service.ts` — 24, 25, 132, 133
- `src/server/resilience/health-service.ts` — 156, 190
- `src/server/resilience/replication-monitor.ts` — 83, 84, 93, 127, 130, 138
- `src/server/resilience/storage-replication-service.ts` — 9, 59, 77, 97, 107, 119, 195, 217, 218, 301, 316, 319, 324, 332, 381, 386, 405, 449, 474

## tests

- `scripts/backup-dr-for-staging.test.mjs` — 24, 25, 29, 30, 31
- `scripts/configure-dr-replication.test.mjs` — 24, 25, 98, 99
- `scripts/configure-preview-order-runtime.test.ts` — 38
- `scripts/configure-production-dr-project.test.mjs` — 24, 27, 78, 88, 96, 107, 111, 117, 118, 122
- `scripts/convert-dr-to-staging.test.mjs` — 22, 24, 33, 64
- `scripts/dr-staging-conversion-plan.test.mjs` — 10, 12, 33
- `scripts/export-dr-database-urls.test.mjs` — 12, 13, 14, 49, 50, 51, 133, 148, 149, 152, 187, 188, 193, 195
- `scripts/export-dr-runtime-environment.test.mjs` — 11, 29, 43, 64, 65, 66, 67
- `scripts/lib/dr-billing-feature-flag-conflict.test.mjs` — 42, 49
- `scripts/lib/dr-cloudflare-ingress.test.mjs` — 99, 121, 143, 154, 166, 174
- `scripts/lib/dr-failover-operations.test.mjs` — 18, 19, 23, 25, 26, 111
- `scripts/lib/dr-operator-credential.test.mjs` — 9, 35, 37, 38, 41
- `scripts/lib/dr-operator-entry.test.mjs` — 60, 86, 102, 105, 106, 144, 158, 169, 181, 188, 193, 201, 218, 224, 230, 237, 257, 263, 272, 275, 281, 284, 303, 337, 342, 349, 350, 354, 355, 363, 364, 368, 369, 373, 377, 378, 382, 383, 387, 391, 392, 396, 397, 401, 429, 433, 456, 458, 459, 463, 464, 466, 470, 473, 474, 477, 478, 480, 527, 531
- `scripts/lib/dr-operator-probe.test.mjs` — 67, 78, 86, 91
- `scripts/lib/dr-operator-update.test.mjs` — 12, 13, 15, 16, 46, 47
- `scripts/lib/dr-replication-publication.test.mjs` — 27, 35, 39, 141, 151, 371, 400, 466, 473, 484, 495, 506
- `scripts/lib/dr-reset-lock-release.test.mjs` — 3, 14, 27, 30, 33, 35, 36, 41, 60
- `scripts/lib/production-application-exact-recovery.test.mjs` — 18
- `scripts/lib/production-application-recovery-plan.test.mjs` — 105
- `scripts/lib/production-application-target.test.mjs` — 551
- `scripts/lib/production-approval.test.mjs` — 98, 99
- `scripts/lib/production-workflow-contract.test.mjs` — 126, 133, 162, 175, 177, 178, 180, 240, 265, 268, 289, 292, 363, 364, 367, 382, 397, 398, 399, 407, 408, 409, 411, 434, 476, 479, 504, 520, 521, 566, 600, 606, 625, 628, 638
- `scripts/lib/resilience-game-day.test.mjs` — 19, 20, 73
- `scripts/qa-preview-database-principal.test.ts` — 186
- `scripts/qa-primary-only-storage.test.ts` — 34
- `scripts/rehearse-dr-staging-reset.test.mjs` — 13, 34
- `scripts/retire-primary-dr-runtime.test.mjs` — 9, 15, 36, 53
- `scripts/staging-access-entry.test.mjs` — 11
- `scripts/staging-data-conversion.test.mjs` — 29, 89, 96, 103, 113, 129, 151
- `scripts/staging-partial-retirement-backup.test.mjs` — 20
- `scripts/staging-partial-retirement-entry.test.mjs` — 33, 36, 55, 124
- `scripts/staging-partial-retirement-isolation.test.mjs` — 10, 16, 23, 24
- `scripts/staging-partial-retirement-readonly.test.mjs` — 188, 190
- `scripts/staging-partial-retirement-sources.test.mjs` — 62
- `scripts/staging-partial-retirement-wiring.test.mjs` — 37, 67
- `scripts/staging-retired-entry.test.mjs` — 79
- `scripts/staging-runtime-entry.test.mjs` — 14, 19, 43, 45, 68
- `scripts/staging-runtime.test.mjs` — 7, 13, 16, 21, 23, 27, 38, 39, 42, 57, 58
- `src/app/api/assets/product-images/[...objectPath]/route.test.ts` — 21, 22, 70
- `src/app/api/health/dr/operator/route.test.ts` — 20, 28, 33, 46, 67, 103, 114
- `src/components/health-dashboard.test.tsx` — 24
- `src/lib/audit-log-labels.test.ts` — 187
- `src/lib/cloudflare-access.test.ts` — 10, 11, 22, 23, 31
- `src/lib/security.test.ts` — 155, 156, 157, 158
- `src/server/auth/oauth/config.test.ts` — 114, 115, 116
- `src/server/database/read-router.test.ts` — 14, 29, 57
- `src/server/notifications/notification-job-processor.test.ts` — 23, 43
- `src/server/offline/offline-menu-asset-route.test.ts` — 29
- `src/server/resilience/availability-config-service.test.ts` — 10, 68
- `src/server/resilience/dr-operator-authorization.test.ts` — 10, 11, 15, 32, 54
- `src/server/resilience/dr-operator-readiness.test.ts` — 12, 54, 74, 99
- `src/server/resilience/storage-replication-deletion.test.ts` — 67, 68, 161, 162, 177, 186, 190, 195, 203, 210, 211
- `supabase/functions/_shared/env.test.ts` — 14, 29, 33
- `supabase/tests/database/dr_data_foundation.test.sql` — 134
- `supabase/tests/database/line_notifications_and_reorder.test.sql` — 269, 289

## docs

- `.agents/skills/stallorder-product-qa/SKILL.md` — 105
- `docs/ARCHITECTURE_AND_FEATURE_CHANGELOG.md` — 219, 220, 222, 223, 243, 252, 253, 254, 255, 256, 257
- `docs/DATABASE_CONNECTION_REVIEW.md` — 50
- `docs/DATABASE_REPLICATION.md` — 31, 33, 34, 40, 78, 87
- `docs/DR_PROJECT_CONVERSION_PLAN.md` — 43
- `docs/ENVIRONMENT_RELEASE_WORKFLOW.md` — 11, 17, 19, 26, 27, 45, 57
- `docs/GITHUB_TWO_STAGE_APPROVAL.md` — 50, 57, 68, 81, 82
- `docs/GO_LIVE_CHECKLIST.md` — 10
- `docs/MONITORING.md` — 31, 32, 127, 128, 129
- `docs/NO_PERSISTENT_STAGING_RELEASE_STRATEGY.md` — 15, 21, 150, 153, 154
- `docs/PERFORMANCE_ARCHITECTURE_AUDIT.md` — 11
- `docs/PRODUCTION_DEPLOYMENT_QIDAIGO.md` — 13
- `docs/PRODUCTION_DR_AUTOMATION.md` — 27, 28, 29, 43, 48, 52, 57, 59, 66, 81, 97, 109, 129, 215, 220, 373, 374, 375, 382, 448
- `docs/PRODUCTION_FAILBACK_RUNBOOK.md` — 23, 24, 25, 26, 27, 28, 43, 51, 56, 72, 89
- `docs/PRODUCTION_FAILOVER_RUNBOOK.md` — 10, 16, 23, 24, 26, 37, 39, 45, 68, 95, 106, 121, 129, 142
- `docs/PRODUCTION_RESILIENCE_MASTER_AUDIT.md` — 11
- `docs/PRODUCTION_RESILIENCE_P1_HEALTH_AND_RELEASE.md` — 39, 202, 207
- `docs/SUPABASE_ENVIRONMENT_MATRIX.md` — 10, 28, 30, 31
- `docs/SUPABASE_STAGING_SETUP.md` — 3, 12, 20
- `docs/adr/ADR-005-dr-hostname-and-environment-domain-policy.md` — 5, 9, 15, 16, 17, 18, 20, 23, 30, 31, 32, 34, 41, 48, 58, 64, 70, 73, 77
- `docs/adr/ADR-006-dr-retirement-independent-staging.md` — 11, 12, 13, 43, 72, 244
- `docs/incidents/2026-09-12-dr-production-outage.md` — 14, 16, 18
- `docs/performance/DEEP_ACCESS_OPTIMIZATION_20260728.md` — 6
- `docs/qa/dr-staging-plan-evidence-recovery-20261025.md` — 157
- `docs/qa/dr-to-staging-20261021.md` — 14, 18, 196, 315, 1079
- `docs/qa/pr389-alternative-release-20261026.md` — 214

## 設定與其他

- `supabase/migrations/20260729155251_resilience_feature_flags.sql` — 156, 157
- `supabase/migrations/20260729190000_dr_data_foundation.sql` — 75, 76, 78

以 `git grep -l -E` 交叉核對基準版本所有追蹤檔；對忽略規則遮蔽的已追蹤文字檔，以 `git show HEAD:<path> | rg -n -o` 補列行號。本次掃描涵蓋 vercel.json 與 supabase/config.toml；無命中的檔案不列行號。

- `.env.example` — 19, 20, 21, 141, 142, 143, 144, 145, 147, 150, 151, 152, 153, 154, 156, 157, 158, 159, 160

- `public/images/login-scene-wide.webp` — 二進位圖檔，無文字行號；壓縮資料偶合，byte offset 87113。
