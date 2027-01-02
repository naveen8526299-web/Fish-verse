/**
 * Authoritative FissoFish Route Registry (Phase 23)
 * Documents canonical public, customer, partner, admin, corporate & gated routes.
 */
export interface RegisteredRoute {
  path: string;
  group: "customer" | "corporate" | "partner" | "admin" | "delivery" | "legal";
  auth: "public" | "customer" | "partner" | "admin_aal2" | "gated_off";
  canonical: boolean;
  redirectTo?: string;
}

export const FISSOFISH_ROUTE_REGISTRY: RegisteredRoute[] = [
  // Customer Marketplace
  { path: "/", group: "customer", auth: "public", canonical: true },
  { path: "/category/fish", group: "customer", auth: "public", canonical: true },
  { path: "/category/chicken", group: "customer", auth: "public", canonical: true },
  { path: "/category/mutton", group: "customer", auth: "public", canonical: true },
  { path: "/category/eggs", group: "customer", auth: "public", canonical: true },
  { path: "/category/[slug]", group: "customer", auth: "public", canonical: true },
  { path: "/category/[slug]/[sub]", group: "customer", auth: "public", canonical: true },
  { path: "/shop/[id]", group: "customer", auth: "public", canonical: true },
  { path: "/product/[id]", group: "customer", auth: "public", canonical: true },
  { path: "/search", group: "customer", auth: "public", canonical: true },
  { path: "/offers", group: "customer", auth: "public", canonical: true },
  { path: "/help", group: "customer", auth: "public", canonical: true },
  { path: "/cart", group: "customer", auth: "public", canonical: true },
  { path: "/checkout", group: "customer", auth: "customer", canonical: true },
  { path: "/orders", group: "customer", auth: "customer", canonical: true },
  { path: "/track/[invoice]", group: "customer", auth: "public", canonical: true },
  { path: "/account", group: "customer", auth: "customer", canonical: true },
  { path: "/rewards", group: "customer", auth: "customer", canonical: true },
  { path: "/wishlist", group: "customer", auth: "customer", canonical: true },
  { path: "/subscriptions", group: "customer", auth: "customer", canonical: true },
  { path: "/ref/[code]", group: "customer", auth: "public", canonical: true },

  // Corporate Ecosystem (Distinct from Shopping)
  { path: "/our-story", group: "corporate", auth: "public", canonical: true },
  { path: "/our-platform", group: "corporate", auth: "public", canonical: true },
  { path: "/partner-with-us", group: "corporate", auth: "public", canonical: true },
  { path: "/business", group: "corporate", auth: "public", canonical: true },
  { path: "/business/investor-information", group: "corporate", auth: "admin_aal2", canonical: true },
  { path: "/careers", group: "corporate", auth: "public", canonical: true },
  { path: "/news", group: "corporate", auth: "public", canonical: true },
  { path: "/press", group: "corporate", auth: "public", canonical: true },

  // Gated Delivery Network
  { path: "/delivery", group: "delivery", auth: "gated_off", canonical: true },

  // Partner Portal
  { path: "/partner", group: "partner", auth: "partner", canonical: true },
  { path: "/partner/products", group: "partner", auth: "partner", canonical: true },
  { path: "/partner/categories", group: "partner", auth: "partner", canonical: true },
  { path: "/partner/orders", group: "partner", auth: "partner", canonical: true },
  { path: "/partner/store-design", group: "partner", auth: "partner", canonical: true },
  { path: "/partner/advertisements", group: "partner", auth: "partner", canonical: true },
  { path: "/partner/analytics", group: "partner", auth: "partner", canonical: true },
  { path: "/partner/settings", group: "partner", auth: "partner", canonical: true },
  { path: "/partner/inventory", group: "partner", auth: "partner", canonical: false, redirectTo: "/partner" },
  { path: "/partner/ai-assistant", group: "partner", auth: "partner", canonical: false, redirectTo: "/partner" },
  { path: "/partner/subscription", group: "partner", auth: "partner", canonical: false, redirectTo: "/partner" },

  // Super Admin Ops (AAL2 MFA + RBAC)
  { path: "/admin", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/requests", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/growth", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/partner-success", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/shops", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/orders", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/customers", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/catalogue", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/categories", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/finance", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/payments", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/delivery", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/support", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/complaints", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/offers", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/ads", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/corporate", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/loyalty", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/reviews", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/analytics", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/ai-insights", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/locations", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/system-health", group: "admin", auth: "admin_aal2", canonical: true },
  { path: "/admin/settings", group: "admin", auth: "admin_aal2", canonical: true },

  // Legal & Compliance
  { path: "/privacy", group: "legal", auth: "public", canonical: true },
  { path: "/terms", group: "legal", auth: "public", canonical: true },
  { path: "/partner-terms", group: "legal", auth: "public", canonical: true },
  { path: "/shipping-delivery", group: "legal", auth: "public", canonical: true },
  { path: "/refund-policy", group: "legal", auth: "public", canonical: true },
  { path: "/food-safety", group: "legal", auth: "public", canonical: true },
  { path: "/grievance", group: "legal", auth: "public", canonical: true },
  { path: "/cookies", group: "legal", auth: "public", canonical: true },
];
