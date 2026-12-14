# ADR-009: 單一路徑正式部署：PR 隔離驗收 → main → 自動 Plan → 核准後 Apply

- Date: 2026-12-10
- Status: Accepted（KY 於 2026-12-10 10:56 台北時間定稿）；staging 廢止於 2026-12-11 決定，見「2026-12-11 更新」。
- Supersedes: ADR-006 的常規發布路徑（ADR-006 內文不改，只在檔頭標示已被取代）
- Related: ADR-007（DR 退場與 Preview rehearsal 機制仍有效）

## 2026-12-11 更新（staging 廢止）

- 2026-12-11，KY 決定移除 staging：先把發布閘門換成 main 的 CI 檢查，再刪除 staging 的設定與分支，順序不能反。
- delivery-* 一起退役；platform admin bootstrap 刪除；保留 tag staging-final-170ca5ff。
- 觀察期改為「2 次成功的 Plan→Apply」，取代下方導入步驟 8 的「觀察 4 週」。
- S0 已完成：production environment 只有 owner 一人能核准，部署分支只允許 main（2026-12-11 21:58 設定並讀回確認）。
- S1 已完成：PR #456，合併 SHA b8eb5c7d（2026-12-12 00:56 台北時間）。發布改以 main 的 CI 為準：要發布的 commit 在 main 上、該 commit 的 main CI 結論為 success、並經由已合併的 PR 進入 main；不再讀取 staging。
- 尚未完成：delivery-* 退役、staging 觸發器與白名單清理、admin bootstrap 刪除、文件整併，以及觀察期後刪除 staging 的 ruleset、environment、Vercel 變數與分支。下方背景與決策是 2026-12-10 的原文，凡與本節衝突之處以本節為準。

## 背景（2026-12-10 查證）

1. 實體 staging 已不存在：Supabase 只剩 stallorder-production（另有同組織的 studymesh、beauty-saas-production，與本系統無關）；Vercel 專案清單已無 stallorder-dr。仍存在的只有 git 分支 staging、兩條 ruleset、GitHub environment staging。
2. 沒有 DR 副本。Supabase 組織方案為 Pro（官方說明：Pro 的每日備份可取回最近 7 天）。connector 沒有備份或 PITR 的讀取工具。依 KY 提供的 Dashboard 截圖（Jarvis 轉述，12/10 10:28）：每日 PHYSICAL 備份已開，最新一筆 2026-12-09 19:23:02 UTC（台北 12/10 03:23）；12/03 到 12/09 每天一份，符合 Pro 保留 7 天；畫面註明 Storage 物件不在備份內。PITR 畫面沒有顯示，依預設推論為未開（推論）。KY 10:07：目前只採用不必額外付費的功能。
3. 現行 production 發布路徑（production-application-release.yml 與 production-readiness.yml）以 origin/staging 的 tree 與 main 的 tree 相等為前提。#455 未合併時兩者不等，Plan 會失敗。
4. production-readiness.yml 的手動 migration Plan／Apply 仍要求 dr_schema_run_id，而 production-dr-operations.yml 的 retired-target job 固定失敗。正式 migration 沒有可走的合規路徑。#441（草稿）以 preview_run_id 取代它，但尚未合併。
5. ephemeral-preview.yml 把 PR 編號與 SHA 寫死成白名單（APP_PREVIEW 運算式、約 25 個 per-PR 變數）。新 PR 的必要檢查 validate 不會自動通過，這是每個變更要繞 staging 的主因。
6. 一次變更的串行時間：PR 的 CI 約 28 分、合併 staging 後 push CI 約 31 分、promotion PR 的 CI 約 28 分、合併 main 後 push CI 約 27 分、Plan 與 Apply 各約 4 分，合計約 2 小時（推算，取自 Actions 近期 run 的 run_started_at 到 updated_at）。
7. production environment 沒有 required reviewers、沒有部署分支限制。「核准」目前靠 GITHUB_ACTOR 等於 repo owner 加輸入確認字串。維護者只有 KY 一人（KY 10:03 確認），核准身分採 A 方案。
8. repo 目前是 public（GitHub API visibility=public）。KY 10:03 確認為了避開 Actions 時數限制而刻意公開；KY 12/10 10:28 定案：維持 public 並補上防護。docs/GITHUB_TWO_STAGE_APPROVAL.md 仍寫「private repository、environment reviewers 不可用」，文件需更新。三種做法的成本比較見 Page 的「repo 公開與否」一節。
9. migration：repo supabase/migrations 146 個，與正式庫 list_migrations 146 個逐一相同，最後一個是 20260912112200。9/12 之後的發布都是 application-only。

## 決策

D1. 一般變更只有一條路：PR（同 repo、base 為 main）→ 隔離驗收 → 合併 main → 自動 Plan → 核准 → Apply。不再經過 staging 分支。
D2. 每個 PR 自動建立一組隔離資源：無資料的 Supabase preview branch 加 Vercel Preview，只用合成資料，跑 DB 測試、RLS 正反案例、登入、QR 點餐與下單流程、列印 payload 測試。結果以「驗收收據」綁定到 PR 合併後的 git tree。
D3. 必要檢查改為一個聚合 job gate（見 D4），再加 CodeQL、Vercel。舊的 validate 與 staging ruleset 在並行期結束後移除。
D4. 依變更類型分流，由 gate 判斷：
  快速道（只動文件、docs/、純樣式、不含 supabase/、src/server/、src/lib/security*、webhook、auth、列印、.github/、scripts/ 的變更）：跑 verify 與 CodeQL，不建 Supabase branch。
  標準道（其餘）：全部必要檢查加隔離驗收。
  實機道（動到 WebPRNT／列印、藍牙、webhook、金流）：標準道加 PR label needs-device，Apply 拆成兩步，見 D7。
D5. 合併後的 push CI（staging、main）取消為必要。改為每晚一次完整 CI、並保留 workflow_dispatch。依據：ruleset 已啟用 strict（分支需與 main 同步），PR 上測的 merge tree 等於合併後 main tree，合併後再跑同一組測試沒有新資訊。
D6. Plan 在 push main 時自動產生，核對：合併 tree 等於該 PR 的驗收收據 tree、正式基線、待套用 migration 清單、application-only 參數。Plan 不需人工。每次 Apply 都必須引用一份自動產生的 Plan，並保存稽核紀錄（見 D8）。
D7. Apply 由 KY 在 GitHub environment production 核准。保留現有安全網：deploy 不綁網域、smoke、promote、smoke、失敗自動回到原 deployment。needs-device 變更改為 Apply-1（deploy 不綁網域並 smoke）→ KY 在實機（iPad、MCP31LB）對該 deployment URL 驗收 → Apply-2（promote）。
D8. 核准身分：採 A 方案（KY 12/10 10:03 定案）。只有 KY 一位維護者，維持現況再加強防護。
  a. Apply 由 KY 自己 dispatch、自己在 production environment 核准。Prevent self-review 維持關閉（沒有第二個身分可以核准）。
  b. production environment：required reviewers = KY；wait timer【KY 決定：建議 15 分鐘】作為冷靜期；部署分支只限 main；關閉「允許管理員略過保護規則」。
  c. 補償控制清單（每項彌補的風險與殘餘風險見 Page 的「單人維護：A 方案補償控制」表）：
     1. production environment 加 KY 為 required reviewer、wait timer、只能從 main 部署。
     2. rulesets 禁止 force push 與刪除分支；bypass 只留給 KY，並在事後補紀錄。
     3. 合併前必須通過必要檢查（gate、CodeQL、Vercel）。
     4. 簽章 commit（ruleset 的 require signed commits）。
     5. 帳號用硬體金鑰或 passkey 做 2FA。
     6. CODEOWNERS 涵蓋 migration、RLS、auth、webhook、列印路徑，但「需要 code owner 審查」不開啟（唯一的 code owner 就是 PR 作者，會卡死合併）；改用 gate 對這些路徑強制標準道，並在 PR 上要求 KY 留言確認。
     7. 每次 Apply 自動產生 Plan，保存稽核紀錄（Plan 內容、tree sha、Apply run id、核准時間、結果）。
     8. 冷靜期或兩段式確認：wait timer 加輸入確認字串（現有機制）。
     9. 每月抽查 audit log（GitHub 帳號的 security log、environment deployment 紀錄、ruleset 變更紀錄）。
     10. 緊急 bypass 流程：先記錄原因與影響，事後 24 小時內補紀錄與檢討。
  d. production-approval.mjs 的 owner 檢查維持不變（GITHUB_ACTOR 等於 repo owner），另加：Apply 必須帶入自動 Plan 的 run id 與 tree sha，不符即失敗。
D9. migration 只能前進，備份不依賴 DR。規則：
  a. expand → 部署 app → contract。破壞性變更（DROP、改型別、加 NOT NULL 無預設、重新命名）必須拆成至少兩個 release，contract 在上一個 release 確認穩定後才合併。
  b. 順序：additive migration 先 Apply（舊 app 必須相容），app 後 Apply。migration 與 app 不在同一次 Apply。
  c. 每個含 supabase/migrations 的 PR 必須在描述宣告類別：additive 或 destructive。CI 以腳本檢查關鍵字，不符則失敗。
  d. 保留方案內附的每日備份（Pro：可取回最近 7 天）。每月到 Dashboard 確認最近一次備份時間。現況（KY 提供的 Dashboard 截圖，Jarvis 轉述）：每日 PHYSICAL 備份已開，最新一筆台北 12/10 03:23；Storage 物件不在備份內。
  e. 每次 Apply 前都執行一次 pg_dump（supabase db dump），在 runner 上先加密（age 或 gpg，金鑰只放 production environment secret），再上傳到私有 Cloudflare R2 bucket。禁止：放進公開 repo；存成 Actions artifact（公開 repo 的 artifact 任何有讀取權且已登入的人都可下載）。bucket 不公開、不綁自訂網域；上傳用只能寫該 bucket 的 token；設 lifecycle 保留 30 天。
     成本：R2 Standard 每 GB-月 0.015 美元（2027-01-01 起新訂閱 0.0185），每月免費 10 GB-月，下載流量免費（官方 https://developers.cloudflare.com/r2/pricing/，查詢 2026-12-10）。正式庫 192 MB，壓縮 dump 預估數十 MB，即使每月 30 份也遠低於免費額度，估計 0 美元。
     注意：資料庫 dump 不含 Supabase Storage 內的檔案（官方說明），Storage 需要另外處理。
  f. 定期還原演練：每月一次，在隔離環境（Supabase preview branch 或本機 Postgres），不碰正式庫。
     步驟：1）從 R2 下載最近一份加密 dump；2）解密並驗證雜湊；3）還原到隔離環境；4）比對 migration 數量、關鍵表筆數（訂單、攤位、帳號）、RLS 是否全開；5）跑 DB 測試；6）刪除隔離環境。
     驗收標準：還原無錯誤；migration 數與 dump 當時的紀錄一致；抽樣表筆數一致；public schema 全部資料表 RLS 開啟；演練紀錄（日期、dump 檔名、耗時、結果）存到私有位置。
  g. migration 檔頭設定 lock_timeout 與 statement_timeout；禁止在 Apply 中使用 db reset。
  h. 回復只有兩種：新的前進 migration，或從 dump／每日備份還原（還原會遺失還原點之後的資料，需事故程序）。
  i. PITR（7 天約每月 100 美元）：列為「開始收費前」的【KY 決定】。KY 10:07：先只採用不額外付費的功能，所以現在不開。
D10. 預覽資源政策：同時最多 2 個隔離 branch；每個 PR 一組，PR 關閉或合併即刪；排程 sweeper 每 30 分鐘刪除超過 3 小時的 branch 與 Preview deployment；殘留告警。
D11. fork PR：只跑無 secret 的 verify 與 CodeQL，不建 Supabase branch、不部署 Preview；若需要 hosted 驗收，由維護者把同內容推到同 repo 分支重驗。禁止使用 pull_request_target 與 workflow_run 去執行 PR 程式碼（目前 repo 沒有使用，列為規則）。fork PR 的 workflow 設為「所有外部貢獻者都需核准」。
D12. 不可由 PR 自改的檔案（.github/workflows、scripts/ci、scripts/production-*、ruleset 設定）：變更必須由 KY 審查並合併，gate 對這些路徑強制標準道並要求人工核准。
D13. repo 可見性：定案維持 public（KY 12/10 10:28；刻意，為避開 Actions 時數限制），並補上防護。
  a. secret scanning、push protection、fork PR 需核准。位置（GitHub 官方文件，查詢 2026-12-10）：Settings → Security and quality → Advanced Security → Secret Protection 與 Push protection；Settings → Actions → General → Approval for running fork pull request workflows from contributors（選 all external contributors）。狀態：已完成（Jarvis 回報 12/10 10:43，未獨立驗證）。
  b. workflow 最小權限：程式變更，ADR 定稿後交給 Codex。
  其他防護見 Page 的「repo 公開與否」一節。

## 替代方案

X. 維持 staging 中繼：最保守，但每次約 2 小時、每個 PR 要改 workflow 白名單，且依賴已不存在的 staging 實體。不採用。
Y. CI 綠燈就直接進正式站，不做隔離驗收與人工 Apply：最快，但沒有資料庫變更與列印／webhook 的把關。不採用。
Z. 常駐 staging（Supabase persistent branch 加固定 Vercel Preview）：可做實機與 webhook 驗收，但要付常駐 compute（branch 起價每小時 0.01344 美元，約 9.7 美元一個月）並維護資料漂移。【KY 決定】若實機驗收太頻繁可再評估。
W. Vercel Rolling Release 取代人工 Apply：目前專案未設定（rollingRelease 為 null），Pro 有 1 個專案名額。依 cookie 隨機分流，對「單一 iPad 列印」意義不大。暫不採用。
核准身分 B：GitHub App 發起 Apply，KY 以 reviewer 核准，開 Prevent self-review。沒有採用的原因：只有 KY 一位維護者，多一個 App 要建立、保管私鑰、定期輪替，還要改 production-approval.mjs 的身分判斷；它能擋的是「帳號被盜後自動發布」，而 A 方案用硬體金鑰 2FA、wait timer、簽章 commit 與稽核紀錄就能降低同一風險，成本較低。
核准身分 C：第二個人類帳號。沒有採用的原因：目前沒有第二位維護者，多一個帳號就多一組憑證與權限要管理。

## 後果

正面：每次變更約 40 分鐘加核准時間；不再有 staging 與 main 的 tree 耦合；一般 PR 不需要改 workflow；migration 有備份、存放位置與還原演練；核准流程不需要新增身分。
負面：隔離驗收是合成資料，抓不到資料相依的 migration 問題與實機問題，仍需 D7 與 D9；Supabase branch 的用量不受 spend cap 保護，需 D10 的清除機制；要維護 gate 的分類規則；導入期要改約 50 個與 staging 耦合的檔案。
單人維護的殘餘風險：KY 同時是發起者與核准者，沒有獨立的第二人把關。補償控制只能增加「事後可追溯」與「誤操作的時間緩衝」，不能阻止 KY 自己刻意略過。帳號被盜時，攻擊者若也拿到硬體金鑰才能繞過 2FA，但 ruleset bypass、environment 核准仍可能被管理員身分使用。
新增費用：測試期約每月 0.3 美元（Supabase preview branch 估算）；R2 備份存放估計 0 美元（在免費額度內）。

## 導入步驟

0. 凍結：不再新增與 staging 耦合的檔案；#455 先合併（KY 10:03 表示可以合併），讓 #437 等 main 提交可以被正式部署（現況 production 仍是 7a0c7867）。
1. 先處理 #441（retire DR CI）：【KY 決定】合併、重做，或拆成小 PR。它解除 migration 通道的 dr_schema_run_id 阻塞。
2. 把 ephemeral-preview.yml 一般化（移除白名單），與舊 validate 並行運作至少 10 個 PR。
2a. 修好 Preview 環境（KY 手動）：Jarvis 10:36 查到 staging Preview dpl_FM3VMdtgohTSUspTheMxcnr9tKP3 的 CSP 指向已刪除的舊專案 daeqwtpaxcebmtwxqdkj，/ 回 500。ARCH 無法直接驗證（Vercel Deployment Protection 302 到 SSO）。在 PR 隔離驗收上線前，KY 刪除或改寫 Preview 的 DATABASE_URL、DIRECT_URL、SUPABASE_SECRET_KEY 等名稱，並決定 Preview 是否改接本 ADR 的隔離 Supabase branch；否則隔離驗收會因 Preview 壞掉而失敗。
3. 新增 gate job 與 sweeper；比對 gate 與舊 validate 的結果，不一致為 0 才進下一步。
4. 切換必要檢查：ruleset 加入 gate，移除 validate。
5. 以 verified-tree helper 取代各 workflow 的 origin/staging tree 比對；Plan 改為 push main 自動。
6. A 方案補償控制（KY 手動，GitHub 設定）：production environment 設 required reviewers=KY、wait timer、部署分支只限 main、關閉 admin bypass；ruleset 加簽章 commit 要求；帳號開硬體金鑰或 passkey 2FA；新增 CODEOWNERS。
7. 備份：建立私有 R2 bucket 與上傳 token，Apply 前 dump 並上傳；排定每月還原演練。
8. 觀察 4 週後，停用 staging ruleset、staging environment，最後才刪 staging 分支。

## 回退方案

任一步驟失敗：還原該步驟的 workflow 變更即可；舊路徑（staging 中繼加手動 Plan／Apply）在步驟 8 之前都保留。Apply 失敗由現有自動回復機制處理（vercel promote 回前一個 deployment，並讀回確認）。migration 失敗依 D9h。補償控制（environment、ruleset、2FA）可逐項關閉，關閉時要留紀錄。

## 定稿時的決定紀錄

1. 編號：已決定：ADR-009（KY 12/10 10:08），取代 ADR-006，不併入 #449 的 007。
2. repo 公開：已定案（KY 12/10 10:28），維持 public 並補防護；文件需更新。
3. 核准身分：已答（KY 10:03），採 A 方案。
4. PITR：已答（KY 10:07），先不開；列為開始收費前的【KY 決定】。每日備份已確認開啟（KY 截圖，Jarvis 轉述）；PITR 推論未開。
5. #441 的處置：隨定稿採預設（已答，待 KY 確認）：#455 合併後把 main merge 進 #441 分支（不 rebase，因為 rebase 需要 force push，規則禁止；若堅持 rebase 則改 cherry-pick 新分支【KY 決定】）；步驟見「ADR-009 導入：Codex CLI 0.172.0 執行規格」(b)。
6. 實機道：隨定稿採預設（已答，待 KY 確認）：不設常駐 staging，用 D7 的兩步 Apply。
7. wait timer：隨定稿採預設 15 分鐘（已答，待 KY 確認）。

全部 7 項皆已有答案（1–4 為 KY 明確回覆，5–7 為隨 12/10 10:56 定稿採 ADR 內文預設，KY 若有不同請告知）。

## 2026-12-14 補遺（Batch 3 item7／D4：#450 與 #451 的歷史提案）

本節保存歷史提案，供日後評估強化措施。現行正式發布仍依本 ADR 的單一路徑，合併 main 後產生 Plan，由 KY 核准後執行 Apply。
依本批次 D4 決定，#450 的 shadow workflow 不納入，以免增加常駐 CI 成本。本補遺合併後再關閉 #450、#451，保留兩個來源分支供追溯。

### #450：資訊性 PR 來源收據與 shadow 判定

來源為 `codex/task20b-shadow`（`e34e13cffb01d8b79d420472615e4a7e0c0c145c`）。

- 收據欄位為 `schema`（`1`）、`purpose`（`pr-acceptance-shadow`）、`repositoryId`、`pr`、`authorId`、`senderId`、
  `base`、`head`、`merge`、`tree`、`runId`、`attempt`、`issuedAt`、`decision`、`sourceCheck`、`acceptance`。
- 事件 repo、PR base repo 與 head repo 必須符合同一 repo 的數字 ID、全名與非 fork 條件，事件 repo owner ID 也須相符，否則判為 `external-source`。
  PR 必須開啟、編號與事件一致且 base 為 `main`，否則判為 `wrong-target`。
  作者與事件發起者各自按 GitHub 數字 ID 和帳戶類型核對，只接受 owner（`User`）或 Dependabot（`Bot`），否則判為 `unknown-identity`。
- Checkout 須符合 `GITHUB_SHA`。核對最新 `refs/heads/main`、`refs/pull/<PR>/head`、`refs/pull/<PR>/merge` 與收據綁定值，
  測試 merge 的 parents 順序須為 `[base, head]`，並從 checkout 讀取 `tree`。SHA 格式、正整數 `runId`／`attempt` 或綁定不符時判為 `binding-mismatch`。
  `parents` 與即時 refs 是驗證輸入。通過為 `eligible`，`sourceCheck` 為 `success`，其餘為 `rejected`。
- `verifyReceipt` 使用獨立取得的當下事件、refs、merge 資訊及 run／attempt 重建並完整比對收據。只接受 `eligible`，拒絕未來的 `issuedAt`，滿 24 小時失效。
- Workflow 僅授予 `contents: read`，checkout 不保留憑證，無 environment、自訂 secret 或雲端管理 API。收據僅以 `pr-shadow-${{ github.run_id }}-${{ github.run_attempt }}` artifact 交付，保留一天。
  Hosted job 以 `if: false` 停用，收據一律為 `acceptance: not_run`，`skipped` 不得視為驗收成功。
- 候選 tree 可以修改該 workflow。綠燈只表示分類與上傳完成，產物永遠不能當作雲端資源、合併或正式發布的授權證據。
  正式閘門須由受保護的控制版本查驗最新 PR、後續提交及自動化身分，完成必要驗收並核對實際合併 tree。

### #451：Application X 的 Plan receipt v2 與獨立 Apply 發起

來源為 `codex/task20b-plan`（`2f84182ed5a243509c3607a0e8b0afbffb3b9aaf`）。兩份 YAML 是刻意在收據關卡失敗的提案骨架。

1. 受保護 `main` 的 push 觸發 Plan。提案的 `production-plan-readonly` 無 reviewer，只給讀取權限。Plan 驗證 main、合併 tree、完整 PR 驗收、正式基線及相容的 Primary-only 回復 artifact，禁止部署或寫入 alias、DB、Edge。
2. 獨立 GitHub App 驗簽 `workflow_run.completed`，按 delivery ID 去重，再向 GitHub 查驗來源 repo、workflow ID/path、`main`、`push`、SHA、run／attempt、已結束且 `success`。
   由限定的 App installation 對受保護 `main` 發起 Apply，傳入 `plan_run_id` 與 `plan_attempt`。
3. `admission` 在無 production environment 與正式憑證時查驗 actor ID、triggering actor ID、App bot／installation、repo/ref/event、獨立 dispatch 證據與合格 Plan。
   拒絕未知、人工重跑或無法證明的發起者。上游整個 Plan run 必須完成且 `success`，`needs` 或輸入字串不能作為原始成功證據。
4. 通過 admission 後，由 KY 在 `production` environment 核准。提案限定受保護 `main`、禁止自審及管理員略過。若實際 deployment 由 KY 發起，須停止查證。
   核准後讀回 deployment/run/attempt 的實際發起者、審核者數字 ID、核准時間與 Plan。等待期間 main、正式基線或回復目標有變即作廢並重跑 Plan。

- 獨立 v2 與 operation 綁定 repo ID、Plan 與 Apply 的 workflow ID/path 和事件、Plan run／attempt、commit、main tree、
  完整 PR acceptance artifact ID/digest、application-only 參數 digest、正式基線及精確回復 artifact。GitHub artifact ID、archive digest 與內部 receipt digest 須逐一重算或與可信 metadata 比對。
- 收據上限為 24 小時。拒絕未來日期、過期、錯 attempt、重跑／替換 artifact，`v1` 不得升格為 `v2`。
  PR 驗收必須來自受信任 issuer，涵蓋更新後的最新 base，且測試 merge tree 等於實際 main tree。拒絕 shadow、skipped、非受信任 issuer 或不同 tree。
  提案保留既有 operation 的 owner/main/dispatch 政策與舊 v1 使用者的 `stagingTreeSha` 約束，直到各自遷移。
- 共用 `production-application-release` writer group。取得單一寫入者後重查 live main 與基線，在首次 provider write 前，
  以 repo/operation/Plan run/attempt/artifact digest 為鍵，原子登記一次消耗並綁 Apply run／attempt。已占用、已使用、結果未知或寫入逾時時，讀回原操作至終態，不得啟動第二次發布。
  短效 artifact 與 concurrency 無法防止依序重放。可原子寫入且可稽核的收據存放處須由 KY 另行核准。
- 回復來源讀取端與成功 evidence 須支援新 Apply 路徑和實際 actor，並保留對舊歷史來源的嚴格驗證。
  Plan 預先綁定已驗證的回復部署、原始成功 Apply 與原始檔案 digest，精確比對專案、部署、alias、backend、版本與 promotion epoch。
  發布維持 `databaseChanges=false`、`edgeFunctionChanges=false`、`retire_dr_runtime=false`。候選先無正式 alias、通過 smoke 後才 promote，並讀回實際主機、登入及 QR 點餐結果。
  只在原條件允許時執行一次已綁定的回復，讀回並記錄結果。

啟用任何一項須由 KY 逐項另行授權，包括 environment、reviewer、App／installation、憑證及 ruleset 變更。啟用前須完成隔離驗收、v2 正反案例與相容回復演練。每次正式 Apply 仍須 KY 個別核准。
