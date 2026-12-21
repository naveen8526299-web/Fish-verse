"use client";

import { useEffect, useState } from "react";
import { Phone, MessageCircle } from "lucide-react";
import {
  buildTelHref,
  buildWhatsAppHref,
  DEFAULT_PLATFORM_ESCALATION_HOURS,
  DEFAULT_PLATFORM_ESCALATION_PHONE,
  formatIndianPhone,
} from "@/lib/phone";

export interface PlatformHelplineInfo {
  phone: string;
  whatsapp: string;
  hours: string;
}

let cachedInfo: PlatformHelplineInfo | null = null;

export function usePlatformHelpline(): PlatformHelplineInfo {
  const [info, setInfo] = useState<PlatformHelplineInfo>(
    cachedInfo || {
      phone: DEFAULT_PLATFORM_ESCALATION_PHONE,
      whatsapp: DEFAULT_PLATFORM_ESCALATION_PHONE,
      hours: DEFAULT_PLATFORM_ESCALATION_HOURS,
    }
  );

  useEffect(() => {
    if (cachedInfo) return;
    fetch("/api/legal/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) {
          const next: PlatformHelplineInfo = {
            phone: d.settings.platformEscalationPhone || DEFAULT_PLATFORM_ESCALATION_PHONE,
            whatsapp:
              d.settings.platformEscalationWhatsapp ||
              d.settings.platformEscalationPhone ||
              DEFAULT_PLATFORM_ESCALATION_PHONE,
            hours: d.settings.platformEscalationHours || DEFAULT_PLATFORM_ESCALATION_HOURS,
          };
          cachedInfo = next;
          setInfo(next);
        }
      })
      .catch(() => {});
  }, []);

  return info;
}

export function PlatformHelplineInline({ theme = "dark" }: { theme?: "dark" | "light" }) {
  const info = usePlatformHelpline();
  const formatted = formatIndianPhone(info.phone);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold">
      <span className={theme === "dark" ? "text-amber-300" : "text-rose-700"}>
        Big Issue Helpline (FissoFish):
      </span>
      <a
        href={buildTelHref(info.phone)}
        className={`inline-flex min-h-[44px] items-center gap-1.5 px-1.5 underline ${
          theme === "dark" ? "text-white hover:text-cyan-300" : "text-[#031628] hover:text-rose-700"
        }`}
      >
        <Phone className="h-3.5 w-3.5 shrink-0" /> {formatted}
      </a>
      <a
        href={buildWhatsAppHref(
          info.whatsapp,
          "Hi FissoFish Support, I need help with a major order/payment/safety issue."
        )}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex min-h-[44px] items-center gap-1.5 px-1.5 ${
          theme === "dark" ? "text-emerald-300 hover:underline" : "text-emerald-700 hover:underline"
        }`}
      >
        <MessageCircle className="h-3.5 w-3.5 shrink-0" /> WhatsApp
      </a>
    </span>
  );
}
