/**
 * FissoFish Phase 5 Unified Test Runner (Zero extra frameworks; runs via jiti)
 * Usage: npx jiti tests/run-all.ts
 */
import { runAuthSecurityTests } from "./auth-security.test";
import { runCustomerPartnerOpsTests } from "./customer-partner-ops.test";
import { runPaymentsInventoryRecoveryTests } from "./payments-inventory-recovery.test";
import { runPhase1CategoriesTests } from "./phase1-categories.test";
import { runPhase3PdpTests } from "./phase3-pdp-customisation.test";
import { runPhase4StorefrontTests } from "./phase4-storefront-themes.test";
import { runPhase5AdsOffersTests } from "./phase5-ads-offers.test";
import { runPhase6PartnerDashboardTests } from "./phase6-partner-dashboard.test";
import { runPhase7SuperAdminTests } from "./phase7-super-admin.test";
import { runPhase8MultishopCartTests } from "./phase8-multishop-cart.test";
import { runPhase9SeoLaunchTests } from "./phase9-seo-search-launch.test";
import { runPhase10LoyaltyTests } from "./phase10-loyalty-referrals.test";
import { runPhase11PwaTests } from "./phase11-pwa-push.test";
import { runPhase12IntelligenceTests } from "./phase12-intelligence.test";
import { runPhase13Tests } from "./phase13-routes-and-polish.test";
import { runPhase14To20Tests } from "./phase14-to-20-final-audit.test";
import { runPhase21Tests } from "./phase21-corporate-launch.test";
import { runPhase22And23Tests } from "./phase22-23-integration.test";
import { runVoiceAssistantTests } from "./voice-assistant.test";

const all = [
  ...runAuthSecurityTests(),
  ...runCustomerPartnerOpsTests(),
  ...runPaymentsInventoryRecoveryTests(),
  ...runPhase1CategoriesTests(),
  ...runPhase3PdpTests(),
  ...runPhase4StorefrontTests(),
  ...runPhase5AdsOffersTests(),
  ...runPhase6PartnerDashboardTests(),
  ...runPhase7SuperAdminTests(),
  ...runPhase8MultishopCartTests(),
  ...runPhase9SeoLaunchTests(),
  ...runPhase10LoyaltyTests(),
  ...runPhase11PwaTests(),
  ...runPhase12IntelligenceTests(),
  ...runPhase13Tests(),
  ...runPhase14To20Tests(),
  ...runPhase21Tests(),
  ...runPhase22And23Tests(),
  ...runVoiceAssistantTests(),
];

for (const r of all) {
  console.log(`[${r.status}] ${r.id} (${r.suite}) — ${r.title}: ${r.detail}`);
}

const passed = all.filter((x) => x.status === "PASSED").length;
const failed = all.filter((x) => x.status === "FAILED").length;
console.log(`\nSUITE_SUMMARY: TOTAL=${all.length} PASSED=${passed} FAILED=${failed}`);
process.exitCode = failed > 0 ? 1 : 0;
