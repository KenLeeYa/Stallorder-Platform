# Capacitor Android 預先骨架（未啟用）

## 狀態與範圍

2026-12-19 本機候選。這只是條件式 Capacitor 店家版的預先骨架，沒有產生可上架
App，也沒有啟用任何原生功能。

- 本工作樹尚未安裝 `@capacitor/core`、`@capacitor/android`、`@capacitor/cli`；
  尚未執行 `cap add android`，沒有 `android/` 專案。
- `capacitor.config.ts`、`.gitignore`、本文件與契約測試已加入；`package.json` 的
  `cap:*` scripts 因執行沙箱拒寫該檔而尚未套用，需由 runner／KY 補上（見下節）。
- 不接 FCM、不接 Star 原生 SDK、不接原生 LINE／Google 登入、不改既有 PWA 或網頁
  行為，也不新增權限、簽章、Play Console 設定或遠端寫入。
- 背景決策為 D1A PWA 先行；只有 stage-0 實機驗證閘門通過，且 KY 明確核准後，
  才條件式啟動 Capacitor 店家版。
- 現行 `MOB-001` 仍寫明原生行動端採 Expo/React Native、不是 WebView 替代方案。
  本 scaffold 不自動取代該規則；若 KY 決定改採 Capacitor，必須另案更新需求、
  QA 與發布文件。

## PWA、TWA 與 Capacitor 的關係

- **PWA 是現行主線。** Chrome／Safari 安裝、Service Worker、離線資料與 Web Push
  都由既有 PWA 路徑負責。stage-0 先驗證 PWA 在目標裝置的實際行為。
- **TWA（Trusted Web Activity）** 可作為純 PWA 上 Play 的輕量包裝：由 Chrome
  引擎開啟已驗證的 HTTPS 來源，通常可沿用 Chrome 的登入狀態，沒有 WebView 原生
  bridge。它仍受 Play 政策、Digital Asset Links 與網站可用性影響；本項不建立 TWA。
- **Capacitor** 使用 Android WebView 加原生 bridge，只有在後續需要原生 FCM、
  Star 藍牙 SDK、SecureStore 或原生 App Links 時才有明顯價值。代價是 WebView
  登入、Play 審核、CSP／Cookie、安全更新與雙平台維護風險。本項只放骨架，不宣稱
  Capacitor 已取代 PWA、TWA 或 Expo/React Native。

## Next.js SSR、遠端載入與 Play 風險

本專案是 Next.js SSR，沒有靜態匯出，`public/` 也不是可獨立啟動的 App 入口
（沒有 `index.html`）。`capacitor.config.ts` 的 `webDir: "public"` 只為避免
Capacitor CLI 在未來驗證時找不到目錄，**不是**可用的 Web shell。

真正要跑 Android WebView 前，必須先由 KY 決定下列其中一種方式：

1. **遠端載入模式**：使用 `server.url` 載入已核准的 HTTPS 來源。`server.url`
   不得硬編碼正式環境，也不得提交到 tracked config；只能在 KY 核准後，以
   環境變數或未追蹤的環境專用設定注入，且維持 HTTPS、`cleartext: false`、
   不關閉憑證驗證、不任意放寬 `allowNavigation`。
2. **獨立靜態匯出／原生入口**：另外設計可靜態匯出的 shell；不能把目前 SSR
   路由直接當成 `webDir` 內容。

遠端載入模式的額外風險：

- Google Play 的 Minimum Functionality／WebView spam 政策可能拒絕只包網站的
  App。需要原生價值、可靠離線／錯誤／深連結體驗，並依當下 Play 政策送審。
- Android WebView 的 Cookie、第三方 Cookie 限制與 OAuth user-agent 規則，可能
  讓既有網頁登入流程失敗。Google 帳號登入通常不允許嵌入 WebView；LINE 登入也
  可能要求系統瀏覽器、LIFF 或原生 SDK。未來須改用 Custom Tabs／App Links 或
  原生 SDK，不得複製瀏覽器 Cookie 作為行動端安全模型（見 `MOB-003`）。
- WebView 內的 Web Push 與背景通知不可假定等於 Chrome PWA；FCM 是後續獨立階段，
  不是本 scaffold 的一部分。
- 若 App 內銷售數位內容或訂閱，可能觸發 Google Play Billing 要求；B2B／企業
  例外也須先確認資格，不得繞過 Billing。封閉測試的 14 天門檻與帳號類型有關。

## 封閉分發與 Play 前置

- 先在 internal／closed testing 或 Managed Google Play private app 做店家封閉
  測試，不把未驗證版本公開上架；測試 build 不得連正式環境或帶入客戶資料。
- Google Play 新個人開發者帳號通常需找足規定測試者並連續進行 **14 天**封閉測試，
  才能申請正式發布；實際測試者數、帳號驗證與規則以 Play Console 當下顯示為準。
  若採組織帳號，仍可能有驗證與審核要求，不能先假設較快。
- 上架前才處理簽章金鑰、Play Console 資料安全表單、隱私權政策、圖示／截圖與
  Billing 設定；本項不產生金鑰、不登入 Play、不建立任何遠端設定。

## 後續原生階段（目前全部未做）

- **FCM**：未來才評估原生推播 token 生命週期、同意、裝置／Session／攤位綁定、
  撤權與伺服器簽章；不得與現有 Web Push 設定混用或覆蓋既有鎖屏安全規則。
- **Star 藍牙 SDK**：目前 iPad 走 Star WebPRNT Browser／CloudPRNT／系統列印。
  Android 原生 Star SDK 是後續階段，需 vendor 授權、Android 權限、配對／傳輸／
  列印狀態／斷線與實體出紙驗收；PWA 安裝成功不能證明藍牙列印可用。
- **原生登入**：LINE／Google 原生登入、SecureStore 憑證輪替與撤權尚未設計；
  必須維持伺服器授權，不得把瀏覽器 Cookie 當成原生安全邊界。
- **原生離線同步**：WebView IndexedDB 與 Service Worker 行為不同，不能把既有
  PWA 離線驗收直接當成 Capacitor 的離線證明。

## Scaffold 檔案與套件前置

本項新增或修改：

- `capacitor.config.ts`：placeholder `appId`、`appName`、placeholder `webDir`、
  `androidScheme: "https"`、`cleartext: false`；沒有 `server.url`。
- `package.json`：待補 `cap:add:android`、`cap:sync`、`cap:open:android` scripts；
  目標內容如下（本工作樹目前尚未寫入）：

```json
"cap:add:android": "cap add android",
"cap:sync": "cap sync android",
"cap:open:android": "cap open android",
```

- `.gitignore`：忽略 `/android/`、`/ios/` 與本機簽章檔，預設不提交完整原生專案。
- `src/lib/capacitor-scaffold.test.ts`：驗證 config 關鍵欄位、scripts、ignore 與文件。
- 本文件與 `docs/OFFLINE_POS_ARCHITECTURE.md` 交叉連結。

本工作樹的 Capacitor 套件**尚未安裝**，且 `package.json` scripts 尚未套用，因此
目前不能直接執行；不可假裝已安裝或已存在 scripts。後續獲 KY 核准後，依 repo 的
npm 慣例（`packageManager` 為 `npm@11.16.0`）安裝並釘選版本、更新 lockfile，並先
補上上述 scripts：

```powershell
npm install @capacitor/core @capacitor/android
npm install --save-dev @capacitor/cli
npm run cap:add:android
npm run cap:sync
npm run cap:open:android
```

`capacitor.config.ts` 刻意不 import `@capacitor/cli` 型別，讓現有 lint、typecheck
與測試在套件未安裝時仍可通過；套件安裝後可再評估是否補上型別。若 runner 以
pnpm 預先安裝，必須先統一 package manager 與 lockfile，不能混用兩套鎖檔。
`npm run cap:add:android` 會產生 `android/`，本 scaffold 預設不建立、不提交；
是否保留生成專案由 KY 另案決定。

## 啟用步驟（須先取得授權）

1. 先確認 stage-0 實機閘門已有通過證據，且 KY 核准 appId、Play 帳號類型、
   遠端載入或靜態匯出方案及原生功能範圍。
2. 安裝並釘選 Capacitor 套件，檢查相依授權／安全與 lockfile；不要自動升級。
3. 把 `com.example.stallorder.placeholder` 換成 KY 確認的正式 application ID。
   上架後通常不能任意更改 ID，必須在第一個 Play 版本前定案。
4. 若要遠端載入，使用環境專用、未追蹤設定提供核准的 HTTPS `server.url`；
   不可把正式 URL 寫進 tracked config，`cleartext` 保持關閉。
5. 執行 `npm run cap:add:android`、`npm run cap:sync`、`npm run cap:open:android`，
   在 Android Studio／實機驗證 WebView 入口、登入、離線、更新與 Play 審核風險。
6. FCM、Star SDK、原生登入、Billing 各自再走獨立階段與驗收，不得夾帶進 scaffold。

## 移除步驟

1. 移除 `capacitor.config.ts`、`src/lib/capacitor-scaffold.test.ts`、本文件與
   `package.json` 的三個 `cap:*` scripts；視需要移除 `.gitignore` 的 Capacitor 區塊。
2. 若曾本機執行 `cap add android`，`android/` 已被忽略；由 KY 確認後再刪除本機
   生成目錄，不動任何伺服器、資料庫或既有 PWA。
3. 若曾安裝套件，移除依賴並重新產生 lockfile；再跑 lint、typecheck 與 targeted
   tests。此 scaffold 沒有 migration、遠端設定或正式環境狀態需要回復。
4. 若專案已進入正式 Play 發布，需另訂下架／停更流程；本文件不授權任何 Play 操作。

## stage-0 實機閘門

**stage-0 實機閘門未通過前，不得投入原生 FCM、Star SDK、原生登入或其他可上架
功能。** 既有驗收項目各自需要獨立證據：

- Android 平板 Chrome：PWA 安裝、主畫面起點、更新提示與離線 fallback。
- 鎖屏：通知送達、喚醒、回復、點擊、撤權與重試流程。
- 藍牙／列印：依裝置、OS、vendor transport 與 Star 印表機個別驗證；PWA 安裝
  或 SDK 載入不證明實體出紙。
- iOS Safari 手動加入主畫面，以及 Android 拒絕安裝後的冷卻行為。

任一項缺少證據時，本 Capacitor 路線維持 scaffold-only，不得對外宣稱 App 已可用。

## 待 KY 決策

- `appId`：placeholder `com.example.stallorder.placeholder` 不是正式 ID；上架前必須確認。
- Play 帳號類型：個人或組織，會影響 14 天封閉測試、驗證與發布時程。
- 路線：Capacitor、TWA 或維持 `MOB-001` 的 Expo/React Native；若要採用 Capacitor，
  需明確更新既有需求與 QA 規則。
- WebView shell：核准的遠端載入 HTTPS 來源，或另做靜態匯出／原生入口。
- stage-0 閘門證據由誰驗收、何時通過，以及是否允許進入原生功能階段。
