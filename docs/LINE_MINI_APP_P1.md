# LINE MINI App P1 平台官方帳號示範

本機候選版以 1077ef30 為基底。從 line-oa-v3-20260930 的工作樹取用 Mini 導覽、版面、店家卡片及路由結構。平台官方帳號僅為示範入口，商家通知仍依照 [ADR-008](adr/ADR-008-merchant-owned-line-official-accounts.md)。不需要登入 LINE、設定金鑰、啟動資料庫或建立帳號。

## 本機驗證

在新的 PowerShell 視窗執行下列命令，開啟 http://127.0.0.1:34871/mini 。完成後按 Ctrl+C 並關閉該視窗。

```powershell
$env:LINE_MINIAPP_ENABLED = "true"
node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 34871
```

預設關閉。NODE_ENV 或 VERCEL_ENV 為 production 時強制停用，包括使用 production build 的 Preview。停用時版面及 API 回覆找不到資源。只在開發或測試時顯式開啟。不要在此示範環境填入真實帳號或金鑰。

- /mini 只列出 /mini/store/demo?view=menu 的固定虛構菜單。其他店家與所有 /mini/orders/[orderId] 均找不到資源。查詢參數不能開啟結帳或改變店家。
- /mini/orders、/mini/member、/mini/help、/mini/terms 和 /mini/oa-link 說明訪客限制。沒有登入、訂單、付款或帳號綁定操作。
- /api/mini/orders 和 /api/mini/member 的 GET 分別回傳空清單及訪客狀態。所有來源寫入方法和 oa-link GET 均回覆 501。涵蓋 auth/challenge、auth/exchange、cart-handoff、member、member/friendship、orders、orders/claim 及 oa-link。回應禁止快取。

## 待補合約

主線缺少來源的 LINE 平台會員、店家授權、好友、訂單所有權及登入挑戰服務和對應資料表。現有店面不接受來源的 miniApp 和 platformCustomerId。未移植商家 OA 管理、LIFF 初始化與身分驗證、訪客購物車或認領、取餐 QR、通知與條款同意。正式整合前須驗證環境和入口主機、授權店家、會員與訂單歸屬、同源防護及限流。不可直接轉送到公開下單 API。

## LINE Pay

MiniLinePay 僅定義介面。沒有 provider、金鑰讀取、付款入口、網路呼叫或持久化。範例環境變數不會啟用付款。既有 PAYMENT_LINE_PAY_* 維持獨立。

以字串完整保存 transactionId。請款、確認及全額退款各自使用穩定的冪等鍵。未來實作須先持久化訂單、操作、金額及唯一鍵，再發送請求。相同操作重試沿用原鍵，拒絕相同鍵搭配不同內容。狀態機本身不提供跨程序去重。

正常流程為 idle → requesting → requested → confirming → paid → refunding → refunded。結果不明時轉入 reconciling，保留原操作。尚無交易編號時用原請求鍵查核。對帳未定時維持原狀，不可重送。只接受與原操作相符的結果。確認退款被拒後仍為 paid。真實對帳、回呼驗證及併發控制尚待實作。
