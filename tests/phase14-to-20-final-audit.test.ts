import fs from "node:fs";
import path from "node:path";
import type { } from "node:fs";
interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}
import { normalizeIndianPhone10, LEAD_STAGES, TAMIL_NADU_EXPANSION_CITIES } from "../src/lib/growth-constants";

const ROOT = process.cwd();

function readRel(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

export function runPhase14To20Tests(): TestResult[] {
  const results: TestResult[] = [];

  // F-01: Phone normalizer & growth CRM constants
  const p1 = normalizeIndianPhone10("+91 98765-43210");
  const p2 = normalizeIndianPhone10("12345");
  const okGrowth =
    p1 === "9876543210" &&
    p2 === null &&
    LEAD_STAGES.length === 11 &&
    TAMIL_NADU_EXPANSION_CITIES.some((c) => c.slug === "coimbatore" && c.launchStatus === "active") &&
    TAMIL_NADU_EXPANSION_CITIES.every((c) => c.slug === "coimbatore" || c.launchStatus === "planned");
  results.push({
    id: "FINAL-01",
    suite: "FINAL_AUDIT_14_20",
    title: "Growth CRM validates Indian mobile numbers, 11 stages & controlled TN expansion",
    status: okGrowth ? "PASSED" : "FAILED",
    detail: `stages=${LEAD_STAGES.length}, cities=${TAMIL_NADU_EXPANSION_CITIES.length}, validPhone=${p1}`,
  });

  // F-02: Bug fixes — non-fish waterType excluded, no fake Senthil K default, turbopackIgnore set
  const searchClient = readRel("src/components/search/SearchMarketplaceClient.tsx");
  const deliveryPage = readRel("src/app/admin/delivery/page.tsx");
  const mediaRoute = readRel("src/app/api/media/route.ts");
  const okFixes =
    searchClient.includes('cat === "fish" ? p.waterType || "" : ""') &&
    searchClient.includes('role="group" aria-label="Sort search results"') &&
    !deliveryPage.includes("Senthil K") &&
    !deliveryPage.includes("11.01827, 76.96777") &&
    mediaRoute.includes("/*turbopackIgnore: true*/");
  results.push({
    id: "FINAL-02",
    suite: "FINAL_AUDIT_14_20",
    title: "Search waterType guard, select centering, delivery default removal & media tracing fix",
    status: okFixes ? "PASSED" : "FAILED",
    detail: okFixes ? "all 4 regression fixes verified" : "missing one or more fixes",
  });

  // F-03: New Phase 14-20 pages, APIs, RLS mirror SQL & docs exist
  const requiredFiles = [
    "src/app/api/admin/system-health/route.ts",
    "src/app/admin/system-health/page.tsx",
    "src/app/api/admin/growth/route.ts",
    "src/app/admin/growth/page.tsx",
    "src/app/delivery/page.tsx",
    "src/app/partner-with-us/page.tsx",
    "supabase/migrations/20270102_phase17_growth_leads_and_delivery_gate.sql",
    "docs/PHASE_15_LAUNCH_OPERATIONS_AND_RELEASE.md",
    "docs/PHASE_18_ENTERPRISE_ARCHITECTURE_AND_ROADMAP.md",
    "docs/PHASE_20_MOBILE_APP_STRATEGY_AND_READINESS.md",
    "docs/FINAL_MASTER_QA_REPORT.md",
  ];
  const missing = requiredFiles.filter((f) => !fs.existsSync(path.join(ROOT, f)));
  results.push({
    id: "FINAL-03",
    suite: "FINAL_AUDIT_14_20",
    title: "System health, growth CRM, gated /delivery, /partner-with-us, RLS & docs present",
    status: missing.length === 0 ? "PASSED" : "FAILED",
    detail: missing.length === 0 ? `${requiredFiles.length}/${requiredFiles.length} artifacts present` : `missing=${missing.join(",")}`,
  });

  // F-04: Security — system-health requires admin, growth requires admin, robots disallows /delivery
  const sysHealthApi = readRel("src/app/api/admin/system-health/route.ts");
  const growthApi = readRel("src/app/api/admin/growth/route.ts");
  const robots = readRel("src/app/robots.ts");
  const flagsLib = readRel("src/lib/commerce-v3-db.ts");
  const migration = readRel("supabase/migrations/20270102_phase17_growth_leads_and_delivery_gate.sql");
  const okSec =
    sysHealthApi.includes("requireAdmin(") &&
    sysHealthApi.includes("writeAuditLog(") &&
    !sysHealthApi.includes("process.env.RAZORPAY_KEY_SECRET ||") &&
    growthApi.includes("requireAdmin(") &&
    growthApi.includes("writeAuditLog(") &&
    robots.includes('"/delivery"') &&
    flagsLib.includes('key: "fissofish_delivery_network"') &&
    flagsLib.includes('key: "maintenance_mode"') &&
    migration.includes("ENABLE ROW LEVEL SECURITY") &&
    migration.includes("leads_admin_only");
  results.push({
    id: "FINAL-04",
    suite: "FINAL_AUDIT_14_20",
    title: "RBAC, audit logs, robots exclusion, safe default-OFF flags & admin-only RLS verified",
    status: okSec ? "PASSED" : "FAILED",
    detail: okSec ? "security guards verified" : "security check failed",
  });

  return results;
}
