export type ShopOpenMode = "auto" | "force_open" | "force_closed";

export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface ShiftSlot {
  open: string; // "HH:MM" 24-hour IST
  close: string; // "HH:MM" 24-hour IST
}

export interface DaySchedule {
  enabled: boolean;
  slots: ShiftSlot[];
}

export type OperatingHours = {
  timezone: "Asia/Kolkata";
} & Record<DayKey, DaySchedule>;

export interface ShopStatusLog {
  id: string;
  shopId: string;
  actorUserId?: string;
  actorName?: string;
  oldMode: ShopOpenMode;
  newMode: ShopOpenMode;
  isOpen: boolean;
  reason?: string;
  autoReopenAt?: string;
  createdAt: string;
}

export interface ShopAvailabilityResult {
  isOpen: boolean;
  effectiveMode: ShopOpenMode;
  isLocked: boolean;
  isAutoResumed: boolean;
  withinScheduledHours: boolean;
  statusBadge: "OPEN" | "CLOSED" | "PENDING" | "SUSPENDED";
  subLabel: string;
  nextOpenLabel: string;
  reopensInLabel?: string;
  closesAtLabel?: string;
  reason?: string;
}

export const DAY_KEYS: DayKey[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export const DAY_LABELS: Record<DayKey, { short: string; full: string }> = {
  mon: { short: "Mon", full: "Monday" },
  tue: { short: "Tue", full: "Tuesday" },
  wed: { short: "Wed", full: "Wednesday" },
  thu: { short: "Thu", full: "Thursday" },
  fri: { short: "Fri", full: "Friday" },
  sat: { short: "Sat", full: "Saturday" },
  sun: { short: "Sun", full: "Sunday" },
};

export const CLOSE_DURATION_OPTIONS = [
  { id: "30m", label: "Pause for 30 mins", minutes: 30 },
  { id: "1h", label: "Pause for 1 hour", minutes: 60 },
  { id: "2h", label: "Pause for 2 hours", minutes: 120 },
  { id: "today", label: "Closed for today (reopen tomorrow morning)", minutes: -1 },
  { id: "manual", label: "Closed until I manually turn back ON", minutes: 0 },
] as const;

export const QUICK_CLOSE_REASONS = [
  "Morning stock sold out",
  "Short break / cleaning",
  "No delivery riders",
  "Heavy rush / busy cutting",
  "Shop holiday",
] as const;

export const DEFAULT_OPERATING_HOURS: OperatingHours = {
  timezone: "Asia/Kolkata",
  mon: { enabled: true, slots: [{ open: "06:30", close: "13:30" }, { open: "16:30", close: "20:30" }] },
  tue: { enabled: true, slots: [{ open: "06:30", close: "13:30" }, { open: "16:30", close: "20:30" }] },
  wed: { enabled: true, slots: [{ open: "06:30", close: "13:30" }, { open: "16:30", close: "20:30" }] },
  thu: { enabled: true, slots: [{ open: "06:30", close: "13:30" }, { open: "16:30", close: "20:30" }] },
  fri: { enabled: true, slots: [{ open: "06:30", close: "13:30" }, { open: "16:30", close: "20:30" }] },
  sat: { enabled: true, slots: [{ open: "06:30", close: "13:30" }, { open: "16:30", close: "20:30" }] },
  sun: { enabled: true, slots: [{ open: "06:30", close: "13:30" }, { open: "16:30", close: "20:30" }] },
};

const WEEKDAY_MAP: Record<string, number> = {
  mon: 0,
  tue: 1,
  wed: 2,
  thu: 3,
  fri: 4,
  sat: 5,
  sun: 6,
};

export function getIstDateParts(date: Date = new Date()): {
  dayKey: DayKey;
  dayIdx: number;
  hhmm: string;
  hour: number;
  minute: number;
  year: number;
  month: number;
  day: number;
} {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  const wk = (map.weekday || "mon").slice(0, 3).toLowerCase();
  const dayKey: DayKey = wk in WEEKDAY_MAP ? (wk as DayKey) : "mon";
  const hourRaw = Number(map.hour || "0");
  const hour = hourRaw === 24 ? 0 : hourRaw;
  const minute = Number(map.minute || "0");
  const hhmm = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  return {
    dayKey,
    dayIdx: WEEKDAY_MAP[dayKey],
    hhmm,
    hour,
    minute,
    year: Number(map.year || "2026"),
    month: Number(map.month || "1"),
    day: Number(map.day || "1"),
  };
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function formatIstTimestamp12h(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

/** Computes next morning's opening timestamp in UTC ISO string for "Closed for today". */
export function getTomorrowMorningReopenIso(
  hours?: OperatingHours | null,
  now: Date = new Date()
): string {
  const schedule = hours || DEFAULT_OPERATING_HOURS;
  const ist = getIstDateParts(now);

  for (let offset = 1; offset <= 7; offset++) {
    const nextDayKey = DAY_KEYS[(ist.dayIdx + offset) % 7];
    const cfg = schedule[nextDayKey];
    if (cfg?.enabled && cfg.slots?.length > 0) {
      const sorted = [...cfg.slots].sort((a, b) => a.open.localeCompare(b.open));
      const [openH, openM] = sorted[0].open.split(":").map(Number);
      // Create IST wall-clock time converted to UTC ISO (-05:30)
      const baseUtc = Date.UTC(ist.year, ist.month - 1, ist.day + offset, openH, openM, 0);
      return new Date(baseUtc - 5.5 * 60 * 60 * 1000).toISOString();
    }
  }
  const fallbackUtc = Date.UTC(ist.year, ist.month - 1, ist.day + 1, 6, 30, 0);
  return new Date(fallbackUtc - 5.5 * 60 * 60 * 1000).toISOString();
}

export function findScheduleWindow(
  hours: OperatingHours,
  now: Date = new Date()
): { withinHours: boolean; closesAt?: string; nextOpenLabel: string } {
  const ist = getIstDateParts(now);
  const todayCfg = hours[ist.dayKey];

  if (todayCfg?.enabled && Array.isArray(todayCfg.slots)) {
    const sorted = [...todayCfg.slots].sort((a, b) => a.open.localeCompare(b.open));
    for (const slot of sorted) {
      if (ist.hhmm >= slot.open && ist.hhmm < slot.close) {
        return {
          withinHours: true,
          closesAt: slot.close,
          nextOpenLabel: `Closes ${formatTime12h(slot.close)}`,
        };
      }
    }
    const laterSlot = sorted.find((s) => s.open > ist.hhmm);
    if (laterSlot) {
      return {
        withinHours: false,
        nextOpenLabel: `Opens at ${formatTime12h(laterSlot.open)}`,
      };
    }
  }

  for (let offset = 1; offset <= 7; offset++) {
    const dayKey = DAY_KEYS[(ist.dayIdx + offset) % 7];
    const cfg = hours[dayKey];
    if (cfg?.enabled && cfg.slots?.length > 0) {
      const firstOpen = [...cfg.slots].sort((a, b) => a.open.localeCompare(b.open))[0].open;
      const prefix = offset === 1 ? "Opens tomorrow at" : `Opens ${DAY_LABELS[dayKey].short} at`;
      return {
        withinHours: false,
        nextOpenLabel: `${prefix} ${formatTime12h(firstOpen)}`,
      };
    }
  }

  return { withinHours: false, nextOpenLabel: "Closed temporarily" };
}

/**
 * Single source-of-truth TypeScript mirror of PostgreSQL `public.compute_shop_is_open(...)`.
 * Always evaluates in Asia/Kolkata (IST) so UTC browsers/servers never drift by 5.5 hours.
 */
export function computeShopAvailability(
  shop: {
    status?: string;
    isOpen?: boolean;
    openMode?: ShopOpenMode;
    autoReopenAt?: string | null;
    closedReason?: string | null;
    operatingHours?: OperatingHours | null;
  },
  now: Date = new Date()
): ShopAvailabilityResult {
  const status = shop.status ?? "active";
  const hours = shop.operatingHours || DEFAULT_OPERATING_HOURS;
  const scheduleInfo = findScheduleWindow(hours, now);
  const rawMode: ShopOpenMode = shop.openMode ?? "auto";

  // Rule 1: Non-active shops can NEVER appear open
  if (status !== "active") {
    const isPending = status === "pending";
    return {
      isOpen: false,
      effectiveMode: "force_closed",
      isLocked: true,
      isAutoResumed: false,
      withinScheduledHours: scheduleInfo.withinHours,
      statusBadge: isPending ? "PENDING" : "SUSPENDED",
      subLabel: isPending ? "Pending Approval" : "Suspended by Admin",
      nextOpenLabel: isPending ? "Awaiting Admin Approval" : "Unavailable",
    };
  }

  // Rule 2: Manual override OPEN outside schedule
  if (rawMode === "force_open") {
    return {
      isOpen: true,
      effectiveMode: "force_open",
      isLocked: false,
      isAutoResumed: false,
      withinScheduledHours: scheduleInfo.withinHours,
      statusBadge: "OPEN",
      subLabel: scheduleInfo.withinHours && scheduleInfo.closesAt
        ? `Accepting orders · closes ${formatTime12h(scheduleInfo.closesAt)}`
        : "Accepting orders (manual override)",
      nextOpenLabel: "Open now",
      closesAtLabel: scheduleInfo.closesAt ? formatTime12h(scheduleInfo.closesAt) : undefined,
    };
  }

  // Rule 3: Manual override CLOSED (falls through to auto once autoReopenAt passes)
  let effectiveMode: ShopOpenMode = rawMode;
  let isAutoResumed = false;
  if (rawMode === "force_closed") {
    const reopenMs = shop.autoReopenAt ? new Date(shop.autoReopenAt).getTime() : NaN;
    if (Number.isFinite(reopenMs) && now.getTime() >= reopenMs) {
      effectiveMode = "auto";
      isAutoResumed = true;
    } else {
      let nextOpenLabel = "Opens when turned back ON";
      let reopensInLabel: string | undefined;
      if (Number.isFinite(reopenMs)) {
        const diffMins = Math.max(1, Math.ceil((reopenMs - now.getTime()) / 60000));
        if (diffMins < 180) {
          reopensInLabel = `Reopens in ${diffMins} min`;
        }
        nextOpenLabel = `Reopens at ${formatIstTimestamp12h(shop.autoReopenAt!)}`;
      }
      return {
        isOpen: false,
        effectiveMode: "force_closed",
        isLocked: false,
        isAutoResumed: false,
        withinScheduledHours: scheduleInfo.withinHours,
        statusBadge: "CLOSED",
        subLabel: reopensInLabel || nextOpenLabel,
        nextOpenLabel,
        reopensInLabel,
        reason: shop.closedReason || undefined,
      };
    }
  }

  // Rule 4: Auto schedule evaluation (IST)
  if (scheduleInfo.withinHours) {
    return {
      isOpen: true,
      effectiveMode,
      isLocked: false,
      isAutoResumed,
      withinScheduledHours: true,
      statusBadge: "OPEN",
      subLabel: scheduleInfo.closesAt
        ? `Auto · closes ${formatTime12h(scheduleInfo.closesAt)}`
        : "Accepting orders",
      nextOpenLabel: "Open now",
      closesAtLabel: scheduleInfo.closesAt ? formatTime12h(scheduleInfo.closesAt) : undefined,
    };
  }

  return {
    isOpen: false,
    effectiveMode,
    isLocked: false,
    isAutoResumed,
    withinScheduledHours: false,
    statusBadge: "CLOSED",
    subLabel: scheduleInfo.nextOpenLabel,
    nextOpenLabel: scheduleInfo.nextOpenLabel,
  };
}

export function validateOperatingHours(hours: OperatingHours): string | null {
  const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (const key of DAY_KEYS) {
    const cfg = hours[key];
    if (!cfg || !cfg.enabled) continue;
    const slots = cfg.slots || [];
    if (slots.length === 0) {
      return `${DAY_LABELS[key].full}: add at least one shift or disable the day.`;
    }
    if (slots.length > 2) {
      return `${DAY_LABELS[key].full}: maximum 2 shifts allowed per day.`;
    }
    for (const s of slots) {
      if (!timeRe.test(s.open) || !timeRe.test(s.close)) {
        return `${DAY_LABELS[key].full}: invalid time format.`;
      }
      if (s.close <= s.open) {
        return `${DAY_LABELS[key].full}: closing time (${formatTime12h(s.close)}) must be after opening time (${formatTime12h(s.open)}).`;
      }
    }
    if (slots.length === 2) {
      const [first, second] = [...slots].sort((a, b) => a.open.localeCompare(b.open));
      if (second.open < first.close) {
        return `${DAY_LABELS[key].full}: Morning and Evening shifts cannot overlap.`;
      }
    }
  }
  return null;
}

export function summarizeOperatingHours(hours?: OperatingHours | null): string {
  const cfg = (hours || DEFAULT_OPERATING_HOURS).mon;
  if (!cfg.enabled || cfg.slots.length === 0) return "See weekly hours";
  return cfg.slots
    .map((s) => `${formatTime12h(s.open)} – ${formatTime12h(s.close)}`)
    .join(" • ");
}
