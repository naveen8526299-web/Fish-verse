export const LEAD_STAGES = [
  "new_lead",
  "contacted",
  "interested",
  "demo_scheduled",
  "pricing_shared",
  "trial_offer_discussed",
  "registration_started",
  "registration_completed",
  "approved_partner",
  "not_interested",
  "follow_up_required",
] as const;

export type LeadStage = (typeof LEAD_STAGES)[number];

export const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
  new_lead: "New Lead",
  contacted: "Contacted",
  interested: "Interested",
  demo_scheduled: "Demo Scheduled",
  pricing_shared: "Pricing Shared",
  trial_offer_discussed: "Trial / Offer Discussed",
  registration_started: "Registration Started",
  registration_completed: "Registration Completed",
  approved_partner: "Approved Partner",
  not_interested: "Not Interested",
  follow_up_required: "Follow-up Required",
};

export const TAMIL_NADU_EXPANSION_CITIES = [
  { slug: "coimbatore", name: "Coimbatore", state: "Tamil Nadu", launchStatus: "active" as const },
  { slug: "chennai", name: "Chennai", state: "Tamil Nadu", launchStatus: "planned" as const },
  { slug: "madurai", name: "Madurai", state: "Tamil Nadu", launchStatus: "planned" as const },
  { slug: "tiruppur", name: "Tiruppur", state: "Tamil Nadu", launchStatus: "planned" as const },
  { slug: "erode", name: "Erode", state: "Tamil Nadu", launchStatus: "planned" as const },
  { slug: "salem", name: "Salem", state: "Tamil Nadu", launchStatus: "planned" as const },
  { slug: "trichy", name: "Trichy", state: "Tamil Nadu", launchStatus: "planned" as const },
  { slug: "dindigul", name: "Dindigul", state: "Tamil Nadu", launchStatus: "planned" as const },
  { slug: "tirunelveli", name: "Tirunelveli", state: "Tamil Nadu", launchStatus: "planned" as const },
  { slug: "thanjavur", name: "Thanjavur", state: "Tamil Nadu", launchStatus: "planned" as const },
];

export const SALES_TEMPLATES = [
  {
    id: "fish_launch_en",
    category: "Fish & Seafood",
    lang: "EN",
    title: "Fish Shop Onboarding Pitch",
    body: "Hello! FissoFish helps local Coimbatore fish shops get their own online storefront URL, printable QR code, daily rate updates, and direct customer orders (Delivery or Self-Pickup). Register at https://fissofish.in/partner-with-us — no guaranteed-order gimmicks, just clean tools for your shop.",
  },
  {
    id: "fish_launch_ta",
    category: "Fish & Seafood",
    lang: "TA",
    title: "மீன் கடை ஆன்லைன் பதிவு",
    body: "வணக்கம்! FissoFish மூலம் உங்கள் மீன் கடைக்கு தனி ஆன்லைன் வெப்சைட், QR கோடு, தினசரி விலை மாற்றம் மற்றும் நேரடி ஆர்டர் வசதி பெறலாம். விவரங்களுக்கு: https://fissofish.in/partner-with-us",
  },
  {
    id: "chicken_mutton_en",
    category: "Chicken & Mutton",
    lang: "EN",
    title: "Chicken / Mutton Shop Pitch",
    body: "Hello! Take your chicken or mutton shop online on FissoFish with cut/weight options (250g/500g/1kg), custom shop banner, WhatsApp share links, and order tracking. Explore: https://fissofish.in/partner-with-us",
  },
  {
    id: "qr_poster_ta",
    category: "Multi-Category",
    lang: "TA",
    title: "கடை QR போஸ்டர் தகவல்",
    body: "உங்கள் கடைக்கு பிடித்த வாடிக்கையாளர்கள் QR ஸ்கேன் செய்து வீட்டிலிருந்தே மீன், சிக்கன், மட்டன், முட்டை ஆர்டர் செய்யலாம். இன்று சேருங்கள்: https://fissofish.in/partner-with-us",
  },
];

export interface ShopAcquisitionLead {
  id: string;
  shop_name: string;
  owner_name: string;
  phone_10: string;
  category: string;
  city: string;
  area: string;
  source: string;
  assigned_rep: string;
  stage: LeadStage;
  follow_up_date: string | null;
  notes: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export function normalizeIndianPhone10(raw: string): string | null {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]/.test(digits)) return digits;
  if (digits.length === 12 && digits.startsWith("91") && /^[6-9]/.test(digits.slice(2))) {
    return digits.slice(2);
  }
  return null;
}
