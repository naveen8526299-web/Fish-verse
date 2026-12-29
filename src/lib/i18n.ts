import type { OrderStatus } from "./marketplace-types";

export type AppLang = "en" | "ta";

export const CATEGORY_TRANSLATIONS: Record<
  string,
  { enLabel: string; taLabel: string; enSub: string; taSub: string }
> = {
  "Dam Fish": {
    enLabel: "Dam Fish",
    taLabel: "டேம் மீன்",
    enSub: "Freshwater",
    taSub: "நன்னீர் மீன்",
  },
  "Sea Fish": {
    enLabel: "Sea Fish",
    taLabel: "கடல் மீன்",
    enSub: "Marine",
    taSub: "ஆழ்கடல்",
  },
  "Curry Cut": {
    enLabel: "Curry Cut",
    taLabel: "குழம்பு கட்",
    enSub: "Kulambu",
    taSub: "குழம்பு துண்டுகள்",
  },
  "Fry Slices": {
    enLabel: "Fry Slices",
    taLabel: "வறுவல் துண்டுகள்",
    enSub: "Tawa Steaks",
    taSub: "தவா ஸ்டீக்ஸ்",
  },
  "Prawns & Crabs": {
    enLabel: "Prawns & Crabs",
    taLabel: "இறால் & நண்டு",
    enSub: "Shellfish",
    taSub: "கடல் உணவு",
  },
  "Whole Cleaned": {
    enLabel: "Whole Cleaned",
    taLabel: "முழு சுத்தம்",
    enSub: "Gutted",
    taSub: "சுத்தம் செய்தது",
  },
  "Boneless Fillets": {
    enLabel: "Boneless Fillets",
    taLabel: "முள்ளில்லாத பீஸ்",
    enSub: "Zero Bone",
    taSub: "முள் நீக்கியது",
  },
  "Marinated Packs": {
    enLabel: "Marinated Packs",
    taLabel: "மசாலா பேக்",
    enSub: "Ready to Cook",
    taSub: "சமைக்க தயார்",
  },
};

export function getLocalizedOrderStatus(status: OrderStatus, lang: AppLang): string {
  if (lang === "ta") {
    switch (status) {
      case "Order Received":
        return "ஆர்டர் வைக்கப்பட்டது (Placed)";
      case "Cleaning & Cutting":
      case "Sealed & Ready":
        return "பேக்கிங் (Packing)";
      case "Ready for Pickup":
        return "எடுத்துச் செல்ல தயார் (Ready for Pickup)";
      case "Out for Delivery":
        return "டெலிவரிக்கு புறப்பட்டது (Out for Delivery)";
      case "Picked Up":
        return "சேகரிக்கப்பட்டது (Picked Up)";
      case "Delivered":
        return "டெலிவரி ஆனது (Delivered)";
      case "Cancelled":
        return "ரத்து செய்யப்பட்டது (Cancelled)";
      case "Rejected":
        return "நிராகரிக்கப்பட்டது (Rejected)";
    }
  }
  switch (status) {
    case "Order Received":
      return "Placed";
    case "Cleaning & Cutting":
    case "Sealed & Ready":
      return "Packing";
    case "Ready for Pickup":
      return "Ready for Pickup";
    case "Out for Delivery":
      return "Out for Delivery";
    case "Picked Up":
      return "Picked Up";
    case "Delivered":
      return "Delivered";
    case "Cancelled":
      return "Cancelled";
    case "Rejected":
      return "Rejected";
  }
}

export const UI_TEXT: Record<
  AppLang,
  {
    searchPlaceholder: string;
    offers: string;
    myBills: string;
    rewards: string;
    bulkOrders: string;
    promoHeading: string;
    categoriesHeading: string;
    clearFilter: string;
    orderAgainHeading: string;
    reorder: string;
    shopsHeading: string;
    allShops: string;
    menuHeading: string;
    allCatch: string;
    damTab: string;
    seaTab: string;
    reviewsHeading: string;
    writeReview: string;
    addBtn: string;
    soldOut: string;
    notifyMe: string;
    sampleBadge: string;
    verifiedBadge: string;
    expressDelivery: string;
    pickupOnly: string;
    estimatedWeightNote: string;
    openNow: string;
    closedNow: string;
    viewCartBill: string;
    homeNav: string;
    damSeaNav: string;
    billsNav: string;
    shopsNav: string;
    noShopsYet: string;
    noProductsYet: string;
    noReviewsYet: string;
    resetFilters: string;
    cartTitle: string;
    reviewOrderStep: string;
    backToEdit: string;
    confirmPlaceOrder: string;
    proceedToReview: string;
    doorstepDelivery: string;
    selfPickup: string;
    downloadBill: string;
    viewPdfBill: string;
    trackOrder: string;
  }
> = {
  en: {
    searchPlaceholder: "Search Vanjaram, Rohu, Prawns, or shops on Fisso",
    offers: "Offers %",
    myBills: "My Bills",
    rewards: "Rewards",
    bulkOrders: "Bulk 5kg+",
    promoHeading: "Fresh Morning Catch & Early-Bird Offers",
    categoriesHeading: "What's Your Catch Today?",
    clearFilter: "Clear Filter",
    orderAgainHeading: "1-Tap Order Again & Bulk Quotes",
    reorder: "Reorder",
    shopsHeading: "Fresh Fish Shops Near You",
    allShops: "← All Shops",
    menuHeading: "Today's Fresh Catch Menu",
    allCatch: "All Catch",
    damTab: "Dam Fish (Freshwater)",
    seaTab: "Sea Fish (Marine)",
    reviewsHeading: "Customer Reviews & Freshness Ratings",
    writeReview: "Write a Review",
    addBtn: "ADD +",
    soldOut: "SOLD OUT",
    notifyMe: "Notify Me",
    sampleBadge: "Sample",
    verifiedBadge: "Verified",
    expressDelivery: "Express Delivery",
    pickupOnly: "Pickup only",
    estimatedWeightNote: "Estimated price, final amount confirmed after weighing",
    openNow: "Open Now",
    closedNow: "Closed",
    viewCartBill: "View Cart & Bill →",
    homeNav: "Home",
    damSeaNav: "Dam & Sea",
    billsNav: "My Bills",
    shopsNav: "Shops",
    noShopsYet: "No Fisso partner shops delivering to this pin yet",
    noProductsYet: "Today's catch is sold out or being updated on Fisso",
    noReviewsYet: "No verified customer reviews yet.",
    resetFilters: "Show All Shops & Catch",
    cartTitle: "Your Catch Basket",
    reviewOrderStep: "Review Your Order Before Placing",
    backToEdit: "← Edit Items",
    confirmPlaceOrder: "Confirm & Place Order",
    proceedToReview: "Review Order Before Placing →",
    doorstepDelivery: "Doorstep Delivery",
    selfPickup: "Self Pickup",
    downloadBill: "Download Bill",
    viewPdfBill: "View & PDF Bill",
    trackOrder: "Track",
  },
  ta: {
    searchPlaceholder: "Fisso-வில் 'வஞ்சரம்', 'ரோகு', 'இறால்' அல்லது கடைகளை தேடுங்கள்...",
    offers: "சலுகை %",
    myBills: "என் பில்கள்",
    rewards: "வெகுமதி",
    bulkOrders: "மொத்த ஆர்டர்",
    promoHeading: "காலை நேரப் புதிய மீன்கள் & சலுகைகள்",
    categoriesHeading: "இன்று என்ன மீன் வேண்டும்?",
    clearFilter: "வடிகட்டியை நீக்கு",
    orderAgainHeading: "1-தட்டு மீண்டும் ஆர்டர் & மொத்த விலை",
    reorder: "மீண்டும் ஆர்டர்",
    shopsHeading: "அருகிலுள்ள புதிய மீன் கடைகள்",
    allShops: "← எல்லா கடைகள்",
    menuHeading: "இன்றைய புதிய மீன் பட்டியல்",
    allCatch: "அனைத்தும்",
    damTab: "டேம் மீன் (நன்னீர்)",
    seaTab: "கடல் மீன்",
    reviewsHeading: "வாடிக்கையாளர் மதிப்புரைகள்",
    writeReview: "கருத்து எழுதுக",
    addBtn: "சேர் +",
    soldOut: "விற்றுத் தீர்ந்தது",
    notifyMe: "தெரிவிக்கவும்",
    sampleBadge: "மாதிரி (Sample)",
    verifiedBadge: "சரிபார்க்கப்பட்டது",
    expressDelivery: "விரைவு டெலிவரி",
    pickupOnly: "பிக்கப் மட்டும்",
    estimatedWeightNote: "மதிப்பீட்டு விலை, எடை போட்ட பிறகு இறுதி தொகை உறுதி செய்யப்படும்",
    openNow: "திறந்துள்ளது",
    closedNow: "மூடப்பட்டுள்ளது",
    viewCartBill: "கூடை & பில் பார் →",
    homeNav: "முகப்பு",
    damSeaNav: "டேம் & கடல்",
    billsNav: "என் பில்கள்",
    shopsNav: "கடைகள்",
    noShopsYet: "இந்த பின் கோடு பகுதியில் தற்போது Fisso கடைகள் இல்லை",
    noProductsYet: "இன்றைய மீன் வகைகள் விற்றுத் தீர்ந்தன அல்லது Fisso-வில் புதுப்பிக்கப்படுகின்றன",
    noReviewsYet: "இன்னும் வாடிக்கையாளர் கருத்துகள் இல்லை.",
    resetFilters: "அனைத்தையும் காண்க",
    cartTitle: "உங்கள் மீன் கூடை",
    reviewOrderStep: "ஆர்டர் செய்வதற்கு முன் சரிபார்க்கவும்",
    backToEdit: "← திருத்தவும்",
    confirmPlaceOrder: "உறுதி செய்து ஆர்டர் செய்க",
    proceedToReview: "ஆர்டரை சரிபார்க்கவும் →",
    doorstepDelivery: "வீட்டு டெலிவரி",
    selfPickup: "கடை பிக்கப்",
    downloadBill: "பில் பதிவிறக்கு",
    viewPdfBill: "பில் & PDF",
    trackOrder: "டிராக்",
  },
};
