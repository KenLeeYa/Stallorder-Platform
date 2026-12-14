# 保留、保全、刪除與還原
內部設計草稿，未發布，不構成法律意見。Batch 3 item9 S1 僅保留資料契約、純保留期限判斷、介面文字與草稿。治理功能預設關閉，刪除設計維持預演預設值。本版本無申請入口、預演服務或執行器。下文的資料表、流程及整合屬後續設計，需個別核對 schema 與驗收。

預設 COMPLIANCE_DELETION_DRY_RUN=true。retention_policy_versions 沒有自動核准或「法定天數」seed；記錄資料類別、版本、起算事件、天數、法律基礎、核准人/生效時間。發布版本不可覆寫。帳務由年度決算後起算，contact由用途結束起算，不能互換。

legal hold需organization、可選order/stall、類別、理由、核准人、review/expiry。逾期未review仍保留，不靜默解除；解除需owner MFA與理由/actor。ACCOUNTING_BOOK保全不自動保全CUSTOMER_CONTACT。廣泛整租戶hold必須核對必要性。

流程：核對本人→owner審查核准→預演固定request/version、order updatedAt、policy、hold、各目標數量/阻擋原因及digest→執行時重查row lock/digest/期限/lease/MFA→同交易處理資料、task、tombstone、audit/outbox→外部未驗證維持BLOCKED，不全完成不結案。重試跳過完成目標。

規劃處理 DATABASE_CONTACT（姓名/電話/地址/備註/指定顯示欄位）、PRINT_PAYLOAD（結束 job payload）、NOTIFICATIONS（撤銷 order contact，取消待送/失敗 jobs）及 EXPORTS（同訂單複本撤銷/清除）。保留財務 snapshot、payment/refund、stock、invoice、PAYG、audit。vault 秘密及其他歷史 free-text 仍須完整盤點。

外送在途訂單維持原必填條件。後續設計以 erasure request、時間及同租戶外鍵保護終態訂單，僅在 DELETE 已驗證時才可移除聯絡資料。整合驗收須覆蓋預演零寫入、contact hold、金額與狀態保留、dry-run 阻擋，以及外部目標未完成時維持阻擋。

STORAGE/CACHE/SEARCH/ANALYTICS/VENDOR需證明主體映射、API結果／不存在證據、重試/DLQ與回讀；沒有假成功adapter。這是尚待補足的系統與外部整合，不只是文書簽名。

還原前需獨立最新tombstone與session/device/key撤銷副本，保持outbound關閉，還原DB/Auth/Storage/flags/sequence，重套刪除/撤銷，再核對帳務及negative tests。任何資料/權限復活禁止上線。本機synthetic測試非Production RPO/RTO。


欄位加密及金鑰輪替留待後續整合。驗收須覆蓋舊版本可讀、錯誤金鑰拒絕、索引在輪替期間保持穩定，以及金鑰退役條件。
