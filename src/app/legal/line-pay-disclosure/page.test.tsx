import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LinePayDisclosurePage from "./page";

describe("LINE Pay disclosure page for 越好吃一中店", () => {
  const html = renderToStaticMarkup(<LinePayDisclosurePage />);

  it("discloses store information without inventing contact details", () => {
    expect(html).toContain("商店資訊");
    expect(html).toContain("越好吃一中店");
    expect(html).toContain("週二公休；其餘 14:00-19:00（以點餐頁公告為準）");
    for (const label of ["地址", "客服電話", "客服 Email"]) {
      expect(html).toMatch(new RegExp(`>${label}</dt><dd[^>]*>【待填】</dd>`));
    }
    expect(html.match(/【待填】/g)).toHaveLength(4);
    expect(html).not.toContain("台中市北區一中街112號");
    expect(html).not.toMatch(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    expect(html).not.toMatch(/\d{2,4}-\d{3,4}-\d{4}/);
  });

  it("visibly marks unconfirmed policy as a non-effective draft", () => {
    expect(html).toContain("草稿｜商家政策待確認，尚未生效");
    expect(html).toContain("不作為正式交易條款");
  });

  it("discloses shopping notes and cancellation/refund terms", () => {
    expect(html).toContain("購物須知");
    expect(html).toContain("訂單成立以系統訂單編號為準");
    expect(html).toContain("商品價格以點餐頁公告為準");
    expect(html).toContain("退貨與取消退款說明");
    expect(html).toContain("依法享有的權利");
    expect(html).toContain("符合法定合理例外情事且已事先告知");
    expect(html).toContain("七日解除權");
    expect(html).toContain("取消或退款請透過【待填】聯繫本店");
    expect(html).toContain("退款方式及處理時程待商家確認");
    expect(html).toContain("補做、更換或退款");
    expect(html).not.toContain("接單製作後原則上不接受退貨");
    expect(html).not.toContain("取消訂單須於接單前");
    expect(html).not.toContain("請於當日聯繫本店");
  });

  it("discloses the service terms summary under anchor sections", () => {
    expect(html).toContain("服務條款摘要");
    expect(html).toContain("正式服務條款及適用方式待商家確認");
    expect(html).toContain("個人資料之蒐集及利用方式");
    expect(html).toContain("不溯及影響已成立交易");
    expect(html).not.toContain("即視為同意");
    expect(html).not.toContain("並自公告時生效");
    expect(html).toContain('lang="zh-TW"');
    expect(html).toContain('id="store-info"');
    expect(html).toContain('id="shopping-notes"');
    expect(html).toContain('id="cancellation-refund"');
    expect(html).toContain('id="terms-summary"');
  });
});