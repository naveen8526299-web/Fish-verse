import fs from "node:fs";
import path from "node:path";

interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

function check(id: string, title: string, cond: boolean, detail: string): TestResult {
  return { id, suite: "PHASE11_PWA_PUSH", title, status: cond ? "PASSED" : "FAILED", detail };
}

export function runPhase11PwaTests(): TestResult[] {
  const root = process.cwd();
  const custManifest = JSON.parse(fs.readFileSync(path.join(root, "public/manifest-customer.json"), "utf8"));
  const partManifest = JSON.parse(fs.readFileSync(path.join(root, "public/manifest-partner.json"), "utf8"));
  const custSw = fs.readFileSync(path.join(root, "public/sw-customer.js"), "utf8");
  const partSw = fs.readFileSync(path.join(root, "public/sw-partner.js"), "utf8");
  const offlineExists = fs.existsSync(path.join(root, "public/offline.html"));

  const r1 = check(
    "P11-01",
    "Customer & Partner manifests use FissoFish branding, shortcuts & zero Gandhipuram default",
    custManifest.short_name === "FissoFish" &&
      !/gandhipuram/i.test(JSON.stringify(custManifest)) &&
      Array.isArray(custManifest.shortcuts) &&
      custManifest.shortcuts.length >= 4 &&
      Array.isArray(partManifest.shortcuts) &&
      partManifest.shortcuts.length >= 3 &&
      custManifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable") &&
      partManifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable"),
    `custShortcuts=${custManifest.shortcuts?.length}, partShortcuts=${partManifest.shortcuts?.length}`
  );

  const r2 = check(
    "P11-02",
    "Service workers serve offline.html, block private caching & guard push click URLs",
    offlineExists &&
      custSw.includes("/offline.html") &&
      custSw.includes('"/api/"') &&
      custSw.includes('"/checkout"') &&
      custSw.includes('"/orders"') &&
      custSw.includes('"/admin"') &&
      custSw.includes('addEventListener("push"') &&
      custSw.includes("safePath") &&
      partSw.includes("/offline.html") &&
      partSw.includes('addEventListener("push"') &&
      partSw.includes('target.startsWith("/partner")'),
    "offline fallback, private route exclusions & safe push handlers verified"
  );

  return [r1, r2];
}
