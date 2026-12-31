# 離線 POS 架構

## 階段狀態

- 實作階段：P5 Offline operations
- 預設狀態：關閉
- 寫入模式：`SINGLE_DEVICE_ONLY`
- 每攤位離線寫入裝置：最多一台 `OFFLINE_LEADER`
- P5 已支援：離線建單、本機 KDS 狀態、現金／人工付款、現金事件、列印佇列、
  自動／手動同步、回條與衝突處理

離線寫入仍須先在線完成裝置登錄、管理者核准、短效 Permit 與不可變菜單
快照。供應商授權付款、退款、跨攤位操作與訂閱異動保持 network-only。

## 拓樸

```text
攤位管理者
-> /merchant/stalls/:stallId/offline
-> 核准裝置並指定唯一 Offline Leader

店員裝置（在線且已登入）
-> POST /api/stalls/:stallSlug/offline/devices
-> POST /api/stalls/:stallSlug/offline/bootstrap
-> 瀏覽器儲存能力檢查
-> 裝置綁定 Permit + 菜單快照
-> IndexedDB 原子寫入
```

其他已核准裝置為 `OFFLINE_READ_ONLY`。P5 不實作裝置間共識、WebRTC 或
本地多主寫入。

## 啟用閘門

同時符合以下條件才會發行 Permit：

1. `OFFLINE_POS_ENABLED` 已針對目標範圍開啟。
2. `OFFLINE_SINGLE_DEVICE_ONLY` 維持開啟。
3. 使用者具備攤位 `CREATE_ORDERS` 權限。
4. 裝置為 `ACTIVE`、`offline_enabled=true` 且角色為 `OFFLINE_LEADER`。
5. 攤位政策為 `SINGLE_DEVICE_ONLY`，並指向相同裝置。
6. Primary 為目前可寫入後端。
7. 瀏覽器儲存能力不是 `INSUFFICIENT` 或 `UNAVAILABLE`。
8. `OFFLINE_PERMIT_SIGNING_SECRET` 已設定為獨立高強度密鑰。
9. 不可變公開菜單快照已發布至物件儲存。

`OFFLINE_MANUAL_PAYMENT_ENABLED` 預設關閉。即使開啟，也只允許
現金或人工付款；LINE Pay、街口支付與信用卡授權永遠不能離線進行。

## Service Worker

Cache-first：

- 版本化 JS/CSS
- 圖示
- `/offline`
- 非敏感應用程式殼層

Stale-while-revalidate：

- 商品圖片
- 公開菜單 API
- 版本化公開離線菜單快照

Network-only：

- 登入、Session、CSRF
- 訂單與付款寫入
- 帳務、稽核與顧客資料
- 取餐碼

Service Worker 不快取已驗證 HTML。偵測到待同步訂單或佇列時，不會強制
接管新版 Worker，也不會刪除舊快取；使用者必須先完成同步或通過相容性
遷移。

## APP 階段 1：PWA 與 D6A 顧客入口

2026-12-19 本機候選，尚未部署。

- `src/app/manifest.ts` 維持既有品牌、`/launch` 起點、standalone 顯示、
  business/food 類別及實際存在的 192／512 maskable PNG。`src/app/manifest.test.ts`
  固定欄位與 public 檔案存在性，不虛構 icon 路徑。
- 既有 `pwa-update-controller` 負責註冊與安全更新；`public/sw.js` 不快取登入、
  Session、付款、商家報表等敏感 API，登入 HTML 離線時只回既有 `/offline` shell。
  `src/lib/pwa-service-worker-cache.test.ts` 以 fetch 事件驗證此邊界。
- 未登入 `/launch` 顯示顧客 QR 說明、店碼輸入、最近店家及商家／店員登入連結。
  店碼只導向既有 `/store/[identifier]`，不新增店家查詢 API，也不建立顧客登入或
  顧客 session。已登入的平台管理員、商家設定與角色工作區導向維持原判斷。
- 安裝提示沿用既有 `beforeinstallprompt` 擷取。顧客入口提供安裝／關閉動作，
  關閉或原生提示拒絕後以 `stallorder:pwa:install-dismissed-until:v1` 冷卻七天；
  iOS／iPadOS 無該事件時改顯示 Safari「分享 → 加入主畫面」說明。
- 最近店家使用 `stallorder:customer:recent-stores:v1`，只保存最多三個正規化公開
  店碼，不保存姓名、電話、訂單或店家聯絡資料。有效公開店面導覽出現後才記錄，
  無效店碼的 404 不進入最近清單。

### 實機驗收待辦

- stage-0 Android 平板：Chrome 安裝、主畫面起點、更新提示、離線 fallback。
- stage-0 鎖屏：通知、喚醒與回復流程；目前沒有本項實機證據。
- stage-0 藍牙／列印傳輸：裝置、OS 與 vendor transport 個別驗證；不得由 PWA
  安裝成功推定藍牙列印可用。
- iOS Safari 手動加入主畫面與 Android 實際拒絕後的七天冷卻仍需實機確認。

## 菜單快照

授權裝置取得的完整店員快照直接寫入 IndexedDB。公開 CDN 版本另行過濾：

- 僅包含啟用的分類、群組、商品、註記群組與註記選項
- 可保留售罄狀態，以避免顯示錯誤可售資訊
- 不包含顧客、Session、Permit、付款憑證、供應商密鑰或稽核資料
- 路徑包含 organization、stall、版本與內容 SHA-256
- 回應使用一年 `immutable` 快取

公開快照由 Primary Storage 儲存，並透過既有 manifest/outbox 複寫至 DR。
讀取路由會依 active backend 順序嘗試 Primary 與 DR。

## 漸進啟用

1. 保持全域預設關閉。
2. 只在隔離 Staging 的單一測試攤位開啟。
3. 登錄一台測試裝置並由管理者指定為 Leader。
4. 驗證 Permit、公開快照、IndexedDB、更新閘門與離線訂單 E2E。
5. 核對現金、人工付款、列印與衝突回條後，再逐攤位開放。

## 回復

先關閉攤位的離線政策，再關閉 `OFFLINE_POS_ENABLED`。政策停用會撤銷目前
有效 Permit、移除 Leader 角色並保留裝置與稽核歷史。不要清除瀏覽器
IndexedDB，因為 P5 後可能包含尚未同步資料。

## APP-D4A 離線佇列與店員 Web Push 骨架

2026-12-19 Draft #479；2026-12-28 依 KY 授權於本機同步 main 後補強。本項只補既有 P5 與店員推播的骨架缺口、測試與操作文件；
沒有新增第二套離線或推播系統，也沒有啟用正式環境、寫入 VAPID key、修改
`vercel.json`、部署或套用 migration。

### 預設關閉與既有邊界

- `OFFLINE_POS_ENABLED` 在 `src/server/resilience/feature-flag-service.ts`
  的 catalog default 為 `false`；沒有有效 override 時維持關閉。
- `WEB_PUSH_ENABLED` 未設為字串 `true`，或 VAPID／加密設定缺漏或不匹配時，
  `pushConfig()` 回傳 `null`。訂閱狀態 API 回報 `configured: false`，背景工作
  回傳 `configured: false`，店員畫面顯示未設定，不向使用者流程拋出例外。
- 離線寫入仍只允許單一攤位的一台 `OFFLINE_LEADER`，以及現金／人工付款。
  供應商授權付款、退款、跨攤位操作維持 network-only；離線不接收新網路訂單。
- 通用 `FutureWebPushProvider` 的 `WEB_PUSH_PROVIDER_NOT_ENABLED` 保持原狀；
  它不是既有店員 Web Push 的替代實作，也不在本項啟用。

### 本項補強

- 既有 `OfflineSyncRecord`、`OfflineSyncReceipt`、`OfflineSyncConflictType`、
  IndexedDB `sync_queue` 唯一 `idempotency_key` 與批次同步不變。
  `createOfflineSyncQueueEntry()` 統一訂單與現金事件的初始 enqueue 欄位。
- 每筆佇列最多自動嘗試 8 次；進入 `PROCESSING` 時先在同一 IndexedDB transaction
  持久化嘗試次數，失敗不再次計數。訂單與現金事件均以實際已取得的嘗試次數進行
  既有指數退避與 jitter（2 秒基準、5 分鐘上限）。只上傳成功取得處理租約的資料；
  遲到的失敗回覆不得覆蓋新租約或已套用的回條。
- 達到 `OFFLINE_MAX_SYNC_ATTEMPTS` 後不再 dequeue 上傳；失敗或處理租約到期
  的資料仍保留原有 idempotency key，包含未取得回條而結果未知的記錄。即使其他
  待同步資料成功，也顯示 `OFFLINE_SYNC_RETRY_LIMIT` 及待核對筆數，僅剩達上限的
  記錄時停用「立即同步」。管理者須核對原始回條／訂單，勿重複建單、
  重設次數或清除 IndexedDB；不在本項新增自動補送或人工覆寫功能。
- `StaffPushPayload` 固定既有新訂單通知契約。`staff-push-client.ts` 抽出既有
  Notification 權限、舊訂閱解除、新訂閱建立、失敗回滾與解除流程，店員 UI
  仍呼叫同一組授權 API 與 Service Worker。先驗證 VAPID 公開金鑰為有效的
  P-256 公開點，再解除既有訂閱；伺服器拒絕新訂閱時盡力回滾瀏覽器訂閱，
  但不以回滾錯誤掩蓋原始 enrollment 錯誤。
- `e2e/offline-pwa-foundation.spec.ts` 新增預設關閉案例，驗證既有店員登入、
  看板、線上 availability 與推播降級畫面不受影響。

### 隔離啟用步驟

1. 先在隔離 Staging 選一台測試裝置與一個測試攤位，不從全域或正式攤位開始。
2. 離線 POS 只開啟該攤位的 `OFFLINE_POS_ENABLED`，保留
   `OFFLINE_SINGLE_DEVICE_ONLY`，由管理者指定唯一 Leader；完成 Permit、
   不可變菜單快照與 IndexedDB 檢查後，才測試現金、人工付款、列印、同步回條、
   idempotent replay、衝突與重試上限。
3. 店員推播先在隔離環境由 KY 配置有效的 VAPID key pair、聯絡 subject 與獨立
   加密 key；本項文件與測試不保存這些值。確認 `WEB_PUSH_ENABLED` 仍未開啟時
   降級正常，再於測試環境開啟並重新連結單一測試裝置。
4. 推播標準流程須驗證訂閱建立、解除、session／角色撤銷、404／410 失效清理、
   顯示回條與點擊回既有店員看板。假 endpoint 不得送到外部 provider。

### 正式啟用前置與回復

- 正式推播仍待 KY 決策：VAPID 與加密設定的保管、實際 cron worker／單一寫入者、
  `CRON_SECRET`、逐攤位 canary，以及 Android／iPadOS 實機鎖屏顯示、聲音、點擊、
  撤權及恢復送達證據。`vercel.json` 雖已有 `/api/cron/staff-push` 排程設定，
  不代表正式背景服務已啟用；本項沒有修改該設定。
- 離線回復依既有順序關閉攤位政策與 `OFFLINE_POS_ENABLED`，保留未同步
  IndexedDB 與稽核資料。推播回復關閉 `WEB_PUSH_ENABLED` 即停止背景發送；
  既有訂閱解除與失效清理沿用原 API，不刪除稽核或未核對的交付紀錄。

## APP 階段 2：Capacitor Android 預先骨架（未啟用）

2026-12-19 建立候選，2026-12-28 以 #480 合併至 main 並隨後續發布上正式環境；
目前僅為 scaffold，未啟用。已新增 Capacitor config、ignore、文件與契約測試；
`package.json` scripts 仍待 runner／KY 套用。未安裝 Capacitor 套件、未產生
`android/`、未啟用 FCM／Star SDK／原生登入，既有 PWA 與網頁行為不變。

- 路線、Next.js SSR 遠端載入限制、WebView 登入與 Play 前置見
  [Capacitor Android 預先骨架](CAPACITOR_ANDROID_SCAFFOLD.md)。
- stage-0 實機閘門未通過、且 KY 未明確核准前，不得把本骨架升級成原生功能或
  可上架 App。
- 現行 `MOB-001` 仍以 Expo/React Native 作為原生行動端規則；Capacitor 路線尚未
  取代該規則，需另行確認。
