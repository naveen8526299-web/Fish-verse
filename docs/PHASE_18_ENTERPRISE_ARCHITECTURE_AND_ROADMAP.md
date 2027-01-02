# FissoFish 2027 — Phase 18: Enterprise Architecture, Multi-City Scalability & 10-Year Roadmap

## 1. Current System Architecture

```mermaid
flowchart LR
  C["Customer Web & PWA (fissofish.in)"] --> NX["Next.js 16 App Router (Vercel iad1)"]
  P["Partner Portal (/partner)"] --> NX
  A["Super Admin (/admin, AAL2 MFA)"] --> NX
  D["Gated Rider Portal (/delivery - OFF)"] --> NX
  NX --> DB["Neon PostgreSQL (Authoritative + CAS)"]
  NX --> ST["Media Storage (Neon Deduplicated / Supabase Optional)"]
  NX --> PAY["Razorpay API & Webhooks (OFF until live keys)"]
  NX --> MSG["Resend / SMTP / WhatsApp / SMS (Env-gated)"]
  NX --> AI["Deterministic TS/SQL Engine (₹0/mo, zero PII egress)"]
  DB -. "Mirror SQL + RLS" .-> SB["supabase/migrations/"]
```

## 2. Core Data Hierarchy & Relationships

```mermaid
erDiagram
  PLATFORM_LOCATIONS ||--o{ SHOPS : "serves area"
  SHOPS ||--o{ PRODUCTS : "lists"
  SHOPS ||--o{ SHOP_ENABLED_CATEGORIES : "enables"
  MARKETPLACE_CATEGORIES ||--o{ MARKETPLACE_SUBCATEGORIES : "groups"
  SHOPS ||--o{ SHOP_COLLECTIONS : "curates"
  SHOPS ||--o{ SHOP_ADVERTISEMENTS : "promotes"
  SHOP_ADVERTISEMENTS ||--o{ SHOP_AD_EVENTS : "tracks dedup"
  SHOPS ||--o{ ORDERS : "fulfils"
  SHOP_ACQUISITION_LEADS ||--o{ SHOPS : "converts after approval"
```

## 3. Logical Service Boundaries (Monolithic Next.js — No Premature Microservices)
1. **Auth & RBAC:** Customer/Owner HMAC cookies (`src/lib/owner-auth.ts`), Admin AAL2 MFA sessions (`src/lib/admin-auth.ts`, `src/lib/admin-types.ts`).
2. **Catalogue & Storefronts:** `src/lib/categories-db.ts`, `src/lib/marketplace.ts`, `src/lib/storefront-themes.ts`.
3. **Cart & Orders:** Multi-shop grouped cart (`src/lib/cart-storage.ts`), atomic CAS checkout (`mutateMarketplace()` in `src/app/api/marketplace/route.ts`).
4. **Payments & Integrity:** `src/lib/razorpay-server.ts`, webhook idempotency & raw-body HMAC checks.
5. **Promotions & Ads:** Strict `partner_funded` vs `platform_funded` separation (`src/lib/ads-templates.ts`, `src/app/api/ads/*`).
6. **Delivery & Logistics:** Shop-managed + Self-pickup live; `fissofish_delivery_network` gated OFF (`src/app/delivery/page.tsx`, `src/app/admin/delivery/page.tsx`).
7. **Growth & CRM:** `src/lib/growth-db.ts`, `src/app/admin/growth/page.tsx`, `/partner-with-us`.
8. **Intelligence (Levels 1–2):** `src/lib/intelligence-engine.ts` (zero-cost deterministic SQL/TS; Level 3 ML deferred until multi-month volume).

## 4. Multi-City Expansion Hierarchy
`Country (India) → State (Tamil Nadu) → City (platform_locations + TAMIL_NADU_EXPANSION_CITIES) → Area → Shop → Product Catalogue → Delivery Zone`
- Currently **Coimbatore** is `LIVE`.
- **Chennai, Madurai, Tiruppur, Erode, Salem, Trichy, Dindigul, Tirunelveli, Thanjavur** remain `SUPPLY NEEDED` until real verified shops are onboarded and approved.

## 5. Cost Optimization Notes
- Avoid unnecessary microservices, Redis queues, or paid LLM APIs until actual traffic/volume justifies them.
- Current AI engine costs **₹0/month** with zero PII leaving the server.
- Before upgrading Vercel (`Hobby` → `Pro` for >2 crons or team seats) or Neon (`Free`/`Launch` → `Scale` for PITR & connection pooling), confirm active order volume, current bottleneck, migration risk, and rollback path.
- **Load testing notice:** Do NOT run aggressive load tests against production Neon. Run staged concurrency tests against an isolated Neon branch before claiming specific concurrent-user capacity.

## 6. Realistic 10-Year Technology Roadmap (No Fabricated Revenue/User Promises)
- **Stage 1 — Foundation (Current):** Stabilize Coimbatore pilot shops, Resend DNS, Razorpay live keys, and real order fulfilment.
- **Stage 2 — Local Growth:** Onboard fish/chicken/mutton/egg shops via `/admin/growth` CRM & QR storefront kits.
- **Stage 3 — Multi-City TN Expansion:** Activate additional Tamil Nadu cities only after verified supply & support readiness per city.
- **Stage 4 — Delivery & Intelligence:** Enable `/delivery` only with verified riders; add trained ML demand/recommendation models once multi-month clean order history exists.
- **Stage 5 — Enterprise Scale:** Upgrade Neon pooling/PITR, background job queues, dedicated CDN/media storage & multi-region observability as justified by load tests.
- **Stage 6 — National Expansion:** Evaluate additional Indian states with regional tax, payment, and language packs.
- **Stage 7 — International Readiness:** Consider only after legal, food safety, currency, tax, and supply-chain verification.
