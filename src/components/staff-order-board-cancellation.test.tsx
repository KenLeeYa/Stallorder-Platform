import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { StaffOrderCancellationDialog } from "./staff-order-board-cancellation";

function render(detail: string, code: string, busy = false) {
  return renderToStaticMarkup(<StaffOrderCancellationDialog
    updatingOrderId={busy ? "id" : null}
    controller={{
      pending: {
        id: "id", orderNo: "A1", customerName: "Test",
        reason: "OTHER", detail, managerAuthorizationCode: code,
      },
      requiresAuthorizationCode: true,
      open: vi.fn(), reconcile: vi.fn(), setReason: vi.fn(), setDetail: vi.fn(),
      setManagerAuthorizationCode: vi.fn(), dismiss: vi.fn(), confirm: vi.fn(),
    }}
  />);
}

describe("staff cancellation dialog", () => {
  it.each([["  ", "123456", true], ["detail", "", true], ["detail", "123456", false]] as const)(
    "only validates confirmation for detail %j and code %j", (detail, code, disabled) => {
      const html = render(detail, code);
      const buttons = html.match(/<button[^>]*>/g)!;
      expect(buttons[0]).not.toContain(' disabled=""');
      expect(buttons[1].includes(' disabled=""')).toBe(disabled);
      expect(html).toContain("不會自動退款");
    },
  );

  it("locks both actions while submitting", () => {
    expect(render("detail", "123456", true).match(/<button[^>]* disabled=""/g)).toHaveLength(2);
  });
});
