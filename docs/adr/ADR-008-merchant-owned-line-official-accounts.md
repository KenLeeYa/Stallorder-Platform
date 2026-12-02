# ADR-008 商家自有 LINE 官方帳號

- 狀態　Accepted
- 決策日期　2026-12-02
- 決策者　Kenny
- 適用範圍　顧客的 LINE 訂單通知、通知授權與會員身分邊界。

## 決策

顧客收到的訂單與取餐通知由交易商家自己的 LINE 官方帳號（OA）發送。商家持有 OA 與 LINE Developers Provider，在同一 Provider 下設定 Messaging API channel 與 LINE Login channel，並將登入 channel 連結到該 OA。攤點通依訂單所屬攤位的 integration 代為傳送。商家保有好友關係、訊息額度與停用串接的控制權。商家停用整合或顧客撤回同意時，平台停止該範圍的通知。訂單仍可在原追蹤頁查看。

商家提供 Messaging API 與 LINE Login 憑證，由攤點通以 Supabase Vault 加密保存。每家商家依自己的 LINE 官方帳號方案負擔訊息費。若採集中式平台 OA，所有商家的訊息費都會由平台負擔，與 Kenny 目前以個人開發者提供免費測試、不開發票的營運方式不符。

LINE 依 Provider 核發 `userId`。同一人在同一 Provider 的 Login 與 Messaging API channel 取得相同 ID，在另一個 Provider 會取得不同 ID。即使兩個 integration 位於同一 Provider，A 店的同意也不授權 B 店傳送訊息。跨店會員若需辨識同一人，應採平台自己的會員識別與獨立驗證流程，例如驗證手機或 Email；單一商家的 `userId` 或其雜湊不能作為跨店會員鍵。[LINE 官方文件](https://developers.line.biz/en/docs/messaging-api/getting-user-ids/#user-id-issuance-unit)

LINE 原則上禁止串連及共用不同服務取得的 LINE 使用者資料。同一 Provider 若要跨服務共用，須公開 Provider 頁面並符合 LINE 指定條件。攤點通採每家商家各自持有 Provider 的設計，不串連各商家的 LINE 使用者資料。[LINE 的 Provider 與資料共用規範](https://developers.line.biz/en/docs/line-developers-console/best-practices-for-provider-and-channel-management/)

## 現有資料與操作

`notification_integrations` 記錄組織、攤位、通知類型與憑證參照。`customer_contact_links.integration_id` 指向該 integration，`customer_reference_id` 指向訂單。每筆聯絡綁定記錄同意狀態、收件人雜湊與 Vault 參照，原始 LINE 收件人 ID 由 Vault 保存。此處的 `provider = 'LINE'` 表示通知服務類型；選用商家憑證仍須依 integration。通知工作須與聯絡綁定的 integration、訂單和收件人參照一致。[資料表與範圍檢查](../../supabase/migrations/20260720203000_line_notifications_and_reorder.sql)

顧客可先以訪客身分點餐，再從訂單追蹤頁同意接收該店通知。會員登入、會員加入同意及訂單通知授權各有其用途。僅憑綁定這張訂單，不能認領其他訂單或加入會員。商家依既有引導設定自己的 channel、callback 與 webhook。[商家操作與顧客通知驗收](../LINE_NOTIFICATIONS_AND_REORDER.md)

## 取代的方案與後續工作

- [PR #365](https://github.com/KenLeeYa/Stallorder-Platform/pull/365) 提議由平台 OA 統一發送各店通知。若採此做法，顧客在 LINE 上看到的寄件者是平台，各店也共用平台 OA 的發送額度。採用商家 OA 的代價是每家啟用時都要設定 channel、驗證 webhook 並實測收訊。後續 PR 將改善商家自建 OA 的上線精靈、採用 stateless channel access token、驗證 webhook `destination`，並優先使用 Reply API。LINE Pay v4 sandbox 程式可另案評估取用及驗收。
- [PR #427](https://github.com/KenLeeYa/Stallorder-Platform/pull/427) 將平台 LINE 會員登入及加入會員從 #365 拆出。這條路徑依賴平台 Provider。若商家需要 LINE Login，須另開 PR，依該店 Provider 驗證 channel 與身分，並分開測試登入與加入會員。

2026-12-02 已依 Kenny 決策留言並關閉兩支 PR，保留各自的來源分支供後續取用。後續實作需分別取得測試與發布證據。[#365 關閉說明](https://github.com/KenLeeYa/Stallorder-Platform/pull/365#issuecomment-7349213042) · [#427 關閉說明](https://github.com/KenLeeYa/Stallorder-Platform/pull/427#issuecomment-7349222086)
