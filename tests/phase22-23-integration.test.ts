import fs from "node:fs";
import path from "node:path";
import { FISSOFISH_ROUTE_REGISTRY } from "../src/lib/route-registry";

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

export function runPhase22And23Tests(): TestResult[] {
  const results: TestResult[] = [];

  // INT-01: Authoritative route registry has zero duplicate paths & zero fcategory typos
  const paths = FISSOFISH_ROUTE_REGISTRY.map((r) => r.path);
  const uniquePaths = new Set(paths);
  const hasTypos = paths.some((p) => p.includes("fcategory"));
  const hasCore =
    uniquePaths.has("/") &&
    uniquePaths.has("/category/fish") &&
    uniquePaths.has("/category/chicken") &&
    uniquePaths.has("/category/mutton") &&
    uniquePaths.has("/category/eggs") &&
    uniquePaths.has("/admin/partner-success") &&
    uniquePaths.has("/business/investor-information") &&
    uniquePaths.has("/delivery");
  results.push({
    id: "INT-01",
    suite: "PHASE22_23_INTEGRATION",
    title: "Authoritative route registry is unique, typo-free & covers all modules",
    status: paths.length === uniquePaths.size && !hasTypos && hasCore ? "PASSED" : "FAILED",
    detail: `routes=${paths.length}, unique=${uniquePaths.size}, hasTypos=${hasTypos}`,
  });

  // INT-02: System health canonical table fix (admin_ops_orders, not admin_orders)
  const sysHealth = readRel("src/app/api/admin/system-health/route.ts");
  const okTable =
    sysHealth.includes("FROM admin_ops_orders") &&
    sysHealth.includes("order_status = 'Order Received'") &&
    !sysHealth.includes("FROM admin_orders");
  results.push({
    id: "INT-02",
    suite: "PHASE22_23_INTEGRATION",
    title: "System health queries canonical admin_ops_orders table matching overview API",
    status: okTable ? "PASSED" : "FAILED",
    detail: okTable ? "admin_ops_orders verified" : "stale table name detected",
  });

  // INT-03: Partner Success API enforces admin RBAC & never auto-suspends shops
  const psApi = readRel("src/app/api/admin/partner-success/route.ts");
  const refDocExists = fs.existsSync(path.join(ROOT, "docs/FISSOFISH_UNIFIED_PLATFORM_REFERENCE.md"));
  const psPageExists = fs.existsSync(path.join(ROOT, "src/app/admin/partner-success/page.tsx"));
  const okPs =
    psApi.includes('requireAdmin(request, "shops", "view")') &&
    !psApi.includes("mutateMarketplace(") &&
    psApi.includes("GMV is NOT platform revenue or profit") &&
    refDocExists &&
    psPageExists;
  results.push({
    id: "INT-03",
    suite: "PHASE22_23_INTEGRATION",
    title: "Partner Success read-only RBAC, honest GMV note & unified reference doc present",
    status: okPs ? "PASSED" : "FAILED",
    detail: okPs ? "all integration guards passed" : "missing guard or doc",
  });

  return results;
}
