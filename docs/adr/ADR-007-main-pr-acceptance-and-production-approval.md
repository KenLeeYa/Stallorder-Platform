# ADR-007 一般 PR 直接進 main，正式 Apply 由 KY 核准

- 決策日期為 2026-12-03，決策者為 KY。
- 狀態為目標設計已決定、執行提案待審。每個切換步驟各自取得授權後才生效。
- 取代 [ADR-006](ADR-006-dr-retirement-independent-staging.md) 的常規發布路徑。原文保留一次性 DR 轉換、備份、隔離與回復條件。舊 DR 持續停用。

## 背景與取捨

現行流程將候選先送往 staging，再核對 staging 與 main 的 tree。逐案綁定 Preview 來源使一般 PR 需要維護者介入。直接移除 validate 會留下尚未測過的資料庫及瀏覽器路徑。採用每個 PR 的隔離驗收，將證據綁定到最終 Git tree。維運成本轉為 Preview 配額、清理與測試時間。正式發布採方案 X，保留一次獨立的人工核准。

## PR 驗收與信任邊界

1. 新流程啟用後，一般可信來源 PR 直接進 main。在驗收、必要檢查及最新 base 均通過後依核准政策合併，KY 介入 0 次。workflow、權限、安全政策、收據或發布控制變更須由受信任維護者審查；候選程式不能自行修改判定依據或授權自己。
2. 受保護控制版本從 GitHub 事件及最新 PR 讀回核對 repo ID、PR、同庫非 fork、base=main、head/base SHA、測試合併 commit 的兩個 parents 與 tree、workflow、run ID 和 attempt。作者限 owner 的不可變 ID 或已授權且可由平台核驗的 bot 身分；保護後續 push 的來源。head 或 base 更新即廢止舊收據，重新驗證。合併後核對實際 main tree。
3. 每個可信 PR/run 建立無顧客資料的獨立 Supabase branch 與 Vercel Preview。比對 provider project、DB、deployment、SHA 及 URL；在這一對資源套用 migration、核對歷史、跑 DB tests、RLS 正反案例、Edge、登入、有效 QR 點餐與受影響流程。每個必要項目都要明確 success。缺項、skipped、錯誤資源或回收失敗一律不發驗收通過收據。原生 Vercel Git Preview 單獨成功只證明部署狀態。
4. 配發、執行候選程式、回收各用不同 runner/job。受保護的配發器只給候選短效、限單一測試資源的權限。候選 build、套件安裝與測試均無法取得管理憑證。回收端以可信紀錄比對 PR/run/attempt 與資源 ID，僅清除自己配發的資源，保留證據、TTL 與殘留告警。
5. fork 或未知作者只跑無 secret 的本機 E2E。若變更須有 hosted 證據，等待維護者接手後以可信來源重驗。不得以來源分類、shadow 收據或 skipped 雲端工作滿足必要檢查。

## 正式發布採方案 X

push 到受保護的 main 自動執行 Plan，使用無 reviewer、只有讀取權的獨立 environment。核對本次合併 tree 的完整 PR 驗收、正式基線、相容回復目標及 application-only 參數，保留短效不可變收據。若 main 前進、證據逾期或基線漂移，回到 Plan。migration 與 Edge 上線須走另行授權的資料流程。

成功 Plan 由可核驗、自 KY 獨立的自動化身分發起 Apply。production environment 限 protected main，KY 為 reviewer，禁止自審並關閉管理員略過。以實際 deployment 發起者核驗身分；若平台呈現 KY 為發起者就停止。KY 每次發布核准一次。Apply 重新驗證原始 workflow/run/attempt、artifact digest、未消耗狀態與目標。保留單一寫入者、無 alias 候選、smoke、正式目標讀回、登入與 QR 驗收，以及精確回復。既有手動路徑與 tree gate 到正式切換前繼續執行。

## 切換順序與 KY 授權

| 順序 | 進入條件及 KY 須明確授權的動作 |
| --- | --- |
| 1 | 新舊檢查並行。先以無秘密 shadow 比對來源與拒絕案例。啟用 hosted 驗收前，KY 確認 Preview 配額與費用、資源擁有者、fork 政策，再逐項授權 environment、憑證、配發與回收。 |
| 2 | 驗證新檢查的受信任發出者、最新 base 及完整驗收等效後，KY 授權切換 main 必要檢查、ruleset、classic protection、受保護檔審查與 auto-merge。保留其他 CI、安全與 Vercel 閘門。 |
| 3 | 遷移 Plan/Apply 與回復的收據及 tree gate。KY 確認 migration 的上線政策、自審政策，授權建立唯讀 Plan environment、授予獨立發起身分、設定 production reviewer 與管理員限制，再授權啟用新 workflows。每次正式 Apply 另由 KY 核准。 |
| 4 | KY 決定 #420 與 #366 的去向，授權改 base、解衝突、逐案重驗或結案。舊結果不得移植。 |
| 5 | 盤點所有 staging 消費端、保全歷史與回復證據後，KY 分別授權停用 staging ruleset／classic 保護、environment、最後才刪除分支。任一階段證據不足即保留當前有效保護。 |

目前仍待 KY 確認 Preview 配額和費用、migration 上線邊界、fork 驗收途徑與 production 自審政策。方案 Y 會移除 Apply 的人工停止點；風險分流方案 Z 還需要可證明完整的變更分類。兩者均不在本次決策範圍。
