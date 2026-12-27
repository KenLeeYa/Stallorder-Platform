import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MessageTestProvider } from "@/test/message-test-provider";
import { BoardRefreshError } from "./board-refresh-error";

function render(message: string, busy = false) {
  return renderToStaticMarkup(
    <MessageTestProvider initialLocale="en">
      <BoardRefreshError message={message} busy={busy} onRetry={() => undefined} />
    </MessageTestProvider>,
  );
}

describe("board refresh errors", () => {
  it("announces the failure and offers a localized retry while idle", () => {
    const html = render("Refresh failed");
    expect(html).toContain('role="alert" aria-live="polite"');
    expect(html).toContain("Refresh failed");
    expect(html).toMatch(/<button[^>]*min-h-11[^>]*>Retry<\/button>/);
    expect(html).not.toContain("disabled=");
    expect(render("Refresh failed", true)).toContain("disabled=");
  });

  it("keeps the live region mounted and removes retry on recovery", () => {
    const html = render("");
    expect(html).toContain('aria-live="polite"');
    expect(html).not.toContain("<button");
  });
});
