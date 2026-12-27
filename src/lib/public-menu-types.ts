export type PublicMenuNoteOption = {
  id: string;
  name: string;
  priceDelta: number;
  sortOrder: number;
  translations: Array<{ locale: string; name: string }>;
};

export type PublicMenuNoteGroup = {
  id: string;
  name: string;
  selectionMode: "SINGLE" | "MULTIPLE";
  isRequired: boolean;
  minSelections: number;
  maxSelections: number | null;
  sortOrder: number;
  translations: Array<{ locale: string; name: string }>;
  options: PublicMenuNoteOption[];
};

export type PublicMenuBundleChoiceOption = {
  id: string;
  componentProductId: string;
  componentProductName: string;
  translations?: Array<{ locale: string; name: string }>;
  quantity: number;
  priceDelta: number;
  sortOrder: number;
  availableFrom?: string | null;
  availableUntil?: string | null;
};

export type PublicMenuBundleChoiceGroup = {
  id: string;
  name: string;
  minSelections: number;
  maxSelections: number;
  sortOrder: number;
  options: PublicMenuBundleChoiceOption[];
};

export type PublicMenuProduct = {
  id: string;
  name: string;
  description: string;
  price: number;
  kind: "SINGLE" | "BUNDLE";
  category: string;
  categoryTranslations?: Array<{ locale: string; name: string }>;
  group?: string | null;
  groupTranslations?: Array<{ locale: string; name: string }>;
  rank: number | null;
  isBestSeller: boolean;
  isSoldOut: boolean;
  isOrderDiscountEligible: boolean;
  imageUrl: string | null;
  availableFrom?: string | null;
  availableUntil?: string | null;
  translations: Array<{ locale: string; name: string; description: string }>;
  noteGroups: PublicMenuNoteGroup[];
  bundleChoiceGroups: PublicMenuBundleChoiceGroup[];
};

export type PublicMenu = {
  announcement?: import("./menu-announcement").MenuAnnouncementView | null;
  orderingMode: "DEFAULT" | "DELIVERY" | "PREORDER";
  orderingOpenNow?: boolean;
  onlineMenuPath?: string;
  preorderSlots: string[];
  lotteryEnabled: boolean;
  lotteryCampaignName?: string;
  checkoutUpsell?: {
    enabled: boolean;
    productIds: string[];
  };
  deliveryNotice?: string | null;
  lotteryReward?: {
    spendEnabled: boolean;
    spendThresholdAmount: number;
    festivalEnabled: boolean;
    festivalActive: boolean;
  };
  specialClosure?: {
    id: string;
    startsOn: string;
    endsOn: string;
    opensAt?: string | null;
    closesAt?: string | null;
    title: string;
    message: string;
    isActive: boolean;
  } | null;
  invoiceCheckout?: {
    enabled: true;
    testOnly: boolean;
    choices: {
      cloud: boolean;
      mobileBarcode: boolean;
      memberCarrier: boolean;
      business: boolean;
      donation: boolean;
      paper: boolean;
    };
  };
  stall: {
    name: string;
    slug: string;
    code?: string;
    location: string;
    address?: string;
    currency: string;
    timezone: string;
    coverImageUrl?: string | null;
    locationGuideImageUrl?: string | null;
    locationGuideImagePositionX?: number;
    locationGuideImagePositionY?: number;
    locationGuideImageZoom?: number;
    coverImagePositionX?: number;
    coverImagePositionY?: number;
    coverImageZoom?: number;
    fulfillmentType: "TAKEOUT" | "DINE_IN" | "DELIVERY";
    table: { id: string; code: string; label: string } | null;
  };
  products: PublicMenuProduct[];
  supportedLocales: string[];
  estimatedWaitMinutes: number;
  estimatedWaitMinMinutes: number;
  estimatedWaitMaxMinutes: number;
  waitAcknowledgmentThresholdMinutes: number | null;
  requiresWaitAcknowledgment: boolean;
  lastTableOrderAt: string | null;
  limits: {
    maxItemQuantity: number;
    maxUniqueProducts: number;
    maxTotalQuantity: number;
    maxNoteLength: number;
  };
};
