# Production Environment Variables

所有值都由平台 Secret／Environment 管理。`NEXT_PUBLIC_` 只可放可公開的 URL、publishable key 或 Site Key；database、Supabase secret、Turnstile secret、hash secret、OAuth secret、Cron secret 都是 server-only。

## Vercel variables

下表的 `Preview` 指 `Ephemeral Preview Validation` 在每次 PR 執行時產生並只
注入該次部署的隔離值，不是 Vercel 專案的持久 Preview variables；不得把
Production Primary、Production DR 或舊 Staging 連線填入通用 Git Preview。

| Variable | Preview | Production | 敏感 | 用途 |
| --- | --- | --- | --- | --- |
| `DATABASE_URL` | PR 專屬 Branch Transaction Pooler | `<PRODUCTION_DATABASE_URL>` | 是 | Prisma serverless runtime |
| `DIRECT_URL` | PR 專屬 Branch direct/session URL | `<PRODUCTION_DIRECT_URL>` | 是 | Prisma validate／migration-compatible connection |
| `NEXT_PUBLIC_APP_URL` | 配對 Vercel Preview URL | `https://app.qidaigo.com` | 否 | OAuth、CSRF origin、QR links |
| `NEXT_PUBLIC_SUPABASE_URL` | PR 專屬 Branch URL | Production Project URL | 否 | Supabase Auth/browser |
| `NEXT_PUBLIC_SUPABASE_REALTIME_URL` | PR 專屬 Branch URL；與 Auth 相同時可省略 | Production Project URL；與 Auth 相同時可省略 | 否 | Browser Realtime；未設定時沿用 `NEXT_PUBLIC_SUPABASE_URL` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | PR 專屬 Branch publishable key | Production active publishable key | 否 | Browser Supabase client |
| `SUPABASE_SECRET_KEY` | 僅在配對流程需要時注入 Branch secret | Production secret key | 是 | 受信任 server 的 Storage 管理；不得進 client bundle |
| `NEXT_PUBLIC_SUPABASE_FUNCTIONS_URL` | `https://<PR_PREVIEW_PROJECT_REF>.supabase.co/functions/v1` | `https://<PRODUCTION_SUPABASE_PROJECT_REF>.supabase.co/functions/v1` | 否 | Public order Edge API |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | 隔離測試策略；不得用 Production key | `<PRODUCTION_TURNSTILE_SITE_KEY>` | 否 | Turnstile widget |
| `ABUSE_HASH_SECRET` | 單次配對測試用 | GitHub `production` 的 `PRIMARY_ABUSE_HASH_SECRET` | 是 | 候位去重、抽獎裝置與 Circuit B 防濫用雜湊 |
| `TOKEN_DERIVATION_SECRET` | 單次配對測試用 | GitHub `production` 的 `PRIMARY_TOKEN_DERIVATION_SECRET` | 是 | Circuit B 衍生點餐 session 與訂單追蹤 token |
| `TURNSTILE_SECRET_KEY` | 隔離 widget 的測試策略 | GitHub `production` 的 `PRIMARY_TURNSTILE_SECRET_KEY` | 是 | Circuit B 建立及修改訂單時的伺服器端 Siteverify |
| `AUDIT_IP_HASH_SECRET` | 每次流程產生的獨立值 | Production unique secret | 是 | Next.js audit IP HMAC |
| `TRUSTED_CLIENT_IP_HEADER` | `x-forwarded-for` | `x-forwarded-for` | 否 | Vercel 覆寫的單一 client IP header |
| `ALLOW_DEMO_SEED` | `false` | `false` | 否 | Vercel Production 一律拒絕執行示範 seed。其餘環境須明確設為 `true` 且資料庫為 loopback。 |
| `LOCAL_QA_DISABLE_LOGIN_RATE_LIMIT` | `false` | `false` | 否 | Vercel Production 一律保留登入限流。其餘環境須明確設為 `true`、網站使用 HTTP loopback 或 RFC 1918 私有 IPv4，且資料庫為 loopback，才會停用限流。 |
| `CRON_SECRET` | 每次流程產生的獨立值 | Production unique secret | 是 | `/api/cron/report-deliveries` bearer authorization；Supabase Vault 需保存同值供資料庫排程呼叫 |
| `RESEND_API_KEY` | 不注入；Preview 不寄真實郵件 | Production key | 是 | 排程報表寄送 |
| `REPORT_FROM_EMAIL` | 不注入 | 已驗證 qidaigo.com sender | 否 | 報表寄件者 |
| `REPORT_DELIVERY_MODE` | `simulate` | `live` | 否 | 正式不得 simulate |

正式環境建議不設定 `ALLOW_DEMO_SEED` 與 `LOCAL_QA_DISABLE_LOGIN_RATE_LIMIT`。在 `VERCEL_ENV=production` 時，即使誤設為 `true`，seed 仍會中止，登入限流仍會生效。本機 Playwright 可用 `next start` 測試 production build，此時 `NODE_ENV=production` 代表 Next.js 的執行模式。本機 QA 仍須符合上表的旗標與位址限制。`npm run build` 只產生 Prisma Client 並建置 Next.js，不會執行 seed。

本專案沒有 `TRUST_PROXY_HEADERS`；不要新增未實作的 variable。Vercel 官方邊緣層會覆寫 `x-forwarded-for`，程式仍只接受單一合法 IP，拒絕逗號鏈與任意 header 名稱。

### 正式應用發布與 runtime 金鑰

三把金鑰均只供伺服器使用。Production 與通用 Preview 的 Vercel 專案設定刻意不保存這三個名稱。發布時逐一核對 GitHub 來源與作用中 Primary 的 Supabase Edge secret，再將金鑰交給該次 deployment。DR 切換須依實際 backend target 使用各自的來源；Primary 金鑰不可沿用到 DR。

1. `Production Application Release` 的 `apply` job 綁定 GitHub `production` environment。`Export active public-order runtime secrets` step 將上表三個 `PRIMARY_` secrets 傳給匯出腳本。[job 與環境](../.github/workflows/production-application-release.yml#L141-L150) · [step 與逐項對照](../.github/workflows/production-application-release.yml#L270-L276)
2. 腳本去除首尾空白、拒絕空值並遮罩。它讀取 Supabase 同名 secret 的摘要，逐項比對 GitHub 輸入的 SHA-256，要求前兩把金鑰相異，全部通過才匯出無前綴的 runtime 名稱。[名稱與來源](../scripts/export-public-order-runtime-secrets.mjs#L4-L12) · [比對與匯出](../scripts/export-public-order-runtime-secrets.mjs#L18-L44) · [非空檢查](../scripts/export-public-order-runtime-secrets.mjs#L53-L56)
3. `Build application-only Production deployment without assigning domains` 執行 `vercel deploy --prod --skip-domain`，分別以 `-e`（`--env`）注入三把 runtime 金鑰。三者均未使用 `--build-env` 或 `vercel env pull`。部署通過 smoke 後才 promote，並保存目標回讀收據。[建立與注入](../.github/workflows/production-application-release.yml#L281-L308) · [驗證與提升](../.github/workflows/production-application-release.yml#L316-L380) · [收據](../.github/workflows/production-application-release.yml#L389-L398)

另有受保護的 `Production Readiness` 手動發布路徑。`verify-remote` job 也綁定 `production`，使用相同匯出腳本與三個 `-e` 參數。本次 serving deployment 對應上面的 `Production Application Release`。[job](../.github/workflows/production-readiness.yml#L90-L101) · [匯出與部署](../.github/workflows/production-readiness.yml#L281-L310)

| Runtime 名稱 | 讀取位置與格式要求 |
| --- | --- |
| `ABUSE_HASH_SECRET` | 候位與抽獎都先 trim 並拒絕空值，以 HMAC-SHA256 處理裝置識別。與 `TOKEN_DERIVATION_SECRET` 分別產生，依下節規範各使用至少 48 個隨機位元組；這是產生規範，兩個 API 的讀取檢查只要求非空。[候位](../src/server/waitlist/digital-waitlist-service.ts#L45-L52) · [抽獎讀取](../src/app/api/public/lottery-draw/route.ts#L62-L70) · [裝置雜湊](../src/app/api/public/lottery-draw/route.ts#L94-L96) |
| `TOKEN_DERIVATION_SECRET` | Circuit B 讀取時 trim 並拒絕空值，使用它衍生追蹤與 session token。須符合前述獨立高熵要求，且與配對 Edge Function 一致。[讀取](../src/server/public-order/circuit-b-service.ts#L95-L99) · [衍生](../src/server/public-order/circuit-b-service.ts#L202-L225) · [Edge](../supabase/functions/create-order-session/index.ts#L175-L199) |
| `TURNSTILE_SECRET_KEY` | 須為正式 widget 配對的非空 server secret。Circuit B 對字串 trim，未設固定長度，再交給 Siteverify。公開 Site Key 另行設定。[讀取](../src/server/public-order/circuit-b-service.ts#L95-L99) · [建立訂單](../src/server/public-order/circuit-b-service.ts#L433-L439) · [修改訂單](../src/server/public-order/circuit-b-service.ts#L886-L892) · [widget 設定](TURNSTILE_PRODUCTION_SETUP.md) |

預約也會讀取前兩把金鑰，分別處理裝置雜湊與預約憑證；公開訂單的取餐時間 API 同樣依賴防濫用金鑰。出勤模組只有在未設定 `ATTENDANCE_CHALLENGE_SECRET` 時才選用 `TOKEN_DERIVATION_SECRET`，正式環境要求選用的字串 trim 後至少 32 字元。[預約憑證](../src/server/reservations/reservation-service.ts#L99-L116) · [預約裝置](../src/server/reservations/reservation-service.ts#L180) · [取餐時間](../src/app/api/public/orders/%5BtrackingToken%5D/fulfillment-time/route.ts#L61-L74) · [出勤](../src/server/attendance/attendance-service.ts#L50-L59)

### 誤用 Redeploy 時的偵測與回復

正式應用一律經受保護的 Plan／Apply 發布。Vercel dashboard 的 Redeploy、獨立執行 `vercel redeploy` 或 `vercel deploy`，以及由 git push 直接觸發的 Production build，都可能建立缺少三把 runtime 金鑰的新 deployment。缺少 `ABUSE_HASH_SECRET` 時，候位加入與抽獎各回 HTTP 503。缺少衍生金鑰時，Circuit B 無法產生預期 token；缺少 Turnstile secret 時，依賴該路徑的公開表單無法完成伺服器驗證。

| 不建立業務資料的同源探測 | 可判讀的結果 |
| --- | --- |
| `POST /api/public/lottery-draw`，帶合法格式的全新裝置 UUID，以及符合長度（40–200 字元）、從未核發的合成 session 字串。勿用真實 session。 | 缺 abuse secret 時，在查詢前回 `503 LOTTERY_UNAVAILABLE`。有載入時，唯讀查詢找不到 session，回 `404 SESSION_NOT_FOUND`，在抽獎 RPC 前結束。[格式](../src/app/api/public/lottery-draw/route.ts#L17-L21) · [檢查順序](../src/app/api/public/lottery-draw/route.ts#L45-L99) · [404 對照](../supabase/functions/_shared/public-order-errors.ts#L104) |
| `POST /api/public/waitlist`，使用已確認不存在的攤位 UUID、全新裝置 UUID 和符合 schema 的測試人數、顯示名稱。無法確認攤位不存在時，略過此探測。 | 缺 abuse secret 時回 `503 DIGITAL_WAITLIST_UNAVAILABLE`；有載入時回 `404 WAITLIST_STALL_NOT_FOUND`，RPC 在寫入前結束。[欄位](../src/server/waitlist/digital-waitlist-contract.ts#L8-L13) · [HMAC 與 RPC](../src/server/waitlist/digital-waitlist-service.ts#L63-L81) · [SQL 提前返回](../supabase/migrations/20260821012142_digital_waitlist_foundation.sql#L347-L358) |

只記 HTTP 狀態與錯誤代碼。400 或來源檢查的 403 發生在金鑰讀取之前；上述兩個 404 僅證明請求通過 abuse secret 的非空檢查。另核對正式 alias、deployment ID、Plan／Apply 收據，以及三把金鑰的匯出 step。Turnstile 配對與 token 衍生的功能驗證使用隔離測試環境。

誤部署時，先核對受影響的正式 alias、project、部署與來源 commit。依回復手冊，取得當次授權後，將 alias 提升回已重新驗證、後端相容的健康 deployment，或經受保護流程重新執行 Plan／Apply。回讀正式 alias 與 target 指向的 ID，再驗證登入、health 與上述受影響的 API。[正式回復](PRODUCTION_ROLLBACK.md) · [事故後驗證要求](incidents/2026-09-12-dr-production-outage.md)

### Preview 與查核證據

Preview 不配置這三把正式金鑰。配對的 PR 測試流程為前兩項產生單次隔離金鑰，注入該次 Vercel deployment 與配對的測試 Edge。需要測 Turnstile 時，使用獨立測試 widget 及其測試金鑰，並核對要測的伺服器路徑；Edge 測試設定只適用於該隔離分支。[產生](../.github/workflows/ephemeral-preview.yml#L125-L142) · [部署注入](../.github/workflows/ephemeral-preview.yml#L563-L565) · [Edge 測試設定](../scripts/configure-preview-order-runtime.ts#L12-L25)

查核日期為 **2026-12-03**。GitHub Secrets API 在 `environments/production/secrets` 列出的三個來源名稱及 `updated_at` 如下。相同 repository 的 `actions/secrets` 與 `environments/Preview/secrets` 均未列出這三個來源名稱或其無前綴名稱；Vercel 專案設定的 Production、Preview 也均未列出三個無前綴名稱。

| GitHub `production` secret | `updated_at`（UTC） |
| --- | --- |
| `PRIMARY_ABUSE_HASH_SECRET` | 2026-09-07T06:17:19Z |
| `PRIMARY_TOKEN_DERIVATION_SECRET` | 2026-09-07T06:17:20Z |
| `PRIMARY_TURNSTILE_SECRET_KEY` | 2026-09-07T06:17:21Z |

2026-12-16 查核時，正式 alias 與 Production target 均指向 `dpl_8ReVGAAZePsGod57wnh7fL52EcVK`，正式版本端點回報提交 `7ca9ed27`。該次提升使用 Plan `49711371950`。[Plan](https://github.com/KenLeeYa/Stallorder-Platform/actions/runs/49711371950) · [目前正式部署](PRODUCTION_ROLLBACK.md#current-serving-primary)

## Supabase Edge secrets

| Variable | Staging | Production | 敏感 |
| --- | --- | --- | --- |
| `ABUSE_HASH_SECRET` | 獨立高熵值 | 不同的獨立高熵值 | 是 |
| `TOKEN_DERIVATION_SECRET` | 獨立高熵值 | 不同的獨立高熵值 | 是 |
| `TURNSTILE_SECRET_KEY` | Staging secret | `<PRODUCTION_TURNSTILE_SECRET_KEY>` | 是 |
| `TURNSTILE_EXPECTED_HOSTNAME` | 實際 staging hostname | `app.qidaigo.com` | 否 |
| `TURNSTILE_ALLOW_TEST_KEYS` | 明確 staging policy | `false` | 否 |
| `PUBLIC_APP_ORIGINS` | 精確 Preview／staging origins | `https://app.qidaigo.com` | 否 |
| `TRUSTED_CLIENT_IP_HEADER` | `cf-connecting-ip` | `cf-connecting-ip` | 否 |
| `APP_ENV` | `staging` | `production` | 否 |

`ABUSE_HASH_SECRET` 與 `TOKEN_DERIVATION_SECRET` 不可相同。若授權自動產生，使用至少 48 random bytes；命令輸出直接導入 Secret 管理，不回顯到報告。

## GitHub Environment secrets／variables

`Preview` Environment 設定：

- Secret `SUPABASE_ACCESS_TOKEN`
- Secret `VERCEL_TOKEN`
- Secret `VERCEL_AUTOMATION_BYPASS_SECRET`
- Variable `SUPABASE_PARENT_PROJECT_REF`
- Variable `VERCEL_ORG_ID`
- Variable `VERCEL_PROJECT_ID`

一般化 Preview 閘門（ADR-009 c-2、D1+D2）：`APP_PREVIEW` 只在 `pull_request`、head 與 base 皆為本儲存庫、base 為 `main`、head 分支符合允許清單 `codex/`、`ux/`、`docs/`、`ci/` 格式（精確例外為 #478 搭配完整分支名 `feat/app-pwa-customer-entry-20261219`、#479 搭配完整分支名 `feat/app-offline-push-skeleton-20261219`，#481 搭配完整分支名 `fix/qr-locale-fallback-20261219`，及 #480 搭配完整分支名 `feat/app-capacitor-scaffold-20261219`，及 #505 搭配完整分支名 `codex/linepay-disclosure-20261230`；#480 關閉後移除該例外；其他 `feat/` 與 `fix/` 仍拒絕）、PR 作者為儲存庫擁有者且 PR 非 draft 時成立；不使用逐 PR 變數或 `REVIEWED_PREVIEW_SOURCE`。每個 validate 執行都由 `Preview` Environment 的 required reviewer（儲存庫擁有者）核准後才開始。僅包含文件路徑的 PR（`*.md`、`*.mdx`、`docs/` 段落、`LICENSE*`、`NOTICE*`，但不含 `SKILL.md`、`AGENTS.md`、`CLAUDE.md`、`.agents/**`、`.github/**`）且符合上述閘門時，Preview `validate` 工作會略過；分類失敗或不符閘門時一律不略過（fail-closed），仍執行 `validate`。

`production` Environment 設定：

- Secret `SUPABASE_ACCESS_TOKEN`
- Variable `SUPABASE_PROJECT_REF`

`production` Environment 另外設定：

- Secret `PRODUCTION_TEST_QR_URL`（同源專用 `/q/<token>`，不得回顯 token）

`production-readiness.yml` uses the access token to obtain a short-lived
Postgres login role through the linked IPv4 Supavisor endpoint. A long-lived
`SUPABASE_DB_PASSWORD` secret is not required by this workflow.

`production-readiness.yml` 預設只做 migration list、dry-run 與 lint；只有手動選擇
`apply_migrations=true` 且前置檢查全部成功時，才會套用 Production migration。
Apply 會要求 `PRODUCTION_TEST_QR_URL`，在 promote 前部署並以
`supabase functions list` 驗證所有 repository Edge Functions，最後執行不可略過
專用 QR 的 Production smoke。
Production Environment 應設定必要 reviewer。

## Supabase Auth provider

Google OAuth Client Secret 只放 Supabase Auth provider 設定；Preview 與 Production redirect URI 分開 allow list。不得建立 `NEXT_PUBLIC_GOOGLE_CLIENT_SECRET`。

## 驗證與輪替

設定後只列 variable 名稱與環境，不匯出值。每次 rotate database password、Supabase key、Turnstile、hash、Cron 或寄信 key 後，重新部署對應環境並執行 smoke test；記錄輪替時間與 operator，不記錄舊值或新值。
