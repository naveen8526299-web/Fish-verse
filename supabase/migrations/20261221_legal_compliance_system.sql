-- =====================================================================
-- FissoFish & FissoFish Partner — Legal, DPDP 2023 Privacy, Cookie Consent,
-- Grievance Redressal & Immutable Policy Acceptance System
-- Operated by VABNEX Innovations | Gandhipuram, Coimbatore 641012
-- Idempotent Migration (2026-12-21)
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. LEGAL COMPLIANCE SETTINGS (editable from /admin/settings -> Legal & Compliance)
CREATE TABLE IF NOT EXISTS public.legal_compliance_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  legal_entity_name TEXT NOT NULL DEFAULT 'VABNEX Innovations',
  platform_name TEXT NOT NULL DEFAULT 'FissoFish',
  registered_office_address TEXT NOT NULL DEFAULT 'Gandhipuram, Coimbatore, Tamil Nadu 641012',
  grievance_officer_name TEXT NOT NULL DEFAULT 'Naveen S.V',
  grievance_officer_designation TEXT NOT NULL DEFAULT 'Founder & Grievance Officer',
  grievance_officer_email TEXT NOT NULL DEFAULT 'vabnex.innovation@gmail.com',
  grievance_officer_phone TEXT,
  dpo_email TEXT NOT NULL DEFAULT 'vabnex.innovation@gmail.com',
  platform_fssai_no TEXT,
  platform_gstin TEXT,
  platform_cin TEXT,
  refund_claim_window_hours INT NOT NULL DEFAULT 2,
  refund_bank_days TEXT NOT NULL DEFAULT '5-7 business days',
  governing_city TEXT NOT NULL DEFAULT 'Coimbatore, Tamil Nadu',
  cookie_retention_days INT NOT NULL DEFAULT 180,
  dpb_portal_url TEXT NOT NULL DEFAULT 'https://dpbi.gov.in',
  nch_url TEXT NOT NULL DEFAULT 'https://consumerhelpline.gov.in',
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.legal_compliance_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- 2. LEGAL DOCUMENTS (versioned EN + TA drafts; unique active per doc_key + language)
CREATE TABLE IF NOT EXISTS public.legal_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_key TEXT NOT NULL CHECK (doc_key IN (
    'terms', 'partner_terms', 'privacy', 'cookies',
    'refund_policy', 'shipping_delivery', 'food_safety', 'grievance_charter'
  )),
  version TEXT NOT NULL DEFAULT '1.0.0',
  language TEXT NOT NULL CHECK (language IN ('en', 'ta')),
  title TEXT NOT NULL,
  plain_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
  content_md TEXT NOT NULL,
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  published_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_legal_docs_unique_active
  ON public.legal_documents (doc_key, language)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_legal_docs_lookup
  ON public.legal_documents (doc_key, language, is_active, created_at DESC);

-- 3. IMMUTABLE POLICY ACCEPTANCES (append-only legal proof)
CREATE TABLE IF NOT EXISTS public.policy_acceptances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_session_id TEXT,
  order_id UUID,
  shop_id UUID,
  doc_key TEXT NOT NULL,
  version TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ta')),
  read_scroll_completed BOOLEAN NOT NULL DEFAULT FALSE,
  read_duration_seconds INT NOT NULL DEFAULT 0,
  checkbox_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  age_18_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  ip_address TEXT,
  user_agent TEXT,
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_policy_acceptances_user ON public.policy_acceptances (user_id, doc_key, accepted_at DESC);
CREATE INDEX IF NOT EXISTS idx_policy_acceptances_session ON public.policy_acceptances (guest_session_id, doc_key);
CREATE INDEX IF NOT EXISTS idx_policy_acceptances_created ON public.policy_acceptances (accepted_at DESC);

-- 4. IMMUTABLE USER CONSENT LOGS (DPDP 2023 + Cookie/Permission ledger)
CREATE TABLE IF NOT EXISTS public.user_consent_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  device_id TEXT NOT NULL,
  consent_type TEXT NOT NULL CHECK (consent_type IN (
    'cookie_necessary', 'cookie_functional', 'cookie_analytics', 'cookie_marketing',
    'marketing_whatsapp', 'marketing_sms', 'marketing_email',
    'push_notifications', 'location_gps', 'camera_media'
  )),
  granted BOOLEAN NOT NULL,
  policy_version TEXT NOT NULL DEFAULT '1.0.0',
  source TEXT NOT NULL CHECK (source IN (
    'cookie_banner', 'cookie_settings', 'permissions_page',
    'checkout', 'signup', 'partner_onboarding'
  )),
  notice_language TEXT NOT NULL DEFAULT 'en' CHECK (notice_language IN ('en', 'ta')),
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_consent_logs_user ON public.user_consent_logs (user_id, consent_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_consent_logs_device ON public.user_consent_logs (device_id, consent_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_consent_logs_created ON public.user_consent_logs (created_at DESC);

-- Fast latest effective consent view per user/device + consent_type
CREATE OR REPLACE VIEW public.user_current_consents AS
SELECT DISTINCT ON (COALESCE(user_id::text, device_id), consent_type)
  COALESCE(user_id::text, device_id) AS principal_key,
  user_id,
  device_id,
  consent_type,
  granted,
  policy_version,
  source,
  notice_language,
  created_at AS updated_at
FROM public.user_consent_logs
ORDER BY COALESCE(user_id::text, device_id), consent_type, created_at DESC;

-- 5. DPDP DATA PRINCIPAL RIGHTS QUEUE
CREATE TABLE IF NOT EXISTS public.data_principal_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_no TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_type TEXT NOT NULL CHECK (request_type IN (
    'access_export', 'correction', 'erasure', 'consent_withdrawal', 'nominee_update'
  )),
  details TEXT,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'in_review', 'completed', 'rejected')),
  response_note TEXT,
  sla_due_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dpr_user ON public.data_principal_requests (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dpr_status ON public.data_principal_requests (status, sla_due_at);

-- 6. GRIEVANCE TICKETS (Consumer Protection E-Commerce Rules: 48h ACK, 30d Resolve)
CREATE TABLE IF NOT EXISTS public.grievance_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_no TEXT UNIQUE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT,
  customer_phone TEXT,
  order_id UUID,
  shop_id UUID,
  category TEXT NOT NULL CHECK (category IN (
    'order_issue', 'quality_food_safety', 'weight_mismatch',
    'refund_payment', 'privacy_data', 'abuse_review', 'seller_dispute', 'other'
  )),
  description TEXT NOT NULL,
  evidence_path TEXT,
  recorded_copy_sent_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'in_progress', 'resolved', 'closed')),
  ack_due_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '48 hours'),
  resolve_due_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  acknowledged_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  resolution_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_grievance_user ON public.grievance_tickets (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_grievance_status ON public.grievance_tickets (status, ack_due_at, resolve_due_at);
CREATE INDEX IF NOT EXISTS idx_grievance_ticket_no ON public.grievance_tickets (ticket_no);

-- 7. APPEND-ONLY IMMUTABILITY TRIGGERS (NO UPDATE OR DELETE)
CREATE OR REPLACE FUNCTION public.prevent_legal_log_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Table % is strictly append-only; UPDATE and DELETE are prohibited for legal compliance.', TG_TABLE_NAME;
END;
$$;

DROP TRIGGER IF EXISTS trg_immutable_policy_acceptances ON public.policy_acceptances;
CREATE TRIGGER trg_immutable_policy_acceptances
  BEFORE UPDATE OR DELETE ON public.policy_acceptances
  FOR EACH ROW EXECUTE FUNCTION public.prevent_legal_log_mutation();

DROP TRIGGER IF EXISTS trg_immutable_user_consent_logs ON public.user_consent_logs;
CREATE TRIGGER trg_immutable_user_consent_logs
  BEFORE UPDATE OR DELETE ON public.user_consent_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_legal_log_mutation();

-- 8. ENABLE RLS ON EVERY TABLE
ALTER TABLE public.legal_compliance_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.policy_acceptances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_consent_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_principal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grievance_tickets ENABLE ROW LEVEL SECURITY;

-- Public reads ONLY active legal docs & public compliance identity settings
DROP POLICY IF EXISTS legal_settings_public_read ON public.legal_compliance_settings;
CREATE POLICY legal_settings_public_read ON public.legal_compliance_settings
  FOR SELECT TO anon, authenticated
  USING (id = 'default');

DROP POLICY IF EXISTS legal_docs_public_read ON public.legal_documents;
CREATE POLICY legal_docs_public_read ON public.legal_documents
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);

-- Authenticated users can read/insert ONLY their own acceptance records
DROP POLICY IF EXISTS policy_acceptances_own_read ON public.policy_acceptances;
CREATE POLICY policy_acceptances_own_read ON public.policy_acceptances
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      to_regproc('public.has_admin_permission') IS NOT NULL
      AND (auth.jwt() ->> 'aal') = 'aal2'
      AND public.has_admin_permission(auth.uid(), 'settings', 'view')
    )
  );

DROP POLICY IF EXISTS policy_acceptances_own_insert ON public.policy_acceptances;
CREATE POLICY policy_acceptances_own_insert ON public.policy_acceptances
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND checkbox_confirmed = TRUE);

-- Authenticated users can read/insert ONLY their own consent logs
DROP POLICY IF EXISTS user_consent_logs_own_read ON public.user_consent_logs;
CREATE POLICY user_consent_logs_own_read ON public.user_consent_logs
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      to_regproc('public.has_admin_permission') IS NOT NULL
      AND (auth.jwt() ->> 'aal') = 'aal2'
      AND public.has_admin_permission(auth.uid(), 'settings', 'view')
    )
  );

DROP POLICY IF EXISTS user_consent_logs_own_insert ON public.user_consent_logs;
CREATE POLICY user_consent_logs_own_insert ON public.user_consent_logs
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Data Principal Requests: strictly own rows (or AAL2 admin)
DROP POLICY IF EXISTS dpr_own_read ON public.data_principal_requests;
CREATE POLICY dpr_own_read ON public.data_principal_requests
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      to_regproc('public.has_admin_permission') IS NOT NULL
      AND (auth.jwt() ->> 'aal') = 'aal2'
      AND public.has_admin_permission(auth.uid(), 'customers', 'view')
    )
  );

DROP POLICY IF EXISTS dpr_own_insert ON public.data_principal_requests;
CREATE POLICY dpr_own_insert ON public.data_principal_requests
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Grievance Tickets: strictly own rows (guest submissions go via Edge Function service role)
DROP POLICY IF EXISTS grievance_own_read ON public.grievance_tickets;
CREATE POLICY grievance_own_read ON public.grievance_tickets
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      to_regproc('public.has_admin_permission') IS NOT NULL
      AND (auth.jwt() ->> 'aal') = 'aal2'
      AND public.has_admin_permission(auth.uid(), 'support', 'view')
    )
  );

-- 9. SEED v1.0.0 ACTIVE ENGLISH & TAMIL DOCUMENTS (idempotent)
INSERT INTO public.legal_documents (doc_key, version, language, title, plain_summary, content_md, is_active)
VALUES
  ('terms', '1.0.0', 'en', 'Customer Terms & Conditions',
   '["FissoFish is a marketplace connecting you with independent local fish shops.","Whole fish is billed on Gross Weight; Cleaned Net Yield varies naturally (60%–78%).","Your name, phone & address are shared with your chosen shop via WhatsApp only to fulfill that order.","Report spoiled, wrong, or short-weight fish within 2 hours of delivery with a photo.","You can withdraw optional marketing consent or delete your account anytime from /permissions."]'::jsonb,
   'Operated by VABNEX Innovations (Gandhipuram, Coimbatore, Tamil Nadu 641012). Full live copy rendered by FissoFish Legal CMS.', TRUE),
  ('terms', '1.0.0', 'ta', 'வாடிக்கையாளர் விதிமுறைகள் மற்றும் நிபந்தனைகள்',
   '["FissoFish என்பது உள்ளூர் மீன் கடைகளையும் வாடிக்கையாளர்களையும் இணைக்கும் சந்தை தளமாகும்.","முழு மீன் மொத்த எடையில் (Gross Weight) கணக்கிடப்படும்; சுத்தம் செய்த பின் நிகர எடை 60%–78% ஆக இருக்கும்.","ஆர்டரை நிறைவேற்ற மட்டுமே உங்கள் பெயர், எண் மற்றும் முகவரி தேர்ந்தெடுக்கப்பட்ட கடைக்கு WhatsApp மூலம் பகிரப்படும்.","கெட்ட, தவறான அல்லது குறைவான எடை மீன் வந்தால் 2 மணி நேரத்திற்குள் புகைப்படத்துடன் புகாரளிக்கவும்.","எந்த நேரத்திலும் /permissions பக்கத்தில் அனுமதிகளை ரத்து செய்யலாம்."]'::jsonb,
   'VABNEX Innovations (காந்திபுரம், கோயம்புத்தூர் 641012) மூலம் இயக்கப்படுகிறது.', TRUE),
  ('partner_terms', '1.0.0', 'en', 'Partner (Shop Owner) Agreement',
   '["Only real operating fish shops with accurate KYC and FSSAI compliance are permitted.","Honest daily pricing, Gross-to-Net yield disclosure, and Open/Closed toggle accuracy are mandatory.","Leak-proof 3-tick packing gate & cold-chain ice packing are required before dispatch.","Customer phone numbers are strictly confidential — never spam, store improperly, or resell.","Spotted violations, unfulfilled refunds, or fake proof screenshots may suspend the shop."]'::jsonb,
   'FissoFish Partner Agreement operated by VABNEX Innovations.', TRUE),
  ('partner_terms', '1.0.0', 'ta', 'கடை உரிமையாளர் (Partner) ஒப்பந்தம்',
   '["உண்மையான செயல்படும் மீன் கடைகள் மட்டுமே அனுமதிக்கப்படும்.","தினசரி விலை, மொத்த-நிகர எடை மற்றும் Open/Closed நிலை துல்லியமாக இருக்க வேண்டும்.","3-டிக் கசிவில்லா பேக்கிங் மற்றும் ஐஸ் குளிரூட்டல் அவசியம்.","வாடிக்கையாளர் தொலைபேசி எண்களை விளம்பரத்திற்கோ விற்பனைக்கோ பயன்படுத்தக் கூடாது.","விதிமீறல் இருந்தால் கடை இடைநீக்கம் செய்யப்படும்."]'::jsonb,
   'VABNEX Innovations மூலம் இயக்கப்படும் FissoFish Partner ஒப்பந்தம்.', TRUE),
  ('privacy', '1.0.0', 'en', 'Privacy Policy (DPDP Act 2023 Ready)',
   '["We collect only the contact, address, and order data needed to deliver fresh fish.","FissoFish does NOT sell personal data to third parties or ad brokers.","KYC documents, payment screenshots & parcel photos are stored in private buckets via signed URLs.","All marketing toggles (WhatsApp/SMS/Email) are OFF by default and easy to withdraw.","Access, correct, export, or erase your data anytime via /permissions or /grievance."]'::jsonb,
   'DPDP Act 2023 & DPDP Rules 2025 ready privacy notice for FissoFish.', TRUE),
  ('privacy', '1.0.0', 'ta', 'தனியுரிமைக் கொள்கை (DPDP சட்டம் 2023)',
   '["புதிய மீன் விநியோகத்திற்குத் தேவையான அடிப்படை தகவல்கள் மட்டுமே சேகரிக்கப்படுகின்றன.","உங்கள் தனிப்பட்ட தகவல்கள் யாருக்கும் விற்கப்படாது.","கட்டண ரசீதுகள் மற்றும் ஆவணங்கள் தனிப்பட்ட பாதுகாப்பான சேமிப்பகத்தில் வைக்கப்படுகின்றன.","விளம்பர செய்தி அனுமதிகள் (WhatsApp/SMS/Email) இயல்பாகவே நிறுத்தப்பட்டிருக்கும்.","எப்போது வேண்டுமானாலும் உங்கள் தரவைப் பதிவிறக்கவோ நீக்கவோ கோரலாம்."]'::jsonb,
   'DPDP சட்டம் 2023-க்கு ஏற்ப தயாரிக்கப்பட்ட தனியுரிமை அறிவிப்பு.', TRUE),
  ('cookies', '1.0.0', 'en', 'Cookie & Local Storage Policy',
   '["Strictly necessary cookies keep your basket, login session & location working.","Functional, Analytics, and Marketing categories are ALL OFF by default.","Accept All, Reject Non-Essential & Manage Preferences are presented equally.","Optional scripts never run unless you explicitly opt in.","Use Cookie Settings in the footer anytime to withdraw consent instantly."]'::jsonb,
   'Live cookie and localStorage inventory for FissoFish.', TRUE),
  ('cookies', '1.0.0', 'ta', 'குக்கீ மற்றும் சேமிப்பகக் கொள்கை',
   '["அத்தியாவசிய குக்கீகள் மட்டுமே கூடை, உள்நுழைவு மற்றும் இருப்பிடத்திற்குப் பயன்படுத்தப்படுகின்றன.","செயல்பாடு, பகுப்பாய்வு மற்றும் விளம்பர குக்கீகள் இயல்பாகவே நிறுத்தப்பட்டுள்ளன.","அனைத்தையும் ஏற்றுக்கொள், தேவையற்றதை நிராகரி பட்டன்கள் சம முக்கியத்துவம் கொண்டவை.","நீங்கள் அனுமதித்த பிறகே கூடுதல் ஸ்கிரிப்ட்கள் இயங்கும்.","எப்போது வேண்டுமானாலும் Cookie Settings மூலம் மாற்றலாம்."]'::jsonb,
   'FissoFish குக்கீ மற்றும் உள்ளூர் சேமிப்பகப் பட்டியல்.', TRUE),
  ('refund_policy', '1.0.0', 'en', 'Refund, Return & Cancellation Policy',
   '["Cancel free before the shop starts cleaning & cutting your fish.","Perishable fish cannot be returned once cut unless quality or accuracy is compromised.","Report spoiled, stale, wrong, or short-weight fish with photo proof within 2 hours of delivery.","Approved refunds return in 5–7 business days to the original payment method.","Unresolved disputes escalate cleanly via /grievance (48h ACK / 30d resolution)."]'::jsonb,
   'Perishable seafood cancellation and refund terms.', TRUE),
  ('refund_policy', '1.0.0', 'ta', 'பணத்தைத் திரும்பப்பெறுதல் மற்றும் ரத்து கொள்கை',
   '["கடை மீனை வெட்டும் முன்பு ஆர்டரை இலவசமாக ரத்து செய்யலாம்.","வெட்டிய பிறகு தரம் குறைந்திருந்தால் மட்டுமே மாற்றம் அல்லது பணத்தைத் திரும்பப் பெற முடியும்.","விநியோகத்திற்குப் பிறகு 2 மணி நேரத்திற்குள் புகைப்படத்துடன் புகாரளிக்கவும்.","அங்கீகரிக்கப்பட்ட பணம் 5–7 வணிக நாட்களில் திரும்ப அனுப்பப்படும்.","மேல்முறையீட்டிற்கு /grievance பக்கத்தைப் பயன்படுத்தலாம்."]'::jsonb,
   'புதிய மீன் ஆர்டர் ரத்து மற்றும் பணத்தைத் திரும்பப்பெறுதல் விதிகள்.', TRUE),
  ('shipping_delivery', '1.0.0', 'en', 'Delivery, Hygiene & Weight Variance Policy',
   '["Default service hub: Gandhipuram, Coimbatore 641012 with transparent per-km fees.","Chilled 0–4°C ice-gel packing and leak-proof 3-tick sealing gate before dispatch.","Estimated ETAs depend on cutting queue, distance, traffic, and harbor arrivals.","4-digit handover OTP or sealed parcel photo confirms delivery.","Deliveries may be handled by the shop''s own rider or Rapido/Porter bike partners."]'::jsonb,
   'Delivery fee slab, hygiene, and ETA disclosures.', TRUE),
  ('shipping_delivery', '1.0.0', 'ta', 'விநியோகம், சுகாதாரம் மற்றும் எடை கொள்கை',
   '["மையப் பகுதி: காந்திபுரம், கோயம்புத்தூர் 641012 — வெளிப்படையான கி.மீ கட்டணம்.","விநியோகத்திற்கு முன் ஐஸ்-ஜெல் மற்றும் கசிவில்லா 3-டிக் பேக்கிங் கட்டாயம்.","விநியோக நேரம் போக்குவரத்து மற்றும் வானிலையைப் பொறுத்து மாறுபடும்.","4-இலக்க OTP அல்லது சீல் செய்யப்பட்ட பார்சல் புகைப்படம் விநியோகச் சான்றாகும்.","கடையின் சொந்த ஊழியர் அல்லது Rapido/Porter மூலம் விநியோகம் நடைபெறும்."]'::jsonb,
   'விநியோகக் கட்டணம் மற்றும் குளிரூட்டல் சுகாதார விதிகள்.', TRUE),
  ('food_safety', '1.0.0', 'en', 'Food Safety, Seller Disclosures & Ranking',
   '["Every active non-demo shop displays business name, address, contact & FSSAI status.","Fresh fish should be cooked promptly or kept chilled at 0–4°C upon receipt.","Search ranking prioritizes: Open status, Distance, Availability, Rating & ETA.","Any future Sponsored/Promoted listings will carry a prominent Sponsored badge.","Check each seller''s exact disclosures right before checkout."]'::jsonb,
   'Seller disclosures and transparent ranking rules.', TRUE),
  ('food_safety', '1.0.0', 'ta', 'உணவு பாதுகாப்பு, கடை விவரம் மற்றும் தரவரிசை',
   '["அனைத்து செயல்படும் கடைகளின் பெயர், முகவரி, எண் மற்றும் FSSAI நிலை காட்டப்படும்.","புதிய மீனை 0–4°C குளிர்ச்சியில் வைக்கவும் அல்லது உடனடியாக சமைக்கவும்.","தரவரிசை: திறந்த நிலை, தூரம், கிடைக்கும் தன்மை, மதிப்பீடு மற்றும் நேரம் அடிப்படையில்.","விளம்பரப் பட்டியல்கள் Sponsored என்று தெளிவாகக் குறிக்கப்படும்.","பணம் செலுத்தும் முன்பு கடையின் விவரங்களைச் சரிபார்க்கலாம்."]'::jsonb,
   'கடை வெளிப்படைத்தன்மை மற்றும் தரவரிசை விதிகள்.', TRUE),
  ('grievance_charter', '1.0.0', 'en', 'Grievance Redressal Charter',
   '["Operated by VABNEX Innovations; Grievance Officer: Naveen S.V (vabnex.innovation@gmail.com).","Every grievance receives a unique ticket ID (GRV-YYYY-XXXX) & printable recorded copy.","Target acknowledgement within 48 hours of complaint submission.","Target final resolution within 30 days as per Consumer Protection E-Commerce Rules.","Escalation links: National Consumer Helpline (consumerhelpline.gov.in) & DPB (dpbi.gov.in)."]'::jsonb,
   'Grievance officer contact and statutory SLA charter.', TRUE),
  ('grievance_charter', '1.0.0', 'ta', 'புகார் தீர்வு சாசனம்',
   '["VABNEX Innovations — புகார் அதிகாரி: Naveen S.V (vabnex.innovation@gmail.com).","ஒவ்வொரு புகாருக்கும் தனித்துவமான டிக்கெட் எண் (GRV-YYYY-XXXX) வழங்கப்படும்.","48 மணி நேரத்திற்குள் புகார் ஒப்புதல் அளிக்கப்படும்.","30 நாட்களுக்குள் இறுதி தீர்வு வழங்க இலக்கு.","மேல்முறையீடு: consumerhelpline.gov.in மற்றும் dpbi.gov.in."]'::jsonb,
   'புகார் அதிகாரி மற்றும் சட்டபூர்வ SLA விவரங்கள்.', TRUE)
ON CONFLICT DO NOTHING;
