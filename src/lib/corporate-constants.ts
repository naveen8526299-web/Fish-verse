export const ENQUIRY_TYPES = [
  "retail_partnership",
  "food_distribution",
  "technology_partnership",
  "regional_expansion",
  "logistics_partnership",
  "enterprise_integration",
  "press_media",
  "general_corporate",
] as const;

export const EMPLOYMENT_TYPES = [
  "full_time",
  "part_time",
  "internship",
  "contract",
  "target_based_bd",
] as const;

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function slugifyNewsTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 72) || `update-${Date.now()}`
  );
}
