export type LegalLang = "en" | "ta";

export type LegalDocKey =
  | "terms"
  | "partner_terms"
  | "privacy"
  | "cookies"
  | "refund_policy"
  | "shipping_delivery"
  | "food_safety"
  | "grievance_charter";

export type ConsentType =
  | "cookie_necessary"
  | "cookie_functional"
  | "cookie_analytics"
  | "cookie_marketing"
  | "marketing_whatsapp"
  | "marketing_sms"
  | "marketing_email"
  | "push_notifications"
  | "location_gps"
  | "camera_media";

export interface LegalComplianceSettings {
  legalEntityName: string;
  platformName: string;
  operatorUrl: string;
  registeredOfficeAddress: string;
  grievanceOfficerName: string;
  grievanceOfficerDesignation: string;
  grievanceOfficerEmail: string;
  grievanceOfficerPhone: string;
  platformEscalationPhone: string;
  platformEscalationWhatsapp: string;
  platformEscalationHours: string;
  dpoEmail: string;
  platformFssaiNo: string;
  platformGstin: string;
  platformCin: string;
  refundClaimWindowHours: number;
  refundBankDays: string;
  governingCity: string;
  cookieRetentionDays: number;
  dpbPortalUrl: string;
  nchUrl: string;
  websiteUrl: string;
}

export const LEGAL_COMPLIANCE_DEFAULTS: LegalComplianceSettings = {
  legalEntityName: "VABNEX Innovations",
  platformName: "FissoFish",
  operatorUrl: "https://vabnex.lovable.app",
  registeredOfficeAddress: "Gandhipuram, Coimbatore, Tamil Nadu 641012",
  grievanceOfficerName: "Naveen S.V",
  grievanceOfficerDesignation: "Founder & Grievance Officer",
  grievanceOfficerEmail: "vabnex.innovation@gmail.com",
  grievanceOfficerPhone: "9363228912",
  platformEscalationPhone: "9363228912",
  platformEscalationWhatsapp: "9363228912",
  platformEscalationHours: "8:00 AM – 9:00 PM IST",
  dpoEmail: "vabnex.innovation@gmail.com",
  platformFssaiNo: "",
  platformGstin: "",
  platformCin: "",
  refundClaimWindowHours: 2,
  refundBankDays: "5–7 business days",
  governingCity: "Coimbatore, Tamil Nadu",
  cookieRetentionDays: 180,
  dpbPortalUrl: "https://dpbi.gov.in",
  nchUrl: "https://consumerhelpline.gov.in",
  websiteUrl: "https://fissofish.vercel.app",
};

export interface LegalSection {
  id: string;
  heading: string;
  body: string[];
}

export interface LegalDocumentContent {
  docKey: LegalDocKey;
  version: string;
  language: LegalLang;
  title: string;
  effectiveDate: string;
  plainSummary: string[];
  sections: LegalSection[];
}

export interface CookieInventoryItem {
  name: string;
  category: "necessary" | "functional" | "analytics" | "marketing";
  provider: string;
  purposeEn: string;
  purposeTa: string;
  duration: string;
}

export const COOKIE_INVENTORY: CookieInventoryItem[] = [
  {
    name: "fv_customer",
    category: "necessary",
    provider: "FissoFish (HttpOnly Cookie)",
    purposeEn: "Signed session cookie linking your active orders, saved addresses, and OTP login.",
    purposeTa: "உங்கள் ஆர்டர்கள், முகவரிகள் மற்றும் OTP உள்நுழைவைப் பாதுகாப்பாக இணைக்கும் குக்கீ.",
    duration: "30 days",
  },
  {
    name: "fv_owner_id",
    category: "necessary",
    provider: "FissoFish Partner (HttpOnly Cookie)",
    purposeEn: "HMAC-SHA256 signed authentication session for verified shop owners and staff.",
    purposeTa: "சரிபார்க்கப்பட்ட கடை உரிமையாளர்கள் மற்றும் ஊழியர்களுக்கான பாதுகாப்பான உள்நுழைவு குக்கீ.",
    duration: "7 days",
  },
  {
    name: "fisso_admin_session",
    category: "necessary",
    provider: "Fisso Ops (HttpOnly Cookie)",
    purposeEn: "TOTP 2FA (AAL2) session cookie for authorized administrators.",
    purposeTa: "நிர்வாகிகளுக்கான 2FA (AAL2) பாதுகாப்பு உள்நுழைவு குக்கீ.",
    duration: "12 hours (30m idle timeout)",
  },
  {
    name: "fisso_cookie_consent_v1",
    category: "necessary",
    provider: "FissoFish (localStorage)",
    purposeEn: "Stores your cookie preference choices and anonymous device ID for consent proof.",
    purposeTa: "உங்கள் குக்கீ விருப்பத்தேர்வுகள் மற்றும் சாதன அடையாளத்தைச் சேமிக்கிறது.",
    duration: "180 days",
  },
  {
    name: "fishverse-lang",
    category: "functional",
    provider: "FissoFish (localStorage)",
    purposeEn: "Remembers your preferred interface language (English or Tamil).",
    purposeTa: "நீங்கள் தேர்வு செய்த மொழியை (ஆங்கிலம் அல்லது தமிழ்) நினைவில் கொள்கிறது.",
    duration: "Until cleared",
  },
  {
    name: "fisso_recent_searches",
    category: "functional",
    provider: "FissoFish (localStorage)",
    purposeEn: "Stores recent fish searches locally for faster browsing (only if Functional is ON).",
    purposeTa: "வேகமான தேடலுக்காக சமீபத்திய மீன் தேடல்களைச் சேமிக்கும் (அனுமதி இருந்தால் மட்டும்).",
    duration: "30 days",
  },
  {
    name: "fisso_analytics_telemetry",
    category: "analytics",
    provider: "FissoFish (Optional)",
    purposeEn: "Anonymous performance and error telemetry (strictly disabled until opted in).",
    purposeTa: "அநாமதேய செயல்திறன் மற்றும் பிழை அறிக்கை (நீங்கள் அனுமதித்தால் மட்டுமே இயங்கும்).",
    duration: "Session / 90 days",
  },
  {
    name: "fisso_campaign_attr",
    category: "marketing",
    provider: "FissoFish / Partner Offers (Optional)",
    purposeEn: "Tracks optional promotional campaign attribution (strictly disabled until opted in).",
    purposeTa: "சிறப்பு சலுகை விளம்பர ஆதாரத்தைக் கண்காணிக்கும் (நீங்கள் அனுமதித்தால் மட்டுமே இயங்கும்).",
    duration: "30 days",
  },
];

export const RANKING_PARAMETERS = [
  {
    rank: 1,
    titleEn: "Shop Open & Accepting Orders",
    titleTa: "கடை திறந்த நிலை & ஆர்டர் ஏற்பு",
    descEn: "Open shops appear before closed/paused shops so you can order immediately.",
    descTa: "உடனடியாக ஆர்டர் செய்ய திறந்த கடைகள் முதலில் காட்டப்படும்.",
  },
  {
    rank: 2,
    titleEn: "Distance from Your Delivery Pin",
    titleTa: "உங்கள் இருப்பிடத்திலிருந்து தூரம்",
    descEn: "Closer shops around Gandhipuram / your pin rank higher for fresher chilled delivery.",
    descTa: "குளிரூட்டப்பட்ட புதிய மீனுக்காக அருகிலுள்ள கடைகள் முதன்மை பெறும்.",
  },
  {
    rank: 3,
    titleEn: "Item Availability & Fresh Stock",
    titleTa: "மீன் கிடைக்கும் தன்மை & புதிய இருப்பு",
    descEn: "Shops with your searched variety currently in stock are prioritized.",
    descTa: "நீங்கள் தேடும் மீன் கையிருப்பில் உள்ள கடைகள் முதலில் வரும்.",
  },
  {
    rank: 4,
    titleEn: "Customer Rating & Fulfillment Reliability",
    titleTa: "வாடிக்கையாளர் மதிப்பீடு & நம்பகத்தன்மை",
    descEn: "Verified delivered-order ratings and low dispute history improve shop visibility.",
    descTa: "சரிபார்க்கப்பட்ட மதிப்பீடுகள் மற்றும் சிறந்த சேவை தரவரிசையை உயர்த்தும்.",
  },
  {
    rank: 5,
    titleEn: "Delivery Fee & Estimated ETA",
    titleTa: "விநியோகக் கட்டணம் & மதிப்பிடப்பட்ட நேரம்",
    descEn: "Lower delivery cost and shorter estimated arrival times act as tie-breakers.",
    descTa: "குறைந்த கட்டணம் மற்றும் விரைவான விநியோக நேரம் இறுதித் தரவரிசையைத் தீர்மானிக்கும்.",
  },
];

export const LEGAL_NAV_LINKS: Array<{
  docKey?: LegalDocKey;
  href: string;
  labelEn: string;
  labelTa: string;
}> = [
  { docKey: "terms", href: "/terms", labelEn: "Terms", labelTa: "விதிமுறைகள்" },
  { docKey: "partner_terms", href: "/partner-terms", labelEn: "Partner Terms", labelTa: "கடை ஒப்பந்தம்" },
  { docKey: "privacy", href: "/privacy", labelEn: "Privacy", labelTa: "தனியுரிமை" },
  { docKey: "cookies", href: "/cookies", labelEn: "Cookies", labelTa: "குக்கீகள்" },
  { docKey: "refund_policy", href: "/refund-policy", labelEn: "Refunds", labelTa: "பணம் திரும்பப்பெறுதல்" },
  { docKey: "shipping_delivery", href: "/shipping-delivery", labelEn: "Delivery", labelTa: "விநியோகம்" },
  { docKey: "food_safety", href: "/food-safety", labelEn: "Food Safety", labelTa: "உணவு பாதுகாப்பு" },
  { docKey: "grievance_charter", href: "/grievance", labelEn: "Grievance / Contact", labelTa: "புகார் / தொடர்பு" },
];

export function getDefaultLegalDocument(
  docKey: LegalDocKey,
  language: LegalLang,
  settings: LegalComplianceSettings = LEGAL_COMPLIANCE_DEFAULTS
): LegalDocumentContent {
  const op = settings.legalEntityName;
  const addr = settings.registeredOfficeAddress;
  const goName = settings.grievanceOfficerName;
  const goEmail = settings.grievanceOfficerEmail;
  const city = settings.governingCity;
  const claimHrs = settings.refundClaimWindowHours;
  const bankDays = settings.refundBankDays;

  const docs: Record<LegalDocKey, Record<LegalLang, LegalDocumentContent>> = {
    terms: {
      en: {
        docKey: "terms",
        version: "1.0.0",
        language: "en",
        title: "Customer Terms & Conditions",
        effectiveDate: "2026-12-21",
        plainSummary: [
          `FissoFish is operated by ${op} as a marketplace connecting you with independent local fish shops.`,
          "Whole fish is priced on Gross Weight; Cleaned Net Yield varies naturally (typically 60%–78%).",
          "Your name, 10-digit phone number, address & map pin are shared with your chosen shop via WhatsApp strictly to fulfill that order.",
          `Report spoiled, stale, wrong, or short-weight fish with photo proof within ${claimHrs} hours of delivery.`,
          "Optional marketing messages are OFF by default; withdraw consent or request data deletion anytime from /permissions.",
        ],
        sections: [
          {
            id: "operator",
            heading: "1. Platform Operator & Marketplace Intermediary Role",
            body: [
              `FissoFish (${settings.websiteUrl}) is operated by ${op} (${settings.operatorUrl}), headquartered at ${addr}.`,
              "FissoFish acts strictly as a technology marketplace intermediary connecting buyers with independent, licensed local fish shops. Each partner shop is solely responsible for seafood sourcing, FSSAI compliance, hygiene, weighing, cutting, chilled packing, and handover.",
            ],
          },
          {
            id: "accounts",
            heading: "2. Account Accuracy, 18+ Eligibility & Fair Use",
            body: [
              "You must provide accurate contact details including a valid 10-digit Indian mobile number and exact delivery address. Users under 18 years of age may use FissoFish only under the supervision and verifiable consent of a parent or lawful guardian.",
              "You agree not to place fake orders, abuse OTP verification, submit altered/fraudulent UPI payment screenshots, or harass shop staff or delivery riders.",
            ],
          },
          {
            id: "weights",
            heading: "3. Gross Weight vs. Cleaned Net Yield",
            body: [
              "Whole fresh fish is weighed prior to descaling, gutting, and trimming (Gross Weight). After cleaning and cutting, the edible Net Yield naturally ranges between 60% and 78% depending on species and cut style (Curry Cut, Fry Slices, Whole Cleaned, or Boneless Fillets).",
              "Minor natural scale variance may occur. Totals shown before final weighing are estimates; if final weighed total differs materially, the shop confirms with you before dispatch.",
            ],
          },
          {
            id: "pricing",
            heading: "4. Pricing Transparency & Prior Price Disclosures",
            body: [
              "Every checkout screen displays the full itemized total before you pay: item price, Gross-to-Net estimate, delivery fee, applicable taxes (if any), verified coupon discount, and final payable ₹ total. Zero hidden or drip fees are added.",
              "Where a price reduction or discount is advertised with a strike-through reference, it reflects only a genuine prior price from the shop's recorded history (within the preceding 30 days). We never invent fake MRPs.",
            ],
          },
          {
            id: "whatsapp",
            heading: "5. WhatsApp Order Coordination & Contact Sharing",
            body: [
              "When you place an order, your full name, 10-digit mobile number, full delivery address, landmark, and Google Maps pin are shared with the selected fish shop owner (and via the pre-filled WhatsApp order message when you launch WhatsApp) strictly to coordinate cutting clarifications, weighing confirmations, payment verification, and delivery.",
            ],
          },
          {
            id: "payments",
            heading: "6. Payments, Verification & Cancellations",
            body: [
              "Supported payment methods include Direct Shop UPI/QR (with UTR/screenshot verification), Razorpay online checkout (when enabled by the shop with verified server-side webhooks), and Cash on Delivery (within shop limits).",
              "UPI screenshot orders remain PENDING VERIFICATION until confirmed by the shop owner. Orders may be cancelled free before cleaning & cutting begins. Once cutting starts on perishable seafood, cancellation is subject to the Refund Policy (/refund-policy).",
            ],
          },
          {
            id: "liability",
            heading: "7. Intellectual Property, Liability & Force Majeure",
            body: [
              `All FissoFish branding, code, and interface elements belong to ${op}. To the maximum extent permitted by Indian law, ${op} is not liable for indirect losses, natural harbor stock shortages, severe weather, or delays caused by third-party couriers or incorrect buyer addresses.`,
              "Nutritional figures shown are general estimates only. Fish is food, not medicine. Customers with shellfish or seafood allergies should verify ingredients with the shop directly before ordering.",
            ],
          },
          {
            id: "law",
            heading: "8. Governing Law, Jurisdiction & Grievance Contact",
            body: [
              `These Terms are governed by the laws of India with exclusive jurisdiction in the competent courts of ${city}.`,
              `For complaints or legal notices, contact ${goName} (${settings.grievanceOfficerDesignation}) at ${goEmail} or visit /grievance.`,
            ],
          },
        ],
      },
      ta: {
        docKey: "terms",
        version: "1.0.0",
        language: "ta",
        title: "வாடிக்கையாளர் விதிமுறைகள் மற்றும் நிபந்தனைகள்",
        effectiveDate: "2026-12-21",
        plainSummary: [
          `FissoFish தளம் ${op} மூலம் இயக்கப்பட்டு உள்ளூர் மீன் கடைகளையும் வாடிக்கையாளர்களையும் இணைக்கிறது.`,
          "முழு மீன் மொத்த எடையில் (Gross Weight) கணக்கிடப்படும்; சுத்தம் செய்த பின் நிகர எடை 60%–78% ஆக இருக்கும்.",
          "ஆர்டரை நிறைவேற்ற மட்டுமே உங்கள் பெயர், 10-இலக்க எண், முகவரி மற்றும் மேப் பின் கடை உரிமையாளருடன் WhatsApp மூலம் பகிரப்படும்.",
          `கெட்ட, தவறான அல்லது குறைவான எடை மீன் வந்தால் ${claimHrs} மணி நேரத்திற்குள் புகைப்படத்துடன் புகாரளிக்கவும்.`,
          "விளம்பர செய்தி அனுமதிகள் இயல்பாகவே நிறுத்தப்பட்டிருக்கும்; /permissions பக்கத்தில் எப்போதும் மாற்றலாம்.",
        ],
        sections: [
          {
            id: "operator",
            heading: "1. தளத்தின் பொறுப்பு மற்றும் இடைத்தரகர் பங்கு",
            body: [
              `FissoFish (${settings.websiteUrl}) தளம் ${op} (${addr}) நிறுவனத்தால் இயக்கப்படுகிறது.`,
              "சுயாதீனமான உள்ளூர் மீன் கடைகளுக்கும் வாடிக்கையாளர்களுக்கும் இடையே தொழில்நுட்ப இணைப்பாளராக மட்டுமே செயல்படுகிறது. மீன் தரம், FSSAI அனுமதி, சுகாதாரம், எடை மற்றும் வெட்டுதலுக்கு அந்தந்த கடையே முழுப் பொறுப்பு.",
            ],
          },
          {
            id: "accounts",
            heading: "2. கணக்கு துல்லியம் மற்றும் 18+ வயது விதி",
            body: [
              "சரியான பெயர், 10-இலக்க இந்திய மொபைல் எண் மற்றும் துல்லியமான முகவரியை வழங்க வேண்டும். 18 வயதிற்குட்பட்டவர்கள் பெற்றோர் அல்லது சட்டப்பூர்வ பாதுகாவலர் மேற்பார்வையுடனும் அனுமதியுடனும் மட்டுமே பயன்படுத்தலாம்.",
              "போலி ஆர்டர்கள், OTP தவறான பயன்பாடு அல்லது போலி கட்டண ஸ்கிரீன்ஷாட்களைப் பதிவேற்றுவது தடைசெய்யப்பட்டுள்ளது.",
            ],
          },
          {
            id: "weights",
            heading: "3. மொத்த எடை மற்றும் சுத்தம் செய்த நிகர எடை",
            body: [
              "முழு மீன் சுத்தம் செய்வதற்கு முன்பே எடையிடப்படுகிறது (Gross Weight). செதில், குடல் நீக்கி வெட்டிய பிறகு நிகர எடை (Net Yield) மீன் வகையைப் பொறுத்து 60% முதல் 78% வரை இருக்கும்.",
              "எடையிடலுக்கு முன் காட்டப்படும் தொகை மதிப்பீடாகும்; மாற்றம் இருந்தால் அனுப்பும் முன் கடை உங்களிடம் உறுதிப்படுத்தும்.",
            ],
          },
          {
            id: "whatsapp",
            heading: "4. WhatsApp ஆர்டர் தொடர்பு மற்றும் பாதுகாப்பு",
            body: [
              "நீங்கள் ஆர்டர் செய்யும்போது, வெட்டுதல் மற்றும் விநியோக ஒருங்கிணைப்பிற்காக மட்டுமே உங்கள் பெயர், எண், முகவரி மற்றும் மேப் பின் தேர்ந்தெடுக்கப்பட்ட கடைக்குப் பகிரப்படும்.",
            ],
          },
          {
            id: "payments",
            heading: "5. கட்டணம் மற்றும் ரத்து விதிகள்",
            body: [
              "Direct UPI/QR, Razorpay மற்றும் COD (கடை அனுமதியின்படி) முறைகள் உள்ளன. UPI UTR சான்று கடை சரிபார்க்கும் வரை PENDING VERIFICATION நிலையிலேயே இருக்கும். வெட்டுதல் தொடங்கும் முன் இலவசமாக ரத்து செய்யலாம்.",
            ],
          },
          {
            id: "law",
            heading: "6. சட்டம், அதிகார வரம்பு மற்றும் புகார் தொடர்பு",
            body: [
              `இந்த விதிமுறைகள் இந்தியச் சட்டங்களுக்கு உட்பட்டவை; நீதிமன்ற அதிகார வரம்பு ${city}. புகார்களுக்கு ${goName} (${goEmail}) அல்லது /grievance பக்கத்தைத் தொடர்பு கொள்ளவும்.`,
            ],
          },
        ],
      },
    },
    partner_terms: {
      en: {
        docKey: "partner_terms",
        version: "1.0.0",
        language: "en",
        title: "FissoFish Partner (Shop Owner) Agreement",
        effectiveDate: "2026-12-21",
        plainSummary: [
          "Only real, operating fish shops with accurate KYC and food-safety permissions are permitted.",
          "Honest daily rates, Gross-to-Net yield clarity, and accurate Open/Closed status are mandatory.",
          "Mandatory 3-tick leak-proof chilled packing gate and parcel proof before dispatch.",
          "Customer phone numbers & addresses are strictly confidential — zero spam, marketing abuse, or resale.",
          "Spoiled fish disputes, short-weight complaints, or fake payment proofs may lead to suspension.",
        ],
        sections: [
          {
            id: "eligibility",
            heading: "1. Real-Only Partner Onboarding & FSSAI Warranty",
            body: [
              "Every partner shop must register using accurate owner identity, physical shop address, GPS coordinates, and valid FSSAI registration/license details where legally required.",
              "Demo, duplicate, or fake shop accounts are strictly prohibited and immediately suspended.",
            ],
          },
          {
            id: "hygiene",
            heading: "2. Food Safety, Chilled Packing & 3-Tick Dispatch Gate",
            body: [
              "Partners warrant that all seafood sold is fresh, chemical/formalin-free, hygienically cut, and chilled at 0–4°C. Before marking orders packed or booking riders, shops must complete the double-sealed leak-proof pouch, ice gel pack, and weight/bill sticker checklist.",
              "Delivery orders cannot be marked Delivered without a 4-digit handover OTP match or sealed parcel photo proof.",
            ],
          },
          {
            id: "pricing-status",
            heading: "3. Honest Daily Rates, Stock & Open/Closed Control",
            body: [
              "Shops must keep daily per-kg prices, stock availability, and the Swiggy-style OPEN/CLOSED toggle accurate. Repeated cancellations due to un-updated closed status or stockouts during scheduled hours trigger admin alerts.",
            ],
          },
          {
            id: "confidentiality",
            heading: "4. Customer Data Confidentiality (Zero Spam / Resale)",
            body: [
              "Customer names, 10-digit phone numbers, and addresses received via FissoFish or WhatsApp must be used SOLELY to fulfill that specific order. Sending unsolicited promotions, saving numbers for unrelated businesses, or selling data violates Indian law and the DPDP Act 2023 and results in immediate termination.",
            ],
          },
          {
            id: "settlement",
            heading: "5. Refunds, Commissions, Suspension & Indemnity",
            body: [
              "Partners are financially responsible for verified spoiled, stale, wrong-variety, or short-weight orders. Platform fees/commissions and subscription plans (when active) are disclosed transparently in Partner settings.",
              `${op} reserves the right to pause or suspend shops for safety violations, fraudulent activity, or unresolved SLA breaches. Partners agree to indemnify ${op} from third-party food-safety claims arising from products handled by the shop.`,
            ],
          },
        ],
      },
      ta: {
        docKey: "partner_terms",
        version: "1.0.0",
        language: "ta",
        title: "FissoFish Partner (கடை உரிமையாளர்) ஒப்பந்தம்",
        effectiveDate: "2026-12-21",
        plainSummary: [
          "உண்மையான செயல்படும் மீன் கடைகள் மற்றும் சரியான FSSAI விவரங்கள் மட்டுமே அனுமதிக்கப்படும்.",
          "தினசரி விலை, மொத்த-நிகர எடை மற்றும் Open/Closed நிலை துல்லியமாகப் பராமரிக்கப்பட வேண்டும்.",
          "அனுப்பும் முன் 3-டிக் கசிவில்லா ஐஸ் பேக்கிங் சான்று கட்டாயம்.",
          "வாடிக்கையாளர் எண்களை விளம்பரத்திற்கோ, விற்பனைக்கோ பயன்படுத்தக் கூடாது.",
          "விதிமீறல், கெட்ட மீன் புகார்கள் அல்லது போலி ரசீதுகள் வந்தால் கடை இடைநீக்கம் செய்யப்படும்.",
        ],
        sections: [
          {
            id: "eligibility",
            heading: "1. கடை பதிவு மற்றும் FSSAI பொறுப்பு",
            body: [
              "கடையின் உண்மையான உரிமையாளர் பெயர், முகவரி, GPS இடம் மற்றும் FSSAI அனுமதி விவரங்களைத் துல்லியமாக வழங்க வேண்டும். போலி அல்லது சோதனைக் கடைகள் அனுமதிக்கப்படாது.",
            ],
          },
          {
            id: "hygiene",
            heading: "2. உணவு பாதுகாப்பு மற்றும் 3-டிக் பேக்கிங்",
            body: [
              "விற்கப்படும் அனைத்து மீன்களும் ரசாயனமின்றி புதியதாகவும் 0–4°C குளிர்ச்சியிலும் இருக்க வேண்டும். 4-இலக்க OTP அல்லது சீல் செய்யப்பட்ட பார்சல் புகைப்படமின்றி ஆர்டரை Delivered என மாற்ற முடியாது.",
            ],
          },
          {
            id: "confidentiality",
            heading: "3. வாடிக்கையாளர் தகவல் பாதுகாப்பு",
            body: [
              "ஆர்டரில் கிடைக்கும் வாடிக்கையாளர் தொலைபேசி எண்களும் முகவரிகளும் அந்த ஆர்டரை நிறைவேற்ற மட்டுமே பயன்படுத்தப்பட வேண்டும். DPDP சட்டம் 2023-ன்படி அனுமதியற்ற விளம்பரம் அல்லது தரவு விற்பனை கடுமையாகத் தடைசெய்யப்பட்டுள்ளது.",
            ],
          },
        ],
      },
    },
    privacy: {
      en: {
        docKey: "privacy",
        version: "1.0.0",
        language: "en",
        title: "Privacy Policy (DPDP Act 2023 Ready)",
        effectiveDate: "2026-12-21",
        plainSummary: [
          "We collect only the contact, location, and order details required to fulfill fresh seafood orders.",
          "We NEVER sell personal data to third parties, advertisers, or data brokers.",
          "KYC documents, payment screenshots & parcel photos are stored in private buckets via short-lived signed URLs.",
          "All optional WhatsApp/SMS/Email marketing toggles are OFF by default and easy to withdraw.",
          "You can download your data, withdraw consent, or request deletion anytime at /permissions.",
        ],
        sections: [
          {
            id: "data-table",
            heading: "1. Exact Data Collected, Purpose & Legal Basis",
            body: [
              "Identity & Contact (Name, 10-digit Indian phone, email via OTP): Used for order fulfillment, bills, OTP login, and support. Basis: Contract / Order fulfillment.",
              "Location & Address (House/flat, street, landmark, pincode, GPS pin): Used to calculate distance, delivery fee, ETA, and rider navigation. Basis: Consent & Order fulfillment.",
              "Order & Payment Proof (Fish items, weights, UTR number, optional payment screenshot): Used for invoicing, payment verification, and tax accounting. Basis: Contract & Legal obligation.",
              "Quality / Grievance Evidence (Photos & complaint descriptions): Used to verify freshness claims and statutory grievance resolution. Basis: Order contract & Legal obligation.",
              "Optional Marketing Preferences (WhatsApp/SMS/Email promotions): Sent strictly only when explicitly opted in. Basis: Explicit Consent.",
            ],
          },
          {
            id: "processors",
            heading: "2. Third-Party Processors & No Data Sale",
            body: [
              `${op} does NOT sell your personal data. We use vetted infrastructure processors strictly to run FissoFish: Vercel (hosting & CDN), Supabase / Neon PostgreSQL (database, Auth, encrypted storage), Resend (transactional email OTP), Razorpay (when online gateway is enabled by a shop), map/distance services (Google Maps / OpenStreetMap), and user-initiated WhatsApp link launches (wa.me).`,
            ],
          },
          {
            id: "retention",
            heading: "3. Data Retention & Erasure Schedule",
            body: [
              "Tax invoices and completed order accounting entries are retained for the statutory period required under Indian tax/GST laws. KYC & payment verification proofs are retained strictly for audit/dispute resolution.",
              "Consent logs and policy acceptances remain append-only as compliance proof. Optional marketing preferences and non-statutory profile data are deleted or anonymized upon approved erasure request at /permissions.",
            ],
          },
          {
            id: "security",
            heading: "4. Security Safeguards & 72-Hour Breach Intimation",
            body: [
              "We enforce HTTPS/TLS encryption, signed HttpOnly cookies, Row Level Security (RLS) tenant isolation, private signed Storage URLs for KYC/payment/parcel photos, TOTP 2FA (AAL2) on /admin, server-side PII masking, and append-only audit logs.",
              "In the unlikely event of a personal data breach affecting you, we notify the Data Protection Board of India and affected Data Principals within applicable statutory timelines (targeting initial intimation within 72 hours of verification).",
            ],
          },
          {
            id: "children",
            heading: "5. Children Under 18",
            body: [
              "FissoFish does not knowingly run behavioral tracking, profiling, or targeted advertising for users under 18. Minors may only place orders with verifiable parent or lawful guardian consent.",
            ],
          },
          {
            id: "rights",
            heading: "6. Your DPDP Rights & Grievance Officer",
            body: [
              "Under the Digital Personal Data Protection Act 2023, you have the right to Access & Download your data, Correct inaccurate details, Erase non-statutory data, Withdraw Consent anytime (as easy as giving it), and Grievance Redressal.",
              `Use /permissions for instant self-service tools, or contact ${goName} (${settings.dpoEmail}). Escalations may also be submitted to the Data Protection Board of India at ${settings.dpbPortalUrl}.`,
            ],
          },
        ],
      },
      ta: {
        docKey: "privacy",
        version: "1.0.0",
        language: "ta",
        title: "தனியுரிமைக் கொள்கை (DPDP சட்டம் 2023)",
        effectiveDate: "2026-12-21",
        plainSummary: [
          "புதிய மீன் ஆர்டர்களுக்குத் தேவையான தொடர்பு, முகவரி மற்றும் ஆர்டர் விவரங்கள் மட்டுமே சேகரிக்கப்படும்.",
          "உங்கள் தனிப்பட்ட தகவல்களை நாங்கள் யாருக்கும் விற்க மாட்டோம்.",
          "KYC, கட்டண ரசீதுகள் மற்றும் பார்சல் புகைப்படங்கள் பாதுகாப்பான தனிப்பட்ட சேமிப்பகத்தில் வைக்கப்படுகின்றன.",
          "அனைத்து விளம்பர செய்தி அனுமதிகளும் இயல்பாகவே OFF நிலையில் இருக்கும்.",
          "/permissions பக்கத்தில் உங்கள் தரவைப் பதிவிறக்க, திருத்த அல்லது நீக்க எப்போதும் கோரலாம்.",
        ],
        sections: [
          {
            id: "data-table",
            heading: "1. சேகரிக்கப்படும் தகவல்கள் மற்றும் நோக்கம்",
            body: [
              "பெயர், 10-இலக்க மொபைல் எண், மின்னஞ்சல் (OTP உள்நுழைவு), முகவரி & GPS பின், ஆர்டர் விவரங்கள் மற்றும் விருப்பப்பட்ட கட்டண ஸ்கிரீன்ஷாட்கள் மட்டுமே சேகரிக்கப்படுகின்றன.",
            ],
          },
          {
            id: "security",
            heading: "2. பாதுகாப்பு மற்றும் 72 மணி நேர அறிவிப்பு",
            body: [
              "HTTPS/TLS குறியாக்கம், கையொப்பமிடப்பட்ட குக்கீகள், RLS தனிமைப்படுத்தல், நிர்வாக 2FA மற்றும் மாற்ற முடியாத தணிக்கை பதிவுகள் (audit logs) பயன்படுத்தப்படுகின்றன. தரவு மீறல் ஏற்பட்டால் 72 மணி நேரத்திற்குள் தெரிவிக்கப்படும்.",
            ],
          },
          {
            id: "rights",
            heading: "3. உங்கள் DPDP உரிமைகள்",
            body: [
              `தரவு அணுகல், திருத்தம், நீக்கம் மற்றும் அனுமதி ரத்து ஆகியவற்றை /permissions பக்கத்தில் செய்யலாம். புகார்களுக்கு: ${goName} (${settings.dpoEmail}) மற்றும் ${settings.dpbPortalUrl}.`,
            ],
          },
        ],
      },
    },
    cookies: {
      en: {
        docKey: "cookies",
        version: "1.0.0",
        language: "en",
        title: "Cookie & Local Storage Policy",
        effectiveDate: "2026-12-21",
        plainSummary: [
          "Strictly necessary cookies keep login, cart, security, and saved preferences working.",
          "Functional, Analytics, and Marketing categories are ALL OFF by default.",
          "Accept All, Reject Non-Essential, and Manage Preferences have equal prominence.",
          "Optional analytics & marketing code never fires unless explicitly opted in.",
          "Withdraw or change preferences anytime using Cookie Settings in the footer.",
        ],
        sections: [
          {
            id: "how-used",
            heading: "1. How We Use Cookies & Browser Storage",
            body: [
              "Cookies and localStorage keys are used to keep your shopping session secure, save your chosen fish basket, and remember your consent choice. Non-essential categories remain blocked until you explicitly opt in.",
            ],
          },
          {
            id: "withdrawal",
            heading: "2. Easy Withdrawal & Automatic Cleanup",
            body: [
              `When you turn off Functional, Analytics, or Marketing categories below (or via Cookie Settings in the footer), FissoFish immediately stops initializing those scripts and removes non-essential browser keys. Preferences persist for ${settings.cookieRetentionDays} days.`,
            ],
          },
        ],
      },
      ta: {
        docKey: "cookies",
        version: "1.0.0",
        language: "ta",
        title: "குக்கீ மற்றும் சேமிப்பகக் கொள்கை",
        effectiveDate: "2026-12-21",
        plainSummary: [
          "அத்தியாவசிய குக்கீகள் மட்டுமே உள்நுழைவு, கூடை மற்றும் பாதுகாப்பிற்குத் தேவை.",
          "செயல்பாடு, பகுப்பாய்வு மற்றும் விளம்பர குக்கீகள் அனைத்தும் இயல்பாகவே OFF நிலையில் உள்ளன.",
          "அனைத்தையும் ஏற்றுக்கொள், தேவையற்றதை நிராகரி பட்டன்கள் சம முக்கியத்துவம் கொண்டவை.",
          "நீங்கள் அனுமதித்த பிறகே கூடுதல் ஸ்கிரிப்ட்கள் இயங்கும்.",
          "அடிக்குறிப்பில் உள்ள Cookie Settings மூலம் எப்போதும் மாற்றலாம்.",
        ],
        sections: [
          {
            id: "how-used",
            heading: "1. குக்கீ பயன்பாடு மற்றும் ரத்து",
            body: [
              "தேவையற்ற குக்கீகளை நீங்கள் நிறுத்தும்போது அவை உடனடியாக நீக்கப்பட்டு ஸ்கிரிப்ட்கள் தடுக்கப்படும்.",
            ],
          },
        ],
      },
    },
    refund_policy: {
      en: {
        docKey: "refund_policy",
        version: "1.0.0",
        language: "en",
        title: "Refund, Return & Cancellation Policy",
        effectiveDate: "2026-12-21",
        plainSummary: [
          "Cancel free anytime before the shop begins cleaning and cutting your fish.",
          "Fresh seafood is perishable; once cut, returns are accepted only for quality, wrong item, or weight issues.",
          `Submit a freshness claim with clear photo/video evidence within ${claimHrs} hours of delivery.`,
          `Approved refunds process back to the original payment method within ${bankDays}.`,
          "Unresolved disputes escalate cleanly via /grievance (48h acknowledgement / 30d resolution).",
        ],
        sections: [
          {
            id: "cancel",
            heading: "1. Cancellation Rules by Order Stage",
            body: [
              "Before Shop Accepts / Cutting Starts: Full free cancellation with zero penalty.",
              "After Cleaning & Cutting Begins: Because fresh fish is customized per buyer and highly perishable, cancellations are not eligible for full refund unless the shop fails to deliver or quality is compromised.",
            ],
          },
          {
            id: "perishable",
            heading: "2. Perishable Quality, Wrong Item & Short-Weight Claims",
            body: [
              `If you receive spoiled/stale fish, an incorrect variety, missing items, or major weight discrepancy (accounting for Gross vs. Cleaned Net Yield), report it via My Bills or /grievance with a clear photo/video within ${claimHrs} hours of delivery.`,
            ],
          },
          {
            id: "timelines",
            heading: "3. Refund Timelines",
            body: [
              `Once approved by the shop or admin review, refunds are initiated back to the original payment source within ${bankDays} (subject to RBI/bank/UPI clearing timelines).`,
            ],
          },
        ],
      },
      ta: {
        docKey: "refund_policy",
        version: "1.0.0",
        language: "ta",
        title: "பணத்தைத் திரும்பப்பெறுதல் மற்றும் ரத்து கொள்கை",
        effectiveDate: "2026-12-21",
        plainSummary: [
          "கடை மீனை வெட்டும் முன்பு இலவசமாக ரத்து செய்யலாம்.",
          "வெட்டிய பிறகு தரம், தவறான வகை அல்லது எடைக் குறைவு இருந்தால் மட்டுமே திரும்பப் பெறலாம்.",
          `விநியோகத்திற்குப் பிறகு ${claimHrs} மணி நேரத்திற்குள் புகைப்படத்துடன் புகாரளிக்கவும்.`,
          `அங்கீகரிக்கப்பட்ட பணம் ${bankDays} நாட்களில் மூலக் கட்டண முறைக்குத் திரும்பும்.`,
          "தீர்க்கப்படாத புகார்களை /grievance பக்கத்தில் பதிவு செய்யலாம்.",
        ],
        sections: [
          {
            id: "cancel",
            heading: "1. ரத்து மற்றும் பணம் திரும்பப்பெறுதல் விதிகள்",
            body: [
              `கடை வெட்டுவதற்கு முன் இலவச ரத்து. கெட்ட/தவறான மீன் வந்தால் ${claimHrs} மணி நேரத்திற்குள் புகைப்படத்துடன் புகாரளிக்கவும். அங்கீகரிக்கப்பட்ட தொகை ${bankDays} நாட்களில் திரும்ப அனுப்பப்படும்.`,
            ],
          },
        ],
      },
    },
    shipping_delivery: {
      en: {
        docKey: "shipping_delivery",
        version: "1.0.0",
        language: "en",
        title: "Delivery, Hygiene & Weight Variance Policy",
        effectiveDate: "2026-12-21",
        plainSummary: [
          `Service base: ${addr}, with per-shop radius & transparent distance fee shown pre-checkout.`,
          "0–4°C ice-gel cold chain and leak-proof 3-tick packing gate before rider pickup.",
          "Delivery ETAs are estimates affected by cutting queue, traffic, weather, and harbor stock.",
          "4-digit handover OTP or sealed parcel photo confirms completion.",
          "Fulfilled by either the shop's own rider or third-party partners (Rapido Parcel / Porter 2W).",
        ],
        sections: [
          {
            id: "fees",
            heading: "1. Transparent Distance Fee Formula & Zones",
            body: [
              "Each shop defines its maximum delivery radius, base fee, per-km fee, and free-delivery threshold. Exact fees are computed from your map pin distance and displayed cleanly before you click Pay.",
            ],
          },
          {
            id: "hygiene",
            heading: "2. Cold-Chain Packing & Handover Proof",
            body: [
              "Shops must double-seal fish inside leak-proof pouches with absorbent pads, include ice gel packs, and attach gross/net weight stickers. Delivery orders require a 4-digit handover OTP or sealed parcel photo proof before being marked Delivered.",
            ],
          },
        ],
      },
      ta: {
        docKey: "shipping_delivery",
        version: "1.0.0",
        language: "ta",
        title: "விநியோகம், சுகாதாரம் மற்றும் எடை கொள்கை",
        effectiveDate: "2026-12-21",
        plainSummary: [
          `மையம்: ${addr} — கட்டணம் செக்அவுட்டிற்கு முன் தெளிவாகக் காட்டப்படும்.`,
          "0–4°C ஐஸ்-ஜெல் மற்றும் கசிவில்லா 3-டிக் பேக்கிங் கட்டாயம்.",
          "விநியோக நேரம் போக்குவரத்து மற்றும் வானிலையைப் பொறுத்தது.",
          "4-இலக்க OTP அல்லது சீல் செய்யப்பட்ட பார்சல் புகைப்படம் விநியோகச் சான்று.",
          "கடை ஊழியர் அல்லது Rapido/Porter மூலம் விநியோகம் செய்யப்படும்.",
        ],
        sections: [
          {
            id: "fees",
            heading: "1. விநியோகக் கட்டணம் மற்றும் பாதுகாப்பு",
            body: [
              "உங்கள் மேப் பின் தூரத்தின் அடிப்படையில் கட்டணம் முன்கூட்டியே காட்டப்படும். கசிவில்லா ஐஸ் பேக்கிங் மற்றும் OTP சரிபார்ப்புடன் விநியோகம் செய்யப்படும்.",
            ],
          },
        ],
      },
    },
    food_safety: {
      en: {
        docKey: "food_safety",
        version: "1.0.0",
        language: "en",
        title: "Food Safety, Seller Disclosures & Ranking Transparency",
        effectiveDate: "2026-12-21",
        plainSummary: [
          "Public directory lists every active non-demo seller's name, address, phone, FSSAI status & origin.",
          "Store delivered fresh fish at 0–4°C and cook promptly the same day.",
          "Search ranking parameters are disclosed below in descending order of significance.",
          "Any future Sponsored / Promoted listings will always carry a prominent 'Sponsored' badge.",
          "Inspect the exact seller disclosures before completing checkout.",
        ],
        sections: [
          {
            id: "storage",
            heading: "1. Fresh Seafood Handling & Allergen Advisory",
            body: [
              "Fresh fish and shellfish are best cooked the same day. Refrigerate immediately at 0–4°C if not cooking right away. People with seafood or crustacean allergies should consult the shop prior to ordering.",
            ],
          },
          {
            id: "ranking",
            heading: "2. Ranking Parameters (Descending Order of Significance)",
            body: [
              "1. Open status & accepting orders → 2. Distance from your delivery pin → 3. Item availability & fresh stock → 4. Verified customer rating & fulfillment reliability → 5. Delivery fee & ETA.",
            ],
          },
        ],
      },
      ta: {
        docKey: "food_safety",
        version: "1.0.0",
        language: "ta",
        title: "உணவு பாதுகாப்பு, கடை விவரம் மற்றும் தரவரிசை",
        effectiveDate: "2026-12-21",
        plainSummary: [
          "அனைத்து செயல்படும் கடைகளின் பெயர், முகவரி, தொடர்பு மற்றும் FSSAI நிலை கீழே காட்டப்படுகிறது.",
          "புதிய மீனை 0–4°C குளிர்ச்சியில் வைத்து அதே நாளில் சமைப்பது சிறந்தது.",
          "தரவரிசை அளவுகோல்கள் முக்கியத்துவத்தின் வரிசையில் வெளிப்படையாகக் காட்டப்படுகின்றன.",
          "எதிர்கால விளம்பரக் கடைகள் 'Sponsored' எனத் தெளிவாகக் குறிக்கப்படும்.",
          "பணம் செலுத்தும் முன் கடையின் விவரங்களைப் பார்க்கலாம்.",
        ],
        sections: [
          {
            id: "storage",
            heading: "1. மீன் சேமிப்பு மற்றும் ஒவ்வாமை அறிவிப்பு",
            body: [
              "மீன் மற்றும் இறால் வகைகளை அதே நாளில் சமைக்கவும் அல்லது 0–4°C குளிர்ச்சியில் வைக்கவும். ஒவ்வாமை உள்ளவர்கள் ஆர்டர் செய்யும் முன் கடைக்குத் தெரிவிக்கவும்.",
            ],
          },
        ],
      },
    },
    grievance_charter: {
      en: {
        docKey: "grievance_charter",
        version: "1.0.0",
        language: "en",
        title: "Grievance Redressal Charter & Contact",
        effectiveDate: "2026-12-21",
        plainSummary: [
          `Operated by ${op} • Grievance Officer: ${goName} (${goEmail}).`,
          "Every submitted grievance generates a unique ticket ID (GRV-YYYY-XXXX) and printable copy.",
          "Acknowledgement target: within 48 hours of submission.",
          "Final resolution target: within 30 days under Consumer Protection E-Commerce Rules.",
          "External escalation: National Consumer Helpline & Data Protection Board of India.",
        ],
        sections: [
          {
            id: "sla",
            heading: "1. Statutory SLA Deadlines & Recorded Complaint Copy",
            body: [
              "Upon filing a grievance on /grievance, a trackable ticket ID is issued immediately along with a printable/downloadable recorded copy showing exact timestamp, category, description, and SLA deadlines (48 hours acknowledgement; 30 days resolution).",
            ],
          },
          {
            id: "escalation",
            heading: "2. External Escalation Channels",
            body: [
              `If a consumer issue remains unresolved, you may contact the National Consumer Helpline (${settings.nchUrl}). For personal data protection complaints, you may approach the Data Protection Board of India (${settings.dpbPortalUrl}).`,
            ],
          },
        ],
      },
      ta: {
        docKey: "grievance_charter",
        version: "1.0.0",
        language: "ta",
        title: "புகார் தீர்வு சாசனம் மற்றும் தொடர்பு",
        effectiveDate: "2026-12-21",
        plainSummary: [
          `${op} • புகார் அதிகாரி: ${goName} (${goEmail}).`,
          "ஒவ்வொரு புகாருக்கும் GRV-YYYY-XXXX எண் மற்றும் அச்சிடக்கூடிய நகல் வழங்கப்படும்.",
          "48 மணி நேரத்திற்குள் புகார் ஒப்புதல் அளிக்கப்படும்.",
          "30 நாட்களுக்குள் இறுதி தீர்வு வழங்கப்படும்.",
          "மேல்முறையீடு: consumerhelpline.gov.in & dpbi.gov.in.",
        ],
        sections: [
          {
            id: "sla",
            heading: "1. புகார் ஒப்புதல் மற்றும் தீர்வு கால அளவு",
            body: [
              "புகார் பதிவு செய்தவுடன் தனித்துவ எண் மற்றும் அச்சிடக்கூடிய நகல் கிடைக்கும். 48 மணி நேர ஒப்புதல், 30 நாட்கள் தீர்வு SLA பின்பற்றப்படுகிறது.",
            ],
          },
        ],
      },
    },
  };

  return docs[docKey][language];
}
