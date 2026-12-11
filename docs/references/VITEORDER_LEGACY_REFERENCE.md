# ViteOrder 前身文件引用（封存保全）

> 建立於 2026-12-12，配合 ViteOrder-Sysytem 封存（清理計畫 D1）。ViteOrder 是 StallOrder 的前身探索（LAN 單機 MVP），其堆疊 PR 系列（#6 → #30）不再合併；以下文件仍具參考價值，於此保全摘要與連結。封存後連結仍可開啟。

## 保全文件

### 1. LAN-first SaaS 架構（ViteOrder PR #24）

- 來源：https://github.com/KenLeeYa/ViteOrder-Sysytem/pull/24
- 主要文件：`docs/SAAS_ARCHITECTURE.md`、`docs/API_SECURITY_REQUIREMENTS.md`、`docs/ASVS_CHECKLIST.md`、`docs/BACKUP_DR_RUNBOOK.md`、`docs/PRINTER_NOTIFICATION_ARCHITECTURE.md`、`docs/OFFLINE_SYNC_AND_IDEMPOTENCY.md`、`docs/REALTIME_SYNC_SSE.md`
- 值得沿用的原則：
  - 列印工作持久化於資料庫，列印失敗不刪除工作、不阻斷訂單建立；訂單資料以資料庫為準，通知與列印為 best-effort。
  - LAN-first 模式下裝置角色（顧客手機／櫃台／廚房看板）與服務責任邊界的劃分方式，可作為未來離線／區網模式的設計起點。
  - OWASP ASVS 5.0 基線：LAN MVP 採 Level 1，認證、授權、session、存取控制、輸入驗證、紀錄與 API 安全選用 Level 2 控制項——與 StallOrder 現行安全設計方向一致，可作為檢查清單對照。

### 2. iCHEF 功能對應（ViteOrder PR #28）

- 來源：https://github.com/KenLeeYa/ViteOrder-Sysytem/pull/28
- 主要文件：`docs/ICHEF_FEATURE_MAPPING.md`（含需求矩陣、路由矩陣、API 矩陣、資料表對應與分期規劃）、`docs/VIETORDER_BACKOFFICE_REQUIREMENTS.md`、`docs/REPORTING_REQUIREMENTS.md`、`docs/PERMISSIONS_AND_AUDIT_REQUIREMENTS.md`
- 使用規則（原文即如此約束，沿用至今）：僅使用 iCHEF 公開功能描述與經清理的使用者提供資料；禁止使用 iCHEF 憑證、私人後台頁面或未授權擷取內容。
- 價值：競品功能盤點與後台需求清單，可作為 StallOrder 功能缺口分析的對照基線；引用時須依 StallOrder 現況重新驗證，不直接視為需求。

## 與 StallOrder 的關係

- StallOrder 已以雲端多租戶架構（Supabase／RLS／RBAC）承接 ViteOrder 的 QR 點餐、廚房看板、列印佇列與報表概念，LAN 單機模式不再維護。
- 若未來需要離線或區網運作模式，優先查閱上述 PR #24 的離線同步與冪等設計，再依 StallOrder 現行架構重新設計，不直接移植 ViteOrder 程式碼。
