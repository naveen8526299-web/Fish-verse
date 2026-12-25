-- =====================================================================
-- FissoFish Safe Two-Step Demo / Test Data Cleanup Script
-- Run in Supabase SQL Editor (or Neon SQL Editor for admin_ops_* tables).
--
-- IMPORTANT:
--   1. Run STEP A (SELECT-only DRY RUN) FIRST and carefully inspect EVERY row.
--   2. STEP B is wrapped in BEGIN; ... ROLLBACK; so nothing is permanently
--      deleted until YOU explicitly replace ROLLBACK; with COMMIT;.
--   3. Real production accounts/shops (including "AR Fish Shop" and your
--      Super Admin account) are EXPLICITLY EXCLUDED.
--   4. Demo auth accounts must ALSO be removed manually in:
--      Supabase Dashboard -> Authentication -> Users
-- =====================================================================

-- =====================================================================
-- STEP A: DRY RUN (SELECT ONLY — ZERO DATA MODIFIED)
-- =====================================================================

-- A1. Suspicious / Demo Shops (excludes AR Fish Shop)
SELECT id, name, phone, area, status, is_demo, created_at
FROM shops
WHERE (
  COALESCE(is_demo, FALSE) = TRUE
  OR LOWER(name) ~ '(demo|test|sample|dummy|fake|temp|example)'
  OR LOWER(COALESCE(address, '')) ~ '(demo|test|sample|dummy|fake)'
  OR phone IN ('1234567890', '9999999999', '9876543210', '0000000000')
)
AND LOWER(name) NOT LIKE '%ar fish%';

-- A2. Suspicious / Demo Products (if shop_products table exists)
SELECT p.id, p.shop_id, p.custom_name_en, p.price_per_kg, p.is_demo, p.created_at
FROM shop_products p
WHERE (
  COALESCE(p.is_demo, FALSE) = TRUE
  OR LOWER(COALESCE(p.custom_name_en, '')) ~ '(demo|test|sample|dummy|fake)'
);

-- A3. Suspicious / Demo Orders
SELECT id, invoice_no, customer_name, customer_phone, total_amount, is_demo, created_at
FROM orders
WHERE (
  COALESCE(is_demo, FALSE) = TRUE
  OR LOWER(COALESCE(customer_name, '')) ~ '(demo|test|sample|dummy|fake|abc)'
  OR customer_phone IN ('1234567890', '9999999999', '9876543210', '0000000000')
);

-- A4. Suspicious Reviews & Complaints
SELECT id, shop_id, reviewer_name, rating, comment, created_at
FROM shop_reviews
WHERE LOWER(COALESCE(reviewer_name, '') || ' ' || COALESCE(comment, '')) ~ '(demo|test|sample|dummy|fake)';

SELECT id, shop_id, customer_name, category, description, status, created_at
FROM shop_complaints
WHERE LOWER(COALESCE(customer_name, '') || ' ' || COALESCE(description, '')) ~ '(demo|test|sample|dummy|fake)';

-- A5. Suspicious Subscription Payments & Messages & Notifications
SELECT id, shop_id, amount, utr_number, status, created_at
FROM subscription_payments
WHERE LOWER(COALESCE(utr_number, '') || ' ' || COALESCE(admin_note, '')) ~ '(demo|test|sample|dummy|fake)';

SELECT id, title, body, category, created_at
FROM admin_messages
WHERE LOWER(COALESCE(title, '') || ' ' || COALESCE(body, '')) ~ '(demo|test|sample|dummy|fake)';

SELECT id, recipient_role, title, body, type, created_at
FROM app_notifications
WHERE LOWER(COALESCE(title, '') || ' ' || COALESCE(body, '')) ~ '(demo|test|sample|dummy|fake)';

-- A6. Suspicious Auth Users (excludes Super Admins & vabnex.innovation@gmail.com)
SELECT u.id, u.email, u.phone, u.created_at
FROM auth.users u
LEFT JOIN user_roles r ON r.user_id = u.id
WHERE (
  LOWER(COALESCE(u.email, '')) ~ '(demo|test|sample|dummy|fake|example\.com|temp)'
  OR COALESCE(u.phone, '') ~ '(1234567890|9999999999|0000000000)'
)
AND COALESCE(r.role::text, '') NOT IN ('super_admin', 'admin')
AND LOWER(COALESCE(u.email, '')) NOT IN ('vabnex.innovation@gmail.com');

-- =====================================================================
-- STEP B: GUARDED DELETE TRANSACTION (REVIEW FIRST — ROLLBACK BY DEFAULT)
-- Change ROLLBACK; -> COMMIT; ONLY after verifying Step A row counts!
-- =====================================================================

BEGIN;

-- Delete demo/test notifications & messages
DELETE FROM app_notifications
WHERE LOWER(COALESCE(title, '') || ' ' || COALESCE(body, '')) ~ '(demo|test|sample|dummy|fake)';

DELETE FROM admin_messages
WHERE LOWER(COALESCE(title, '') || ' ' || COALESCE(body, '')) ~ '(demo|test|sample|dummy|fake)';

-- Delete demo/test reviews, complaints, subscription payments
DELETE FROM shop_reviews
WHERE LOWER(COALESCE(reviewer_name, '') || ' ' || COALESCE(comment, '')) ~ '(demo|test|sample|dummy|fake)';

DELETE FROM shop_complaints
WHERE LOWER(COALESCE(customer_name, '') || ' ' || COALESCE(description, '')) ~ '(demo|test|sample|dummy|fake)';

DELETE FROM subscription_payments
WHERE LOWER(COALESCE(utr_number, '') || ' ' || COALESCE(admin_note, '')) ~ '(demo|test|sample|dummy|fake)';

-- Delete demo/test orders (never touch AR Fish Shop real orders)
DELETE FROM orders
WHERE (
  COALESCE(is_demo, FALSE) = TRUE
  OR LOWER(COALESCE(customer_name, '')) ~ '(demo|test|sample|dummy|fake)'
  OR customer_phone IN ('1234567890', '9999999999', '9876543210', '0000000000')
)
AND shop_id NOT IN (SELECT id FROM shops WHERE LOWER(name) LIKE '%ar fish%' AND COALESCE(is_demo, FALSE) = FALSE);

-- Delete demo/test shops (EXPLICITLY preserves AR Fish Shop & real shops)
DELETE FROM shops
WHERE (
  COALESCE(is_demo, FALSE) = TRUE
  OR LOWER(name) ~ '(demo|test|sample|dummy|fake)'
  OR phone IN ('1234567890', '9999999999', '9876543210', '0000000000')
)
AND LOWER(name) NOT LIKE '%ar fish%';

-- Verify remaining real shops before committing
SELECT id, name, phone, area, status, is_demo FROM shops ORDER BY created_at DESC;

-- Safety latch: change to COMMIT; ONLY after verifying the rows above!
ROLLBACK;

-- =====================================================================
-- NEON POSTGRES (admin_ops_* tables) — Optional Dry Run & Cleanup
-- =====================================================================
-- SELECT id, name, is_demo FROM admin_ops_shops WHERE is_demo = TRUE;
-- SELECT id, invoice_number, is_demo FROM admin_ops_orders WHERE is_demo = TRUE;
-- SELECT id, full_name, is_demo FROM admin_customers WHERE is_demo = TRUE;
-- BEGIN;
--   DELETE FROM admin_ops_orders WHERE is_demo = TRUE;
--   DELETE FROM admin_customers WHERE is_demo = TRUE;
--   DELETE FROM admin_subscriptions WHERE is_demo = TRUE;
--   DELETE FROM admin_refund_requests WHERE is_demo = TRUE;
--   DELETE FROM admin_payouts WHERE is_demo = TRUE;
--   DELETE FROM admin_delivery_zones WHERE is_demo = TRUE;
--   DELETE FROM admin_active_deliveries WHERE is_demo = TRUE;
--   DELETE FROM admin_support_tickets WHERE is_demo = TRUE;
--   DELETE FROM admin_alerts WHERE is_demo = TRUE;
--   DELETE FROM admin_ops_shops WHERE is_demo = TRUE AND LOWER(name) NOT LIKE '%ar fish%';
-- ROLLBACK; -- change to COMMIT; after reviewing counts
