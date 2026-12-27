import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SharedCatalogBoard } from "./shared-catalog-board";

function source(fileName: string) {
  return readFileSync(new URL(fileName, import.meta.url), "utf8");
}

describe("merchant mobile action bars", () => {
  it("shows the sole stall as text and offers a selector for multiple stalls", () => {
    const render = (names: string[]) => renderToStaticMarkup(createElement(SharedCatalogBoard, {
      currency: "TWD", categories: [], groups: [], products: [],
      stalls: names.map((name, index) => ({ id: String(index), name })),
      onEdit: vi.fn(), onEditCategory: vi.fn(), onEditGroup: vi.fn(), onMore: vi.fn(), onUpdated: vi.fn(),
    }));
    const single = render(["台北店"]);
    expect(single).toContain("台北店");
    expect(single).not.toContain("<select");
    const multi = render(["台北店", "新竹店"]);
    expect(multi).toContain('<select aria-label="管理攤位"');
    expect(multi).toContain("新竹店");
  });

  it("keeps shared catalog actions aligned right without compressing the heading", () => {
    const catalog = source("./shared-catalog-manager.tsx");

    expect(catalog).toContain('data-testid="shared-catalog-actions"');
    expect(catalog).toContain('data-testid="shared-catalog-action-scroller"');
    expect(catalog).toContain('data-testid="shared-catalog-tools"');
    expect(catalog).toContain('data-testid="shared-catalog-create-actions"');
    expect(catalog).toContain('className="hidden xl:inline"');
    expect(catalog).toContain("w-full min-w-0 md:ml-auto md:w-auto md:flex-1");
    expect(catalog).toContain("flex w-full min-w-0 flex-nowrap justify-end gap-1 md:flex-wrap");
    expect(catalog).toContain("<FolderPlus");
    expect(catalog).toContain("<Layers3");
    expect(catalog).toContain("<PackagePlus");
  });

  it("keeps image preview URLs alive after development effect replay", () => {
    const catalog = source("./shared-catalog-manager.tsx");

    expect(catalog).toContain("const publishTimer = window.setTimeout(() => setObjectUrl(nextObjectUrl), 0)");
    expect(catalog).toContain("window.clearTimeout(publishTimer)");
    expect(catalog).toContain("URL.revokeObjectURL(nextObjectUrl)");
  });

  it("uses one responsive stall catalog with a small-screen dialog and independent desktop scrolling", () => {
    const products = source("./merchant-products.tsx");

    expect(products).toContain('aria-haspopup="dialog"');
    expect(products).toContain('role={catalogDialogOpen && compactCatalog ? "dialog" : undefined}');
    expect(products).toContain('aria-modal={catalogDialogOpen && compactCatalog ? true : undefined}');
    expect(products).toContain("md:h-full md:overflow-y-auto md:overscroll-contain");
    expect(products).toContain("min-h-0 flex-1 overflow-y-auto overscroll-contain");
    expect(products).toContain('data-testid="merchant-ordering-qr"');
    expect(products).toContain("mx-auto mt-5 w-full max-w-sm md:mx-0");
  });

  it("keeps QR controls in the sidebar while the tablet catalog is always visible", () => {
    const products = source("./merchant-products.tsx");

    expect(products).toContain('data-testid="merchant-ordering-management"');
    expect(products).toContain("md:static md:z-auto md:block");
    expect(products).not.toContain("md:gap-5 md:block");
    expect(products).toContain('data-testid="merchant-ordering-actions"');
  });

  it("preserves phone note entries and exposes an inline board for larger screens", () => {
    const notes = source("./product-note-groups-manager.tsx");

    expect(notes).toContain('data-testid="product-note-entry-actions"');
    expect(notes).toContain('data-testid="open-reusable-note-navigator"');
    expect(notes).toContain('data-testid="open-note-group-navigator"');
    expect(notes).toContain('data-testid="product-note-inline-board"');
    expect(notes).not.toContain('data-testid="product-note-tools"');
  });
});
