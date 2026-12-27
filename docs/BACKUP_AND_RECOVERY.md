# FissoFish — Backup, Retention & Disaster Recovery Runbook

## 1. Environment Separation
- **Production:** Vercel `main` branch (`https://fissofish.in`), Neon Postgres production branch, Supabase project `ceovschuomzeadexnbka`.
- **Staging / Preview:** Vercel PR preview deployments should point to a separate Neon branch / staging Supabase project before schema-changing migrations.
- **Local Dev:** Uses `.env.local` (git-ignored) and never commits secrets.

## 2. Database Backup & Point-in-Time Recovery (PITR)
- **Neon Postgres:** Enable automated **Point-in-Time Restore (PITR)** / scheduled snapshots in Neon Console (`Settings → Restore / Branches`). Recommended minimum retention: **7–30 days** depending on plan.
- **Pre-Migration Safety:** Before running any `ALTER` or data cleanup SQL (especially `20261225_cleanup_demo_data_safe.sql`), create a named Neon branch snapshot (e.g., `backup-YYYYMMDD-pre-migration`) and run `SELECT` dry-run queries first.
- **Supabase Postgres:** Enable daily automated backups in Supabase Console (`Database → Backups`). Keep `supabase/migrations/` strictly idempotent (`IF NOT EXISTS`, `ON CONFLICT DO NOTHING`) and never run unreviewed `DROP TABLE` / `TRUNCATE` in production.

## 3. Manual Export Check (Quarterly / Pre-Release)
```bash
# Export schema + data safely (never commit SQL dumps to Git!)
pg_dump "$DATABASE_URL" --format=custom --no-owner -f "fissofish_backup_$(date +%Y%m%d).dump"
```

## 4. Storage Backup
- Product images, shop assets, and proof uploads stored in Neon (`fv_media_assets`) are automatically included in Neon Postgres backups/PITR.
- If using Supabase Storage buckets (`shop-assets`, `payment-proofs`, `parcel-proofs`, `quality-claims`), mirror critical private buckets monthly via Supabase Dashboard / S3-compatible sync and keep identity/verification documents in private buckets only.

## 5. Rollback & Recovery Procedure
1. **Bad Deployment:** Roll back immediately via Vercel Deployments → previous `READY` deployment → **Promote to Production** (< 30 seconds).
2. **Bad Data / Accidental Deletion:** Create a Neon recovery branch from the timestamp immediately before the incident, verify recovered row counts (`shops`, `products`, `orders`, `admin_audit_logs`), then restore affected rows transactionally.
3. **Secret Leak / Compromised Key:** Rotate the secret immediately in Vercel + Supabase + provider dashboard (Resend / Razorpay / SMS), revoke active sessions by rotating `OWNER_SESSION_SECRET` / `CUSTOMER_SESSION_SECRET` / `ADMIN_SESSION_SECRET`, and review `admin_audit_logs` & `api_rate_limits`.

## 6. Incident Contact & CERT-In Awareness
- Escalation Helpline: `+91 93632 28912`
- Retain structured `admin_audit_logs` (append-only, immutable trigger) and Vercel runtime logs according to applicable Indian cybersecurity/CERT-In log-retention guidance reviewed by legal counsel.
