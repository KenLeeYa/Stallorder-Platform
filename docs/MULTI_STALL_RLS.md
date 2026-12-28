# 多攤位 RLS 與權限

## 安全模型

授權分三層，任一層都不能被 client role 或 URL 取代：

1. Supabase Auth/應用 session 識別 profile。
2. Next.js/Edge 驗證 RBAC、CSRF、rate limit 與物件 scope。
3. PostgreSQL RLS、foreign key、scope trigger 及交易條件保護資料。

`anon` 無業務表直接寫入權限。authenticated 的資料庫政策以 read 為主；所有應用寫入都經可信後端，避免前端繞過驗證與稽核。

## S1-01 後端角色與 BYPASSRLS（2026-12-25 評估）

`src/lib/prisma.ts` 使用 `DATABASE_URL`。原始碼無法證明連線後的有效角色。
歷史交付探針與複寫帳號各有用途，不能據此推斷目前應用程式的權限。
若執行角色具有 `BYPASSRLS` 或 superuser，即使資料表設定 FORCE RLS，
也不能依賴政策隔離租戶。一般表擁有者在未 FORCE 時也可能略過政策。

下列唯讀查核應在獲授權的隔離環境透過實際應用連線執行。比對連線池與工作程序，
只記錄角色屬性與表設定，勿輸出連線字串。這次未查詢遠端環境。

```sql
select session_user, current_user, rolsuper, rolbypassrls
from pg_roles where rolname = current_user;

select c.relname, pg_get_userbyid(c.relowner) as owner,
       c.relrowsecurity, c.relforcerowsecurity,
       row_security_active(c.oid) as active_for_current_user
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('orders', 'stall_memberships', 'organization_memberships',
                    'offline_permits', 'auth_sessions', 'rate_limit_buckets');
```

逐一核對六張表。若預期受 RLS 保護的連線回傳 active_for_current_user = false，
先釐清角色、表擁有權與政策啟用狀態。回傳 true 仍須測試政策是否正確隔離租戶。

授權測試應分別覆蓋以下邊界。

1. 在隔離資料庫跑 `supabase/tests/database/multi_stall_rls.test.sql`，分開驗證匿名、
   authenticated 與應用角色。缺表、缺角色證據或非預期繞過權限都應停止角色切換。
2. 以 A 組織成員提交 B 的 stall、membership、permit ID，驗證查詢不得回傳 B 的內容，
   寫入遭拒且 B 的資料保持不變。同一組織的未授權攤位也須測試。保留合法跨攤管理者的正向案例。
3. 審查 Prisma 與原生 SQL 的租戶條件、交易、SECURITY DEFINER 和固定 search_path。
   先在隔離環境演練最小權限角色的登入、下單、同步、背景工作與回復。
   未完成前保留現有角色、GRANT、RLS 政策和複寫設定。此次未執行角色遷移。

## Helper functions

| Function | 含義 |
| --- | --- |
| `current_profile_id()` | 由 `auth.uid()` 安全解析啟用 profile |
| `is_organization_member(org)` | 是否為有效組織成員 |
| `has_organization_role(org, roles[])` | 是否具指定有效組織角色 |
| `can_access_stall(stall)` | 平台 admin、全攤組織角色或有效 stall membership |
| `has_stall_role(stall, roles[])` | 是否具指定有效攤位角色 |
| `can_view_stall_financials(stall)` | owner/admin/finance 或 stall manager 的財務 read 判斷 |
| `has_organization_wide_staff_access(org)` | owner、全攤位 admin 或 platform admin 的組織人員管理範圍 |
| `can_manage_stall(stall)` | owner、全攤位 admin 或指定 stall manager 的管理範圍 |
| `can_view_orders(stall)` | owner、全攤位 admin、指定 manager/staff/kitchen 的訂單範圍；明確排除 Finance |

需要 `SECURITY DEFINER` 的 helper 固定 `search_path=''`、完整限定 schema，並撤銷 `public/anon` 不必要 execute。重建摘要與刷新警示只授權 service role。

## 角色矩陣

| 能力 | Owner | Org Admin | Finance | Stall Manager | Staff | Kitchen |
| --- | --- | --- | --- | --- | --- | --- |
| 全組織攤位 | 是 | 依 `all_stalls` | 是，只讀彙總報表 | 否 | 否 | 否 |
| 管理組織/訂閱 | 是 | 否 | 否 | 否 | 否 | 否 |
| 共用商品主檔 | 是 | 是 | 否 | 否 | 否 | 否 |
| 攤位商品/售罄 | 是 | 授權攤位 | 否 | 指派攤位 | 否 | 否 |
| 訂單更新/結帳 | 是 | 授權攤位 | 否 | 指派攤位 | 指派攤位 | 僅 PREPARING/READY |
| 組織財務報表 | 是 | 授權範圍 | 是 | 指派攤位 | 否 | 否 |
| 人員管理 | 組織與攤位 | 指派攤位 | 否 | 指派攤位 | 否 | 否 |

Kitchen 的訂單 policy 仍會排除未確認訂單，且 payment/summary policy 不包含 Kitchen。Finance 只有 `VIEW_REPORTS`，API mutation 在到達物件查詢前即回 403。

## Policy 範圍

- Organization table：有效組織 membership 或 platform admin。
- Stall table：`can_access_stall(id)`。
- Profile：本人或人員管理範圍內的安全欄位投影，不授予密碼/OAuth provider 欄位。
- Membership：本人、組織 owner，或具該攤位人員管理權限者。
- Catalog master：同組織且至少一個授權攤位；assignment 再檢查 stall。
- Orders/items/events：使用 `can_view_orders(stall)`；orders 另以 column grant 排除所有 capability hash 與裝置識別。
- Payments/summaries：`can_view_stall_financials`。
- Operational events：可存取 stall；付款事件再要求財務/結帳角色。
- Alerts：owner、全攤 admin 或指定 stall manager/staff；不開放 Finance/Kitchen。
- Subscription/invoice/usage：僅 owner 與 platform admin 的直接 read 範圍。
- Invitation：組織層只限 owner；攤位層限該攤位 `MANAGE_STAFF` 範圍。

## API 物件防護

- API 從 session profile 建立 authorized stall set，再比對 URL/body 中的 ID。
- 未授權 organization/stall/object 回 404，避免資源列舉；角色不允許的已知操作回 403。
- Client 傳入其他 `organization_id` 會被 strict Zod schema 拒絕或被伺服器覆寫。
- Batch action 先驗證所有 stall ID、明確確認字串與操作者權限，並回傳結果摘要。
- 最後一名有效 owner 以 transaction lock 保護，不能被停用或降級。

## 驗證

```powershell
npm run db:reset
npm run db:test
npx supabase db lint --local
npm run test:e2e
```

pgTAP 覆蓋 owner 自有/跨組織、admin、finance read-only、staff 多攤/未指派、Kitchen 財務拒絕、client stall ID 竄改、跨組織 order 及跨攤 update。Playwright 另以真實 session/API 驗證 Finance、Kitchen 與跨組織 URL 拒絕。

新增任何 public table 時，migration 必須同時完成：

1. `ENABLE` 與 `FORCE ROW LEVEL SECURITY`。
2. revoke 預設權限並只授必要 grant。
3. policy、scope constraint/trigger 與索引。
4. 跨 tenant、跨 stall、read/write 正反向 pgTAP。
5. 更新全表 RLS inventory 測試預期數量。
