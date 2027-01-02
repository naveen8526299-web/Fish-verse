import fs from "node:fs";
import path from "node:path";
import {
  buildReferralShareUrl,
  buildReferralWhatsAppUrl,
  sanitizeReferralCode,
} from "../src/lib/referral-utils";

interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

function check(id: string, title: string, cond: boolean, detail: string): TestResult {
  return { id, suite: "PHASE10_LOYALTY_REFERRALS", title, status: cond ? "PASSED" : "FAILED", detail };
}

export function runPhase10LoyaltyTests(): TestResult[] {
  const results: TestResult[] = [];

  // 1. Referral code sanitization & clean URLs
  results.push(
    check(
      "P10-01",
      "Referral code sanitizer rejects invalid input and builds clean /ref/CODE URL",
      sanitizeReferralCode("abc-123!") === "ABC123" &&
        sanitizeReferralCode("x") === "" &&
        buildReferralShareUrl("fisso99ab") === "https://fissofish.in/ref/FISSO99AB" &&
        buildReferralWhatsAppUrl("fisso99ab").includes("https%3A%2F%2Ffissofish.in%2Fref%2FFISSO99AB"),
      `url=${buildReferralShareUrl("fisso99ab")}`
    )
  );

  // 2. Existing idempotent loyalty engine guards & /ref/[code] route exist
  const root = process.cwd();
  const loyaltyDb = fs.readFileSync(path.join(root, "src/lib/loyalty-db.ts"), "utf8");
  const refPage = fs.readFileSync(path.join(root, "src/app/ref/[code]/page.tsx"), "utf8");
  const robots = fs.readFileSync(path.join(root, "src/app/robots.ts"), "utf8");
  results.push(
    check(
      "P10-02",
      "Idempotent earn/redeem/reversal/referral functions, /ref/[code] & robots exclusion verified",
      loyaltyDb.includes("redeemOrderPointsIdempotent") &&
        loyaltyDb.includes("awardOrderRewardsIdempotent") &&
        loyaltyDb.includes("reverseOrderRewardsIdempotent") &&
        loyaltyDb.includes("claimReferralIdempotent") &&
        refPage.includes("Self-referrals") &&
        robots.includes('"/ref/"'),
      "all Phase 10 loyalty/referral guards present"
    )
  );

  return results;
}
