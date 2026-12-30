import type { Metadata } from "next";
import { Store } from "lucide-react";

export const metadata: Metadata = {
  title: "商店資訊、購物須知與退貨說明｜越好吃一中店",
  description: "越好吃一中店線上點餐商店資訊、購物須知、退貨與取消退款說明及服務條款摘要。",
};

const storeInfoItems = [
  { label: "商店名稱", value: "越好吃一中店" },
  { label: "地址", value: "【待填】" },
  { label: "營業時間", value: "14:00-19:00（以點餐頁公告為準）" },
  { label: "客服電話", value: "【待填】" },
  { label: "客服 Email", value: "【待填】" },
];

const sections = [
  {
    id: "shopping-notes",
    title: "購物須知",
    items: [
      "本店提供線上點餐與付款服務。",
      "訂單成立以系統訂單編號為準。",
      "現點現做，請依取餐時間取餐；外送訂單依預估時間送達。",
      "商品價格以點餐頁公告為準。",
    ],
  },
  {
    id: "cancellation-refund",
    title: "退貨與取消退款說明",
    items: [
      "本店商品屬易腐敗食品，接單製作後原則上不接受退貨。",
      "取消訂單須於接單前，透過【待填】聯繫本店。",
      "已付款訂單經取消後，退款將以原付款方式退回，入帳時間依支付機構作業時間為準。",
      "若商品有瑕疵或缺漏，請於當日聯繫本店，本店將依情況補做、更換或退款。",
    ],
  },
  {
    id: "terms-summary",
    title: "服務條款摘要",
    items: [
      "使用本店線上點餐服務，即視為同意購物須知與取消退款說明。",
      "訂購所提供的個人資料，僅用於訂單處理、取餐通知與客服聯繫。",
      "本店保留修改上述說明之權利，修改後將於本頁公告，並自公告時生效。",
    ],
  },
] as const;

export default function LinePayDisclosurePage() {
  return (
    <main lang="zh-TW" className="min-h-screen bg-stone-50 text-stone-950">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-7 md:px-8">
          <div className="flex items-center gap-3 text-teal-800">
            <Store className="h-7 w-7" aria-hidden="true" />
            <span className="text-sm font-semibold">越好吃一中店</span>
          </div>
          <h1 className="mt-3 text-3xl font-semibold">商店資訊、購物須知與退貨說明</h1>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            本頁公開越好吃一中店線上點餐之商店資訊、購物須知、退貨與取消退款說明及服務條款摘要。
          </p>
          <nav aria-label="本頁目錄" className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold text-teal-800">
            <a href="#store-info" className="inline-flex min-h-11 items-center">商店資訊</a>
            {sections.map((section) => (
              <a key={section.id} href={`#${section.id}`} className="inline-flex min-h-11 items-center">
                {section.title}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-8 px-4 py-7 md:px-8">
        <section aria-labelledby="store-info-title">
          <h2 id="store-info-title" className="text-xl font-semibold">商店資訊</h2>
          <dl id="store-info" className="mt-4 divide-y divide-stone-200 border-y border-stone-200 bg-white">
            {storeInfoItems.map((item) => (
              <div key={item.label} className="grid gap-1 px-4 py-3 sm:grid-cols-[8rem_1fr] sm:gap-4">
                <dt className="text-sm font-semibold text-stone-700">{item.label}</dt>
                <dd className="text-sm leading-6 text-stone-950">{item.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs leading-5 text-stone-500">待填項目填寫完成後，將更新公告於本頁。</p>
        </section>

        {sections.map((section) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}>
            <h2 id={`${section.id}-title`} className="text-xl font-semibold">{section.title}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-stone-700">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}