import type { AppLang } from "./i18n";

export interface OwnerStrings {
  portalTitle: string;
  signOut: string;
  viewStore: string;
  navToday: string;
  navItems: string;
  navOrders: string;
  navBills: string;
  navShop: string;
  todaysSales: string;
  activeOrders: string;
  todayRateHeading: string;
  todayRateHelp: string;
  pricePerKg: string;
  savePrice: string;
  available: string;
  soldOut: string;
  addItemBtn: string;
  bulkPriceBtn: string;
  searchItemsPlaceholder: string;
  editBtn: string;
  duplicateBtn: string;
  deleteBtn: string;
  pendingApprovalBadge: string;
  chooseMethodTitle: string;
  libraryChoiceTitle: string;
  libraryChoiceSub: string;
  customChoiceTitle: string;
  customChoiceSub: string;
  sendWhatsApp: string;
  downloadPdf: string;
  shareBill: string;
  detectShopLocation: string;
  readMapLinkBtn: string;
  viewOnGoogleMaps: string;
  saveShopBtn: string;
  quickWalkInBtn: string;
  rushPauseOn: string;
  rushPauseOff: string;
  helpCallBtn: string;
  backBtn: string;
  loginSubtitle: string;
  tabPassword: string;
  tabOtp: string;
  tabSignup: string;
}

export const OWNER_TEXT: Record<AppLang, OwnerStrings> = {
  en: {
    portalTitle: "Fisso Partner",
    signOut: "Sign Out",
    viewStore: "View Shop",
    navToday: "Today",
    navItems: "Items",
    navOrders: "Orders",
    navBills: "Bills",
    navShop: "Shop",
    todaysSales: "Today's Sales",
    activeOrders: "Orders",
    todayRateHeading: "Today's Rates & Availability",
    todayRateHelp: "Type price per kg and tap Save, or tap Available / Sold Out.",
    pricePerKg: "Price ₹ / kg",
    savePrice: "Save ₹",
    available: "Available",
    soldOut: "Sold Out",
    addItemBtn: "Add Fish Item",
    bulkPriceBtn: "Bulk Price Update",
    searchItemsPlaceholder: "Search fish by English or Tamil name...",
    editBtn: "Edit",
    duplicateBtn: "Duplicate",
    deleteBtn: "Delete",
    pendingApprovalBadge: "Pending Admin Library Approval (Live in Your Shop)",
    chooseMethodTitle: "How do you want to add fish?",
    libraryChoiceTitle: "1. Choose from Fisso Library",
    libraryChoiceSub: "Ready photo + Tamil & English name. Just enter price & stock.",
    customChoiceTitle: "2. Add Your Own Custom Fish",
    customChoiceSub: "Take a photo or choose from gallery. Live in your shop right away.",
    sendWhatsApp: "Send on WhatsApp",
    downloadPdf: "Download PDF",
    shareBill: "Share",
    detectShopLocation: "Detect my shop location",
    readMapLinkBtn: "Read Link",
    viewOnGoogleMaps: "View on Google Maps",
    saveShopBtn: "Save Shop Location & Details",
    quickWalkInBtn: "+ New Walk-In Bill",
    rushPauseOn: "Resume Orders",
    rushPauseOff: "Pause Shop 30m",
    helpCallBtn: "Help / Call",
    backBtn: "Back",
    loginSubtitle: "Shop Manager & Orders",
    tabPassword: "Password",
    tabOtp: "Email / SMS OTP",
    tabSignup: "Register Shop",
  },
  ta: {
    portalTitle: "Fisso Partner",
    signOut: "வெளியேறு",
    viewStore: "கடையை பார்",
    navToday: "இன்று",
    navItems: "மீன்கள்",
    navOrders: "ஆர்டர்கள்",
    navBills: "பில்கள்",
    navShop: "கடை",
    todaysSales: "இன்றைய விற்பனை",
    activeOrders: "ஆர்டர்கள்",
    todayRateHeading: "இன்றைய விலை & இருப்பு",
    todayRateHelp: "கிலோ விலையை மாற்றி சேமி அழுத்தவும் அல்லது உள்ளது / தீர்ந்தது தேர்ந்தெடுக்கவும்.",
    pricePerKg: "கிலோ விலை ₹",
    savePrice: "சேமி ₹",
    available: "உள்ளது",
    soldOut: "தீர்ந்துவிட்டது",
    addItemBtn: "புதிய மீன் சேர்",
    bulkPriceBtn: "மொத்த விலை மாற்றம்",
    searchItemsPlaceholder: "மீன் பெயரை தேடவும்...",
    editBtn: "திருத்து",
    duplicateBtn: "நகல் எடு",
    deleteBtn: "நீக்கு",
    pendingApprovalBadge: "அட்மின் ஒப்புதல் நிலுவையில் (உங்கள் கடையில் உள்ளது)",
    chooseMethodTitle: "மீன் சேர்க்கும் முறையை தேர்ந்தெடுக்கவும்",
    libraryChoiceTitle: "1. Fisso பட்டியலில் இருந்து தேர்ந்தெடுக்கவும்",
    libraryChoiceSub: "படம் & தமிழ்/ஆங்கில பெயர் தயாராக உள்ளது. விலை மட்டும் போடவும்.",
    customChoiceTitle: "2. உங்கள் சொந்த புதிய மீனை சேர்க்கவும்",
    customChoiceSub: "கேமரா அல்லது கேலரியில் இருந்து படம் எடுத்து சேர்க்கவும்.",
    sendWhatsApp: "WhatsApp-ல் அனுப்பு",
    downloadPdf: "PDF பதிவிறக்கு",
    shareBill: "பகிர் (Share)",
    detectShopLocation: "என் கடை இடத்தைக் கண்டறி",
    readMapLinkBtn: "லிங்க் படி",
    viewOnGoogleMaps: "Google Maps-ல் பார்",
    saveShopBtn: "கடை விவரங்களை சேமி",
    quickWalkInBtn: "+ கடை நேர் பில்",
    rushPauseOn: "ஆர்டர்களைத் தொடர்",
    rushPauseOff: "30 நிமிடம் நிறுத்து",
    helpCallBtn: "உதவி / அழைப்பு",
    backBtn: "பின் செல்க",
    loginSubtitle: "கடை மேலாளர் & ஆர்டர்கள்",
    tabPassword: "கடவுச்சொல்",
    tabOtp: "OTP உள்நுழைவு",
    tabSignup: "புதிய கடை பதிவு",
  },
};
