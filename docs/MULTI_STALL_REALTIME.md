# 多攤位 Realtime 與營運警示

## 原則

Realtime 只用來通知「資料可能改變」，PostgreSQL 才是 source of truth。寫入流程必須先完成交易，再由 trigger 建立 `operational_events`；Client 收到事件後重新抓取授權 API，不直接把 event payload 當完整訂單。

## Event schema

`operational_events`：

```text
id, organization_id, stall_id, event_type,
entity_type, entity_id, payload, created_at
```

目前 event type：

```text
ORDER_CREATED
ORDER_CONFIRMED
ORDER_PREPARING
ORDER_READY
ORDER_COMPLETED
ORDER_CANCELLED
PAYMENT_RECORDED
STALL_OPENED
STALL_PAUSED
STALL_CLOSED
PRODUCT_SOLD_OUT_CHANGED
```

Trigger 來源為 `order_events`、`payments`、`stalls` 與 `stall_products`。Scope trigger 會由 stall 驗證 organization，避免偽造跨 tenant event。

## 訂閱範圍

- 店員/廚房 channel 名稱：`stall:<stallId>`，Postgres filter：`stall_id=eq.<authorized-id>`。
- Owner/Admin Dashboard channel 名稱：`organization:<organizationId>`，filter：`organization_id=eq.<authorized-id>`。
- Channel 名稱只是 client 組織方式；真正授權來自 Realtime JWT + RLS。
- Payment event 只有財務或結帳相關角色可讀；Kitchen 不會收到。

`operational_events` 與 `operational_alerts` 已加入 `supabase_realtime` publication。新增事件表時必須同步 publication、RLS 與 pgTAP。

## 備援策略

店員看板（PERF-20261229-01）

- 優先使用已授權的 SSE /api/stalls/:slug/orders/stream。店員與廚房共用串流生命週期，分別驗證 VIEW_ORDERS 及 VIEW_KDS，沿用各自的事件名稱與連線額度。每 15 秒送出心跳，50 秒後結束連線。取得額度期間若請求已取消，立即釋放額度。
- 有伺服器預載資料且支援 SSE 時，首次同步等候伺服器讀到事件基準並送出 ready。1 秒仍未收到就先讀訂單。遲到的 ready 仍會觸發補查，以涵蓋建立連線期間的變動。沒有預載或不支援 SSE 時立即讀取。
- SSE 失敗後嘗試 Supabase Realtime，尚未訂閱成功時每 5 秒輪詢。瀏覽器重新開啟 SSE 連線時仍保留備援，收到新基準後才切回 SSE。
- 頁面可見且在線時保留 30 秒定期同步。返回前景或恢復連線後立即同步。離開頁面時停止訂閱、清除計時器並忽略過期結果。

組織 Dashboard：

- Realtime event/alert 後安靜刷新。
- 每 45 秒輪詢備援。
- 提供手動重新整理與連線狀態。

每次 SSE/輪詢仍由 session、role 與 stall scope 驗證，不因曾成功訂閱就跳過授權。

## Operational alerts

`refresh_operational_alerts(organization_id)` 以 advisory transaction lock 防止同組織重複刷新。目前自動產生/解除：

- `ORDERING_PAUSED`
- `EXCESSIVE_PENDING_ORDERS`：10 筆以上 active orders
- `UNPAID_COMPLETED_ORDER`
- `HIGH_CANCELLATION_RATE`：24 小時至少 5 單且取消率 30% 以上

Schema 也保留 `PAYMENT_MISMATCH`、`STALL_OFFLINE`、`NO_RECENT_ACTIVITY` 供後續檢查工作使用。每個 stall + type 只能有一個 ACTIVE/ACKNOWLEDGED alert。

Dashboard 只替使用者有管理權的攤位刷新與確認警示。確認 alert 會寫 audit；條件消失時刷新函式改為 RESOLVED。

## 監控

- Realtime channel error/timed out/closed 比率。
- SSE reconnect、fallback 啟用時間與 API P95。
- event 建立到 UI authoritative refresh 的延遲。
- 同一事件重複 UI 更新不得造成訂單重複或狀態倒退。
- publication、RLS 變更與 Supabase Realtime 配額。

事件保留/分割需依實際量決定；Phase 1 不加入額外 queue 或組織 summary table。
