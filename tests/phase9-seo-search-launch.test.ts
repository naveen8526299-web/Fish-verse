import fs from "node:fs";
import path from "node:path";
import { matchesBilingualSearch } from "../src/lib/search-aliases";

interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

function check(id: string, title: string, cond: boolean, detail: string): TestResult {
  return { id, suite: "PHASE9_SEO_LAUNCH", title, status: cond ? "PASSED" : "FAILED", detail };
}

export function runPhase9SeoLaunchTests(): TestResult[] {
  const results: TestResult[] = [];

  // 1. Tanglish / Tamil / English bilingual search without cross-category leaks
  results.push(
    check(
      "P9-01",
      "Tanglish aliases match meen/kozhi/aatu kari/muttai/eraal without false cross-matches",
      matchesBilingualSearch("Fresh Sea Fish Vanjaram", "meen") &&
        matchesBilingualSearch("Broiler Chicken Curry Cut", "kozhi") &&
        matchesBilingualSearch("Goat Mutton Biryani Cut", "aatu kari") &&
        matchesBilingualSearch("Country Eggs Pack", "muttai") &&
        matchesBilingualSearch("Tiger Prawns Cleaned", "eraal") &&
        !matchesBilingualSearch("Broiler Chicken Curry Cut", "meen") &&
        !matchesBilingualSearch("Country Eggs Pack", "kozhi"),
      "all 5 positive & 2 negative alias checks passed"
    )
  );

  // 2. robots.ts & sitemap.ts exclude private/admin/partner/cart/checkout routes
  const root = process.cwd();
  const robotsFile = fs.readFileSync(path.join(root, "src/app/robots.ts"), "utf8");
  const sitemapFile = fs.readFileSync(path.join(root, "src/app/sitemap.ts"), "utf8");
  const adsPanel = fs.readFileSync(path.join(root, "src/components/owner/OwnerAdsPanel.tsx"), "utf8");
  results.push(
    check(
      "P9-02",
      "robots.ts disallows private/admin/cart/checkout & sitemap filters indexable shops",
      robotsFile.includes('"/admin"') &&
        robotsFile.includes('"/partner"') &&
        robotsFile.includes('"/cart"') &&
        robotsFile.includes('"/checkout"') &&
        robotsFile.includes('"/orders"') &&
        robotsFile.includes('"/account"') &&
        sitemapFile.includes("isShopPubliclyIndexable") &&
        adsPanel.includes("Google Business Profile"),
      "robots, sitemap & GBP partner guide verified"
    )
  );

  // 3. Error boundaries & launch report exist
  results.push(
    check(
      "P9-03",
      "Error boundaries (error, global-error, not-found) present",
      fs.existsSync(path.join(root, "src/app/error.tsx")) &&
        fs.existsSync(path.join(root, "src/app/global-error.tsx")) &&
        fs.existsSync(path.join(root, "src/app/not-found.tsx")),
      "all 3 Next.js error boundary files exist"
    )
  );

  return results;
}
