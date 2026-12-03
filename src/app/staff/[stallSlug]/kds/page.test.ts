import { existsSync } from "node:fs";
import path from "node:path";
import { redirect } from "next/navigation";
import { expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

it("redirects the encoded staff slug to the existing kitchen board", async () => {
  const file = path.resolve(process.env.STAFF_ENTRY_ORIGINALS ?? ".", "src/app/staff/[stallSlug]/kds/page.tsx");
  expect(existsSync(file)).toBe(true);
  const page = await vi.importActual<{ default: (props: { params: Promise<{ stallSlug: string }> }) => Promise<void> }>(file);
  await page.default({ params: Promise.resolve({ stallSlug: "攤 位&A" }) });
  expect(redirect).toHaveBeenCalledExactlyOnceWith("/kitchen?stall=%E6%94%A4%20%E4%BD%8D%26A");
});
