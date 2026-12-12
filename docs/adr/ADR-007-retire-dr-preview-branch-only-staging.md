# ADR-007 — Retire DR; Preview-branch-only staging

- Status: Accepted for the DR retirement; the release path is further defined by [ADR-009](ADR-009-single-path-production-deploy.md).

2026-12-02，Kenny 核准目標架構。本 PR 提出 CI、腳本與文件變更。遠端退役由獨立任務執行。

## 決策

Production Primary 是唯一的正式 writer。退役 `stallorder-dr` 的 Supabase、Vercel 與兩個舊 hostname。每個待發布 PR 在 `main` 上進行審查，以無正式資料的 Supabase Preview branch 配對 Vercel Preview，只使用合成資料。Git 的 `staging` ref 仍供既有 Production tree 比對，不代表常駐環境。

## Migration 發布

1. Owner 在受保護的 Preview 環境以 `REVIEWED_PREVIEW_SOURCE` 指定 `PR編號:baseSHA:headSHA`，審查對象為同 repo、以 `main` 為 base 的 `codex/` 分支。既有專用 Preview 路徑各自保留來源綁定。
2. Ephemeral Preview Validation 在該次 run 專屬的非預設、非持久 branch 套用 migrations，核對完整歷史，執行資料庫、應用及瀏覽器驗證，並清理自己建立的資源。成功後保留一天的演練憑證。
3. Protected Production Readiness Plan 和 Apply 都需提供 `preview_run_id`。驗證 GitHub 回報的 repo、workflow、事件、owner、成功狀態、run attempt、PR head tree 與演練的 migration tree。Plan 綁定同一筆 Preview 證據。另依 Primary 待套用的 SQL 重建 additive plan，Apply 須與核准檔逐字一致。
4. Apply 仍需 owner 在 protected main 提供成功的 `plan_run_id` 與 `APPLY_PRODUCTION_RELEASE`。保留 main/staging tree 核對、24 小時 Plan 有效期、正式乾跑、lint、唯一 writer、可回復 deployment、Edge readback、登入與實際訂單 smoke。

## 後果與交接

正式 migration 可在 DR 專案刪除後運作。失去常駐備援後，依 Primary 備份、已驗證的相容 rollback artifact 與事故程序處理故障。Preview 不承接正式流量或客戶資料。過去的 RTO/RPO、replication、failover 與轉換證據只供事故追溯。此 PR 不證明遠端資源已刪除，也不改寫執行期或既有 SQL migration。
