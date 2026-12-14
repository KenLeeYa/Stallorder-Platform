import type { AppLocale } from "@/lib/app-locale";
import { getAdminCodeLabel } from "@/lib/messages/admin";
import { interpolateMessage, type MessageValues } from "@/lib/message-catalog";

// The existing six-language admin catalog supplies the shared billing and review labels.
const codeLabels = {
  "operation.VOID": ["作廢發票", "Void invoice"],
  "invoice.OPEN": ["待付款", "Awaiting payment"],
  "ADDITIONAL_STALL": ["加購攤位", "Additional stall"],
  "EXCESS_ORDER": ["超額訂單", "Excess orders"],
  "ORDER_PACKAGE": ["訂單加購包", "Order package"],
  "PAYG_USAGE": ["按量計費用量", "Pay-as-you-go usage"],
  "PHONE": ["電話", "Phone"],
  "EMAIL": ["電子郵件", "Email"],
  "LINE": ["LINE", "LINE"],
  "PROFILE_ALREADY_HAS_ORGANIZATION": ["申請人已有商家組織", "Applicant already has an organization"],
  "DUPLICATE_REGISTRATION_NUMBER": ["統一編號重複", "Duplicate business registration number"],
  "HIGH_APPLICATION_RATE": ["短時間內多次申請", "Frequent applications"],
  "DISPOSABLE_EMAIL_SUSPECTED": ["疑似使用一次性信箱", "Possible disposable email"],
  "INVALID_BUSINESS_DATA": ["商家資料異常", "Invalid business information"],
  "PRIOR_REJECTION": ["曾有未核准紀錄", "Previous rejection"],
  "SECURITY_EVENT_MATCH": ["符合安全事件紀錄", "Matching security event"],
  "review": ["高風險優先", "Highest risk first"],
  "submittedAtAsc": ["最早送出優先", "Oldest submission first"],
  "submittedAtDesc": ["最新送出優先", "Newest submission first"],
  "ASSIGNED": ["已指派", "Assigned"],
  "UNASSIGNED": ["未指派", "Unassigned"],
  "TODAY": ["今天", "Today"],
  "OLDER_THAN_2_DAYS": ["超過 2 天", "More than 2 days ago"],
  "ARCHITECTURE_READY": ["整合架構已就緒", "Integration framework ready"],
  "LOCAL_MOCK_READY": ["本機模擬已就緒", "Local simulation ready"],
  "OFFICIAL_DOCS_LOCATED": ["已找到官方文件", "Official documentation located"],
  "OFFICIAL_DOWNLOAD_REQUIRED": ["仍需下載官方文件", "Official documentation download required"],
  "CONTRACT_NOT_VERIFIED": ["介接規格尚待驗證", "Integration specification awaiting verification"],
  "ECPAY_EINVOICE_CONTRACT_NOT_VERIFIED": ["綠界電子發票介接規格尚待驗證", "ECPay e-invoice specification awaiting verification"],
  "EZPAY_EINVOICE_CONTRACT_NOT_VERIFIED": ["ezPay 電子發票介接規格尚待驗證", "ezPay e-invoice specification awaiting verification"],
  "TRADEVAN_EINVOICE_CONTRACT_NOT_VERIFIED": ["關貿電子發票介接規格尚待驗證", "TradeVan e-invoice specification awaiting verification"],
  "CUSTOM_EINVOICE_PROVIDER_DISABLED": ["自訂電子發票服務尚未啟用", "Custom e-invoice provider disabled"],
  "provider.ECPAY": ["綠界 ECPay", "ECPay"],
  "provider.EZPAY": ["ezPay 電子發票", "ezPay"],
  "provider.TRADEVAN": ["關貿 TradeVan", "TradeVan"],
  "provider.CUSTOM": ["自訂供應商", "Custom provider"],
  "MOCK": ["本機模擬", "Local simulation"],
  "SANDBOX": ["測試環境", "Sandbox"],
  "PRODUCTION": ["正式環境", "Production"],
  "NOT_CONFIGURED": ["尚未設定", "Not configured"],
  "CONFIGURED": ["已設定", "Configured"],
  "SANDBOX_READY": ["測試環境已就緒", "Sandbox ready"],
  "PILOT_READY": ["試行環境已就緒", "Pilot ready"],
  "PRODUCTION_READY": ["正式環境已就緒", "Production ready"],
  "DEGRADED": ["服務效能降低", "Degraded service"],
  "NOT_REQUIRED": ["無須開立", "Not required"],
  "PENDING": ["待處理", "Pending"],
  "ISSUING": ["開立中", "Issuing"],
  "ISSUED": ["已開立", "Issued"],
  "ISSUE_FAILED": ["開立失敗", "Issue failed"],
  "VOID_PENDING": ["待作廢", "Awaiting void"],
  "VOID_FAILED": ["作廢失敗", "Void failed"],
  "ALLOWANCE_PENDING": ["待開立折讓", "Awaiting allowance"],
  "PARTIALLY_ALLOWED": ["已部分折讓", "Partially credited"],
  "FULLY_ALLOWED": ["已全額折讓", "Fully credited"],
  "ALLOWANCE_FAILED": ["折讓失敗", "Allowance failed"],
  "ALLOWANCE_VOID_PENDING": ["折讓待作廢", "Allowance void pending"],
  "ALLOWANCE_VOIDED": ["折讓已作廢", "Allowance voided"],
  "ALLOWANCE_VOID_FAILED": ["折讓作廢失敗", "Allowance void failed"],
  "RECONCILIATION_REQUIRED": ["待對帳", "Reconciliation required"],
  "MANUAL_REVIEW": ["待人工審核", "Manual review required"],
  "ISSUE": ["開立發票", "Issue invoice"],
  "QUERY": ["查詢發票", "Look up invoice"],
  "ALLOWANCE": ["開立折讓", "Issue allowance"],
  "ALLOWANCE_VOID": ["作廢折讓", "Void allowance"],
  "CARRIER_VALIDATE": ["驗證載具", "Validate carrier"],
  "DONATION_VALIDATE": ["驗證捐贈碼", "Validate donation code"],
  "RECONCILE": ["對帳", "Reconcile"],
  "RUNNING": ["執行中", "Running"],
  "SUCCEEDED": ["已成功", "Succeeded"],
  "RETRY_SCHEDULED": ["已排定重試", "Retry scheduled"],
  "DEAD_LETTERED": ["重試已停止，需人工處理", "Retries stopped; manual attention required"],
  "ENDED": ["已結束", "Ended"],
  "BASE_PLAN": ["基本方案", "Base plan"],
  "ADD_ON": ["加購項目", "Add-on"],
  "CREDIT": ["折抵", "Credit"],
  "DISCOUNT": ["折扣", "Discount"],
  "CUSTOM_SERVICE": ["客製服務", "Custom service"],
} as const;

const messages = {
  "requestId": ["請求編號", "Request ID"],
  "technical": ["技術代碼", "Technical code"],
  "unknown": ["尚無對應說明", "Description unavailable"],
  "taipei": ["台北時間", "Taipei time"],
  "sort": ["排序", "Sort"],
  "refresh": ["重新整理", "Refresh"],
  "loading": ["載入申請中…", "Loading applications…"],
  "total": ["{count} 筆申請", "{count} applications"],
  "updating": ["更新中…", "Updating…"],
  "previous": ["上一頁", "Previous"],
  "next": ["下一頁", "Next"],
  "pageSize": ["每頁", "Page size"],
  "monitor": ["平台整合 · 唯讀監控", "Platform integrations · Read-only monitoring"],
  "einvoice": ["電子發票整合", "Electronic invoice integrations"],
  "readinessNote": ["此頁隱藏商家憑證。目前最高僅驗證至本機模擬階段。", "Merchant credentials are hidden. Verification currently extends only to local simulation."],
  "productionIssue": ["正式環境開立發票", "Production invoice issuance"],
  "evidence": ["本機模擬、測試、試行與正式環境須各自驗證。", "Local simulation, sandbox, pilot, and production each require separate verification."],
  "connections": ["連線狀態", "Connection status"],
  "provider": ["供應商", "Provider"],
  "environment": ["環境", "Environment"],
  "merchantCount": ["商家數", "Merchants"],
  "documents": ["文件狀態", "Document status"],
  "operations": ["操作佇列", "Operation queue"],
  "reconciliation": ["待人工對帳", "Cases awaiting manual reconciliation"],
  "differences": ["發現差異時僅建立案件，由人員核對發票、訂單與付款紀錄。", "Discrepancies open cases for manual review of invoices, orders, and payments."],
  "paused": ["高權限操作暫停", "Privileged actions paused"],
  "gate": ["停用正式連線、強制健康檢查、重試與人工結案，須先完成權限控管、操作理由紀錄與正式介接規格驗證。", "Disabling live connections, forcing health checks, retrying, and closing cases require verified access controls, recorded reasons, and verified production specifications."],
  "empty": ["尚無資料。", "No data yet."],
} as const;

export function adminText(locale: AppLocale, key: keyof typeof messages, values: MessageValues = {}) {
  return interpolateMessage(messages[key][locale === "zh-TW" ? 0 : 1], values);
}

export type AdminCodeKind = "provider" | "operation" | "invoice";

export function describeAdminCode(locale: AppLocale, code: string, kind?: AdminCodeKind) {
  const scoped = kind + "." + code;
  const key = kind === "provider" || Object.hasOwn(codeLabels, scoped) ? scoped : code;
  if (Object.hasOwn(codeLabels, key)) {
    return { label: codeLabels[key as keyof typeof codeLabels][locale === "zh-TW" ? 0 : 1], technicalCode: null };
  }
  if (kind !== "provider" && /^[A-Z][A-Z0-9_]*$/.test(code)) {
    const label = getAdminCodeLabel(locale, code);
    if (label !== code) return { label, technicalCode: null };
  }
  return { label: adminText(locale, "unknown"), technicalCode: code };
}
