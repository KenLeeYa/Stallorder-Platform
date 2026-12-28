# 滿版形象登入頁（2026-09-09）

狀態：Implemented。正式發布須以本次相同 commit/tree 的 CI、配對 Preview、Production Application Release Plan/Apply 收據及上線回查為準。

## 使用者接受的呈現

形象圖覆蓋登入視窗。PR #485 調整登入控制項的配置。商家 `/login` 與員工 `/staff/login` 使用同一個 `LoginShell`，保留各自的角色標題與說明。這只取代登入頁原本置中的登入卡片，不啟用先前獨立保留的全站介面重設計。

`picture` 依 4:3 視窗比例選用橫式或直式 WebP。場景維持原始比例並依視窗裁切，桌面版依對應圖片的內螢幕邊界定位平板；登入文字由 HTML 呈現，可選取、翻譯、聚焦與操作。手機背景使用同場景直式版本，移除易被裁切的浮動大字，保留實體品牌招牌。橫式素材 1672×941、175242 bytes，直式素材 941×1672、157226 bytes；每次只載入符合比例的素材。圖片為此次使用者委託生成，原稿另行保留。

## 互動與相依界線

- Batch A 草稿在寬度低於 1000 CSS px 的登入連結與按鈕保留上下各 12px 捲動邊距，避免瀏覽器將控制項捲至視窗邊緣時裁切。密碼表單水平內距取 1.5rem 與視窗寬度 6% 的較小值。以 320、390、768px 寬及 320px 高測試整頁捲動、200% 文字、關閉按鈕對齊與送出按鈕可達性。
- 視窗寬度低於 1000 CSS px 時，登入卡片依內容自動增高，由整頁捲動。寬度達 1000 CSS px 時，登入控制項放在中央平板內，內容超出時在平板內捲動。兩種版面都須讓使用者在多個登入 provider、錯誤提示或文字放大時操作所有入口。工具列避開頂部安全區，保留首頁、語言與深色模式控制。
- 密碼登入沿用原生 dialog 的 top layer；限制最大高度以容納短螢幕，關閉與送出控制保留至少 44px。開啟聚焦電子郵件、Escape 關閉、焦點返回入口。
- 深色模式變更真正的螢幕與工具列表面，背景照片保持一致。圖片替代文字涵蓋既有六種介面語言。
- 登入 provider、OAuth-only／legacy policy、商家申請 URL、`next`、錯誤代碼、session 確認與本機測試帳號的 Production 限制全部沿用既有伺服器及認證實作。
- 沒有 schema/migration、Supabase Edge Functions、環境變數、金流、訂單或供應商整合變更。

## 驗收與發布

發布前 npm audit 回報 7 個相依性問題（1 Critical、4 High、2 Moderate），因此先停止遠端推送。此次一併更新 Next.js／eslint-config-next 至 16.3.4、sharp 及既有 override 至 0.35.4 系列、Vitest 至 4.1.11 系列，並在原有相容範圍更新 js-yaml 鎖定版本。沒有使用 `npm audit fix --force`、降級 Wrangler 或放寬 audit 門檻；更新後必須重跑完整檢查與建置。

修補依據為維護者的 [Next.js Windows 公告](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36)、[Next.js AVIF 公告](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4)、[sharp 公告](https://github.com/lovell/sharp/security/advisories/GHSA-rgj7-g3m4-5g8c)、[Vitest 公告](https://github.com/vitest-dev/vitest/security/advisories/GHSA-82fw-gwwq-j7x9) 與 [js-yaml 公告](https://github.com/nodeca/js-yaml/security/advisories/GHSA-2883-xcg3-v3hh)。這是解除此次發布安全阻擋所需的相依性修補，應用程式行為仍限於上述登入頁呈現。

穩定規則：`LOGIN-001`、`QA-LOGIN-01`，相依 `ADM-005`、`ADM-007`。

- `e2e/login-smoke.spec.ts`：兩種入口於 320/390/768/1440px 的圖片載入、滿版覆蓋、320/390/768px 自動高度卡片與整頁捲動、1440px 平板內部捲動、44px 入口與無水平溢位；保留原有焦點、dialog、Owner/Staff 真實 session 案例。
- `src/components/login-form.test.tsx`、`src/lib/login-routing.test.ts`、`src/lib/message-catalog.test.ts`：角色、語系、provider、申請 URL、錯誤映射及路由。
- 最後候選另檢查橫式手機、寬螢幕、六語、深色模式、200% 文字與 API 錯誤後的輸入及 next 保留。未連接 DB 的本機 UI 測試不能代替配對 Preview 的真實登入流程。

舊版平板配置在 360×740px 且顯示 Google 入口時，瀏覽器將帳密按鈕捲到可視區邊緣會產生 0.296875px 的底部裁切。CI 與配對 Preview 均已重現；螢幕捲動容器保留 12px `scroll-padding-block`，使按鈕捲入完整可視範圍。PR #485 後，360×740px 改驗證整頁捲動後按鈕完整可見，保留鍵盤焦點及 dialog 斷言。

發布 CI 另揭露既有套餐測試的冷載入競態：`openSharedCatalogProductActions` 在桌面搜尋欄尚未出現時，會立即誤選手機入口並等待逾時。共用測試 helper 改為先等待桌面搜尋欄、已開啟導覽或手機開啟按鈕其中一項可見，再選擇既有操作路徑。延遲載入桌面／手機 DOM 的獨立重現確認修補前桌面失敗、修補後兩者通過；商品搜尋、操作、刪除與結果斷言不變，也未修改應用程式商品介面。

本次應用程式發布使用既有 `.github/workflows/production-application-release.yml`，由新的 main/staging 同樹 Plan 綁定 Apply。它先建置未綁正式網域的 Production deployment，通過 smoke 才 promote，正式 smoke 失敗時依既有 workflow 回復 alias。未包含資料庫／Edge 變更，因此不執行它們的 Apply。配對 Preview 與 CI 仍保留隔離資料庫及完整相依回歸；發布後核對實際 deployment SHA、Plan ID、正式登入畫面與 health，另讀取 DR readiness，不將歷史收據當成本次證據。
