# 效能預算

## P75 目標

| 指標 | 預算 |
| --- | ---: |
| Homepage TTFB | <= 300 ms |
| Login page TTFB | <= 500 ms |
| QR menu useful content | <= 1.5 s |
| LCP | <= 2.5 s |
| Order session creation | <= 800 ms |
| Order submission | <= 1.5 s |
| Staff／Kitchen order list | <= 1 s |
| Merchant dashboard | <= 1.5 s |
| Health check | <= 300 ms |

`scripts/measure-response-time.mjs` 會對可量測項目產生 warning，但不因不穩定的 Internet latency 直接使 CI 失敗。第一筆帶 `Cache-Control: no-cache` 的要求是 cold-like，不宣稱一定觸發真正 Function cold start。

受 Deployment Protection 保護的 Preview 只可透過執行環境提供短效 share URL 或 bypass secret；量測器不會把 URL、token、Cookie、密碼或 secret 寫入 JSON、Markdown 或 console，且這些值不得加入 Git 或 CI artifact。

## 可重現門檻

CI 可穩定阻擋：

- `npm run build` 失敗，或 `/`、`/login` 意外失去 Static rendering。
- cache tag、URL redaction、timing、圖片 URL 與圖片處理測試失敗。
- 公開 GET 的 cache header 或私有 route bypass 測試失敗。
- database test 的 RLS、cross-tenant、cross-stall 或 cron ownership 驗證失敗。
- 取得穩定 build artifact 歷史後，公開 QR 首屏 bundle 超過已核准上限。

## 告警分級

- Warning：P75 超過預算一次，或 P95 超過預算 1.5 倍。
- High：連續 15 分鐘超標，或 5xx 超過 1%。
- Critical：health 連續三次失敗、order submit P95 超過 3 秒，或安全驗證／audit 寫入失敗。

調整預算時必須保留前一版量測與原因，不得以放寬門檻掩蓋 regression。

## 2026-12-16 商戶互動效能候選版

- 後台功能選單跟隨 Next.js 連結的 pending 狀態標示目標。商品頁在取得資料前顯示載入狀態。點擊商品編輯或完整管理時，同時下載編輯元件與重新取得授權資料。不可跨組織重用編輯資料。
- 同一分頁的供應狀態共用 30 秒計時器。隱藏時停止，返回前景後立即依目前時間更新。最後一個訂閱者離開後清除。
- 報表總覽先驗證工作區、攤位與功能權限，再並行取得每日、時段和取消統計。每日資料就緒即可呈現總計與趨勢。時段和取消資料稍後一起呈現。分組使用 UTC 營業日及週一週起日，不改幣別或統計公式。
- 分開記錄點擊到第一次回饋、資料可操作時間、伺服器授權耗時和完整報表時間。以相同權限、日期、攤位與設備比較。群組運算的本機耗時不可代替整頁載入時間。
- 出單驗證依 [整合列印中心](INTEGRATED_PRINT_CENTER.md) 的連續出單案例執行。
