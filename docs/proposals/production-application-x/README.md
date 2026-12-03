# 方案 X 草案：main 自動 Plan，KY 核准 Apply

此目錄供審查。GitHub Actions 只會從 `.github/workflows/` 載入 workflow。兩份 YAML 都在產生或消耗收據的位置明確失敗，即使單純複製也無法發布。現行的 [手動發布](../../../.github/workflows/production-application-release.yml) 持續運作。

## 誰發起哪個 run

1. 只有受保護 main 的 push 可觸發 [Plan](plan.yml)。受控 runner 讀回 main、合併 tree、真實 PR 驗收、正式基線與相容的 Primary-only 回復 artifact。獨立的 `production-plan-readonly` environment 無 reviewer，只配置讀取所需的權限；Plan 不得部署、修改 alias、DB 或 Edge。
2. 獨立 GitHub App 接收驗簽的 workflow_run.completed 事件，以事件 delivery ID 去重，從 GitHub 重查來源 repo、workflow ID/path、main、push、SHA、run/attempt、結束狀態及 success。檢查通過才由該 App 的限定 installation 對 protected main dispatch [Apply](apply.yml)，傳入原始 run ID 與 attempt。不使用 PR 作者、Plan pusher 的登入身分或任意成功 run 代替這個 App。
3. admission 在無 production environment、無正式憑證的 job 先查 Apply run 的 actor ID、triggering actor ID、App bot 與 installation 綁定、允許的 repo/ref/event、獨立 App dispatch 證據及合格 Plan。未知、人工重跑或無法證明的發起者一律拒絕。webhook 與 deployment 的發起人可能不同，須以平台讀回證明。只有 admission 成功才建立 production job 的審核請求。
4. production 限受保護 main，KY 為 reviewer，禁止自審、關閉管理員略過。若實際 deployment 由 KY 發起，停止並重新查證，不能降低保護。KY 核准後重新讀回該 deployment/run/attempt 的發起者、審核者數字 ID、核准時間及 Plan。共用現行 writer group；等待時 main、正式基線或回復目標有變，就作廢並重跑 Plan。

## 收據與控制程式改動設計

| 現行入口 | 方案 X 要新增的行為 |
| --- | --- |
| [CLI](../../../scripts/production-approval.mjs) 的 workflowContext、Plan 建立與 Apply 驗證 | 現行 owner/main/dispatch 限制保留給既有 operation。只為 application X 新增明確的事件及發起者政策，從 GitHub 驗證 workflow 的數字 ID 與當時受保護的路徑。上游整個 Plan run 必須已完成且 success。不要將同一 run 的 needs 或輸入字串當成原始成功證據。 |
| [收據程式](../../../scripts/lib/production-approval.mjs) 的 PRODUCTION_OPERATIONS、createProductionApprovalReceipt、validateProductionApprovalReceipt 和 run/evidence 驗證 | 新增獨立 v2 與 operation。綁定 repo ID、Plan 與 Apply 各自的 workflow ID/path、事件、Plan run/attempt、commit、main tree、完整 PR acceptance artifact ID/digest、application-only 參數 digest、正式基線與精確回復 artifact。GitHub artifact ID、archive digest 與內部 receipt digest 逐一重算或與可信 metadata 比對。仍以 24 小時為上限並拒絕未來日期、過期、錯 attempt、重跑／替換 artifact。v1 不能升格為 v2。 |
| 現行 stagingTreeSha 與兩份 workflow 的 tree gate | 對新的 operation 驗證完整 hosted PR 驗收、更新後最新 base、測試 merge tree 與實際 main tree 等價。拒絕 shadow、skipped、非受信任 issuer 或不同 tree。舊 v1 使用者保留原 staging 約束，直到各自遷移。 |
| [應用回復入口](../../../scripts/production-application-recovery-plan.mjs)、成功 evidence 與回復來源讀取端 | 同步支援受信任的新 Apply 路徑及實際 actor，保留對舊歷史來源的嚴格驗證。Plan 預先綁定已驗證回復部署、原始成功 Apply 與原始檔案 digest。精確比對專案、部署、alias、backend、版本及 promotion epoch。 |

Apply 取得單一寫入者後再次比對 live main 與基線。以 repo/operation/Plan run/attempt/artifact digest 為鍵，原子登記一次消耗並綁 Apply run/attempt。已占用、已使用、結果未知或寫入逾時時，先讀回原操作至終態，不啟動第二次發布。KY 須先核准可原子寫入、可稽核的收據存放處；短效 artifact 與 concurrency 本身無法防止依序重放。

應用發布維持 `databaseChanges=false`、`edgeFunctionChanges=false`、`retire_dr_runtime=false`。先建無正式 alias 的候選，驗 smoke，再 promote 並核對實際主機、登入及 QR 點餐。只在原條件允許時執行一次已綁定的回復，讀回並記錄結果。移除舊 DR 或資料庫變更須另案授權。

## 啟用順序

1. KY 授權受信任來源與完整隔離驗收的實作、費用及測試。以正反案例演練新舊 gate 並行，保留現行必要檢查。
2. KY 逐項授權 main 的 ruleset 20214925、classic protection、required check 發出者及受保護控制檔審查的切換。staging 的 20214926 在所有消費端與既有 PR 遷移前繼續有效。
3. KY 授權建立無 reviewer 的唯讀 Plan environment，核准 App 身分、installation 範圍、dispatch 能力、一次性收據儲存及審核紀錄讀取。盤點共用 production environment 的其他 workflow。
4. KY 明確授權 production environment 限制、KY reviewer、禁止自審與管理員略過。先在隔離演練環境確認 App 為實際發起人、KY 能核准一次、KY 自己發起／錯來源／過期／雙重 Apply 均拒絕。
5. 完成實際 v2 驗證器、相容回復、負面測試和失敗回復演練後，再經受信任維護者審查及 KY 授權安裝兩個 active workflow 與切換現行手動入口，避免兩套自動路徑同時發布。每次正式 Apply 仍須 KY 個別核准。
6. 發生異常先停新發起端並讀回進行中操作。回到已驗證的手動路徑前，確認舊 gate 及回復目標仍有效。#420、#366 的去向與 staging ruleset、environment、分支退役均另請 KY 依序授權。
