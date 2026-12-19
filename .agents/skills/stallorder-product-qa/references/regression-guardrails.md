# StallOrder 共用契約與回歸護欄

本文件整理跨工作任務反覆出現的錯誤。它不是完成狀態清單；每次修改仍須依目前 revision、資料與環境重新驗證。

## 使用方式

1. 先找出此次修改落在哪一個「變更觸發器」。
2. 把該列所有相依面加入 acceptance cases；不能驗證者標示 `not evaluated`，不可默認沒有影響。
3. 先新增會失敗的聚焦契約／回歸測試，再做最小修正。
4. 共用元件要驗證所有消費端，不可只測提出問題的那一頁。
5. 新的穩定要求須同步更新 `product-requirements.md`、`qa-matrix.md` 和必要的衝突決議。

## 不可再次違反的最新決議

| 主題 | 最新契約 | 常見錯誤 |
|---|---|---|
| 跨攤位報表 | 有報表權限時，單攤與多攤組織都要看到「跨攤位報表」入口；單攤只隱藏頁內真正需要多攤的比較／批次功能。 | 用 `singleStallMode` 把整個入口一起隱藏。 |
| 商家登入預設頁 | 已完成開店設定後進多攤位營運總覽；開店設定留在攤位管理。 | 只修前端按鈕，登入 redirect 邏輯仍回 onboarding。 |
| 滿版登入場景 | 商家與員工的真實登入控制項位於圖片平板顯示區；小螢幕、多登入方式與文字放大時可在顯示區捲動。 | 將控制項烘焙成圖片、裁切到無法操作，或為版面改動放寬登入 policy／next／session 檢查。 |
| KDS 關閉 | 顧客公開外帶／外送單經店員確認後，仍有明確「完成訂單」動作；完成才是可取餐並通知顧客。 | 把「確認」當成「完成」，或因 KDS 關閉而沒有 terminal action。 |
| 列印 | 57mm 正式票只印重要資訊；`[A1]`…`[A4]` 是修改對照標記，不得列印。 | 把設計註記或過大行距帶到正式票。 |
| 分頁 | 所有大型清單預設每頁 5 筆；登入裝置固定 5 筆且不提供筆數選擇。 | 沿用早期 10 筆預設或一次載入全部資料。 |
| 攤位設定 | 取消重複「詳細資料」折疊；短設定直接顯示，長流程改群組、子頁或可捲動 modal。 | 每個小區塊都包一層 accordion。 |
| 註記管理 | 手機主頁保留「單一註記」「註記群組」兩個大入口；平板／電腦直接顯示左群組、右選項，入口改為精簡按鈕。搜尋與新增跟隨目前看板，編輯開啟置中視窗。 | 保留重複頂部工具列／頁籤，或把單一註記攤成長清單。 |
| 設定回饋 | 攤位設定與攤位商品設定的儲存成功／全域失敗使用共用置中回饋視窗；欄位錯誤留在欄位旁，關閉後聚焦錯誤欄位。 | 把訊息放在頁尾看不到，或把每個欄位提示都改成 modal。 |
| 公開語系 | 只列攤位啟用語系（固定含繁中），系統 UI 完整語系化；商家目錄缺譯／空白時逐欄回退來源，不因缺譯隱藏整個已啟用語系；有效翻譯仍優先；店休公告等其他動態欄位沿用既有翻譯規格。 | 把已啟用語系因缺譯藏掉、顯示未啟用語系、空白商家品名／註記或把現有有效譯名覆蓋為來源字。 |
| 店員商品導覽 | 依已設定順序只顯示商品群組導覽，不重複同名分類與群組。 | Staff 用不同 mapping，再顯示兩層重複項目。 |
| iPad 列印 | 先依瀏覽器、傳輸與印表機能力判定；配對藍牙或插上 Lightning 不等於 Safari 可直接列印。 | 未做實機／vendor transport 證據就宣稱支援。 |
| 外帶售完修改 | 只允許未付款且未進入製作／列印鎖定的公開外帶單；必填原因與顧客訊息，server 重算金額、留稽核並即時通知顧客。 | 只改前端明細、沿用舊總額，或已出單後仍可任意改品項。 |
| 顧客已到店 | 等待顧客回覆改時間時，可用「顧客已到店」銜接原結帳；KDS 開啟須已完成製作，且仍要取餐碼與付款驗證。 | 把到店當成跳過 KDS、取餐碼或付款的捷徑。 |
| 外帶提前時間 | 公開外帶最少提前 5 分鐘，DB、API、設定表單與既有資料正規化一致。 | 只改輸入框最小值，server 或舊資料仍接受小於 5 分鐘。 |
| 外送說明 | 商家可設 500 字內純文字；只在外送進入時顯示置中、可關閉且依語系呈現的提醒。 | 在 Menu／外帶也彈出、允許 HTML，或空白內容仍遮住點餐。 |
| 售完商品呈現 | 公開 Menu、QR、外帶與外送仍顯示已發佈且啟用的售完商品；圖片反灰、顯示當前語系的售完標示、顧客操作停用，server 仍拒絕舊購物車送單；Staff 現場點餐仍可使用。 | 直接把售完品過濾掉，或只做反灰卻仍能從顧客端加入購物車。 |
| 結帳前加點推薦 | 攤位模組與個別商品推薦預設皆關閉；模組開啟且有合格候選品時才在結帳前顯示一次，排除已在購物車、售完、停用或跨攤商品。 | 在模組頁重複做商品選擇器、預設開啟、推薦不可供應商品，或略過正常客製與 server 驗證。 |
| 歷史 DR Vercel SSO | Create 不帶 `ssoProtection` 且 project 尚未連 Git／domain；驗證精確 ID 後 PATCH `all` 並 read-back，成功後才可 link/deploy/domain/DNS。 | Create 直接帶 SSO、先綁資源再補保護，或失敗時降級成 `all_except_custom_domains`。 |
| 歷史 DR Vercel domain | 先以 DNS-only 建立 Plan 綁定的 CNAME 並核對精確身分；等 Vercel `misconfigured=false` 後，才把同一 record ID PATCH 為 proxied 並再核對身分與狀態。Rollback 可接受該筆紀錄暫時為 DNS-only 或 proxied，但 ID／name／type／content 必須全部吻合。 | 一開始就開 proxy、另建或改用第二筆紀錄、只靠名稱找紀錄，或 rollback 因過渡中的 proxy 狀態而拒絕合法的精確紀錄。 |
| 歷史 DR Storage tombstone | Snapshot 與獨立 Storage 檢查共用正規 mirror proof；已從 active inventory 移除的項目只有在 `DELETED`、有 `deleted_at`、Primary/DR checksum 皆為 null 時才算完成刪除。 | 用 `replication_status <> 'MIRRORED'` 直接計數，將合法 tombstone 誤判；或反向忽略所有 `DELETED`，讓不完整刪除通過。 |

## 變更觸發器與相依面

### 導覽、角色或模式顯示

一旦修改 header、navigation、role、mode、stall count 或 feature flag：

- 檢查 Merchant、Staff、Kitchen、Platform Admin 的 server authorization 與 UI visibility 是否一致。
- 檢查單攤／多攤、模組開／關、純角色／Merchant 代入角色、直接 URL、返回來源。
- Desktop 與 mobile 若共用 renderer，測試要覆蓋兩個輸出；若不同 renderer，兩邊都要有契約測試。
- 隱藏入口只能改善可用性，不能當成權限控制；server route 必須獨立拒絕未授權者。
- 320、390、768、1440 寬度都要確認：一列、可水平捲動、圖示等大、邊框完整、最後一個動作仍可觸及。

### 訂單狀態或動作

顧客／店員時間協調的 QA 需包含真實閒置、多分頁、慢回應、斷線、過期、回應遺失及同時取消。短時間的一次接受／拒絕不能證明輪詢配額與版本競爭正確。執行 `QA-QR-15`、`QA-QR-16`，參考 `docs/CUSTOMER_ORDER_FUNCTIONAL_QA_20260907.md`。背景同步保留行內狀態；成功回覆與提示綁定版本；提交時的 server 狀態判斷優先於畫面按鈕。

任何 order status、確認、開始製作、包裝、完成、取消、付款更正或修改訂單變更，都要畫出並驗證：

```text
Customer/Menu/QR
  -> order API/state machine
  -> Staff board
  -> KDS (enabled/disabled)
  -> print job (enabled/disabled/failure/retry)
  -> ready sound + pickup-code overlay
  -> payment/cash drawer
  -> reports/cash handoff/product analysis
  -> audit/notification/reconciliation
```

- 四組 KDS/列印開關都必須有可到達的 terminal path，不能留下隱藏 active job。
- 顧客追蹤須自動同步；SSE／stream 只有一個 owner，並有 bounded polling fallback、stale 狀態與重試。
- 修改原訂單使用 version/lock/idempotency，失敗保留原單；不可用 timeout retry 建出第二張單。
- 修改草稿以 tracking token／訂單為範圍，回到原 QR、外帶或外送 Menu；外帶／外送須恢復並保留原姓名與電話。選定時間以解析後的同一時刻比較，不得用不同序列化格式的原始字串誤判變更。
- 裝置雜湊在 application／Edge 路徑不一致時，不得直接用 tracking hash 當授權。必須由 canonical Edge 以原 tracking token、device token、origin、IP/protocol、operation ID 驗證成功後，才可在同 tenant/stall 範圍找回訂單；驗證逾時或不可用一律 fail closed。
- 建單回應遺失只能以完全相同 payload 與 operation/idempotency ID 重試；已提交成功的 replay 要進入追蹤頁，不能顯示假失敗，也不能建立第二張訂單。
- 未完成追蹤單可在離頁／重掃後恢復；完成、取消、拒絕等 terminal 狀態要清除 active-order reference。外帶常客記憶只保存有界限的姓名與電話，不把購物車、備註或地址混入。
- 顧客修改訂單、追蹤或取消遇到 transport/timeout 時只顯示語系化說明與可操作的重試，不可顯示 `signal timed out`、`Failed to fetch` 等底層訊息。DELETE 已確認 `CANCELLED` 後立即更新畫面，且忽略較早開始、較晚返回的舊狀態輪詢。
- 店員修正公開外帶品項時，驗證未付款、來源、狀態、KDS／列印鎖；要求處理原因與顧客訊息，server 重算全單並撤銷尚未執行的舊列印工作。
- 「顧客已到店」只解除等待改時間回覆：KDS 開啟時需訂單與品項皆 ready，KDS 關閉走明確人工完成路徑；原取餐碼、結帳與稽核不可略過。
- 完成訂單只允許權限範圍內的取消與付款方式修正；商品、選項與數量不可跟著被改。
- 高風險動作驗證經理授權碼，並記錄 actor、reason、old/new、order、time；不能只靠前端 modal。
- 預約提醒、一般新單與可取餐提醒要分辨事件與聲音；瀏覽器音效需先解鎖，且永遠保留閃爍／高亮、離線、重試與確認 fallback。

### 商品、群組、排序或語系

改動分類、群組、商品、套餐、註記、排序、publication 或 translation 時，一次檢查：

- 共用商品管理、攤位商品指派、Merchant 預覽。
- 公開 Menu、QR 點餐、外帶、外送。
- Staff 點餐與已加入購物車。
- KDS／廚房品項顯示、列印票據與報表群組統計。
- 語系偵測、手動切換、快取 key、menu/catalog version、語系 allowlist 與獨立缺翻譯診斷。

排序由同一份 server-authoritative sequence 產生；任何消費端不得各自以名稱、建立時間或 ID 重排。非中文 locale 缺譯仍須可診斷；依 #481 決議公開菜單與 QR 的商家目錄逐欄回退來源，不隱藏已啟用語系、不掩蓋系統介面缺譯。

- 手機單一註記與註記群組沿用「大入口 → 搜尋／分層清單 → 置中操作」；平板／電腦必須直接顯示左群組／右選項，不能只修改放大視窗；320／390／768／1440 都要能看見標題、搜尋、關閉與操作，且整頁不得水平溢位。
- 單一註記子視窗不能關閉父層清單或清空搜尋；父清單維持原捲動位置，子視窗獨占 Escape／Tab，回饋關閉後回到清單。返回驗證必須直接斷言清單仍存在，不能由測試 helper 重開入口後才檢查。
- 商品與註記翻譯使用可折疊區塊，summary 要有左側三角形與「展開／收合」提示。抽抽樂名稱、條件、獎項與可抽商品集中在攤位抽抽樂模組，商品編輯頁不得再放抽抽樂資格開關。100 項以上商品必須透過有界置中遮罩的「分類 → 商品群組 → 商品」階層與搜尋選取，不得在主頁攤平成長清單；展開狀態不能因勾選而重設。可抽商品以最多 100 個、per-stall 明確 ID 清單為權威，抽取時再驗證指派、種類、啟用、售完與發佈狀態。
- 節慶抽獎以第一級活動記錄保存名稱、啟用狀態、日期、排序與獨立商品池；同攤位已啟用日期不可交疊（含首尾同日），前後端與 DB 都要拒絕，停用草稿可重疊。公開資格與抽選使用攤位時區 business date，且只能從當期活動池產生並保存 campaign snapshot；不得退回任一全域平面商品池。

### 公開 Menu、營業狀態或快取

- 返回 Menu、切換外帶／外送、頁面恢復與 service worker cache 都要重新驗證營業時間、店休、臨停、預約規則、商品版本與售罄。
- 「非營業但可預約」、「店休」、「服務暫停」、「網路中斷」是不同狀態與訊息。
- 顧客姓名、電話、日期時間與服務區域驗證同時在 client 與 server 執行；server 才是權威。
- 公開外帶最少提前 5 分鐘，不能只靠 client `min`；migration/default、正規化與 API validation 必須一致。
- 外送自訂說明只在 delivery mode 顯示置中 modal；空字串不顯示，500 字上限與純文字 escaping 在 server/client 都驗證。
- QR／外帶／外送商品群組列固定在共用 header 下方；section scroll offset 必須同步，不能遮住商品、公告或結帳控制。
- 新增 UI 字串時同步 central messages、所有啟用 locale、錯誤狀態與 accessibility name。
- 售完只改顧客端可下單性：公開各模式保留圖卡、圖片反灰並顯示語系化售完標示；Staff 現場點餐仍保留品項。停用／未發佈不可被誤當成售完而公開。
- 結帳前加點同時檢查攤位模組開關與個別商品選取；個別商品開關放在攤位商品內頁，或共用商品編輯頁抽抽樂控制下方的逐攤大按鈕中，預設關閉，取消不儲存，且清單列不重複顯示開關。候選商品須排除購物車既有品、售完／停用／跨攤品，客製品沿用正常客製流程。
- 滿額／節慶免費抽獎只在可用的即時 QR／外帶流程送出資格資料；外送與預約不得顯示，也必須由 draw API 在呼叫資料庫函式前拒絕。達標提醒在最終送單前使用置中遮罩視窗，不可只放在頁面底部。
- QR 管理在 768px 使用滿寬雙欄（左 QR／印刷、右公開連結／動作），手機維持單欄；A4／A5／A6 按鈕的紙張尺寸與「印刷版」固定為兩行，列印頁不得包含商家後台殼層，列印／存成 PDF 必須實際觸發瀏覽器列印流程。

### 圖片上傳、預覽與裁切

圖片工作不是只完成 API 上傳。完整契約包含：

1. 選檔後立即顯示本機 preview；
2. MIME／magic bytes、5MB、pixel dimension、orientation、資源限制驗證；
3. bounded modal 內拖拉、平移、縮放、裁切、取消；
4. 壓縮成 bounded WebP，不放大、不保存過大原檔；
5. 上傳成功字樣與存檔後生效說明；
6. reload 後仍顯示確認裁切；
7. 可刪除並清掉資料參照與受管 storage object；
8. 預期錯誤永遠回 JSON，client 先檢查 content type。

商品圖片與 Menu 文宣圖共用安全處理契約，但文宣圖的 focal point、響應式容器與顯示位置要獨立驗證。不要只測 upload response 而未測公開 render URL。

### 列印、印表機與錢櫃

先建立 capability matrix，再顯示設定與動作：

| 層 | 必須證明 |
|---|---|
| 裝置／瀏覽器 | iPadOS/Safari 可用的 browser API 或 vendor-supported handoff。 |
| 傳輸 | Ethernet、CloudPRNT、vendor URL scheme／Web protocol、approved bridge 或 native；藍牙配對／USB 連線不是 transport proof。 |
| 印表機 | 型號、紙寬、切刀、蜂鳴器、狀態回報、cash-drawer pulse capability。 |
| 工作 | 自動列印、copy/routing、retry/callback、manual reprint 的 idempotency。 |
| 實體 | MCP31LB 實機列印、57mm 紙、斷線、缺紙、重連、重複 callback、錢櫃 RJ11/RJ12 實測。 |

- Browser 無能力時顯示「不支援／需要設定」，不能把 print dialog 當成 raw receipt proof。
- 付款成功、列印成功與錢櫃開啟是三個可觀測結果；任一失敗不得偽造另一個成功／失敗。
- 正式能力聲明需要實機與同版本 iPadOS/Safari 證據；source review 或 mock 只能標 `not evaluated`。

### 報表、歷史清單或指標卡

- Server query 必須 tenant-scoped、date-bounded、stable-sorted，不能只在 client slice 分頁。
- 預設 5 筆；翻頁後 filters、日期、sort、stall、scroll/return context 不遺失。
- 登入裝置固定 5 筆，只有超過 5 筆才顯示分頁，沒有 page-size selector。
- All Orders／完成訂單預設本地今日，另提供日、週、月與合法日期區間。
- 趨勢、攤位比較、付款分析、現金交班採同一 metric-card responsive grid。
- Product analysis 的群組、全組織熱銷、各攤熱銷可獨立折疊，但下載／查詢仍受相同 filters 與 tenant/date scope。
- 對資料庫熱門查詢記錄 query count、duration 和 index/EXPLAIN；避免一次載入全部再前端分頁。

### 設定頁、feature flag 或登入方式

- 先找出 DB setting、service contract、API、form、message catalog、runtime consumer 和 audit；不能只新增開關外觀。
- 關閉功能要保留歷史資料與對帳，不要刪除；開啟前驗證相依設定完整。
- 未接通的付款、Passkeys/WebAuthn、外送 provider、電子發票或其他 provider 模組保持隱藏／disabled，且 direct API fail closed。
- Google 登入是否顯示同時取決於 Platform policy 與 runtime credentials；缺設定時提供 Admin 診斷，不能讓商家陷入唯一不可用入口。
- 商家說明用短句回答「這是什麼／要做什麼」，技術細節移到 Platform Admin 或診斷頁。
- 設定、商品／註記、列印、報表、排班、營運與交班等一次性操作的完成結果與全域失敗使用共用置中回饋視窗；欄位格式、必填、重複日期／時段等精確錯誤仍貼近欄位。關閉全域錯誤後再把焦點送回第一個錯誤欄位。
- 長期狀態、功能說明、連線狀態與危險刪除確認各有不同目的，不可因視覺統一而全部改成短暫成功訊息。
- 未知 client/server exception 只記錄隨機事件 ID、頂層 surface/route、allowlisted error type 與必要 framework digest；禁止接收或寫入原始 message、stack、token、query、request body、顧客聯絡資料或任意 browser metadata。

### 電子發票與外部 provider

- 商家訂單發票與平台訂閱帳單發票完全分域。
- organization/stall/order/invoice/provider job 使用資料庫可驗證的 tenant relationship，不靠 client organization ID。
- issue、void、allowance、refund/retry 都有 idempotency、state transition、audit、reconciliation。
- local mock、contract-only、sandbox、Production issue 是獨立旗標；沒有憑證／認證／Staging evidence 時 provider writes 保持關閉。

### 歷史 DR Vercel project、domain 或 DNS（ADR-007 已取代）

- `Create Project` payload 不含 `ssoProtection`，初始 project 必須未連 Git、未部署、未綁 custom domain／alias／DNS。
- 後續 mutation 只使用 Create 回傳並驗證過的精確 project ID；不得靠 project name、URL 或列表排序猜測。
- `Update Existing Project` PATCH `ssoProtection.deploymentType=all` 後，GET/read-back 同一 ID 必須仍為 `all`，才可開始 link、deploy 或 domain/DNS mutation。
- PATCH/read-back 任一失敗，只刪除本次精確 project ID，確認 rollback 完成後停止；禁止降級成 `all_except_custom_domains`。
- Custom domain 的 CNAME 先以 `proxied=false` 建立，並核對 record ID、name、type 與正規化 content；Vercel 回報 `misconfigured=false` 後，只 PATCH 同一 record ID 為 `proxied=true`，再核對相同身分與 proxy 狀態。
- Apply 在兩階段之間失敗時，rollback 對該精確 CNAME 可接受 `proxied=false` 或 `proxied=true`，但不能只靠名稱匹配，也不能接受 ID／type／content 不符；復原或刪除後仍需獨立 read-back 最終狀態。

## 響應式與可用性固定規格

- phone/tablet 的共用操作列優先小圖示一列；desktop 可顯示短標籤。
- 圖示視覺尺寸、按鈕外框與 hit area 一致，hit area 至少 44x44 CSS px。
- 只有操作列可 intentional horizontal scroll；整頁不能橫向溢位。
- 語言與主題切換同列對齊，不因 locale 字長把登出、購物車或確認動作推走。
- Modal 有固定 header/close、內部 body scroll、可見 footer actions、focus trap/restore；不能讓內容逐字換行。
- 長雙欄頁面各欄獨立捲動；phone/tablet 改成獨立按鈕＋modal／dedicated view。
- 店員訂單看板在 tablet/desktop 固定為「訂單清單 → 品項與價格／出餐 → 訂單操作」三欄；三欄各自捲動，中欄不重複訂單號、顧客或履約摘要，右欄保留既有權限與狀態 Gate 下的結帳、列印、修改、確認、取消與必要履約操作。phone 維持單欄，不可為了共用桌機版而產生橫向溢位。
- 廚房訂單模式在 tablet/desktop 固定為「訂單清單 → 生產品項 → 廚房操作」三欄並各自捲動；phone 依序堆疊。不得把店員端結帳／付款能力帶進 KDS，既有品項狀態、整單完成、預約／取餐資訊與取消權限 Gate 必須保留。
- 攤位報表與營業損益把「套用篩選／匯出」緊接在「自訂」右側的同一可水平捲動列；320／390 只藏文字、不藏圖示或 accessible name，768／1440 顯示文字。稽核／營運警示維持參考圖的配對手機排列與三欄桌機排列，開始／結束日期常駐，今天／本週／本月維持原位置。

## 店員推播與 Menu 公告相依

- `STAFF-PUSH-001` 相依 orders INSERT／idempotency、auth session family/version、攤位權限、RLS、加密訂閱、cron／lease、根 Service Worker 與離線更新保護。改單／付款／完成只能 UPDATE，不可因通知需求重建訂單；登出／撤權後停止投遞。分開記錄 provider 接收、裝置顯示及實機音效。
- 商家提示音設定作用於前景看板的新單音效；Web Push／30 秒測試採手機或瀏覽器通知鈴聲，不能宣稱會自動套用商家音檔。2026-09-12 OPPO 無聲由使用者確認為 Chrome 開啟無聲通知，關閉後回報預設 App 鈴聲；不可據此改變新單去重或替更新訂單增加音效。
- 鎖屏通知以 `silent: false` 要求 OS 音效，不能宣稱已覆蓋 Android 通知類別、鈴聲、靜音、勿擾或通知冷卻。重複 delivery 不再提示，不同新單仍分別要求音效。重新連結及延遲測試必須驗證 active SW 的非靜音能力，舊版或無回應時不得排定測試；禁止強制跳過既有離線更新保護。音效指引及驗收見 `docs/STAFF_PRINTER_INDICATOR_PUSH_SOUND_20260912.md`。
- `MENU-ANNOUNCEMENT-001` 相依 MANAGE_STALL／CSRF、攤位時區、Menu 讀取、特殊店休、modal 焦點與版本。店休優先，只顯示一個遮罩；公告不能解除營業／庫存／維護 Gate。案例見 `QA-PUSH-01`／`QA-MENU-ANN-01` 與 `docs/STAFF_PUSH_MENU_ANNOUNCEMENTS_20260911.md`。

## 本機工作樹與測試服務

- 每次先記錄 repo、branch、HEAD、`git status`、worktrees 和實際占用測試 port 的 process/cwd。
- 本機人工 QA 一律用 `npm run dev:qa -- --port <固定連接埠>` 啟動；APP、瀏覽器、公開點餐與 CSRF origin 必須同一個 port。占用時停止並查明原 process，禁止 Next 自動改到另一個 port 後繼續測。
- 啟動器必須拒絕 Production 環境、遠端資料庫與 origin 不一致，並輸出實際 worktree、HEAD、origin（不得輸出密鑰）。`/api/health` 回 200 只代表服務活著，不代表載入正確工作樹或功能可用。
- 每次換 port 或重啟後，預設先停用該 local origin 的 service worker 並預熱登入與 availability 路徑，再在同一 origin 驗證 Owner、Staff、Kitchen、Platform Admin 四種快速登入；Web Push 實機 QA 可明確用 LOCAL_QA_ENABLE_WEB_PUSH 保留並驗證 active worker。公開 Menu、QR 與外帶必須實際建立成功的 order session，再驗證現金交班。瀏覽器仍停在舊 port 或舊 session 時先清除該舊 origin 的狀態。
- 本機快速登入只允許四個固定測試帳號，且同時要求 development、明確旗標、loopback app、loopback database 與 same-origin；即使平台目前只開 OAuth，本機按鈕仍可測試，但帳密／session 驗證不可繞過。Production 必須有負向測試證明不可到達。
- 本機角色按鈕沒有明確 next 時，直接開啟該固定測試帳號的示範商戶／攤位頁；明確 next 仍優先，不能改掉一般登入的多商戶選擇與服務端授權。四角色測試必須從純 /login 開始，另驗證 /staff/login 和 next 保留；不能只測預先附上 next 的網址而漏掉按鈕預設行為。
- 多個工作任務共用 dirty worktree 時先劃分檔案 ownership；任何 build 前等待 `worktree stable`。
- 歷史 Docker Desktop log 不代表目前錯誤。先查 daemon、container、port、health、process start time 與最近 log timestamp；不要直接刪 container/image/volume。
- 2026-09-10 起，本機測試服務按需啟用，測試結束後預設停止本次啟用的 Docker 與開發程序；仍有任務依賴或使用者明確保留人工 QA 時記錄例外。停止需依精確 project label，保留容器、映像、資料與 volumes。重啟 Docker Desktop 後核對允許清單，避免舊環境自動復活；交接列出保留／停止服務與再啟用方式。詳見 `docs/LOCAL_TEST_SERVICE_LIFECYCLE.md`。
- `git clean` 前先 `git clean -d -n`，逐項說明用途、大小、能否重建；沒有逐項選擇不得刪除 `.agents`、`.codex`、audit artifacts 或其他 untracked data。
- 本機 LAN／business-hours bypass／測試帳密／mock 只可在明確 local guard 下使用；Production build 必須證明不可到達。

## 完成判定

- 「全功能啟用」仍須保留資料庫對未實作功能的硬鎖；本機支付、寄送與外部供應商僅使用模擬能力。不得因為要測試而解除正式環境安全界線。
- 抽獎主開關關閉後，既存活動不能繼續擋住送單；內用桌位的抽獎入口、底層 draw RPC、送單交易與贈品折扣快照必須一致。
- 金流操作失敗必須顯示可關閉的錯誤視窗並解除 pending。回應遺失的重試沿用同一付款操作識別，不能新增第二筆交易。
- 工作階段驗證錯誤與一般系統降級遮罩不能重疊阻擋關閉或重試；明確錯誤優先，持續狀態與重新檢查保留在頁面。
- Node 與 Edge 的公開訂單時間欄位皆須含明確時區；不含 offset 的資料庫 UTC 時間不可直接交給瀏覽器當成本地時間。
- 編譯模式的本機 E2E 必須在 build 階段帶入公開測試 Turnstile site key；僅在 next start 設定不能更新已編譯的瀏覽器常數。手動 QA 最後還原 development 啟動器與四角色快速登入。

不能只回答「已修改」。至少留下：

- exact worktree、revision/tree、服務 URL 與資料 fixture；
- requirement IDs、QA case IDs 與相依面清單；
- red reproduction、focused pass、必要的 full gates；
- 320/390/768/1440 與至少一個非中文 locale；
- JSON failure、offline/retry、permission-negative、idempotency/concurrency；
- 實體硬體／外部 provider 未驗證時清楚標示 `not evaluated`；
- 本機、Staging、Production 狀態分開，禁止用本機 build 冒充已發布。
