"use client";

import { useMerchantMessages } from "@/lib/messages/merchant-client";
import type { MessageValues } from "@/lib/message-catalog";
import type { MerchantMessageKey } from "@/lib/messages/merchant";
import { ProductAvailabilityButton, ProductAvailabilityEditor } from "@/components/product-availability-editor";
import type { StockAssignment } from "@/components/product-stock-editor";
import { isProductSoldOut } from "@/lib/product-availability";
import { type FormEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Boxes,
  Check,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  FolderPlus,
  GitBranch,
  ImageUp,
  Languages,
  Layers3,
  MoreHorizontal,
  PackageOpen,
  PackagePlus,
  Pencil,
  Plus,
  Save,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useOptionalOperationsAuthority } from "@/components/operations-query-provider";
import { SharedCatalogBoard } from "@/components/shared-catalog-board";
import { ProductImage } from "@/components/product-image";
import { SettingsFeedbackDialog, type SettingsFeedbackKind } from "@/components/settings-feedback-dialog";
import { readApiJson } from "@/lib/api-response";
import { prepareProductImageForUpload } from "@/lib/client-product-image";
import { csrfFormHeaders, csrfHeaders } from "@/lib/csrf-client";
import { buildCatalogCsvErrorReport, type CatalogCsvRowError } from "@/lib/catalog-csv-client";
import { localizedCatalogName } from "@/lib/catalog-localization";
import {
  getTranslationLocaleOptions,
  type TranslationLocale,
} from "@/lib/enabled-locales";
import {
  focusFirstInvalidField,
  parseFieldErrors,
  withoutFieldError,
} from "@/lib/form-field-errors";
import { formatMoney as formatRawMoney } from "@/lib/money";
import {
  ProductNoteGroupsManager,
  type ProductNoteGroupView,
  type ReusableProductNoteView,
} from "@/components/product-note-groups-manager";
import type {
  ProductBundleChoiceGroupView,
  ProductBundleChoiceView,
  ProductKindValue,
} from "@/lib/product-bundle-types";

type TaxonomyTranslation = { locale: string; name: string };
type Category = { id: string; name: string; sortOrder: number; isActive: boolean; translations: TaxonomyTranslation[] };
type Group = { id: string; categoryId: string; name: string; sortOrder: number; isActive: boolean; translations: TaxonomyTranslation[] };
type Assignment = {
  stockRemaining?: number | null;
  stockVersion?: number;
  id: string;
  stallId: string;
  priceOverride: number | null;
  isEnabled: boolean;
  isSoldOut: boolean;
  soldOutUntil?: string | null;
  sortOrder: number;
  checkoutUpsellSelected: boolean;
};
type Product = {
  id: string;
  categoryId: string;
  groupId: string | null;
  name: string;
  description: string;
  defaultPrice: number;
  kind: ProductKindValue;
  imageUrl: string | null;
  isOrderDiscountEligible: boolean;
  isLotteryEligible: boolean;
  sortOrder: number;
  isActive: boolean;
  translations: Array<{ locale: string; name: string; description: string }>;
  stallProducts: Assignment[];
  bundleChoiceGroups: ProductBundleChoiceGroupView[];
};
type Catalog = { categories: Category[]; groups: Group[]; products: Product[] };
type Stall = { id: string; name: string; isActive: boolean };
type CategoryDraft = Omit<Category, "id"> & { id?: string };
type GroupDraft = Omit<Group, "id"> & { id?: string };
type ProductDraft = Omit<Product, "id" | "bundleChoiceGroups" | "defaultPrice"> & {
  id?: string;
  stallIds: string[];
  isSoldOut: boolean;
  defaultPrice: number | "";
};
type BundleChoiceGroupDraft = Omit<ProductBundleChoiceGroupView, "id" | "choices"> & { id?: string };
type BundleChoiceDraft = Omit<ProductBundleChoiceView, "id" | "componentProduct" | "priceDelta"> & {
  id?: string;
  priceDelta: number | "";
};
type ImportPreview = {
  file: File;
  totalCount: number;
  validCount: number;
  invalidCount: number;
  previewRows: Array<{ id: string | null; category: string; group: string | null; name: string; price: number; stallCodes: string[] }>;
  errors: CatalogCsvRowError[];
};

type TaxonomyAction =
  | { kind: "CATEGORY"; item: Category; index: number }
  | { kind: "GROUP"; item: Group; categoryId: string; index: number; siblings: Group[] };

type CatalogNavigatorLevel =
  | { kind: "CATEGORIES" }
  | { kind: "GROUPS"; categoryId: string }
  | { kind: "PRODUCTS"; categoryId: string; groupId: string | null };

type CatalogNavigatorAction = TaxonomyAction | {
  kind: "PRODUCT";
  item: Product;
  categoryId: string;
  groupId: string | null;
  index: number;
  siblings: Product[];
};

type ProductImageCrop = { positionX: number; positionY: number; zoom: number };
type ImageFeedback = { kind: "success" | "error"; text: string };

type BundleComponentIssue = {
  stallId: string;
  stallName: string;
  reason: string;
};

type BundleStallVisibility = {
  stallId: string;
  stallName: string;
  visible: boolean;
  reasons: string[];
};

type TranslateLabel = (value: string) => string;
type TranslateMessage = (key: MerchantMessageKey, values?: MessageValues) => string;

function productUnavailableReason(
  product: Product | undefined,
  stallId: string,
  categories: Category[],
) {
  if (!product) return "商品不存在";
  if (!product.isActive) return "商品已售完";
  if (categories.find((category) => category.id === product.categoryId)?.isActive === false) {
    return "商品分類已停用";
  }
  const assignment = product.stallProducts.find((item) => item.stallId === stallId);
  if (!assignment) return "未分派";
  if (!assignment.isEnabled) return "分派未啟用";
  if (isProductSoldOut(assignment)) return "已售完";
  return null;
}

function productIsSoldOut(product: Pick<Product, "isActive" | "stallProducts">) {
  return !product.isActive
    || (product.stallProducts.length > 0
      && product.stallProducts.every((assignment) => isProductSoldOut(assignment)));
}

function getBundleComponentIssues(
  bundleProduct: Product,
  componentProduct: Product | undefined,
  stalls: Stall[],
  categories: Category[],
  translateLabel: TranslateLabel,
): BundleComponentIssue[] {
  return bundleProduct.stallProducts.flatMap((assignment) => {
    const reason = productUnavailableReason(componentProduct, assignment.stallId, categories);
    if (!reason) return [];
    return [{
      stallId: assignment.stallId,
      stallName: stalls.find((stall) => stall.id === assignment.stallId)?.name ?? assignment.stallId,
      reason: translateLabel(reason),
    }];
  });
}

function getBundleStallVisibility(
  bundleProduct: Product,
  products: Product[],
  stalls: Stall[],
  categories: Category[],
  translateLabel: TranslateLabel,
  translateMessage: TranslateMessage,
): BundleStallVisibility[] {
  return bundleProduct.stallProducts.map((assignment) => {
    const stall = stalls.find((item) => item.id === assignment.stallId);
    const reasons = new Set<string>();
    if (!bundleProduct.isActive) reasons.add(translateLabel("套餐已售完"));
    if (categories.find((category) => category.id === bundleProduct.categoryId)?.isActive === false) {
      reasons.add(translateLabel("套餐分類已停用"));
    }
    if (!stall?.isActive) reasons.add(translateLabel("攤位已停用"));
    if (!assignment.isEnabled) reasons.add(translateLabel("套餐分派未啟用"));
    if (isProductSoldOut(assignment)) reasons.add(translateLabel("套餐已售完"));
    if (bundleProduct.bundleChoiceGroups.length === 0) reasons.add(translateLabel("尚未設定套餐群組"));

    for (const group of bundleProduct.bundleChoiceGroups) {
      const availableCount = group.choices.filter((choice) => (
        choice.isEnabled
        && !productUnavailableReason(
          products.find((product) => product.id === choice.componentProductId),
          assignment.stallId,
          categories,
        )
      )).length;
      const requiredCount = group.minSelections;
      if (availableCount < requiredCount) {
        reasons.add(translateMessage("「{value0}」至少需 {value1} 個可用商品，目前 {value2} 個", { value0: group.name, value1: requiredCount, value2: availableCount }));
      }
    }

    return {
      stallId: assignment.stallId,
      stallName: stall?.name ?? assignment.stallId,
      visible: reasons.size === 0,
      reasons: [...reasons],
    };
  });
}

function bundleComponentOptionLabel(
  product: Product,
  issues: BundleComponentIssue[],
  assignedStallCount: number,
  translateMessage: TranslateMessage,
) {
  if (assignedStallCount === 0) return translateMessage("{value0}（套餐尚未分派攤位）", { value0: product.name });
  if (issues.length === 0) return product.name;
  if (assignedStallCount === 1) {
    return `${product.name}（${issues[0]?.stallName}：${issues[0]?.reason}）`;
  }
  return translateMessage("{value0}（{value1}/{value2} 個套餐攤位不可用）", { value0: product.name, value1: issues.length, value2: assignedStallCount });
}

const subscribeToHydration = () => () => {};

export function SharedCatalogManager({
  organizationId,
  operatingMode,
  currency,
  stalls,
  initialCatalog,
  initialNoteGroups,
  initialReusableNotes,
  enabledTranslationLocales,
  aiTranslationConfigured,
  aiTranslationProviderLabel,
  versionsHref,
  initialProductId,
  onCatalogChanged,
  onProductEditorClose,
}: {
  organizationId: string;
  operatingMode: "SINGLE_STALL" | "MULTI_STALL";
  currency: string;
  stalls: Stall[];
  initialCatalog: Catalog;
  initialNoteGroups: ProductNoteGroupView[];
  initialReusableNotes: ReusableProductNoteView[];
  enabledTranslationLocales: TranslationLocale[];
  aiTranslationConfigured: boolean;
  aiTranslationProviderLabel: string;
  versionsHref?: string;
  initialProductId?: string;
  onCatalogChanged?: () => void;
  onProductEditorClose?: () => void;
}) {
  const { locale, m, label } = useMerchantMessages();
  const authority = useOptionalOperationsAuthority();
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!toolsOpen) return;
    function dismiss(event: Event) {
      if (event.target instanceof Node && !toolsRef.current?.contains(event.target)) setToolsOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [toolsOpen]);
  const live = useRef(true);
  useLayoutEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const captureAuthority = () => { const valid = authority?.capture(); return () => live.current && (valid?.() ?? true); };
  const denyResponse = (response: Response) => { if ([401, 403, 404].includes(response.status)) authority?.deny(); };
  const formatMoney = (amount: number, selectedCurrency = currency) => formatRawMoney(amount, selectedCurrency, locale);
  const singleStallMode = operatingMode === "SINGLE_STALL";
  const [catalog, setCatalog] = useState(initialCatalog);
  const [catalogNavigatorOpen, setCatalogNavigatorOpen] = useState(false);
  const [catalogNavigatorLevel, setCatalogNavigatorLevel] = useState<CatalogNavigatorLevel>({ kind: "CATEGORIES" });
  const [catalogNavigatorAction, setCatalogNavigatorAction] = useState<CatalogNavigatorAction | null>(null);
  const interactive = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [noteGroups, setNoteGroups] = useState(initialNoteGroups);
  const [reusableNotes, setReusableNotes] = useState(initialReusableNotes);
  const [noteGroupsRevision, setNoteGroupsRevision] = useState(0);
  const [categoryDraft, setCategoryDraft] = useState<CategoryDraft | null>(null);
  const [groupDraft, setGroupDraft] = useState<GroupDraft | null>(null);
  const initialProduct = initialCatalog.products.find((row) => row.id === initialProductId);
  const [productDraft, setProductDraft] = useState<ProductDraft | null>(() => initialProduct ? { ...initialProduct, isSoldOut: productIsSoldOut(initialProduct), stallIds: [] } : null);
  const [availabilityTarget, setAvailabilityTarget] = useState<{ stallId: string; productId: string; name: string } | null>(null);
  function applyAvailabilityUpdates(stallId: string, rows: StockAssignment[]) {
    if (!captureAuthority()()) return;
    onCatalogChanged?.();
    const updateAssignments = (assignments: Assignment[], productId: string) => {
      const changed = rows.find((row) => row.productId === productId);
      return changed ? assignments.map((assignment) => assignment.stallId === stallId ? { ...assignment,
        stockRemaining: changed.stockRemaining, stockVersion: changed.stockVersion,
        isSoldOut: changed.isSoldOut, soldOutUntil: changed.soldOutUntil, isEnabled: changed.isEnabled,
      } : assignment) : assignments;
    };
    setCatalog((current) => ({ ...current, products: current.products.map((product) => ({ ...product, stallProducts: updateAssignments(product.stallProducts, product.id) })) }));
    setProductDraft((current) => current?.id ? { ...current, stallProducts: updateAssignments(current.stallProducts, current.id) } : current);
    setCatalogNavigatorAction((current) => current?.kind === "PRODUCT" ? { ...current, item: { ...current.item, stallProducts: updateAssignments(current.item.stallProducts, current.item.id) } } : current);
  }
  const [productImageFile, setProductImageFile] = useState<File | null>(null);
  const [imageFeedback, setImageFeedback] = useState<ImageFeedback | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [assignmentProduct, setAssignmentProduct] = useState<Product | null>(null);
  const [assignmentStallIds, setAssignmentStallIds] = useState<string[]>([]);
  const [bundleProductId, setBundleProductId] = useState<string | null>(null);
  const [bundleChoiceGroupDraft, setBundleChoiceGroupDraft] = useState<BundleChoiceGroupDraft | null>(null);
  const [bundleChoiceDraft, setBundleChoiceDraft] = useState<BundleChoiceDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(initialProductId && !initialProduct ? label("商品已變更，請返回清單重新整理。") : "");
  const [messageKind, setMessageKind] = useState<SettingsFeedbackKind>(initialProductId && !initialProduct ? "error" : "success");
  const [editorMessage, setEditorMessage] = useState("");
  const [editorFieldErrors, setEditorFieldErrors] = useState<Record<string, string>>({});
  const [bundleMessage, setBundleMessage] = useState("");
  const [bundleFieldErrors, setBundleFieldErrors] = useState<Record<string, string>>({});
  const editorRef = useRef<HTMLElement>(null);
  const bundleEditorRef = useRef<HTMLElement>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [aiTranslating, setAiTranslating] = useState(false);
  const translationOptions = getTranslationLocaleOptions(enabledTranslationLocales);
  const bundleProduct = bundleProductId
    ? catalog.products.find((product) => product.id === bundleProductId && product.kind === "BUNDLE") ?? null
    : null;
  const singleProducts = catalog.products.filter((product) => product.kind === "SINGLE");
  const bundleStallVisibility = bundleProduct
    ? getBundleStallVisibility(bundleProduct, catalog.products, stalls, catalog.categories, label, m)
    : [];
  const selectedBundleComponent = bundleChoiceDraft
    ? singleProducts.find((product) => product.id === bundleChoiceDraft.componentProductId)
    : undefined;
  const selectedBundleComponentIssues = bundleProduct && selectedBundleComponent
    ? getBundleComponentIssues(bundleProduct, selectedBundleComponent, stalls, catalog.categories, label)
    : [];

  const sortedCategories = useMemo(
    () => [...catalog.categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "zh-TW")),
    [catalog.categories],
  );

  function clearBundleFeedback() {
    setBundleMessage("");
    setBundleFieldErrors({});
  }

  function clearEditorFeedback() {
    setEditorMessage("");
    setEditorFieldErrors({});
    setProductImageFile(null);
    setImageFeedback(null);
  }

  function clearEditorField(field: string) {
    setEditorFieldErrors((current) => withoutFieldError(current, field));
  }

  function clearBundleField(field: string) {
    setBundleFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function runCommand(
    command: Record<string, unknown>,
    successMessage: string,
    feedbackTarget: "page" | "editor" | "bundle" = "page",
  ) {
    const current = captureAuthority();
    setBusy(true);
    if (feedbackTarget === "bundle") clearBundleFeedback();
    else if (feedbackTarget === "editor") clearEditorFeedback();
    else setMessage("");
    try {
      const response = await fetch(`/api/merchant/organizations/${organizationId}/catalog`, {
        method: "POST",
        headers: csrfHeaders(),
        body: JSON.stringify(command),
      });
      const payload = await response.json() as { error?: string; fieldErrors?: unknown; catalog: Catalog };
      if (!current()) return false;
      denyResponse(response);
      if (!current()) return false;
      if (!response.ok) {
        const errorMessage = payload.error ?? label("目前無法更新商品主檔。");
        const nextFieldErrors = parseFieldErrors(payload.fieldErrors);
        if (feedbackTarget === "bundle") {
          setBundleMessage(errorMessage);
          setBundleFieldErrors(nextFieldErrors);
          focusFirstInvalidField(bundleEditorRef.current, nextFieldErrors);
        } else if (feedbackTarget === "editor") {
          setEditorMessage(errorMessage);
          setEditorFieldErrors(nextFieldErrors);
          focusFirstInvalidField(editorRef.current, nextFieldErrors);
        } else {
          setMessageKind("error");
          setMessage(errorMessage);
        }
        return false;
      }
      setCatalog(payload.catalog);
      onCatalogChanged?.();
      setMessageKind("success");
      setMessage(successMessage);
      return true;
    } catch (error) {
      if (!current()) return false;
      const errorMessage = error instanceof Error ? error.message : label("網路連線中斷，請稍後再試。");
      if (feedbackTarget === "bundle") setBundleMessage(errorMessage);
      else if (feedbackTarget === "editor") setEditorMessage(errorMessage);
      else {
        setMessageKind("error");
        setMessage(errorMessage);
      }
      return false;
    } finally {
      if (current()) setBusy(false);
    }
  }

  async function translateMissingContent() {
    const current = captureAuthority();
    const confirmed = window.confirm(
      m(
        "將把已啟用商品與註記的繁體中文名稱、說明傳送至 {provider}，補齊目前啟用語系的缺漏翻譯。既有人工翻譯不會被覆蓋。確定執行？",
        { provider: aiTranslationProviderLabel },
      ),
    );
    if (!confirmed) return;
    setAiTranslating(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/merchant/organizations/${organizationId}/catalog/translate`,
        {
          method: "POST",
          headers: csrfHeaders(),
          body: JSON.stringify({ mode: "MISSING_ONLY" }),
        },
      );
      const payload = await response.json();
      if (!current()) return ;
      denyResponse(response);
      if (!current()) return ;
      if (!response.ok) throw new Error(payload.error ?? label("目前無法完成 AI 翻譯。"));
      setCatalog(payload.catalog);
      onCatalogChanged?.();
      setNoteGroups(payload.noteGroups);
      setReusableNotes(payload.reusableNotes);
      setNoteGroupsRevision((current) => current + 1);
      const translatedFields = Number(payload.summary?.translatedFields ?? 0);
      setMessageKind("success");
      setMessage(
        translatedFields > 0
          ? m("AI 翻譯已完成，共補齊 {value0} 個缺漏欄位。", { value0: translatedFields })
          : label("目前啟用的語系皆已完成翻譯。"),
      );
    } catch (error) {
      if (!current()) return ;
      setMessageKind("error");
      setMessage(error instanceof Error ? error.message : label("目前無法完成 AI 翻譯。"));
    } finally {
      if (current()) setAiTranslating(false);
    }
  }

  function createCategory() {
    clearEditorFeedback();
    setCategoryDraft({ name: "", sortOrder: catalog.categories.length + 1, isActive: true, translations: [] });
  }

  function createGroup(categoryId?: string) {
    clearEditorFeedback();
    const category = sortedCategories.find((item) => item.id === categoryId) ?? sortedCategories[0];
    if (!category) {
      setMessageKind("error");
      setMessage(label("請先建立可用的商品分類。"));
      return;
    }
    setGroupDraft({
      categoryId: category.id,
      name: "",
      sortOrder: catalog.groups.length + 1,
      isActive: true,
      translations: [],
    });
  }

  function editCategory(category: Category) {
    clearEditorFeedback();
    setCategoryDraft({ ...category });
  }

  function editGroup(group: Group) {
    clearEditorFeedback();
    setGroupDraft({ ...group });
  }

  function editProduct(product: Product) {
    clearEditorFeedback();
    setProductDraft({ ...product, isSoldOut: productIsSoldOut(product), stallIds: [] });
  }

  function createProduct(
    kind: ProductKindValue = "SINGLE",
    location?: { categoryId: string; groupId: string | null },
  ) {
    clearEditorFeedback();
    const category = sortedCategories.find((item) => item.id === location?.categoryId && item.isActive)
      ?? sortedCategories.find((item) => item.isActive);
    if (!category) {
      setMessageKind("error");
      setMessage(label("請先建立可用的商品分類。"));
      setCategoryDraft({ name: "", sortOrder: catalog.categories.length + 1, isActive: true, translations: [] });
      return;
    }
    const requestedGroup = location?.groupId
      ? catalog.groups.find((item) => item.id === location.groupId && item.categoryId === category.id && item.isActive)
      : null;
    const group = location
      ? requestedGroup
      : catalog.groups.find((item) => item.categoryId === category.id && item.isActive);
    const activeStalls = stalls.filter((stall) => stall.isActive);
    setProductDraft({
      categoryId: category.id,
      groupId: location?.groupId === null ? null : group?.id ?? null,
      name: "",
      description: "",
      defaultPrice: "",
      kind,
      imageUrl: null,
      isOrderDiscountEligible: true,
      isLotteryEligible: true,
      sortOrder: catalog.products.length + 1,
      isActive: true,
      isSoldOut: false,
      stallIds: activeStalls.length === 1 ? [activeStalls[0]!.id] : [],
      stallProducts: [],
      translations: [],
    });
  }

  async function saveCategory(event: FormEvent) {
    event.preventDefault();
    if (!categoryDraft) return;
    const ok = await runCommand(
      categoryDraft.id
        ? { operation: "UPDATE_CATEGORY", categoryId: categoryDraft.id, name: categoryDraft.name, sortOrder: categoryDraft.sortOrder, isActive: categoryDraft.isActive, translations: categoryDraft.translations.filter((translation) => translation.name.trim()) }
        : { operation: "CREATE_CATEGORY", name: categoryDraft.name, sortOrder: categoryDraft.sortOrder, translations: categoryDraft.translations.filter((translation) => translation.name.trim()) },
      categoryDraft.id ? label("分類已更新。") : label("分類已新增。"),
      "editor",
    );
    if (ok) setCategoryDraft(null);
  }

  async function saveGroup(event: FormEvent) {
    event.preventDefault();
    if (!groupDraft) return;
    const ok = await runCommand(
      groupDraft.id
        ? { operation: "UPDATE_GROUP", groupId: groupDraft.id, categoryId: groupDraft.categoryId, name: groupDraft.name, sortOrder: groupDraft.sortOrder, isActive: groupDraft.isActive, translations: groupDraft.translations.filter((translation) => translation.name.trim()) }
        : {
          operation: "CREATE_GROUP",
          categoryId: groupDraft.categoryId,
          name: groupDraft.name,
          sortOrder: groupDraft.sortOrder,
          translations: groupDraft.translations.filter((translation) => translation.name.trim()),
        },
      groupDraft.id ? label("群組已更新。") : label("群組已新增。"),
      "editor",
    );
    if (ok) setGroupDraft(null);
  }

  async function saveProduct(event: FormEvent) {
    event.preventDefault();
    if (!productDraft) return;
    const data = {
      categoryId: productDraft.categoryId,
      groupId: productDraft.groupId,
      name: productDraft.name,
      description: productDraft.description,
      defaultPrice: productDraft.defaultPrice,
      kind: productDraft.kind,
      imageUrl: productDraft.imageUrl || null,
      isOrderDiscountEligible: productDraft.isOrderDiscountEligible,
      isLotteryEligible: productDraft.isLotteryEligible,
      sortOrder: productDraft.sortOrder,
      translations: productDraft.translations.filter((translation) => translation.name.trim()),
    };
    const ok = await runCommand(
      productDraft.id
        ? {
          operation: "UPDATE_PRODUCT",
          productId: productDraft.id,
          ...data,
          checkoutUpsellStallIds: productDraft.kind === "SINGLE"
            ? productDraft.stallProducts
              .filter((assignment) => assignment.checkoutUpsellSelected)
              .map((assignment) => assignment.stallId)
            : [],
        }
        : { operation: "CREATE_PRODUCT", ...data, stallIds: productDraft.stallIds },
      productDraft.id ? label("商品已更新。") : label("商品已新增。"),
      "editor",
    );
    if (ok) { setProductDraft(null); onProductEditorClose?.(); }
  }

  async function previewCatalogImport(file: File) {
    const current = captureAuthority();
    const form = new FormData();
    form.set("catalog", file);
    form.set("mode", "PREVIEW");
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/merchant/organizations/${organizationId}/catalog/import`, {
        method: "POST",
        headers: csrfFormHeaders(),
        body: form,
      });
      const payload = await response.json();
      if (!current()) return ;
      denyResponse(response);
      if (!current()) return ;
      if (!response.ok) throw new Error(payload.error ?? label("商品匯入失敗。"));
      setImportPreview({ file, ...payload });
    } catch (error) {
      if (!current()) return ;
      setMessageKind("error");
      setMessage(error instanceof Error ? error.message : label("商品匯入失敗。"));
    } finally {
      if (current()) setBusy(false);
    }
  }

  async function applyCatalogImport() {
    const current = captureAuthority();
    if (!importPreview || importPreview.validCount === 0) return;
    const form = new FormData();
    form.set("catalog", importPreview.file);
    form.set("mode", "APPLY");
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/merchant/organizations/${organizationId}/catalog/import`, {
        method: "POST",
        headers: csrfFormHeaders(),
        body: form,
      });
      const payload = await response.json();
      if (!current()) return ;
      denyResponse(response);
      if (!current()) return ;
      if (!response.ok) throw new Error(payload.error ?? label("商品匯入失敗。"));
      setCatalog(payload.catalog);
      onCatalogChanged?.();
      setImportPreview(null);
      setMessageKind("success");
      setMessage(m("已套用 {value0} 筆商品{value1}。", { value0: payload.importedCount, value1: payload.skippedCount > 0 ? m("，略過 {value0} 筆錯誤資料", { value0: payload.skippedCount }) : "" }));
    } catch (error) {
      if (!current()) return ;
      setMessageKind("error");
      setMessage(error instanceof Error ? error.message : label("商品匯入失敗。"));
    } finally {
      if (current()) setBusy(false);
    }
  }

  function downloadImportErrors() {
    if (!importPreview || importPreview.errors.length === 0) return;
    const content = `\uFEFF${buildCatalogCsvErrorReport(importPreview.errors)}`;
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "stallorder-catalog-import-errors.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function uploadProductImage(file: File, crop: ProductImageCrop) {
    const current = captureAuthority();
    if (!productDraft) return false;
    let uploadFile: File;
    try {
      uploadFile = await prepareProductImageForUpload(file);
      if (!current()) return false;
    } catch (error) {
      if (!current()) return false;
      setImageFeedback({
        kind: "error",
        text: error instanceof Error ? label(error.message) : label("圖片壓縮失敗，請改用 JPG、PNG 或 WebP。"),
      });
      return false;
    }
    const form = new FormData();
    form.set("image", uploadFile);
    form.set("positionX", String(crop.positionX));
    form.set("positionY", String(crop.positionY));
    form.set("zoom", String(crop.zoom));
    setBusy(true);
    setUploadingImage(true);
    setImageFeedback(null);
    try {
      const response = await fetch(`/api/merchant/organizations/${organizationId}/catalog/image`, {
        method: "POST",
        headers: csrfFormHeaders(),
        body: form,
      });
      if (!current()) return false;
      denyResponse(response);
      if (!current()) return false;
      if (response.status === 413) {
        throw new Error(label("圖片容量仍超過上傳限制，請改用較小的圖片。"));
      }
      const payload = await readApiJson<{
        imageUrl?: string;
        originalSize?: number;
        optimizedSize?: number;
        error?: string;
      }>(response, label("圖片上傳失敗。"));
      if (!current()) return false;
      if (!response.ok) throw new Error(payload.error ?? label("圖片上傳失敗。"));
      if (!payload.imageUrl || typeof payload.optimizedSize !== "number") {
        throw new Error(label("圖片上傳失敗。"));
      }
      const imageUrl = payload.imageUrl;
      setProductDraft((current) => current ? { ...current, imageUrl } : current);
      setImageFeedback({
        kind: "success",
        text: `${label("商品圖片已上傳，儲存商品後生效。")} ${formatFileSize(file.size)} → ${formatFileSize(payload.optimizedSize)}`,
      });
      return true;
    } catch (error) {
      if (!current()) return false;
      setImageFeedback({
        kind: "error",
        text: error instanceof Error ? error.message : label("圖片上傳失敗。"),
      });
      return false;
    } finally {
      if (current()) setBusy(false);
      if (current()) setUploadingImage(false);
    }
  }

  function updateTranslation(locale: string, changes: { name?: string; description?: string }) {
    if (!productDraft) return;
    const existing = productDraft.translations.find((translation) => translation.locale === locale)
      ?? { locale, name: "", description: "" };
    setProductDraft({
      ...productDraft,
      translations: [
        ...productDraft.translations.filter((translation) => translation.locale !== locale),
        { ...existing, ...changes },
      ],
    });
  }

  function updateTaxonomyTranslation(kind: "CATEGORY" | "GROUP", locale: string, name: string) {
    const update = (translations: TaxonomyTranslation[]) => [
      ...translations.filter((translation) => translation.locale !== locale),
      { locale, name },
    ];
    if (kind === "CATEGORY") {
      setCategoryDraft((current) => current ? { ...current, translations: update(current.translations) } : current);
    } else {
      setGroupDraft((current) => current ? { ...current, translations: update(current.translations) } : current);
    }
  }

  async function toggleActive(kind: "CATEGORY" | "GROUP", item: Category | Group) {
    const nextActive = !item.isActive;
    if (!nextActive && !window.confirm(m("確定停用「{value0}」？商品與歷史訂單資料仍會保留。", { value0: item.name }))) return;
    if (kind === "CATEGORY") {
      await runCommand({ operation: "UPDATE_CATEGORY", categoryId: item.id, name: item.name, sortOrder: item.sortOrder, isActive: nextActive, translations: (item as Category).translations }, nextActive ? label("分類已恢復。") : label("分類已停用。"));
    } else if (kind === "GROUP") {
      const group = item as Group;
      await runCommand({ operation: "UPDATE_GROUP", groupId: group.id, categoryId: group.categoryId, name: group.name, sortOrder: group.sortOrder, isActive: nextActive, translations: group.translations }, nextActive ? label("群組已恢復。") : label("群組已停用。"));
    }
  }

  async function deleteProduct(product: Product) {
    if (!window.confirm(m("確定永久刪除「{value0}」？各攤供應與翻譯會一併移除，歷史訂單仍保留商品快照。", { value0: product.name }))) return;
    await runCommand(
      { operation: "DELETE_PRODUCT", productId: product.id },
      label("商品已刪除，歷史訂單快照已保留。"),
    );
  }

  async function cloneProduct(product: Product) {
    await runCommand(
      { operation: "CLONE_PRODUCT", productId: product.id },
      m("已建立「{value0}」副本，翻譯、註記、套餐內容與攤位分派已一併複製。", { value0: product.name }),
    );
  }

  function openAssignments(product: Product) {
    clearEditorFeedback();
    setAssignmentProduct(product);
    setAssignmentStallIds(product.stallProducts.map((assignment) => assignment.stallId));
  }

  async function saveAssignments() {
    if (!assignmentProduct) return;
    const ok = await runCommand(
      { operation: "SET_ASSIGNMENTS", productId: assignmentProduct.id, stallIds: assignmentStallIds },
      label("攤位分派已更新。"),
      "editor",
    );
    if (ok) setAssignmentProduct(null);
  }

  function openBundle(product: Product) {
    clearBundleFeedback();
    setBundleProductId(product.id);
    setBundleChoiceGroupDraft(null);
    setBundleChoiceDraft(null);
  }

  function editBundleChoiceGroup(choiceGroup: ProductBundleChoiceGroupView) {
    clearBundleFeedback();
    setBundleChoiceDraft(null);
    setBundleChoiceGroupDraft({
      id: choiceGroup.id,
      bundleProductId: choiceGroup.bundleProductId,
      name: choiceGroup.name,
      minSelections: choiceGroup.minSelections,
      maxSelections: choiceGroup.maxSelections,
      sortOrder: choiceGroup.sortOrder,
    });
  }

  async function saveBundleChoiceGroup(event: FormEvent) {
    event.preventDefault();
    if (!bundleChoiceGroupDraft) return;
    const data = {
      name: bundleChoiceGroupDraft.name,
      minSelections: bundleChoiceGroupDraft.minSelections,
      maxSelections: bundleChoiceGroupDraft.maxSelections,
      sortOrder: bundleChoiceGroupDraft.sortOrder,
    };
    const ok = await runCommand(
      bundleChoiceGroupDraft.id
        ? {
          operation: "UPDATE_BUNDLE_CHOICE_GROUP",
          choiceGroupId: bundleChoiceGroupDraft.id,
          ...data,
        }
        : {
          operation: "CREATE_BUNDLE_CHOICE_GROUP",
          bundleProductId: bundleChoiceGroupDraft.bundleProductId,
          ...data,
        },
      bundleChoiceGroupDraft.id ? label("套餐選擇群組已更新。") : label("套餐選擇群組已新增。"),
      "bundle",
    );
    if (ok) setBundleChoiceGroupDraft(null);
  }

  async function deleteBundleChoiceGroup(choiceGroup: ProductBundleChoiceGroupView) {
    if (!window.confirm(m("確定刪除套餐群組「{value0}」？群組內選項會一併移除。", { value0: choiceGroup.name }))) return;
    await runCommand(
      { operation: "DELETE_BUNDLE_CHOICE_GROUP", choiceGroupId: choiceGroup.id },
      label("套餐選擇群組已刪除。"),
      "bundle",
    );
  }

  function createBundleChoice(choiceGroupId: string) {
    clearBundleFeedback();
    const component = singleProducts.find((product) => product.isActive) ?? singleProducts[0];
    const choiceGroup = bundleProduct?.bundleChoiceGroups.find((group) => group.id === choiceGroupId);
    if (!component) {
      setMessageKind("error");
      setMessage(label("請先建立一般商品，才能加入套餐選項。"));
      return;
    }
    setBundleChoiceGroupDraft(null);
    setBundleChoiceDraft({
      choiceGroupId,
      componentProductId: component.id,
      quantity: 1,
      priceDelta: "",
      isEnabled: true,
      sortOrder: (choiceGroup?.choices.length ?? 0) + 1,
    });
  }

  function editBundleChoice(choice: ProductBundleChoiceView) {
    clearBundleFeedback();
    setBundleChoiceGroupDraft(null);
    setBundleChoiceDraft({
      id: choice.id,
      choiceGroupId: choice.choiceGroupId,
      componentProductId: choice.componentProductId,
      quantity: choice.quantity,
      priceDelta: choice.priceDelta,
      isEnabled: choice.isEnabled,
      sortOrder: choice.sortOrder,
    });
  }

  async function saveBundleChoice(event: FormEvent) {
    event.preventDefault();
    if (!bundleChoiceDraft) return;
    const data = {
      choiceGroupId: bundleChoiceDraft.choiceGroupId,
      componentProductId: bundleChoiceDraft.componentProductId,
      quantity: bundleChoiceDraft.quantity,
      priceDelta: bundleChoiceDraft.priceDelta === "" ? 0 : bundleChoiceDraft.priceDelta,
      isEnabled: bundleChoiceDraft.isEnabled,
      sortOrder: bundleChoiceDraft.sortOrder,
    };
    const ok = await runCommand(
      bundleChoiceDraft.id
        ? { operation: "UPDATE_BUNDLE_CHOICE", choiceId: bundleChoiceDraft.id, ...data }
        : { operation: "CREATE_BUNDLE_CHOICE", ...data },
      bundleChoiceDraft.id ? label("套餐選項已更新。") : label("套餐選項已新增。"),
      "bundle",
    );
    if (ok) setBundleChoiceDraft(null);
  }

  async function deleteBundleChoice(choice: ProductBundleChoiceView) {
    if (!window.confirm(m("確定移除套餐選項「{value0}」？", { value0: choice.componentProduct.name }))) return;
    await runCommand(
      { operation: "DELETE_BUNDLE_CHOICE", choiceId: choice.id },
      label("套餐選項已移除。"),
      "bundle",
    );
  }

  function productsFor(categoryId: string, groupId: string | null) {
    return catalog.products
      .filter((product) => product.categoryId === categoryId && product.groupId === groupId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "zh-TW"));
  }

  async function moveCategory(index: number, direction: -1 | 1) {
    const categoryIds = moveOrderedId(sortedCategories.map((category) => category.id), index, direction);
    if (!categoryIds) return;
    await runCommand({ operation: "REORDER_CATEGORIES", categoryIds }, label("分類排序已更新。"));
  }

  async function moveGroup(groups: Group[], categoryId: string, index: number, direction: -1 | 1) {
    const groupIds = moveOrderedId(groups.map((group) => group.id), index, direction);
    if (!groupIds) return;
    await runCommand({ operation: "REORDER_GROUPS", categoryId, groupIds }, label("群組排序已更新。"));
  }

  async function moveProduct(products: Product[], categoryId: string, groupId: string | null, index: number, direction: -1 | 1) {
    const productIds = moveOrderedId(products.map((product) => product.id), index, direction);
    if (!productIds) return;
    await runCommand({ operation: "REORDER_PRODUCTS", categoryId, groupId, productIds }, label("商品排序已更新。"));
  }

  const navigatorCategory = catalogNavigatorLevel.kind === "CATEGORIES"
    ? null
    : sortedCategories.find((category) => category.id === catalogNavigatorLevel.categoryId) ?? null;
  const navigatorGroup = catalogNavigatorLevel.kind === "PRODUCTS" && catalogNavigatorLevel.groupId
    ? catalog.groups.find((group) => group.id === catalogNavigatorLevel.groupId) ?? null
    : null;
  const navigatorGroups = navigatorCategory
    ? catalog.groups
      .filter((group) => group.categoryId === navigatorCategory.id)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "zh-TW"))
    : [];
  const navigatorProducts = catalogNavigatorLevel.kind === "PRODUCTS"
    ? productsFor(catalogNavigatorLevel.categoryId, catalogNavigatorLevel.groupId)
    : [];
  const normalizedCatalogSearch = catalogSearch.trim().toLocaleLowerCase(locale);
  const catalogSearchResults = normalizedCatalogSearch
    ? catalog.products
      .filter((product) => localizedCatalogName(product, locale).toLocaleLowerCase(locale).includes(normalizedCatalogSearch))
      .sort((a, b) => localizedCatalogName(a, locale).localeCompare(localizedCatalogName(b, locale), locale))
    : [];

  function closeCatalogNavigator() {
    setCatalogNavigatorOpen(false);
    setCatalogNavigatorAction(null);
    setCatalogSearch("");
  }

  function leaveCatalogNavigator(run: () => void) {
    closeCatalogNavigator();
    run();
  }

  function backCatalogNavigator() {
    if (catalogNavigatorAction) {
      setCatalogNavigatorAction(null);
      return;
    }
    if (catalogNavigatorLevel.kind === "PRODUCTS") {
      setCatalogNavigatorLevel({ kind: "GROUPS", categoryId: catalogNavigatorLevel.categoryId });
      return;
    }
    if (catalogNavigatorLevel.kind === "GROUPS") {
      setCatalogNavigatorLevel({ kind: "CATEGORIES" });
    }
  }

  function openCatalogProductActions(product: Product) {
    const siblings = productsFor(product.categoryId, product.groupId);
    setCatalogNavigatorLevel({ kind: "PRODUCTS", categoryId: product.categoryId, groupId: product.groupId });
    setCatalogNavigatorAction({
      kind: "PRODUCT",
      item: product,
      categoryId: product.categoryId,
      groupId: product.groupId,
      index: siblings.findIndex((item) => item.id === product.id),
      siblings,
    });
  }

  return (
    <section aria-labelledby={onProductEditorClose ? undefined : "shared-catalog-heading"}>
      {!onProductEditorClose ? <div className="flex min-w-0 flex-col gap-4 border-b border-stone-200 pb-5 md:flex-row md:items-end md:justify-between">
        <div className="shrink-0">
          <p className="text-sm font-semibold text-teal-800">{label("組織商品主檔")}</p>
          <h1 id="shared-catalog-heading" className="mt-1 whitespace-nowrap text-3xl font-semibold">{label("共用商品")}</h1>
          <p className="mt-2 text-sm text-stone-600">{singleStallMode
            ? label("一次建立分類、群組與商品；新增商品會直接套用至目前攤位。")
            : label("一次建立分類、群組與商品，再分派到一個或多個攤位。")}</p>
        </div>
        <div data-testid="shared-catalog-actions" className="w-full min-w-0 md:ml-auto md:w-auto md:flex-1">
          <div data-testid="shared-catalog-action-scroller" className="flex w-full min-w-0 flex-nowrap justify-end gap-1 md:flex-wrap md:gap-2">
            <div ref={toolsRef} data-testid="shared-catalog-tools" className="relative shrink-0"
              onKeyDown={(event) => {
                if (event.key === "Escape" && toolsOpen) {
                  setToolsOpen(false);
                  moreRef.current?.focus();
                }
              }}
            >
              <button type="button" ref={moreRef} aria-expanded={toolsOpen} aria-controls="catalog-extra-tools"
                onClick={() => setToolsOpen(!toolsOpen)}
                className="grid h-12 w-12 place-items-center rounded-md border border-stone-300 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-teal-700 md:hidden">
                <MoreHorizontal aria-hidden="true" className="h-5 w-5" />{label("更多")}
              </button>
              <div id="catalog-extra-tools" className={`absolute left-0 top-full z-20 mt-1 w-56 md:mt-0 flex-col gap-2 rounded-lg border bg-white p-2 shadow-lg md:static md:flex md:w-auto md:flex-row md:border-0 md:bg-transparent md:p-0 md:shadow-none ${toolsOpen ? "flex" : "hidden"}`}>
                <button
                  type="button"
                  disabled={!aiTranslationConfigured || translationOptions.length === 0 || busy || aiTranslating}
                  aria-label={aiTranslating ? label("翻譯中…") : label("一鍵補齊翻譯")}
                  title={aiTranslationConfigured ? label("只補齊已啟用語系的缺漏內容") : label("AI 翻譯尚未完成伺服器設定")}
                  onClick={() => { setToolsOpen(false); void translateMissingContent(); }}
                  className="inline-flex min-h-12 items-center gap-2 px-3 md:h-12 md:w-12 md:justify-center md:px-0 rounded-md border border-stone-300 text-sm font-semibold text-teal-800 disabled:cursor-not-allowed disabled:opacity-45 xl:inline-flex xl:w-auto xl:gap-2 xl:px-3"
                >
                  <Sparkles className="h-5 w-5" />
                  <span className="md:hidden xl:inline">{aiTranslating ? label("翻譯中…") : label("一鍵補齊翻譯")}</span>
                </button>
                <a title={label("匯出 CSV")} aria-label={label("匯出 CSV")} onClick={() => setToolsOpen(false)} href={`/api/merchant/organizations/${organizationId}/catalog/export`} className="inline-flex min-h-12 items-center gap-2 px-3 md:h-12 md:w-12 md:justify-center md:px-0 rounded-md border border-stone-300 text-sm font-semibold xl:inline-flex xl:w-auto xl:gap-2 xl:px-3"><Download className="h-5 w-5" /><span className="md:hidden xl:inline">{label("匯出 CSV")}</span></a>
                <label title={label("匯入 CSV")} className="inline-flex min-h-12 items-center gap-2 px-3 md:h-12 md:w-12 md:justify-center md:px-0 cursor-pointer focus-within:ring-2 focus-within:ring-teal-700 rounded-md border border-stone-300 text-sm font-semibold xl:inline-flex xl:w-auto xl:gap-2 xl:px-3"><Upload className="h-5 w-5" /><span className="md:hidden xl:inline">{label("匯入 CSV")}</span><input type="file" aria-label={label("匯入 CSV")} accept=".csv,text/csv" className="sr-only" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; if (file) { setToolsOpen(false); void previewCatalogImport(file); } event.currentTarget.value = ""; }} /></label>
                {versionsHref ? <a href={versionsHref} className="inline-flex min-h-12 items-center gap-2 rounded-md border px-3 text-sm font-semibold md:hidden"><GitBranch className="h-5 w-5" />{label("菜單版本與發布")}</a> : null}
              </div>
            </div>
            <div data-testid="shared-catalog-create-actions" className="flex min-w-0 flex-nowrap justify-end gap-1 md:flex-wrap md:gap-2">
              <button type="button" title="分類與群組排序" aria-label="分類與群組排序" onClick={() => { setCatalogNavigatorLevel({ kind: "CATEGORIES" }); setCatalogNavigatorAction(null); setCatalogSearch(""); setCatalogNavigatorOpen(true); }} className="hidden h-12 w-12 shrink-0 place-items-center rounded-md border border-stone-300 md:inline-grid"><Boxes className="h-5 w-5" /></button>
              <button type="button" title={label("新增分類")} aria-label={label("新增分類")} onClick={createCategory} className="inline-grid h-12 w-12 shrink-0 place-items-center rounded-md border border-stone-300 text-sm font-semibold xl:inline-flex xl:w-auto xl:gap-2 xl:px-3"><FolderPlus className="h-5 w-5" /><span className="hidden xl:inline">{label("分類")}</span></button>
              <button type="button" title={label("新增群組")} aria-label={label("新增群組")} disabled={sortedCategories.length === 0} onClick={() => createGroup()} className="inline-grid h-12 w-12 shrink-0 place-items-center rounded-md border border-stone-300 text-sm font-semibold disabled:opacity-40 xl:inline-flex xl:w-auto xl:gap-2 xl:px-3"><Layers3 className="h-5 w-5" /><span className="hidden xl:inline">{label("群組")}</span></button>
              <button type="button" title={label("新增商品")} aria-label={label("新增商品")} onClick={() => createProduct("SINGLE")} className="inline-grid h-12 w-12 shrink-0 place-items-center rounded-md bg-stone-900 text-sm font-semibold text-white xl:inline-flex xl:w-auto xl:gap-2 xl:px-3"><PackagePlus className="h-5 w-5" /><span className="hidden xl:inline">{label("商品")}</span></button>
              <button type="button" title={label("新增套餐")} aria-label={label("新增套餐")} onClick={() => createProduct("BUNDLE")} className="inline-grid h-12 w-12 shrink-0 place-items-center rounded-md border border-teal-700 bg-teal-50 text-sm font-semibold text-teal-900 xl:inline-flex xl:w-auto xl:gap-2 xl:px-3"><PackageOpen className="h-5 w-5" /><span className="hidden xl:inline">{label("新增套餐")}</span></button>
              {versionsHref ? <a data-testid="catalog-versions-action" href={versionsHref} title={label("菜單版本與發布")} aria-label={label("菜單版本與發布")} className="hidden h-12 w-12 shrink-0 place-items-center rounded-md border border-teal-700 bg-teal-50 text-teal-900 md:inline-grid"><GitBranch className="h-5 w-5" /></a> : null}
            </div>
          </div>
        </div>
      </div> : null}

      {message ? <SettingsFeedbackDialog message={message} kind={messageKind} onClose={() => { setMessage(""); if (initialProductId && !initialProduct) onProductEditorClose?.(); }} /> : null}
      {availabilityTarget ? <ProductAvailabilityEditor stallId={availabilityTarget.stallId} products={[availabilityTarget]} onSaved={(rows) => applyAvailabilityUpdates(availabilityTarget.stallId, rows)} onClose={() => setAvailabilityTarget(null)} /> : null}
      {!onProductEditorClose ? <><SharedCatalogBoard currency={currency} categories={catalog.categories} groups={catalog.groups} products={catalog.products} stalls={stalls}
        onEdit={(id) => { const product = catalog.products.find((row) => row.id === id); if (product) editProduct(product); }}
        onEditCategory={(id) => { const category = catalog.categories.find((row) => row.id === id); if (category) editCategory(category); }}
        onEditGroup={(id) => { const group = catalog.groups.find((row) => row.id === id); if (group) editGroup(group); }}
        onMore={(id) => { const product = catalog.products.find((row) => row.id === id); if (product) { openCatalogProductActions(product); setCatalogNavigatorOpen(true); } }}
        onUpdated={applyAvailabilityUpdates}
      />
      <div id="shared-product-catalog" data-shared-product-catalog className="mt-5">
        <button
          type="button"
          data-testid="open-catalog-navigator"
          disabled={!interactive}
          onClick={() => {
            setCatalogNavigatorLevel({ kind: "CATEGORIES" });
            setCatalogNavigatorAction(null);
            setCatalogSearch("");
            setCatalogNavigatorOpen(true);
          }}
          className="flex md:hidden min-h-32 w-full items-center gap-4 rounded-xl border-2 border-teal-700 bg-teal-50 p-5 text-left shadow-sm transition hover:bg-teal-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-teal-700 text-white"><Boxes className="h-8 w-8" /></span>
          <span className="min-w-0 flex-1">
            <strong className="block text-xl text-teal-950">{label("商品目錄")}</strong>
            <span className="mt-1 block text-sm leading-6 text-teal-800">{catalog.categories.length} {label("分類")} · {catalog.products.length} {label("商品")}</span>
            <span className="mt-1 block text-xs text-teal-700">{label("依分類、群組逐層管理，避免一次顯示過長清單。")}</span>
          </span>
          <ChevronRight className="h-7 w-7 shrink-0 text-teal-800" />
        </button>
      </div></> : null}

      {catalogNavigatorOpen ? (
        <Editor
          title={catalogNavigatorAction
            ? `${catalogNavigatorAction.kind === "CATEGORY" ? label("分類") : catalogNavigatorAction.kind === "GROUP" ? label("群組") : label("商品")}：${localizedCatalogName(catalogNavigatorAction.item, locale)}`
            : catalogNavigatorLevel.kind === "CATEGORIES"
              ? label("商品目錄")
              : catalogNavigatorLevel.kind === "GROUPS"
                ? `${label("分類")}：${navigatorCategory ? localizedCatalogName(navigatorCategory, locale) : ""}`
                : `${label("群組")}：${navigatorGroup ? localizedCatalogName(navigatorGroup, locale) : label("未分組商品")}`}
          onClose={closeCatalogNavigator}
          fullScreen
          testId="catalog-navigator-dialog"
        >
          <div className="flex min-h-full flex-col">
            <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 pb-4">
              {(catalogNavigatorAction || catalogNavigatorLevel.kind !== "CATEGORIES") ? (
                <button type="button" onClick={backCatalogNavigator} className="inline-flex min-h-14 items-center gap-2 rounded-lg border border-stone-300 px-4 text-base font-semibold">
                  <ArrowLeft className="h-5 w-5" />{label("返回上一層")}
                </button>
              ) : null}
              <p className="min-w-0 flex-1 text-sm font-medium text-stone-600">
                {label("商品目錄")}
                {navigatorCategory ? ` ／ ${localizedCatalogName(navigatorCategory, locale)}` : ""}
                {catalogNavigatorLevel.kind === "PRODUCTS" ? ` ／ ${navigatorGroup ? localizedCatalogName(navigatorGroup, locale) : label("未分組商品")}` : ""}
              </p>
            </div>

            {!catalogNavigatorAction ? (
              <label className="relative mt-4 block">
                <span className="sr-only">{label("搜尋商品")}</span>
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-500" />
                <input
                  type="search"
                  maxLength={80}
                  value={catalogSearch}
                  onChange={(event) => setCatalogSearch(event.target.value)}
                  placeholder={label("搜尋所有商品")}
                  className="min-h-14 w-full rounded-xl border border-stone-300 bg-white pl-12 pr-4 text-base"
                />
              </label>
            ) : null}

            {catalogNavigatorAction ? (
              <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
                {catalogNavigatorAction.kind === "PRODUCT" && catalogNavigatorAction.item.kind === "BUNDLE" ? <CatalogActionButton icon={<PackageOpen className="h-7 w-7" />} label={label("設定套餐內容")} onSelect={() => leaveCatalogNavigator(() => openBundle(catalogNavigatorAction.item))} /> : null}
                <CatalogActionButton
                  disabled={busy || catalogNavigatorAction.index === 0}
                  icon={<ArrowUp className="h-7 w-7" />}
                  label={label("上移")}
                  onSelect={() => {
                    const action = catalogNavigatorAction;
                    setCatalogNavigatorAction(null);
                    if (action.kind === "CATEGORY") void moveCategory(action.index, -1);
                    else if (action.kind === "GROUP") void moveGroup(action.siblings, action.categoryId, action.index, -1);
                    else void moveProduct(action.siblings, action.categoryId, action.groupId, action.index, -1);
                  }}
                />
                <CatalogActionButton
                  disabled={busy || catalogNavigatorAction.index === (catalogNavigatorAction.kind === "CATEGORY" ? sortedCategories.length : catalogNavigatorAction.siblings.length) - 1}
                  icon={<ArrowDown className="h-7 w-7" />}
                  label={label("下移")}
                  onSelect={() => {
                    const action = catalogNavigatorAction;
                    setCatalogNavigatorAction(null);
                    if (action.kind === "CATEGORY") void moveCategory(action.index, 1);
                    else if (action.kind === "GROUP") void moveGroup(action.siblings, action.categoryId, action.index, 1);
                    else void moveProduct(action.siblings, action.categoryId, action.groupId, action.index, 1);
                  }}
                />
                {catalogNavigatorAction.kind === "PRODUCT" && !singleStallMode ? <CatalogActionButton icon={<Store className="h-7 w-7" />} label={label("分派攤位")} onSelect={() => leaveCatalogNavigator(() => openAssignments(catalogNavigatorAction.item))} /> : null}
                {catalogNavigatorAction.kind === "PRODUCT" ? <CatalogActionButton icon={<Copy className="h-7 w-7" />} label={label("複製商品")} onSelect={() => { const product = catalogNavigatorAction.item; setCatalogNavigatorAction(null); void cloneProduct(product); }} /> : null}
                <CatalogActionButton
                  icon={<Pencil className="h-7 w-7" />}
                  label={catalogNavigatorAction.kind === "PRODUCT" ? label("編輯商品") : label("編輯")}
                  onSelect={() => {
                    const action = catalogNavigatorAction;
                    leaveCatalogNavigator(() => {
                      if (action.kind === "CATEGORY") editCategory(action.item);
                      else if (action.kind === "GROUP") editGroup(action.item);
                      else editProduct(action.item);
                    });
                  }}
                />
                {catalogNavigatorAction.kind === "PRODUCT" ? <div className="col-span-2 grid gap-2 rounded-lg border border-stone-300 p-3 lg:col-span-3">
                  {catalogNavigatorAction.item.stallProducts.map((assignment) => <div key={assignment.stallId} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{stalls.find((stall) => stall.id === assignment.stallId)?.name}</span><ProductAvailabilityButton name={catalogNavigatorAction.item.name} assignment={assignment} onClick={() => setAvailabilityTarget({ stallId: assignment.stallId, productId: catalogNavigatorAction.item.id, name: catalogNavigatorAction.item.name })} /></div>)}
                </div> : <CatalogActionButton
                  icon={!catalogNavigatorAction.item.isActive ? <Eye className="h-7 w-7" /> : <EyeOff className="h-7 w-7" />}
                  label={catalogNavigatorAction.item.isActive ? label("停用") : label("恢復")}
                  onSelect={() => { const action = catalogNavigatorAction; setCatalogNavigatorAction(null); void toggleActive(action.kind, action.item); }}
                />}
                {catalogNavigatorAction.kind === "PRODUCT" ? <CatalogActionButton danger icon={<Trash2 className="h-7 w-7" />} label={label("刪除商品")} onSelect={() => { const product = catalogNavigatorAction.item; setCatalogNavigatorAction(null); void deleteProduct(product); }} /> : null}
              </div>
            ) : normalizedCatalogSearch ? (
              <div className="mt-5">
                <p className="mb-3 text-sm font-semibold text-stone-700">{catalogSearchResults.length} {label("商品")}</p>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {catalogSearchResults.map((product) => <CatalogProductCard key={product.id} product={product} currency={currency} singleStallMode={singleStallMode} onSelect={() => openCatalogProductActions(product)} />)}
                  {catalogSearchResults.length === 0 ? <p className="rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500 md:col-span-2 xl:col-span-3">{label("找不到符合的商品。")}</p> : null}
                </div>
              </div>
            ) : catalogNavigatorLevel.kind === "CATEGORIES" ? (
              <div className="mt-5">
                <button type="button" onClick={() => leaveCatalogNavigator(createCategory)} className="mb-4 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 text-base font-semibold text-white sm:w-auto"><FolderPlus className="h-5 w-5" />{label("新增分類")}</button>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {sortedCategories.map((category, categoryIndex) => <CatalogLevelCard key={category.id} icon={<Boxes className="h-7 w-7" />} name={localizedCatalogName(category, locale)} count={catalog.products.filter((product) => product.categoryId === category.id).length} active={category.isActive} onOpen={() => setCatalogNavigatorLevel({ kind: "GROUPS", categoryId: category.id })} onAction={() => setCatalogNavigatorAction({ kind: "CATEGORY", item: category, index: categoryIndex })} />)}
                  {sortedCategories.length === 0 ? <p className="rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500 sm:col-span-2 xl:col-span-3">{label("尚未建立商品分類。")}</p> : null}
                </div>
              </div>
            ) : catalogNavigatorLevel.kind === "GROUPS" && navigatorCategory ? (
              <div className="mt-5">
                <button type="button" onClick={() => leaveCatalogNavigator(() => createGroup(navigatorCategory.id))} className="mb-4 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 text-base font-semibold text-white sm:w-auto"><Layers3 className="h-5 w-5" />{label("新增群組")}</button>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {navigatorGroups.map((group, groupIndex) => <CatalogLevelCard key={group.id} icon={<Layers3 className="h-7 w-7" />} name={localizedCatalogName(group, locale)} count={productsFor(navigatorCategory.id, group.id).length} active={group.isActive} onOpen={() => setCatalogNavigatorLevel({ kind: "PRODUCTS", categoryId: navigatorCategory.id, groupId: group.id })} onAction={() => setCatalogNavigatorAction({ kind: "GROUP", item: group, categoryId: navigatorCategory.id, index: groupIndex, siblings: navigatorGroups })} />)}
                  {productsFor(navigatorCategory.id, null).length > 0 ? <CatalogLevelCard icon={<PackagePlus className="h-7 w-7" />} name={label("未分組商品")} count={productsFor(navigatorCategory.id, null).length} active onOpen={() => setCatalogNavigatorLevel({ kind: "PRODUCTS", categoryId: navigatorCategory.id, groupId: null })} /> : null}
                </div>
              </div>
            ) : catalogNavigatorLevel.kind === "PRODUCTS" && navigatorCategory ? (
              <div className="mt-5">
                {catalogNavigatorLevel.groupId === null ? <p className="mb-4 rounded-lg bg-stone-100 p-3 text-sm text-stone-600">{label("系統清單：這些商品尚未指定群組。請編輯商品的「群組」欄位完成歸組。")}</p> : null}
                <div className="mb-4 grid grid-cols-2 gap-3 sm:flex">
                  <button type="button" onClick={() => leaveCatalogNavigator(() => createProduct("SINGLE", { categoryId: navigatorCategory.id, groupId: catalogNavigatorLevel.groupId }))} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 text-base font-semibold text-white"><PackagePlus className="h-5 w-5" />{label("新增商品")}</button>
                  <button type="button" onClick={() => leaveCatalogNavigator(() => createProduct("BUNDLE", { categoryId: navigatorCategory.id, groupId: catalogNavigatorLevel.groupId }))} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-teal-700 bg-teal-50 px-4 text-base font-semibold text-teal-900"><PackageOpen className="h-5 w-5" />{label("新增套餐")}</button>
                </div>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {navigatorProducts.map((product) => <CatalogProductCard key={product.id} product={product} currency={currency} singleStallMode={singleStallMode} onSelect={() => openCatalogProductActions(product)} />)}
                  {navigatorProducts.length === 0 ? <p className="rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500 md:col-span-2 xl:col-span-3">{label("此群組尚未建立商品。")}</p> : null}
                </div>
              </div>
            ) : null}
          </div>
        </Editor>
      ) : null}

      {categoryDraft ? (
        <Editor
          title={categoryDraft.id ? label("編輯分類") : label("新增分類")}
          onClose={() => { clearEditorFeedback(); setCategoryDraft(null); }}
          dialogRef={editorRef}
          errorMessage={editorMessage}
        >
          <form noValidate onSubmit={saveCategory} className="grid gap-4">
            <TextField label={label("分類名稱")} fieldKey="name" error={editorFieldErrors.name} value={categoryDraft.name} onChange={(name) => { clearEditorField("name"); setCategoryDraft({ ...categoryDraft, name }); }} />
            {translationOptions.map((option) => <TextField key={option.locale} label={m("{value0}名稱", { value0: option.label })} value={categoryDraft.translations.find((translation) => translation.locale === option.locale)?.name ?? ""} required={false} onChange={(name) => updateTaxonomyTranslation("CATEGORY", option.locale, name)} />)}
            <NumberField label={label("排序")} fieldKey="sortOrder" error={editorFieldErrors.sortOrder} value={categoryDraft.sortOrder} onChange={(sortOrder) => { clearEditorField("sortOrder"); setCategoryDraft({ ...categoryDraft, sortOrder }); }} />
            {categoryDraft.id ? <SettingSwitch label={label("啟用分類")} checked={categoryDraft.isActive} onChange={(isActive) => setCategoryDraft({ ...categoryDraft, isActive })} /> : null}
            <SubmitButton busy={busy} />
          </form>
        </Editor>
      ) : null}

      {groupDraft ? (
        <Editor
          title={groupDraft.id ? label("編輯群組") : label("新增群組")}
          onClose={() => { clearEditorFeedback(); setGroupDraft(null); }}
          dialogRef={editorRef}
          errorMessage={editorMessage}
        >
          <form noValidate onSubmit={saveGroup} className="grid gap-4">
            <SelectField label={label("所屬分類")} fieldKey="categoryId" error={editorFieldErrors.categoryId} value={groupDraft.categoryId} options={sortedCategories.map((category) => ({ value: category.id, label: category.name }))} onChange={(categoryId) => { clearEditorField("categoryId"); setGroupDraft({ ...groupDraft, categoryId }); }} />
            <TextField label={label("群組名稱")} fieldKey="name" error={editorFieldErrors.name} value={groupDraft.name} onChange={(name) => { clearEditorField("name"); setGroupDraft({ ...groupDraft, name }); }} />
            {translationOptions.map((option) => <TextField key={option.locale} label={m("{value0}名稱", { value0: option.label })} value={groupDraft.translations.find((translation) => translation.locale === option.locale)?.name ?? ""} required={false} onChange={(name) => updateTaxonomyTranslation("GROUP", option.locale, name)} />)}
            <NumberField label={label("排序")} fieldKey="sortOrder" error={editorFieldErrors.sortOrder} value={groupDraft.sortOrder} onChange={(sortOrder) => { clearEditorField("sortOrder"); setGroupDraft({ ...groupDraft, sortOrder }); }} />
            {groupDraft.id ? <SettingSwitch label={label("啟用群組")} checked={groupDraft.isActive} onChange={(isActive) => setGroupDraft({ ...groupDraft, isActive })} /> : null}
            <SubmitButton busy={busy} />
          </form>
        </Editor>
      ) : null}

      {productDraft && !productImageFile ? (
        <Editor title={productDraft.id ? label("編輯商品") : productDraft.kind === "BUNDLE" ? label("新增套餐") : label("新增商品")} onClose={() => { clearEditorFeedback(); setProductDraft(null); onProductEditorClose?.(); }} dialogRef={editorRef} errorMessage={editorMessage} wide>
          <form noValidate onSubmit={saveProduct} className="grid gap-4 sm:grid-cols-2">
            <TextField label={label("商品名稱")} fieldKey="name" error={editorFieldErrors.name} value={productDraft.name} onChange={(name) => { clearEditorField("name"); setProductDraft({ ...productDraft, name }); }} wide />
            <SelectField label={label("分類")} fieldKey="categoryId" error={editorFieldErrors.categoryId} value={productDraft.categoryId} options={sortedCategories.map((category) => ({ value: category.id, label: category.name }))} onChange={(categoryId) => { clearEditorField("categoryId"); clearEditorField("groupId"); setProductDraft({ ...productDraft, categoryId, groupId: null }); }} />
            <SelectField label={label("群組")} fieldKey="groupId" error={editorFieldErrors.groupId} required={false} value={productDraft.groupId ?? ""} options={[{ value: "", label: label("不分組") }, ...catalog.groups.filter((group) => group.categoryId === productDraft.categoryId).map((group) => ({ value: group.id, label: group.name }))]} onChange={(groupId) => { clearEditorField("groupId"); setProductDraft({ ...productDraft, groupId: groupId || null }); }} />
            <SelectField label={label("商品類型")} value={productDraft.kind} options={[{ value: "SINGLE", label: label("一般商品") }, { value: "BUNDLE", label: label("套餐") }]} onChange={(kind) => setProductDraft({ ...productDraft, kind: kind as ProductKindValue })} />
            <PriceField label={productDraft.kind === "BUNDLE" ? label("套餐組合價") : label("預設售價")} fieldKey="defaultPrice" error={editorFieldErrors.defaultPrice} value={productDraft.defaultPrice} onChange={(defaultPrice) => { clearEditorField("defaultPrice"); setProductDraft({ ...productDraft, defaultPrice }); }} />
            {productDraft.kind === "BUNDLE" ? <p className="text-xs text-stone-600 sm:col-span-2">{label("儲存後請按商品列的「設定套餐內容」，即可把 A、B 等一般商品加入套餐；固定 A＋B 可將群組最少與最多選擇都設為 2。套餐不可加入另一個套餐。")}</p> : null}
            <NumberField label={label("排序")} fieldKey="sortOrder" error={editorFieldErrors.sortOrder} value={productDraft.sortOrder} onChange={(sortOrder) => { clearEditorField("sortOrder"); setProductDraft({ ...productDraft, sortOrder }); }} />
            <label className="text-sm font-medium text-stone-700 sm:col-span-2">{label("商品描述")}<textarea maxLength={500} rows={3} value={productDraft.description} onChange={(event) => setProductDraft({ ...productDraft, description: event.target.value })} className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2" /></label>
            <div className="grid gap-3 sm:col-span-2 sm:grid-cols-[1fr_auto]">
              <TextField label={label("圖片網址")} fieldKey="imageUrl" error={editorFieldErrors.imageUrl} type="url" maxLength={2000} value={productDraft.imageUrl ?? ""} required={false} onChange={(imageUrl) => { clearEditorField("imageUrl"); setProductDraft({ ...productDraft, imageUrl: imageUrl || null }); }} />
              <label className={`inline-flex h-10 w-fit self-start justify-self-start items-center gap-2 whitespace-nowrap rounded-md border border-stone-300 px-3 text-sm font-semibold sm:mt-6 ${busy ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}><ImageUp className="h-4 w-4" />{uploadingImage ? label("上傳中...") : label("本機上傳")}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; if (file) { setImageFeedback(null); setProductImageFile(file); } event.currentTarget.value = ""; }} /></label>
            </div>
            {imageFeedback ? <p role={imageFeedback.kind === "error" ? "alert" : "status"} className={`rounded-md px-3 py-2 text-sm font-semibold sm:col-span-2 ${imageFeedback.kind === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{imageFeedback.text}</p> : null}
            {productDraft.imageUrl ? <div className="sm:col-span-2"><div className="flex min-h-48 max-h-72 items-center justify-center overflow-hidden rounded-md border border-stone-200 bg-stone-100 p-2"><ProductImage src={productDraft.imageUrl} alt={m("{value0}圖片預覽", { value0: productDraft.name || label("商品") })} width={800} height={800} sizes="(max-width: 640px) 100vw, 50vw" className="max-h-64 h-auto w-auto max-w-full object-contain" /></div><button type="button" disabled={busy} onClick={() => { if (window.confirm(label("確定移除商品圖片？"))) { setProductDraft({ ...productDraft, imageUrl: null }); setImageFeedback({ kind: "success", text: label("商品圖片已移除，儲存商品後生效。") }); } }} className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-md border border-red-200 px-3 text-sm font-semibold text-red-700 disabled:opacity-50"><Trash2 className="h-4 w-4" />{label("移除商品圖片")}</button></div> : null}
            <div className="sm:col-span-2">
              <SettingSwitch label={label("不適用訂單折扣")} checked={!productDraft.isOrderDiscountEligible} onChange={(excluded) => setProductDraft({ ...productDraft, isOrderDiscountEligible: !excluded })} />
              <p className="mt-1 text-xs text-stone-500">{label("開啟後，員工結帳折扣與 QR 抽抽樂折扣都不會套用此商品。套餐以套餐商品本身的設定為準。")}</p>
            </div>
            {productDraft.id && productDraft.kind === "SINGLE" ? (
              <div className="sm:col-span-2">
                <p className="text-sm font-semibold text-stone-800">{label("結帳前加點推薦")}</p>
                <div className="mt-2 grid gap-2">
                  {productDraft.stallProducts.map((assignment) => {
                    const stall = stalls.find((candidate) => candidate.id === assignment.stallId);
                    const disabled = !assignment.checkoutUpsellSelected && (
                      !stall?.isActive
                      || !productDraft.isActive
                      || productIsSoldOut(productDraft)
                      || !assignment.isEnabled
                      || isProductSoldOut(assignment)
                    );
                    return (
                      <button
                        key={assignment.stallId}
                        type="button"
                        data-testid="shared-product-upsell-switch"
                        data-stall-id={assignment.stallId}
                        role="switch"
                        aria-checked={assignment.checkoutUpsellSelected}
                        disabled={disabled}
                        onClick={() => setProductDraft({
                          ...productDraft,
                          stallProducts: productDraft.stallProducts.map((candidate) => (
                            candidate.stallId === assignment.stallId
                              ? { ...candidate, checkoutUpsellSelected: !candidate.checkoutUpsellSelected }
                              : candidate
                          )),
                        })}
                        className={`flex min-h-16 w-full items-center justify-between gap-4 rounded-xl border-2 px-4 text-left font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${assignment.checkoutUpsellSelected ? "border-teal-700 bg-teal-50 text-teal-950" : "border-stone-300 bg-white text-stone-800"}`}
                      >
                        <span className="inline-flex items-center gap-3">
                          <ShoppingBag className="h-5 w-5" />
                          {singleStallMode
                            ? label("結帳前加點推薦商品")
                            : `${stall?.name ?? label("未命名攤位")}：${label("結帳前加點推薦")}`}
                        </span>
                        <span aria-hidden="true" className={`shrink-0 rounded-full px-3 py-1 text-sm ${assignment.checkoutUpsellSelected ? "bg-teal-700 text-white" : "bg-stone-200 text-stone-700"}`}>{assignment.checkoutUpsellSelected ? label("開啟") : label("關閉")}</span>
                      </button>
                    );
                  })}
                  {productDraft.stallProducts.length === 0 ? <p className="rounded-xl border border-dashed border-stone-300 p-4 text-sm text-stone-600">{label("請先將商品分派至攤位，再設定推薦加點。")}</p> : null}
                </div>
                <p className="mt-2 text-xs text-stone-500">{label("推薦加點依攤位分開設定；攤位的「結帳前加點推薦」總開關也必須開啟。每攤最多 6 項。")}</p>
              </div>
            ) : null}
            {translationOptions.length > 0 ? <details className="group border-t border-stone-200 pt-4 sm:col-span-2">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90" />
                <Languages className="h-4 w-4" />
                <span>{label("商品翻譯")}</span>
                <span className="ml-auto text-xs font-normal text-stone-500">{label("展開／收合")}</span>
              </summary>
              <div className="mt-3 grid gap-4">
                {translationOptions.map((option) => {
                  const translation = productDraft.translations.find((item) => item.locale === option.locale) ?? { locale: option.locale, name: "", description: "" };
                  return <div key={option.locale} className="grid gap-2 sm:grid-cols-2"><TextField label={m("{value0}名稱", { value0: option.label })} value={translation.name} required={false} onChange={(name) => updateTranslation(option.locale, { name })} /><label className="text-sm font-medium text-stone-700">{option.label}{label("說明")}<textarea rows={2} maxLength={500} value={translation.description} onChange={(event) => updateTranslation(option.locale, { description: event.target.value })} className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2" /></label></div>;
                })}
              </div>
            </details> : null}
            {!productDraft.id
              ? (!singleStallMode ? <StallChecks stalls={stalls} selected={productDraft.stallIds} error={editorFieldErrors.stallIds} onChange={(stallIds) => { clearEditorField("stallIds"); setProductDraft({ ...productDraft, stallIds }); }} /> : null)
              : <div className="grid gap-2 sm:col-span-2"><span className="text-sm font-semibold">依攤位設定供應狀態</span>{productDraft.stallProducts.map((assignment) => <div key={assignment.stallId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 p-2"><span className="text-sm">{stalls.find((stall) => stall.id === assignment.stallId)?.name}</span><ProductAvailabilityButton name={productDraft.name} assignment={assignment} onClick={() => setAvailabilityTarget({ stallId: assignment.stallId, productId: productDraft.id!, name: productDraft.name })} /></div>)}</div>}
            <SubmitButton busy={busy} wide />
          </form>
        </Editor>
      ) : null}

      {productDraft && productImageFile ? (
        <ProductImageCropEditor
          key={`${productImageFile.name}-${productImageFile.lastModified}`}
          file={productImageFile}
          busy={uploadingImage}
          feedback={imageFeedback}
          onCancel={() => {
            if (uploadingImage) return;
            setProductImageFile(null);
            setImageFeedback(null);
          }}
          onConfirm={async (crop) => {
            const uploaded = await uploadProductImage(productImageFile, crop);
            if (uploaded) setProductImageFile(null);
          }}
        />
      ) : null}

      {importPreview ? (
        <Editor title={label("CSV 匯入預覽")} onClose={() => !busy && setImportPreview(null)} wide>
          <div className="grid grid-cols-3 gap-3 border-y border-stone-200 py-4 text-center"><div><div className="text-2xl font-semibold">{importPreview.totalCount}</div><div className="text-xs text-stone-500">{label("總筆數")}</div></div><div><div className="text-2xl font-semibold text-emerald-700">{importPreview.validCount}</div><div className="text-xs text-stone-500">{label("可套用")}</div></div><div><div className="text-2xl font-semibold text-red-700">{importPreview.invalidCount}</div><div className="text-xs text-stone-500">{label("將略過")}</div></div></div>
          {importPreview.previewRows.length > 0 ? <div className="mt-4 max-h-64 overflow-auto"><table className="w-full text-left text-xs"><thead className="sticky top-0 bg-white text-stone-500"><tr><th className="py-2">{label("商品")}</th><th>{label("分類／群組")}</th><th>{label("售價")}</th><th>{label("攤位")}</th></tr></thead><tbody>{importPreview.previewRows.map((row, index) => <tr key={`${row.id ?? "new"}-${index}`} className="border-t border-stone-100"><td className="py-2 font-medium">{row.name}</td><td>{row.category}{row.group ? `／${row.group}` : ""}</td><td>{formatMoney(row.price, currency)}</td><td>{row.stallCodes.join("、") || label("未分派")}</td></tr>)}</tbody></table>{importPreview.validCount > importPreview.previewRows.length ? <p className="py-2 text-xs text-stone-500">{label("僅顯示前")} {importPreview.previewRows.length} {label("筆有效資料。")}</p> : null}</div> : <p className="mt-4 text-sm text-red-700">{label("此檔案沒有可套用的商品資料。")}</p>}
          {importPreview.errors.length > 0 ? <div className="mt-4 border-t border-stone-200 pt-4"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-sm font-semibold">{label("錯誤資料")}</h3><button type="button" onClick={downloadImportErrors} className="inline-flex min-h-12 items-center gap-2 rounded-md border border-stone-300 px-3 text-xs font-semibold"><Download className="h-4 w-4" />{label("下載錯誤 CSV")}</button></div><ul aria-label={label("錯誤資料")} className="mt-2 max-h-28 overflow-auto text-xs text-red-700">{importPreview.errors.slice(0, 10).map((error) => <li key={`${error.line}-${error.error}`} className="py-1">{error.error}</li>)}</ul></div> : null}
          <div data-testid="catalog-import-actions" className="sticky bottom-0 z-10 -mx-5 mt-5 grid grid-cols-2 gap-3 border-t border-stone-200 bg-white px-5 py-3"><button type="button" disabled={busy} onClick={() => setImportPreview(null)} className="min-h-12 rounded-md border border-stone-300 text-sm font-semibold">{label("取消")}</button><button type="button" disabled={busy || importPreview.validCount === 0} onClick={() => void applyCatalogImport()} className="min-h-12 rounded-md bg-stone-900 px-2 text-sm font-semibold text-white disabled:opacity-40">{busy ? label("套用中…") : m("套用 {value0} 筆有效資料", { value0: importPreview.validCount })}</button></div>
        </Editor>
      ) : null}

      {!singleStallMode && assignmentProduct ? <Editor title={m("分派「{value0}」", { value0: assignmentProduct.name })} onClose={() => { clearEditorFeedback(); setAssignmentProduct(null); }} dialogRef={editorRef} errorMessage={editorMessage}><StallChecks stalls={stalls} selected={assignmentStallIds} error={editorFieldErrors.stallIds} onChange={(stallIds) => { clearEditorField("stallIds"); setAssignmentStallIds(stallIds); }} /><button type="button" disabled={busy} onClick={() => void saveAssignments()} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-50"><Save className="h-4 w-4" />{label("儲存分派")}</button></Editor> : null}
      {bundleProduct ? (
        <Editor
          title={m("設定「{value0}」套餐內容", { value0: bundleProduct.name })}
          onClose={() => {
            clearBundleFeedback();
            setBundleProductId(null);
            setBundleChoiceGroupDraft(null);
            setBundleChoiceDraft(null);
          }}
          dialogRef={bundleEditorRef}
          errorMessage={bundleMessage}
          wide
        >
          <div className="max-h-[75vh] overflow-y-auto pr-1">
            <div className="rounded-md bg-teal-50 p-3 text-sm text-teal-950">
              <p className="font-semibold">{label("套餐組合價：")}{formatMoney(bundleProduct.defaultPrice, currency)}</p>
              <p className="mt-1 text-xs">{label("每個群組設定客人最少與最多可選數量；選項價差會加在套餐組合價上。套餐只能加入一般商品。")}</p>
            </div>
            <section
              role="region"
              aria-label={label("套餐顯示狀態")}
              data-testid="bundle-visibility-summary"
              className="mt-3 rounded-md border border-stone-200 bg-stone-50 p-3"
            >
              <h3 className="text-sm font-semibold text-stone-900">{label("QR／店員點餐顯示檢查")}</h3>
              {bundleProduct.stallProducts.length === 0 ? (
                <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-800">
                  {label("尚未分派任何攤位：套餐不會顯示。請回到商品列設定分派；系統不會自動變更元件商品分派。")}
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {bundleStallVisibility.map((status) => (
                    <li
                      key={status.stallId}
                      data-testid={`bundle-stall-visibility-${status.stallId}`}
                      className={`rounded-md px-3 py-2 text-sm ${status.visible ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900"}`}
                    >
                      <span className="font-semibold">{status.stallName}：</span>
                      {status.visible ? label("可顯示") : m("套餐不會顯示（{value0}）", { value0: status.reasons.join("；") })}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-xs text-stone-500">{label("依目前商品啟用、攤位分派、分派啟用與售罄狀態判斷；實際顯示仍受營業及販售時段影響。")}</p>
            </section>
            <div className="mt-4 flex items-center justify-between gap-3">
              <h3 className="font-semibold">{label("選擇群組")}</h3>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  clearBundleFeedback();
                  setBundleChoiceDraft(null);
                  setBundleChoiceGroupDraft({
                    bundleProductId: bundleProduct.id,
                    name: "",
                    minSelections: 1,
                    maxSelections: 1,
                    sortOrder: bundleProduct.bundleChoiceGroups.length + 1,
                  });
                }}
                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-stone-300 px-3 text-sm font-semibold disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />{label("新增群組")}
              </button>
            </div>

            {bundleChoiceGroupDraft ? (
              <form noValidate onSubmit={saveBundleChoiceGroup} className="mt-3 grid gap-3 rounded-md border border-teal-200 bg-teal-50/40 p-4 sm:grid-cols-2">
                <TextField label={label("群組名稱")} fieldKey="name" error={bundleFieldErrors.name} value={bundleChoiceGroupDraft.name} onChange={(name) => { clearBundleField("name"); setBundleChoiceGroupDraft({ ...bundleChoiceGroupDraft, name }); }} wide />
                <NumberField label={label("最少選擇")} fieldKey="minSelections" error={bundleFieldErrors.minSelections} value={bundleChoiceGroupDraft.minSelections} min={0} max={20} onChange={(minSelections) => { clearBundleField("minSelections"); setBundleChoiceGroupDraft({ ...bundleChoiceGroupDraft, minSelections }); }} />
                <NumberField label={label("最多選擇")} fieldKey="maxSelections" error={bundleFieldErrors.maxSelections} value={bundleChoiceGroupDraft.maxSelections} min={1} max={20} onChange={(maxSelections) => { clearBundleField("maxSelections"); setBundleChoiceGroupDraft({ ...bundleChoiceGroupDraft, maxSelections }); }} />
                <NumberField label={label("排序")} fieldKey="sortOrder" error={bundleFieldErrors.sortOrder} value={bundleChoiceGroupDraft.sortOrder} max={10_000} onChange={(sortOrder) => { clearBundleField("sortOrder"); setBundleChoiceGroupDraft({ ...bundleChoiceGroupDraft, sortOrder }); }} />
                <div className="flex items-end gap-2">
                  <button type="button" disabled={busy} onClick={() => { clearBundleFeedback(); setBundleChoiceGroupDraft(null); }} className="min-h-10 flex-1 rounded-md border border-stone-300 px-3 text-sm font-semibold">{label("取消")}</button>
                  <SubmitButton busy={busy} />
                </div>
              </form>
            ) : null}

            <div className="mt-4 grid gap-4">
              {bundleProduct.bundleChoiceGroups.map((choiceGroup) => (
                <section key={choiceGroup.id} className="overflow-hidden rounded-lg border border-teal-200 bg-white shadow-sm">
                  <div className="flex flex-wrap items-center gap-2 border-b border-teal-200 bg-teal-50 px-4 py-3">
                    <div>
                      <span className="inline-flex rounded-full bg-teal-700 px-2 py-0.5 text-[11px] font-semibold text-white">{label("套餐群組")}</span>
                      <h4 className="mt-1 font-bold text-teal-950">{choiceGroup.name}</h4>
                      <p className="text-xs text-teal-800">{label("選")} {choiceGroup.minSelections}～{choiceGroup.maxSelections} {label("項")}</p>
                    </div>
                    <div className="ml-auto flex items-center">
                      <IconButton label={m("編輯 {value0}", { value0: choiceGroup.name })} onClick={() => editBundleChoiceGroup(choiceGroup)}><Pencil className="h-4 w-4" /></IconButton>
                      <IconButton label={m("刪除 {value0}", { value0: choiceGroup.name })} danger onClick={() => void deleteBundleChoiceGroup(choiceGroup)}><Trash2 className="h-4 w-4" /></IconButton>
                    </div>
                  </div>

                  <div className="mx-4 mt-3 divide-y divide-stone-100 border-y border-stone-100">
                    {choiceGroup.choices.map((choice) => {
                      const componentProduct = singleProducts.find((product) => product.id === choice.componentProductId);
                      const componentIssues = getBundleComponentIssues(
                        bundleProduct,
                        componentProduct,
                        stalls,
                        catalog.categories,
                        label,
                      );
                      return (
                        <div key={choice.id} className="flex min-h-12 items-center gap-2 py-2 text-sm">
                          <div className="min-w-0">
                            <p className="truncate font-medium">{choice.componentProduct.name} × {choice.quantity}</p>
                            <p className="text-xs text-stone-500">{choice.priceDelta === 0 ? label("無價差") : `${choice.priceDelta > 0 ? "+" : ""}${formatMoney(choice.priceDelta, currency)}`}{!choice.isEnabled ? label(" · 已停用") : ""}</p>
                            {componentIssues.length > 0 ? (
                              <p data-testid={`bundle-choice-availability-${choice.id}`} className="mt-1 text-xs font-medium text-red-700">
                                {label("不可用元件：")}{componentIssues.map((issue) => `${issue.stallName}－${issue.reason}`).join("；")}
                              </p>
                            ) : null}
                          </div>
                          <div className="ml-auto flex items-center">
                            <IconButton label={m("編輯 {value0}", { value0: choice.componentProduct.name })} onClick={() => editBundleChoice(choice)}><Pencil className="h-4 w-4" /></IconButton>
                            <IconButton label={m("移除 {value0}", { value0: choice.componentProduct.name })} danger onClick={() => void deleteBundleChoice(choice)}><Trash2 className="h-4 w-4" /></IconButton>
                          </div>
                        </div>
                      );
                    })}
                    {choiceGroup.choices.length === 0 ? <p className="py-3 text-sm text-stone-500">{label("尚未加入一般商品。")}</p> : null}
                  </div>

                  {bundleChoiceDraft?.choiceGroupId === choiceGroup.id ? (
                    <form noValidate onSubmit={saveBundleChoice} className="mx-4 mb-4 mt-3 grid gap-3 rounded-md bg-stone-50 p-3 sm:grid-cols-2">
                      <SelectField label={label("一般商品")} fieldKey="componentProductId" error={bundleFieldErrors.componentProductId} value={bundleChoiceDraft.componentProductId} options={singleProducts.map((product) => ({
                        value: product.id,
                        label: bundleComponentOptionLabel(
                          product,
                          getBundleComponentIssues(bundleProduct, product, stalls, catalog.categories, label),
                          bundleProduct.stallProducts.length,
                          m,
                        ),
                      }))} onChange={(componentProductId) => { clearBundleField("componentProductId"); setBundleChoiceDraft({ ...bundleChoiceDraft, componentProductId }); }} />
                      <p
                        role="status"
                        data-testid="bundle-component-draft-status"
                        className={`rounded-md px-3 py-2 text-xs font-medium sm:col-span-2 ${bundleProduct.stallProducts.length === 0 || selectedBundleComponentIssues.length > 0 ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}
                      >
                        {bundleProduct.stallProducts.length === 0
                          ? label("套餐尚未分派攤位；儲存此元件後仍不會出現在 QR 或店員點餐。")
                          : selectedBundleComponentIssues.length > 0
                            ? m("此元件不可用：{value0}。若群組可用商品不足，套餐不會顯示。", { value0: selectedBundleComponentIssues.map((issue) => `${issue.stallName}－${issue.reason}`).join("；") })
                            : label("此元件可用於所有套餐分派攤位。")}
                      </p>
                      <NumberField label={label("數量")} fieldKey="quantity" error={bundleFieldErrors.quantity} value={bundleChoiceDraft.quantity} min={1} max={99} onChange={(quantity) => { clearBundleField("quantity"); setBundleChoiceDraft({ ...bundleChoiceDraft, quantity }); }} />
                      <PriceField label={label("價差")} fieldKey="priceDelta" error={bundleFieldErrors.priceDelta} value={bundleChoiceDraft.priceDelta} min={-10_000_000} onChange={(priceDelta) => { clearBundleField("priceDelta"); setBundleChoiceDraft({ ...bundleChoiceDraft, priceDelta }); }} />
                      <NumberField label={label("排序")} fieldKey="sortOrder" error={bundleFieldErrors.sortOrder} value={bundleChoiceDraft.sortOrder} max={10_000} onChange={(sortOrder) => { clearBundleField("sortOrder"); setBundleChoiceDraft({ ...bundleChoiceDraft, sortOrder }); }} />
                      <SettingSwitch label={label("啟用選項")} checked={bundleChoiceDraft.isEnabled} onChange={(isEnabled) => setBundleChoiceDraft({ ...bundleChoiceDraft, isEnabled })} />
                      <div className="flex items-end gap-2">
                        <button type="button" disabled={busy} onClick={() => { clearBundleFeedback(); setBundleChoiceDraft(null); }} className="min-h-10 flex-1 rounded-md border border-stone-300 px-3 text-sm font-semibold">{label("取消")}</button>
                        <SubmitButton busy={busy} />
                      </div>
                    </form>
                  ) : (
                    <button type="button" disabled={busy || singleProducts.length === 0} onClick={() => createBundleChoice(choiceGroup.id)} className="mx-4 mb-4 mt-3 inline-flex min-h-12 items-center gap-2 rounded-md border border-stone-300 px-3 text-sm font-semibold disabled:opacity-50"><Plus className="h-4 w-4" />{label("加入一般商品")}</button>
                  )}
                </section>
              ))}
              {bundleProduct.bundleChoiceGroups.length === 0 ? <p className="rounded-md border border-dashed border-stone-300 py-8 text-center text-sm text-stone-500">{label("尚未設定套餐選擇群組。")}</p> : null}
            </div>
          </div>
        </Editor>
      ) : null}
      <ProductNoteGroupsManager
        key={noteGroupsRevision}
        organizationId={organizationId}
        currency={currency}
        products={catalog.products.map((product) => ({
          id: product.id,
          name: localizedCatalogName(product, locale),
          categoryName: (() => {
            const category = catalog.categories.find((item) => item.id === product.categoryId);
            return category ? localizedCatalogName(category, locale) : label("未分類");
          })(),
          isActive: product.isActive,
        }))}
        initialNoteGroups={noteGroups}
        initialReusableNotes={reusableNotes}
        onChange={(nextNoteGroups, nextReusableNotes) => {
          if (!captureAuthority()()) return;
          setNoteGroups(nextNoteGroups);
          setReusableNotes(nextReusableNotes);
        }}
        enabledTranslationLocales={enabledTranslationLocales}
      />
    </section>
  );
}

function CatalogLevelCard({ icon, name, count, active, onOpen, onAction }: { icon: ReactNode; name: string; count: number; active: boolean; onOpen: () => void; onAction?: () => void }) {
  const { label } = useMerchantMessages();
  return (
    <div className="grid min-h-28 grid-cols-[minmax(0,1fr)_3.5rem] overflow-hidden rounded-xl border border-stone-300 bg-white shadow-sm">
      <button type="button" onClick={onOpen} className="flex min-w-0 items-center gap-3 p-4 text-left hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-700">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-800">{icon}</span>
        <span className="min-w-0 flex-1">
          <strong className="line-clamp-2 block text-base leading-6">{name}</strong>
          <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
            <span>{count} {label("項")}</span>
            {!active ? <span className="rounded bg-stone-100 px-2 py-0.5">{label("已停用")}</span> : null}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-stone-500" />
      </button>
      {onAction ? <button type="button" title={`${label("操作")}：${name}`} aria-label={`${label("操作")}：${name}`} onClick={onAction} className="grid min-h-14 place-items-center border-l border-stone-200 bg-stone-50 hover:bg-stone-100"><MoreHorizontal className="h-6 w-6" /></button> : <span aria-hidden="true" className="border-l border-stone-200 bg-stone-50" />}
    </div>
  );
}

function CatalogProductCard({ product, currency, singleStallMode, onSelect }: { product: Product; currency: string; singleStallMode: boolean; onSelect: () => void }) {
  const { locale, label } = useMerchantMessages();
  const productDisplayName = localizedCatalogName(product, locale);
  const isSoldOut = productIsSoldOut(product);
  const hasPartiallySoldOutStalls = !isSoldOut && product.stallProducts.some((assignment) => isProductSoldOut(assignment));
  return (
    <button type="button" data-testid="shared-product-actions" aria-label={`${label("操作")}：${productDisplayName}`} onClick={onSelect} className="flex min-h-28 w-full items-center gap-3 rounded-xl border border-stone-300 bg-white p-4 text-left shadow-sm hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
      {product.imageUrl ? <ProductImage src={product.imageUrl} alt="" width={96} height={96} sizes="64px" className="h-16 w-16 shrink-0 rounded-lg object-cover" /> : <span className="grid h-16 w-16 shrink-0 place-items-center rounded-lg bg-stone-100 text-stone-500"><PackagePlus className="h-7 w-7" /></span>}
      <span className="min-w-0 flex-1">
        <strong className="line-clamp-2 block text-base leading-6">{productDisplayName}</strong>
        <span className="mt-1 block text-sm font-semibold text-stone-700">{formatRawMoney(product.defaultPrice, currency, locale)}</span>
        <span className="mt-2 flex flex-wrap gap-1.5 text-xs">
          {product.kind === "BUNDLE" ? <span className="rounded bg-teal-50 px-2 py-0.5 font-semibold text-teal-800">{label("套餐")}</span> : null}
          {isSoldOut ? <span className="rounded bg-red-50 px-2 py-0.5 font-semibold text-red-700">{label("已售完")}</span> : null}
          {hasPartiallySoldOutStalls ? <span className="rounded bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">{label("部分攤位售完")}</span> : null}
          {!singleStallMode ? <span className="rounded bg-stone-100 px-2 py-0.5 text-stone-600">{label("已分派")} {product.stallProducts.length} {label("攤")}</span> : null}
        </span>
      </span>
      <ChevronRight className="h-6 w-6 shrink-0 text-stone-500" />
    </button>
  );
}

function CatalogActionButton({ icon, label, onSelect, disabled = false, danger = false }: { icon: ReactNode; label: string; onSelect: () => void; disabled?: boolean; danger?: boolean }) {
  return <button type="button" disabled={disabled} onClick={onSelect} className={`flex min-h-24 min-w-0 flex-col items-center justify-center gap-2 rounded-lg border p-3 text-center text-base font-semibold disabled:opacity-35 ${danger ? "border-red-200 text-red-700" : "border-stone-300 text-stone-900"}`}>{icon}<span className="break-words leading-tight">{label}</span></button>;
}

function StallChecks({ stalls, selected, error, onChange }: { stalls: Stall[]; selected: string[]; error?: string; onChange: (ids: string[]) => void }) {
  const { label } = useMerchantMessages();
  const allSelected = stalls.length > 0 && stalls.every((stall) => selected.includes(stall.id));
  const errorId = "catalog-stallIds-error";
  return (
    <fieldset tabIndex={-1} data-field-key="stallIds" aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} className={`sm:col-span-2 rounded-lg ${error ? "border border-red-500 bg-red-50 p-2" : ""}`}>
      <legend className="text-sm font-medium text-stone-700">{label("分派攤位")}</legend>
      <div className="mt-2 grid gap-2">
        <StallCheckbox label={label("全部授權攤位")} checked={allSelected} onChange={(checked) => onChange(checked ? stalls.map((stall) => stall.id) : [])} />
        {stalls.map((stall) => (
          <StallCheckbox
            key={stall.id}
            label={<span>{stall.name}{!stall.isActive ? <span className="ml-2 text-xs text-stone-500">{label("（已停用）")}</span> : null}</span>}
            accessibleLabel={stall.name}
            checked={selected.includes(stall.id)}
            onChange={(checked) => onChange(checked ? [...selected, stall.id] : selected.filter((id) => id !== stall.id))}
          />
        ))}
      </div>
      {selected.length === 0 ? <p className="mt-2 text-xs font-medium text-amber-800">{label("未分派的商品不會出現在 QR 或店員點餐；單店模式會預設選取該店。")}</p> : null}
      {error ? <span id={errorId} role="alert" className="mt-1 block text-xs text-red-700">{error}</span> : null}
    </fieldset>
  );
}

function ProductImageCropEditor({
  file,
  busy,
  feedback,
  onCancel,
  onConfirm,
}: {
  file: File;
  busy: boolean;
  feedback: ImageFeedback | null;
  onCancel: () => void;
  onConfirm: (crop: ProductImageCrop) => void | Promise<void>;
}) {
  const { label } = useMerchantMessages();
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState<ProductImageCrop>({ positionX: 50, positionY: 50, zoom: 100 });
  const drag = useRef<{ clientX: number; clientY: number; positionX: number; positionY: number } | null>(null);

  useEffect(() => {
    const nextObjectUrl = URL.createObjectURL(file);
    const publishTimer = window.setTimeout(() => setObjectUrl(nextObjectUrl), 0);
    return () => {
      window.clearTimeout(publishTimer);
      URL.revokeObjectURL(nextObjectUrl);
    };
  }, [file]);

  function moveCrop(event: React.PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const zoomScale = crop.zoom / 100;
    setCrop((current) => ({
      ...current,
      positionX: clampCrop(start.positionX - ((event.clientX - start.clientX) / bounds.width) * 100 / zoomScale),
      positionY: clampCrop(start.positionY - ((event.clientY - start.clientY) / bounds.height) * 100 / zoomScale),
    }));
  }

  return (
    <Editor title={label("調整商品圖片")} onClose={onCancel} wide>
      <p className="text-sm text-stone-600">{label("拖曳選擇圖片顯示重點")}</p>
      <div
        role="img"
        aria-label={label("商品圖片裁切預覽")}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { clientX: event.clientX, clientY: event.clientY, positionX: crop.positionX, positionY: crop.positionY };
        }}
        onPointerMove={moveCrop}
        onPointerUp={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
          drag.current = null;
        }}
        onPointerCancel={() => { drag.current = null; }}
        className="relative mx-auto mt-4 aspect-square w-full max-w-md touch-none overflow-hidden rounded-lg border border-stone-300 bg-stone-100"
      >
        {objectUrl ? (
          // Native img is intentional: this preview uses a temporary blob URL that never leaves the device.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={objectUrl}
            alt=""
            draggable={false}
            className="h-full w-full select-none object-cover will-change-transform"
            style={{
              objectPosition: `${crop.positionX}% ${crop.positionY}%`,
              transform: `scale(${crop.zoom / 100})`,
              transformOrigin: `${crop.positionX}% ${crop.positionY}%`,
            }}
          />
        ) : <span aria-hidden="true" className="absolute inset-0 animate-pulse bg-stone-200" />}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 border-2 border-white/80 shadow-[inset_0_0_0_999px_rgba(0,0,0,0.08)]" />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <CropRange label={label("水平位置")} value={crop.positionX} min={0} max={100} onChange={(positionX) => setCrop((current) => ({ ...current, positionX }))} />
        <CropRange label={label("垂直位置")} value={crop.positionY} min={0} max={100} onChange={(positionY) => setCrop((current) => ({ ...current, positionY }))} />
        <CropRange label={label("圖片縮放")} value={crop.zoom} min={100} max={200} onChange={(zoom) => setCrop((current) => ({ ...current, zoom }))} />
      </div>
      {feedback ? <p role={feedback.kind === "error" ? "alert" : "status"} className={`mt-4 rounded-md px-3 py-2 text-sm font-semibold ${feedback.kind === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{feedback.text}</p> : null}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button type="button" disabled={busy} onClick={onCancel} className="min-h-12 rounded-md border border-stone-300 text-sm font-semibold disabled:opacity-50">{label("取消")}</button>
        <button type="button" disabled={busy} onClick={() => void onConfirm(crop)} className="min-h-12 rounded-md bg-stone-900 px-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? label("上傳中...") : label("裁切並上傳")}</button>
      </div>
    </Editor>
  );
}

function CropRange({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return <label className="text-xs font-semibold text-stone-600">{label}<input aria-label={label} type="range" min={min} max={max} step={1} value={Math.round(value)} onChange={(event) => onChange(Number(event.target.value))} className="mt-2 block w-full accent-teal-700" /><span className="mt-1 block text-right tabular-nums text-stone-500">{Math.round(value)}%</span></label>;
}

function clampCrop(value: number) {
  return Math.min(100, Math.max(0, value));
}

function Editor({ title, onClose, dialogRef, errorMessage, wide = false, fullScreen = false, testId, children }: { title: string; onClose: () => void; dialogRef?: React.RefObject<HTMLElement | null>; errorMessage?: string; wide?: boolean; fullScreen?: boolean; testId?: string; children: React.ReactNode }) {
  const { label } = useMerchantMessages();
  const fallbackDialogRef = useRef<HTMLElement>(null);
  const activeDialogRef = dialogRef ?? fallbackDialogRef;
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = activeDialogRef.current;
    if (!dialog) return;
    const activeDialog: HTMLElement = dialog;
    const previousFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const bodyOverflow = document.body.style.overflow;
    const documentOverflow = document.documentElement.style.overflow;
    const focusableElements = () => [...activeDialog.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )].filter((element) => element.getClientRects().length > 0);

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    (focusableElements()[0] ?? activeDialog).focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const elements = focusableElements();
      if (elements.length === 0) {
        event.preventDefault();
        activeDialog.focus();
        return;
      }
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (!activeDialog.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = bodyOverflow;
      document.documentElement.style.overflow = documentOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [activeDialogRef]);

  return (
    <div className="safe-area-frame fixed inset-0 z-50 grid grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden overscroll-contain bg-black/45 p-4">
      <section
        ref={activeDialogRef}
        data-testid={testId}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`my-auto flex w-full flex-col overflow-hidden bg-white shadow-xl ${fullScreen ? "h-[calc(100dvh-1rem)] max-h-full max-w-6xl rounded-xl sm:h-[min(92dvh,900px)] sm:max-h-[min(92dvh,900px)]" : `max-h-full rounded-lg ${wide ? "max-w-2xl" : "max-w-md"}`}`}
      >
        <div data-testid="catalog-editor-header" className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-3 border-b border-stone-200 bg-white px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <IconButton label={label("關閉")} onClick={onClose}><X className="h-4 w-4" /></IconButton>
        </div>
        <div data-testid="catalog-editor-scroll-region" className="min-h-0 overflow-y-auto overscroll-contain p-5">
          {errorMessage ? <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{errorMessage}</p> : null}
          {children}
        </div>
      </section>
    </div>
  );
}

function IconButton({ label, danger = false, disabled = false, onClick, children }: { label: string; danger?: boolean; disabled?: boolean; onClick: (event: React.MouseEvent<HTMLButtonElement>) => void; children: React.ReactNode }) {
  return <button type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick} className={`grid h-12 w-12 shrink-0 place-items-center rounded-md border bg-white hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-30 ${danger ? "border-red-200 text-red-700" : "border-stone-200 text-stone-600"}`}>{children}</button>;
}

function moveOrderedId(ids: string[], index: number, direction: -1 | 1) {
  const target = index + direction;
  if (index < 0 || target < 0 || index >= ids.length || target >= ids.length) return null;
  const next = [...ids];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function formatFileSize(value: unknown) {
  const bytes = typeof value === "number" && Number.isFinite(value) ? value : 0;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function TextField({ label, fieldKey, error, value, onChange, wide = false, required = true, type = "text", maxLength = 80 }: { label: string; fieldKey?: string; error?: string; value: string; onChange: (value: string) => void; wide?: boolean; required?: boolean; type?: "text" | "url"; maxLength?: number }) {
  const errorId = fieldKey ? `catalog-${fieldKey}-error` : undefined;
  return <label className={`text-sm font-medium text-stone-700 ${wide ? "sm:col-span-2" : ""}`}>{label}<input aria-label={label} type={type} required={required} maxLength={maxLength} value={value} data-field-key={fieldKey} aria-invalid={Boolean(error)} aria-describedby={error && errorId ? errorId : undefined} onChange={(event) => onChange(event.target.value)} className={`mt-1 w-full rounded-md border px-3 py-2 ${error ? "border-red-500 bg-red-50" : "border-stone-300"}`} />{error && errorId ? <span id={errorId} role="alert" className="mt-1 block text-xs text-red-700">{error}</span> : null}</label>;
}

function NumberField({ label, fieldKey, error, value, min = 0, max = 10_000_000, onChange }: { label: string; fieldKey?: string; error?: string; value: number; min?: number; max?: number; onChange: (value: number) => void }) {
  const errorId = fieldKey ? `catalog-${fieldKey}-error` : undefined;
  return <label className="text-sm font-medium text-stone-700">{label}<input aria-label={label} required type="number" min={min} max={max} value={value} data-field-key={fieldKey} aria-invalid={Boolean(error)} aria-describedby={error && errorId ? errorId : undefined} onChange={(event) => onChange(Number(event.target.value))} className={`mt-1 w-full rounded-md border px-3 py-2 ${error ? "border-red-500 bg-red-50" : "border-stone-300"}`} />{error && errorId ? <span id={errorId} role="alert" className="mt-1 block text-xs text-red-700">{error}</span> : null}</label>;
}

function PriceField({ label, fieldKey, error, value, min = 0, onChange }: { label: string; fieldKey?: string; error?: string; value: number | ""; min?: number; onChange: (value: number | "") => void }) {
  const errorId = fieldKey ? `catalog-${fieldKey}-error` : undefined;
  return <label className="text-sm font-medium text-stone-700">{label}<input aria-label={label} required type="number" min={min} max={10_000_000} value={value} placeholder="0" data-field-key={fieldKey} aria-invalid={Boolean(error)} aria-describedby={error && errorId ? errorId : undefined} onChange={(event) => onChange(event.target.value === "" ? "" : Number(event.target.value))} className={`mt-1 w-full rounded-md border px-3 py-2 ${error ? "border-red-500 bg-red-50" : "border-stone-300"}`} />{error && errorId ? <span id={errorId} role="alert" className="mt-1 block text-xs text-red-700">{error}</span> : null}</label>;
}

function SelectField({ label, fieldKey, error, value, options, onChange, required = true }: { label: string; fieldKey?: string; error?: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void; required?: boolean }) {
  const errorId = fieldKey ? `catalog-${fieldKey}-error` : undefined;
  return <label className="text-sm font-medium text-stone-700">{label}<select aria-label={label} required={required} value={value} data-field-key={fieldKey} aria-invalid={Boolean(error)} aria-describedby={error && errorId ? errorId : undefined} onChange={(event) => onChange(event.target.value)} className={`mt-1 w-full rounded-md border bg-white px-3 py-2 ${error ? "border-red-500 bg-red-50" : "border-stone-300"}`}>{options.map((option) => <option key={option.value || "none"} value={option.value}>{option.label}</option>)}</select>{error && errorId ? <span id={errorId} role="alert" className="mt-1 block text-xs text-red-700">{error}</span> : null}</label>;
}

function SettingSwitch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  const { label: translate } = useMerchantMessages();
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className="flex min-h-12 w-full items-center gap-2 rounded-lg border border-stone-300 px-3 py-2 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
      <span className="min-w-0 flex-1 break-words">{label}</span>
      <span aria-hidden="true" className="shrink-0">{checked ? translate("已啟用") : translate("已停用")}</span>
      <span aria-hidden="true" className={`flex h-6 w-11 shrink-0 rounded-full p-1 ${checked ? "justify-end bg-teal-700" : "bg-stone-500"}`}>
        <span className="h-4 w-4 rounded-full bg-white" />
      </span>
    </button>
  );
}

function StallCheckbox({ label, accessibleLabel, checked, onChange }: { label: ReactNode; accessibleLabel?: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-label={accessibleLabel}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${checked ? "border-teal-700 bg-teal-50 text-teal-950" : "border-stone-300 bg-white text-stone-700"}`}
    >
      <span className="min-w-0 flex-1">{label}</span>
      <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center rounded border ${checked ? "border-teal-700 bg-teal-700 text-white" : "border-stone-400"}`}>{checked ? <Check className="h-4 w-4" /> : null}</span>
    </button>
  );
}

function SubmitButton({ busy, wide = false }: { busy: boolean; wide?: boolean }) {
  const { label } = useMerchantMessages();
  return <button disabled={busy} type="submit" className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-50 ${wide ? "sm:col-span-2" : ""}`}><Check className="h-4 w-4" />{label("儲存")}</button>;
}
