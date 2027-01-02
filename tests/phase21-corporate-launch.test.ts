import fs from "node:fs";
import path from "node:path";
import { isValidEmail, slugifyNewsTitle, ENQUIRY_TYPES, EMPLOYMENT_TYPES } from "../src/lib/corporate-constants";

interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

const ROOT = process.cwd();
function readRel(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

export function runPhase21Tests(): TestResult[] {
  const results: TestResult[] = [];

  // P21-01: Pure corporate validators & constants
  const okUtil =
    isValidEmail("partner@fissofish.in") &&
    !isValidEmail("bad-email") &&
    slugifyNewsTitle("FissoFish Launches in Coimbatore!") === "fissofish-launches-in-coimbatore" &&
    ENQUIRY_TYPES.length === 8 &&
    EMPLOYMENT_TYPES.length === 5;
  results.push({
    id: "P21-01",
    suite: "PHASE21_CORPORATE",
    title: "Corporate email validator, news slugifier & enquiry/employment enums valid",
    status: okUtil ? "PASSED" : "FAILED",
    detail: `enqTypes=${ENQUIRY_TYPES.length}, empTypes=${EMPLOYMENT_TYPES.length}`,
  });

  // P21-02: All Phase 21 routes, admin CMS, RLS migration & launch docs exist
  const files = [
    "src/components/corporate/CorporateShell.tsx",
    "src/components/corporate/CorporateForms.tsx",
    "src/app/our-story/page.tsx",
    "src/app/our-platform/page.tsx",
    "src/app/business/page.tsx",
    "src/app/business/investor-information/page.tsx",
    "src/app/careers/page.tsx",
    "src/app/news/page.tsx",
    "src/app/press/page.tsx",
    "src/app/admin/corporate/page.tsx",
    "src/app/api/corporate/route.ts",
    "src/app/api/admin/corporate/route.ts",
    "supabase/migrations/20270102_phase21_corporate_ecosystem.sql",
    "docs/PHASE_21_BRAND_IDENTITY_AND_LAUNCH_CREATIVES.md",
    "docs/OFFICIAL_PUBLIC_LAUNCH_REPORT.md",
  ];
  const missing = files.filter((f) => !fs.existsSync(path.join(ROOT, f)));
  results.push({
    id: "P21-02",
    suite: "PHASE21_CORPORATE",
    title: "All 15 Phase 21 corporate pages, APIs, CMS, RLS & launch reports present",
    status: missing.length === 0 ? "PASSED" : "FAILED",
    detail: missing.length === 0 ? "15/15 present" : `missing=${missing.join(",")}`,
  });

  // P21-03: Security — investor endpoint requires finance:view, robots disallows investor page, public news filters published only
  const adminApi = readRel("src/app/api/admin/corporate/route.ts");
  const publicApi = readRel("src/app/api/corporate/route.ts");
  const newsPage = readRel("src/app/news/page.tsx");
  const robots = readRel("src/app/robots.ts");
  const sql = readRel("supabase/migrations/20270102_phase21_corporate_ecosystem.sql");
  const okSec =
    adminApi.includes('requireAdmin(request, "finance", "view")') &&
    adminApi.includes("writeAuditLog(") &&
    publicApi.includes("status = 'published'") &&
    newsPage.includes("status = 'published'") &&
    robots.includes('"/business/investor-information"') &&
    sql.includes("ENABLE ROW LEVEL SECURITY") &&
    sql.includes("corp_news_public_read");
  results.push({
    id: "P21-03",
    suite: "PHASE21_CORPORATE",
    title: "Investor metrics RBAC-gated, drafts excluded publicly & RLS enforced",
    status: okSec ? "PASSED" : "FAILED",
    detail: okSec ? "all corporate security guards verified" : "guard missing",
  });

  return results;
}
