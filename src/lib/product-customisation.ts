export interface CustomisationOption {
  id: string;
  groupName: string;
  optionLabel: string;
  extraChargeInr: number;
  isDefault?: boolean;
  inStock?: boolean;
}

export interface CustomisationGroup {
  groupName: string;
  options: CustomisationOption[];
}

export interface PriceBreakdown {
  unitBasePrice: number;
  unitExtraCharge: number;
  unitTotal: number;
  quantity: number;
  itemBaseTotal: number;
  itemExtraTotal: number;
  itemTotal: number;
}

export function computeCustomisedItemTotal(params: {
  basePackPrice: number;
  customisationChargePerUnit: number;
  quantity: number;
}): PriceBreakdown {
  const unitBasePrice = Math.max(0, Math.round(Number(params.basePackPrice || 0)));
  const unitExtraCharge = Math.max(0, Math.round(Number(params.customisationChargePerUnit || 0)));
  const quantity = Math.max(1, Math.min(20, Math.round(Number(params.quantity || 1))));
  const unitTotal = unitBasePrice + unitExtraCharge;
  return {
    unitBasePrice,
    unitExtraCharge,
    unitTotal,
    quantity,
    itemBaseTotal: unitBasePrice * quantity,
    itemExtraTotal: unitExtraCharge * quantity,
    itemTotal: unitTotal * quantity,
  };
}

export function groupCustomisationOptions(rows: CustomisationOption[]): CustomisationGroup[] {
  const map = new Map<string, CustomisationOption[]>();
  for (const r of rows) {
    const key = r.groupName.trim() || "Preferences";
    const list = map.get(key) || [];
    list.push(r);
    map.set(key, list);
  }
  return Array.from(map.entries()).map(([groupName, options]) => ({ groupName, options }));
}

/**
 * Clean ₹0 fallback preference chips when a shop has not configured paid DB customisation options yet.
 * Never invents paid surcharges or fake stock guarantees.
 */
export function getCategoryDefaultCustomisationGroups(itemCategory?: string): CustomisationGroup[] {
  const cat = String(itemCategory || "fish").toLowerCase();
  if (cat === "fish") {
    return [
      {
        groupName: "Head & Tail Preference",
        options: [
          { id: "def_head_keep", groupName: "Head & Tail Preference", optionLabel: "Include Head & Tail", extraChargeInr: 0 },
          { id: "def_head_remove", groupName: "Head & Tail Preference", optionLabel: "Remove Head & Tail", extraChargeInr: 0 },
        ],
      },
      {
        groupName: "Cleaning Preference",
        options: [
          { id: "def_clean_scaled", groupName: "Cleaning Preference", optionLabel: "Descaled & Gutted", extraChargeInr: 0 },
          { id: "def_clean_skinless", groupName: "Cleaning Preference", optionLabel: "Skinless", extraChargeInr: 0 },
          { id: "def_clean_roe", groupName: "Cleaning Preference", optionLabel: "Keep Roe / Eggs (if present)", extraChargeInr: 0 },
        ],
      },
    ];
  }
  if (cat === "chicken" || cat === "duck" || cat === "quail" || cat === "turkey") {
    return [
      {
        groupName: "Skin Preference",
        options: [
          { id: "def_chk_skinless", groupName: "Skin Preference", optionLabel: "Skinless", extraChargeInr: 0 },
          { id: "def_chk_with_skin", groupName: "Skin Preference", optionLabel: "With Skin", extraChargeInr: 0 },
        ],
      },
      {
        groupName: "Piece Size",
        options: [
          { id: "def_sz_reg", groupName: "Piece Size", optionLabel: "Regular Cut", extraChargeInr: 0 },
          { id: "def_sz_sm", groupName: "Piece Size", optionLabel: "Small Pieces", extraChargeInr: 0 },
          { id: "def_sz_med", groupName: "Piece Size", optionLabel: "Medium Pieces", extraChargeInr: 0 },
          { id: "def_sz_lg", groupName: "Piece Size", optionLabel: "Large Pieces", extraChargeInr: 0 },
        ],
      },
    ];
  }
  if (cat === "mutton" || cat === "pork") {
    return [
      {
        groupName: "Fat & Bone Preference",
        options: [
          { id: "def_mut_std", groupName: "Fat & Bone Preference", optionLabel: "Standard Trim", extraChargeInr: 0 },
          { id: "def_mut_less_fat", groupName: "Fat & Bone Preference", optionLabel: "Less Fat", extraChargeInr: 0 },
          { id: "def_mut_soup_bones", groupName: "Fat & Bone Preference", optionLabel: "Include Soup Bones", extraChargeInr: 0 },
        ],
      },
      {
        groupName: "Piece Size",
        options: [
          { id: "def_mut_med", groupName: "Piece Size", optionLabel: "Medium Curry Pieces", extraChargeInr: 0 },
          { id: "def_mut_biryani", groupName: "Piece Size", optionLabel: "Large Biryani Pieces", extraChargeInr: 0 },
        ],
      },
    ];
  }
  if (cat === "eggs_marinades" || cat === "eggs") {
    return [
      {
        groupName: "Pack Check",
        options: [
          { id: "def_egg_shell", groupName: "Pack Check", optionLabel: "Crack-Checked Carton", extraChargeInr: 0 },
          { id: "def_egg_less_spice", groupName: "Pack Check", optionLabel: "Less Spice (for Marinades)", extraChargeInr: 0 },
        ],
      },
    ];
  }
  return [];
}

export function buildCartConfigSignature(params: {
  cutStyle: string;
  cleaningNote?: string;
}): string {
  return `${params.cutStyle.trim().toLowerCase()}|${(params.cleaningNote || "").trim().toLowerCase()}`;
}
