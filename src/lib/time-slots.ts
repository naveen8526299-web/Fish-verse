import { computeShopAvailability, formatTime12h, getIstDateParts, type OperatingHours, type ShopOpenMode } from "./shop-availability";

export type FulfillmentType = "delivery" | "pickup";
export type SlotDayType = "all" | "weekday" | "weekend";
export type SlotPeriodBucket = "morning" | "midday" | "evening" | "custom";
export type TomorrowPaymentMode = "cod_allowed" | "token_required" | "full_prepaid_only";
export type TomorrowTokenType = "fixed" | "percent";
export type PriceBucket = "base" | "morning" | "evening" | "tomorrow";
export type PaymentPlan = "full" | "cod" | "advance_token";
export type PaymentStage =
  | "unpaid"
  | "awaiting_token"
  | "token_pending_verification"
  | "token_paid"
  | "fully_paid"
  | "balance_pending"
  | "token_refunded"
  | "fully_refunded";

export interface ShopTimeSlot {
  id: string;
  shopId: string;
  fulfillmentType: "delivery" | "pickup" | "both";
  dayType: SlotDayType;
  periodBucket: SlotPeriodBucket;
  label: string;
  labelTa?: string;
  startTime: string; // "HH:MM" IST
  endTime: string; // "HH:MM" IST
  maxOrders: number;
  extraFee: number;
  priceAdjustmentPct: number;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductPriceHistoryEntry {
  id: string;
  productId: string;
  priceBucket: PriceBucket;
  pricePerKg: number;
  recordedAt: string;
}

export interface AvailableSlotResult extends ShopTimeSlot {
  dateIso: string;
  isTomorrow: boolean;
  bookedCount: number;
  remainingCount: number;
  isAvailable: boolean;
  unavailableReason: string | null;
  window12h: string;
}

export interface TokenCalculationResult {
  paymentMode: TomorrowPaymentMode;
  tokenAmount: number;
  balanceAmount: number;
  allowedPlans: PaymentPlan[];
}

export function createDefaultShopSlots(shopId: string): ShopTimeSlot[] {
  return [
    {
      id: `${shopId}-slot-early`,
      shopId,
      fulfillmentType: "both",
      dayType: "all",
      periodBucket: "morning",
      label: "Early Morning Catch",
      labelTa: "அதிகாலை புதிய பிடி",
      startTime: "07:00",
      endTime: "09:00",
      maxOrders: 10,
      extraFee: 0,
      priceAdjustmentPct: 0,
      sortOrder: 1,
      isActive: true,
    },
    {
      id: `${shopId}-slot-morning`,
      shopId,
      fulfillmentType: "both",
      dayType: "all",
      periodBucket: "morning",
      label: "Morning",
      labelTa: "காலை",
      startTime: "09:30",
      endTime: "11:30",
      maxOrders: 10,
      extraFee: 0,
      priceAdjustmentPct: 0,
      sortOrder: 2,
      isActive: true,
    },
    {
      id: `${shopId}-slot-midday`,
      shopId,
      fulfillmentType: "both",
      dayType: "all",
      periodBucket: "midday",
      label: "Midday / Lunch",
      labelTa: "மதியம்",
      startTime: "11:30",
      endTime: "13:30",
      maxOrders: 8,
      extraFee: 0,
      priceAdjustmentPct: 0,
      sortOrder: 3,
      isActive: true,
    },
    {
      id: `${shopId}-slot-evening`,
      shopId,
      fulfillmentType: "both",
      dayType: "all",
      periodBucket: "evening",
      label: "Evening",
      labelTa: "மாலை",
      startTime: "16:30",
      endTime: "18:30",
      maxOrders: 10,
      extraFee: 0,
      priceAdjustmentPct: 0,
      sortOrder: 4,
      isActive: true,
    },
    {
      id: `${shopId}-slot-late-evening`,
      shopId,
      fulfillmentType: "both",
      dayType: "all",
      periodBucket: "evening",
      label: "Late Evening",
      labelTa: "இரவு ஆரம்பம்",
      startTime: "18:30",
      endTime: "20:30",
      maxOrders: 8,
      extraFee: 0,
      priceAdjustmentPct: 0,
      sortOrder: 5,
      isActive: true,
    },
  ];
}

export function getIstTodayAndTomorrowIso(now: Date = new Date()): {
  todayIso: string;
  tomorrowIso: string;
  todayLabel: string;
  tomorrowLabel: string;
  currentHhmm: string;
  todayIsWeekend: boolean;
  tomorrowIsWeekend: boolean;
} {
  const ist = getIstDateParts(now);
  const pad = (n: number) => String(n).padStart(2, "0");
  const todayUtc = new Date(Date.UTC(ist.year, ist.month - 1, ist.day));
  const tomorrowUtc = new Date(Date.UTC(ist.year, ist.month - 1, ist.day + 1));
  const todayIso = `${todayUtc.getUTCFullYear()}-${pad(todayUtc.getUTCMonth() + 1)}-${pad(todayUtc.getUTCDate())}`;
  const tomorrowIso = `${tomorrowUtc.getUTCFullYear()}-${pad(tomorrowUtc.getUTCMonth() + 1)}-${pad(tomorrowUtc.getUTCDate())}`;
  const fmt = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" });
  const tDay = todayUtc.getUTCDay();
  const tmDay = tomorrowUtc.getUTCDay();
  return {
    todayIso,
    tomorrowIso,
    todayLabel: fmt.format(todayUtc),
    tomorrowLabel: fmt.format(tomorrowUtc),
    currentHhmm: ist.hhmm,
    todayIsWeekend: tDay === 0 || tDay === 6,
    tomorrowIsWeekend: tmDay === 0 || tmDay === 6,
  };
}

export function hhmmAddMinutes(hhmm: string, mins: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const total = (h || 0) * 60 + (m || 0) + mins;
  const clamped = Math.max(0, total);
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
}

export function resolveProductUnitPrice(
  product: {
    pricePerKg: number;
    morningPricePerKg?: number | null;
    eveningPricePerKg?: number | null;
    tomorrowPricePerKg?: number | null;
  },
  slot?: { periodBucket: SlotPeriodBucket; priceAdjustmentPct?: number } | null,
  isTomorrow = false
): { unitPrice: number; appliedBucket: PriceBucket } {
  let unitPrice = product.pricePerKg;
  let appliedBucket: PriceBucket = "base";
  let explicitOverride = false;

  if (isTomorrow && typeof product.tomorrowPricePerKg === "number" && product.tomorrowPricePerKg >= 0) {
    unitPrice = product.tomorrowPricePerKg;
    appliedBucket = "tomorrow";
    explicitOverride = true;
  } else if (
    slot?.periodBucket === "morning" &&
    typeof product.morningPricePerKg === "number" &&
    product.morningPricePerKg >= 0
  ) {
    unitPrice = product.morningPricePerKg;
    appliedBucket = "morning";
    explicitOverride = true;
  } else if (
    slot?.periodBucket === "evening" &&
    typeof product.eveningPricePerKg === "number" &&
    product.eveningPricePerKg >= 0
  ) {
    unitPrice = product.eveningPricePerKg;
    appliedBucket = "evening";
    explicitOverride = true;
  }

  if (!explicitOverride && slot?.priceAdjustmentPct && slot.priceAdjustmentPct !== 0) {
    unitPrice = Math.max(1, Math.round(unitPrice * (1 + slot.priceAdjustmentPct / 100)));
  }

  return { unitPrice: Math.round(unitPrice), appliedBucket };
}

export function getPrior30dLowestPrice(
  history: ProductPriceHistoryEntry[] | undefined,
  productId: string,
  bucket: PriceBucket,
  nowMs: number = Date.now()
): number | null {
  if (!history || history.length === 0) return null;
  const cutoffMs = nowMs - 30 * 24 * 60 * 60 * 1000;
  const candidates = history.filter(
    (h) =>
      h.productId === productId &&
      h.priceBucket === bucket &&
      new Date(h.recordedAt).getTime() >= cutoffMs
  );
  if (candidates.length < 2) return null;
  return Math.min(...candidates.map((c) => c.pricePerKg));
}

export function computeTomorrowTokenPlan(
  shop: {
    tomorrowPaymentMode?: TomorrowPaymentMode;
    tomorrowTokenType?: TomorrowTokenType;
    tomorrowTokenValue?: number;
    tomorrowTokenMinAmount?: number;
    tomorrowTokenMaxAmount?: number | null;
    tomorrowTokenOrderThreshold?: number;
  },
  grandTotal: number
): TokenCalculationResult {
  const mode: TomorrowPaymentMode = shop.tomorrowPaymentMode || "cod_allowed";
  const threshold = Number(shop.tomorrowTokenOrderThreshold || 0);

  if (mode === "cod_allowed" || grandTotal < threshold) {
    return {
      paymentMode: mode,
      tokenAmount: 0,
      balanceAmount: grandTotal,
      allowedPlans: ["cod", "full"],
    };
  }

  if (mode === "full_prepaid_only") {
    return {
      paymentMode: mode,
      tokenAmount: grandTotal,
      balanceAmount: 0,
      allowedPlans: ["full"],
    };
  }

  const tokenType: TomorrowTokenType = shop.tomorrowTokenType || "percent";
  const tokenVal = Number(shop.tomorrowTokenValue ?? 30);
  let tok =
    tokenType === "fixed"
      ? Math.round(tokenVal)
      : Math.round(grandTotal * (tokenVal / 100));

  const minAmt = Number(shop.tomorrowTokenMinAmount ?? 50);
  tok = Math.max(tok, minAmt);
  if (typeof shop.tomorrowTokenMaxAmount === "number" && shop.tomorrowTokenMaxAmount > 0) {
    tok = Math.min(tok, shop.tomorrowTokenMaxAmount);
  }
  tok = Math.min(tok, grandTotal);

  return {
    paymentMode: mode,
    tokenAmount: Math.max(0, Math.round(tok)),
    balanceAmount: Math.max(0, Math.round(grandTotal - tok)),
    allowedPlans: ["advance_token", "full"],
  };
}

export function computeSlotAvailabilityForDate(params: {
  shop: {
    id: string;
    status?: string;
    isOpen: boolean;
    openMode?: ShopOpenMode;
    autoReopenAt?: string | null;
    operatingHours?: OperatingHours | null;
    allowTomorrowPreorder?: boolean;
    allowPreorderWhenClosed?: boolean;
    slotCutoffMinutes?: number;
    tomorrowBookingCutoffTime?: string | null;
    timeSlots?: ShopTimeSlot[];
  };
  dateIso: string;
  fulfillmentType: FulfillmentType;
  orders: Array<{
    shopId: string;
    scheduledDate?: string;
    slotId?: string;
    orderStatus: string;
    paymentStage?: PaymentStage;
    tokenHoldExpiresAt?: string | null;
  }>;
  now?: Date;
}): AvailableSlotResult[] {
  const now = params.now || new Date();
  const { todayIso, tomorrowIso, currentHhmm, todayIsWeekend, tomorrowIsWeekend } =
    getIstTodayAndTomorrowIso(now);
  const isTomorrow = params.dateIso === tomorrowIso;
  const isToday = params.dateIso === todayIso;
  if (!isToday && !isTomorrow) return [];

  const isWeekend = isTomorrow ? tomorrowIsWeekend : todayIsWeekend;
  const slots =
    params.shop.timeSlots && params.shop.timeSlots.length > 0
      ? params.shop.timeSlots
      : createDefaultShopSlots(params.shop.id);
  const cutoffMins = Number(params.shop.slotCutoffMinutes ?? 45);
  const cutoffHhmm = hhmmAddMinutes(currentHhmm, cutoffMins);
  const allowTomorrow = params.shop.allowTomorrowPreorder !== false;
  const allowClosedPreorder = params.shop.allowPreorderWhenClosed !== false;
  const tmCutoff = params.shop.tomorrowBookingCutoffTime || null;
  const effectiveOpen =
    params.shop.operatingHours || params.shop.openMode
      ? computeShopAvailability(params.shop, now).isOpen
      : Boolean(params.shop.isOpen);

  return slots
    .filter((st) => st.isActive)
    .filter((st) => st.fulfillmentType === "both" || st.fulfillmentType === params.fulfillmentType)
    .filter((st) => st.dayType === "all" || (isWeekend ? st.dayType === "weekend" : st.dayType === "weekday"))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.startTime.localeCompare(b.startTime))
    .map((st) => {
      const bookedCount = params.orders.filter((o) => {
        if (o.shopId !== params.shop.id) return false;
        if (o.scheduledDate !== params.dateIso) return false;
        if (o.slotId !== st.id) return false;
        if (o.orderStatus === "Cancelled" || o.orderStatus === "Rejected") return false;
        // Expired unpaid token holds auto-release slot capacity
        if (
          o.paymentStage === "awaiting_token" &&
          o.tokenHoldExpiresAt &&
          new Date(o.tokenHoldExpiresAt).getTime() < now.getTime()
        ) {
          return false;
        }
        return true;
      }).length;

      const remainingCount = Math.max(0, st.maxOrders - bookedCount);
      let isAvailable = true;
      let unavailableReason: string | null = null;

      if (isTomorrow && !allowTomorrow) {
        isAvailable = false;
        unavailableReason = "Tomorrow pre-orders disabled";
      } else if (isTomorrow && !effectiveOpen && !allowClosedPreorder) {
        isAvailable = false;
        unavailableReason = "Shop closed";
      } else if (isTomorrow && tmCutoff && currentHhmm > tmCutoff) {
        isAvailable = false;
        unavailableReason = `Booking closed after ${formatTime12h(tmCutoff)} IST`;
      } else if (isToday && !effectiveOpen) {
        isAvailable = false;
        unavailableReason = "Shop closed";
      } else if (isToday && cutoffHhmm >= st.startTime) {
        isAvailable = false;
        unavailableReason = "Cutoff passed";
      } else if (bookedCount >= st.maxOrders) {
        isAvailable = false;
        unavailableReason = "Slot Full";
      }

      return {
        ...st,
        dateIso: params.dateIso,
        isTomorrow,
        bookedCount,
        remainingCount,
        isAvailable,
        unavailableReason,
        window12h: `${formatTime12h(st.startTime)} – ${formatTime12h(st.endTime)}`,
      };
    });
}

export function isOrderLateIst(
  order: {
    orderStatus: string;
    isPreorder?: boolean;
    scheduledDate?: string;
    slotEndTime?: string;
    createdAt: string;
    etaMins?: number;
  },
  now: Date = new Date()
): boolean {
  if (order.orderStatus === "Delivered" || order.orderStatus === "Picked Up") {
    return false;
  }
  if (order.scheduledDate && order.slotEndTime) {
    const [h, m] = order.slotEndTime.split(":").map(Number);
    const [y, mo, d] = order.scheduledDate.split("-").map(Number);
    // IST -> UTC (-5.5 hours)
    const slotEndUtcMs = Date.UTC(y, (mo || 1) - 1, d || 1, h || 20, m || 30) - 5.5 * 3600 * 1000;
    return now.getTime() > slotEndUtcMs;
  }
  if (order.isPreorder) return false;
  const createdMs = new Date(order.createdAt).getTime();
  return now.getTime() > createdMs + ((order.etaMins || 45) + 15) * 60 * 1000;
}
