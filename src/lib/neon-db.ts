import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";
import type {
  CustomerSavedAddress,
  MarketplaceOrder,
  MarketplaceState,
} from "./marketplace-types";

let schemaInitialized = false;
let schemaPromise: Promise<void> | null = null;

function getDatabaseUrl(): string | null {
  const url = (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    ""
  ).trim();
  return url || null;
}

export function isNeonConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

export function getSql() {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error("DATABASE_URL is not configured.");
  }
  return neon(url);
}

export async function ensureNeonSchema(): Promise<void> {
  if (schemaInitialized) return;
  if (schemaPromise) return schemaPromise;

  schemaPromise = (async () => {
    const sql = getSql();
    await sql`
      CREATE TABLE IF NOT EXISTS fv_marketplace_state (
        id TEXT PRIMARY KEY,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        version BIGINT NOT NULL DEFAULT 1,
        state JSONB NOT NULL
      )
    `;
    await sql`
      ALTER TABLE fv_marketplace_state
      ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 1
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS fv_customers (
        phone_10 TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        email TEXT,
        email_verified BOOLEAN NOT NULL DEFAULT FALSE,
        phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
        last_address TEXT,
        last_lat DOUBLE PRECISION,
        last_lng DOUBLE PRECISION,
        total_orders INT NOT NULL DEFAULT 0,
        last_order_at TIMESTAMPTZ,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`ALTER TABLE fv_customers ADD COLUMN IF NOT EXISTS email TEXT`;
    await sql`ALTER TABLE fv_customers ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE`;
    await sql`ALTER TABLE fv_customers ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT FALSE`;
    await sql`ALTER TABLE fv_customers ADD COLUMN IF NOT EXISTS password_hash TEXT`;
    await sql`ALTER TABLE fv_customers ADD COLUMN IF NOT EXISTS marketing_consent BOOLEAN NOT NULL DEFAULT FALSE`;
    await sql`ALTER TABLE fv_customers ADD COLUMN IF NOT EXISTS consent_timestamp TIMESTAMPTZ`;
    await sql`ALTER TABLE fv_customers ADD COLUMN IF NOT EXISTS consent_source TEXT`;
    await sql`ALTER TABLE fv_customers ADD COLUMN IF NOT EXISTS email_unsubscribed BOOLEAN NOT NULL DEFAULT FALSE`;
    await sql`CREATE INDEX IF NOT EXISTS idx_fv_customers_email ON fv_customers (email)`;
    await sql`
      CREATE TABLE IF NOT EXISTS fv_offer_email_logs (
        id TEXT PRIMARY KEY,
        campaign_key TEXT NOT NULL,
        recipient_email TEXT NOT NULL,
        status TEXT NOT NULL,
        sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (campaign_key, recipient_email)
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS fv_otp_verifications (
        id TEXT PRIMARY KEY,
        channel TEXT NOT NULL,
        destination TEXT NOT NULL,
        purpose TEXT NOT NULL,
        code_hash TEXT NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        attempts INT NOT NULL DEFAULT 0,
        verified_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_fv_otp_lookup
      ON fv_otp_verifications (destination, purpose, created_at DESC)
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS fv_customer_addresses (
        id TEXT PRIMARY KEY,
        phone_10 TEXT NOT NULL,
        label TEXT,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_fv_addresses_phone ON fv_customer_addresses (phone_10)
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS fv_orders_index (
        id TEXT PRIMARY KEY,
        invoice_number TEXT NOT NULL,
        shop_id TEXT NOT NULL,
        customer_phone_10 TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        grand_total DOUBLE PRECISION NOT NULL,
        payment_method TEXT NOT NULL,
        payment_status TEXT NOT NULL,
        order_status TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        payload JSONB NOT NULL
      )
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_fv_orders_phone ON fv_orders_index (customer_phone_10)
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_fv_orders_invoice ON fv_orders_index (invoice_number)
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_fv_orders_shop ON fv_orders_index (shop_id, created_at DESC)
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS fv_media_assets (
        filename TEXT PRIMARY KEY,
        bucket TEXT NOT NULL,
        content_type TEXT NOT NULL,
        data_base64 TEXT NOT NULL,
        size_bytes INT NOT NULL,
        sha256 TEXT,
        owner_id TEXT,
        shop_id TEXT,
        order_id TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      ALTER TABLE fv_media_assets
      ADD COLUMN IF NOT EXISTS sha256 TEXT
    `;
    await sql`
      ALTER TABLE fv_media_assets
      ADD COLUMN IF NOT EXISTS owner_id TEXT
    `;
    await sql`
      ALTER TABLE fv_media_assets
      ADD COLUMN IF NOT EXISTS shop_id TEXT
    `;
    await sql`
      ALTER TABLE fv_media_assets
      ADD COLUMN IF NOT EXISTS order_id TEXT
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_fv_media_sha256 ON fv_media_assets (sha256)
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS fv_messages (
        id TEXT PRIMARY KEY,
        shop_id TEXT,
        channel TEXT NOT NULL,
        direction TEXT NOT NULL DEFAULT 'outbound',
        recipient_phone_10 TEXT,
        recipient_email TEXT,
        recipient_name TEXT,
        body TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'sent',
        provider TEXT,
        external_id TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_fv_messages_shop ON fv_messages (shop_id, created_at DESC)
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_fv_messages_phone ON fv_messages (recipient_phone_10, created_at DESC)
    `;
    schemaInitialized = true;
  })().catch((err) => {
    schemaPromise = null;
    throw err;
  });

  return schemaPromise;
}

export async function readNeonMarketplaceState(): Promise<MarketplaceState | null> {
  if (!isNeonConfigured()) return null;
  await ensureNeonSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT state FROM fv_marketplace_state WHERE id = 'primary' LIMIT 1
  `;
  if (!rows || rows.length === 0) return null;
  return (rows[0] as { state: MarketplaceState }).state;
}

export async function writeNeonMarketplaceState(state: MarketplaceState): Promise<void> {
  if (!isNeonConfigured()) return;
  await ensureNeonSchema();
  const sql = getSql();
  const payload = JSON.stringify(state);
  await sql`
    INSERT INTO fv_marketplace_state (id, updated_at, version, state)
    VALUES ('primary', ${state.updatedAt}::timestamptz, 1, ${payload}::jsonb)
    ON CONFLICT (id) DO UPDATE SET
      updated_at = EXCLUDED.updated_at,
      version = fv_marketplace_state.version + 1,
      state = EXCLUDED.state
  `;
}

/**
 * Optimistic Compare-And-Swap (CAS) updater over stateless Neon HTTP:
 * Concurrent staff / customer writes retry cleanly on version mismatch
 * so parallel price updates, stock toggles, and orders never overwrite each other.
 */
export async function mutateNeonMarketplaceState(
  seedFallback: MarketplaceState,
  mutator: (current: MarketplaceState) => Promise<MarketplaceState> | MarketplaceState
): Promise<MarketplaceState> {
  await ensureNeonSchema();
  const sql = getSql();
  const MAX_ATTEMPTS = 14;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const rows = await sql`
      SELECT version, state FROM fv_marketplace_state WHERE id = 'primary' LIMIT 1
    `;
    if (!rows || rows.length === 0) {
      const seed = { ...seedFallback, updatedAt: new Date().toISOString() };
      await sql`
        INSERT INTO fv_marketplace_state (id, updated_at, version, state)
        VALUES ('primary', ${seed.updatedAt}::timestamptz, 1, ${JSON.stringify(seed)}::jsonb)
        ON CONFLICT (id) DO NOTHING
      `;
      continue;
    }

    const row = rows[0] as { version: string | number; state: MarketplaceState };
    const expectedVersion = Number(row.version) || 1;
    const nextState = await mutator(row.state);
    const stamped: MarketplaceState = {
      ...nextState,
      updatedAt: new Date().toISOString(),
    };
    const payload = JSON.stringify(stamped);

    const updatedRows = await sql`
      UPDATE fv_marketplace_state
      SET updated_at = ${stamped.updatedAt}::timestamptz,
          version = version + 1,
          state = ${payload}::jsonb
      WHERE id = 'primary' AND version = ${expectedVersion}
      RETURNING version
    `;

    if (updatedRows && updatedRows.length > 0) {
      return stamped;
    }

    // Backoff with jitter before retrying CAS on concurrent edit collision
    const delayMs = Math.min(180, 12 + attempt * 10 + Math.floor(Math.random() * 18));
    await new Promise((r) => setTimeout(r, delayMs));
  }

  throw new Error("High concurrent write contention — please retry saving.");
}

export async function syncNeonAddress(addr: CustomerSavedAddress): Promise<void> {
  if (!isNeonConfigured()) return;
  await ensureNeonSchema();
  const sql = getSql();
  const digits = addr.customerPhone.replace(/\D/g, "").slice(-10);
  await sql`
    INSERT INTO fv_customer_addresses (id, phone_10, label, payload, updated_at)
    VALUES (${addr.id}, ${digits || "guest"}, ${addr.label}, ${JSON.stringify(addr)}::jsonb, NOW())
    ON CONFLICT (id) DO UPDATE SET
      phone_10 = EXCLUDED.phone_10,
      label = EXCLUDED.label,
      payload = EXCLUDED.payload,
      updated_at = NOW()
  `;
}

export async function deleteNeonAddress(addressId: string): Promise<void> {
  if (!isNeonConfigured()) return;
  await ensureNeonSchema();
  const sql = getSql();
  await sql`DELETE FROM fv_customer_addresses WHERE id = ${addressId}`;
}

export async function queryNeonShopOrders(
  shopId: string,
  limit = 200
): Promise<MarketplaceOrder[]> {
  if (!isNeonConfigured()) return [];
  await ensureNeonSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT payload FROM fv_orders_index
    WHERE shop_id = ${shopId}
    ORDER BY created_at DESC
    LIMIT ${Math.max(1, Math.min(500, limit))}
  `;
  return (rows || []).map((r) => (r as { payload: MarketplaceOrder }).payload);
}

export async function findNeonOrderByInvoice(
  invoiceNumber: string
): Promise<MarketplaceOrder | null> {
  if (!isNeonConfigured()) return null;
  await ensureNeonSchema();
  const sql = getSql();
  const clean = invoiceNumber.trim().toUpperCase();
  const rows = await sql`
    SELECT payload FROM fv_orders_index WHERE invoice_number = ${clean} LIMIT 1
  `;
  if (!rows || rows.length === 0) return null;
  return (rows[0] as { payload: MarketplaceOrder }).payload;
}

export async function syncNeonOrderAndCustomer(order: MarketplaceOrder): Promise<void> {
  if (!isNeonConfigured()) return;
  await ensureNeonSchema();
  const sql = getSql();
  const digits = order.customerPhone.replace(/\D/g, "").slice(-10);
  if (digits.length === 10) {
    await sql`
      INSERT INTO fv_customers (
        phone_10, full_name, last_address, last_lat, last_lng, total_orders, last_order_at, updated_at
      )
      VALUES (
        ${digits},
        ${order.customerName},
        ${order.deliveryAddress},
        ${order.customerLat ?? null},
        ${order.customerLng ?? null},
        1,
        ${order.createdAt}::timestamptz,
        NOW()
      )
      ON CONFLICT (phone_10) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        last_address = EXCLUDED.last_address,
        last_lat = COALESCE(EXCLUDED.last_lat, fv_customers.last_lat),
        last_lng = COALESCE(EXCLUDED.last_lng, fv_customers.last_lng),
        total_orders = fv_customers.total_orders + 1,
        last_order_at = EXCLUDED.last_order_at,
        updated_at = NOW()
    `;
  }

  const orderJson = JSON.stringify(order);
  await sql`
    INSERT INTO fv_orders_index (
      id, invoice_number, shop_id, customer_phone_10, customer_name,
      grand_total, payment_method, payment_status, order_status, created_at, payload
    )
    VALUES (
      ${order.id},
      ${order.invoiceNumber.toUpperCase()},
      ${order.shopId},
      ${digits},
      ${order.customerName},
      ${order.grandTotal},
      ${order.paymentMethod},
      ${order.paymentStatus},
      ${order.orderStatus},
      ${order.createdAt}::timestamptz,
      ${orderJson}::jsonb
    )
    ON CONFLICT (id) DO UPDATE SET
      payment_status = EXCLUDED.payment_status,
      order_status = EXCLUDED.order_status,
      payload = EXCLUDED.payload
  `;
}

export async function saveNeonMediaAsset(params: {
  filename: string;
  bucket: string;
  contentType: string;
  buffer: Buffer;
  sha256?: string;
  ownerId?: string | null;
  shopId?: string | null;
  orderId?: string | null;
}): Promise<{ filename: string; deduplicated: boolean }> {
  if (!isNeonConfigured()) return { filename: params.filename, deduplicated: false };
  await ensureNeonSchema();
  const sql = getSql();
  const isPrivateBucket =
    params.bucket === "payment-proofs" ||
    params.bucket === "quality-claims" ||
    params.bucket === "parcel-proofs";
  if (params.sha256 && !isPrivateBucket) {
    const existing = await sql`
      SELECT filename FROM fv_media_assets
      WHERE sha256 = ${params.sha256} AND bucket = ${params.bucket}
        AND (shop_id IS NOT DISTINCT FROM ${params.shopId ?? null})
      LIMIT 1
    `;
    if (existing && existing.length > 0) {
      const reused = (existing[0] as { filename: string }).filename;
      return { filename: reused, deduplicated: true };
    }
  }
  const b64 = params.buffer.toString("base64");
  await sql`
    INSERT INTO fv_media_assets (filename, bucket, content_type, data_base64, size_bytes, sha256, owner_id, shop_id, order_id)
    VALUES (
      ${params.filename},
      ${params.bucket},
      ${params.contentType},
      ${b64},
      ${params.buffer.byteLength},
      ${params.sha256 ?? null},
      ${params.ownerId ?? null},
      ${params.shopId ?? null},
      ${params.orderId ?? null}
    )
    ON CONFLICT (filename) DO UPDATE SET
      bucket = EXCLUDED.bucket,
      content_type = EXCLUDED.content_type,
      data_base64 = EXCLUDED.data_base64,
      size_bytes = EXCLUDED.size_bytes,
      sha256 = COALESCE(EXCLUDED.sha256, fv_media_assets.sha256),
      owner_id = COALESCE(EXCLUDED.owner_id, fv_media_assets.owner_id),
      shop_id = COALESCE(EXCLUDED.shop_id, fv_media_assets.shop_id),
      order_id = COALESCE(EXCLUDED.order_id, fv_media_assets.order_id)
  `;
  return { filename: params.filename, deduplicated: false };
}

export async function getNeonScaleCounts(): Promise<{
  customersCount: number;
  ordersIndexedCount: number;
  addressesIndexedCount: number;
  mediaAssetsCount: number;
  mediaTotalBytes: number;
  stateVersion: number;
} | null> {
  if (!isNeonConfigured()) return null;
  await ensureNeonSchema();
  const sql = getSql();
  const [cRow, oRow, aRow, mRow, sRow] = await Promise.all([
    sql`SELECT COUNT(*)::int AS cnt FROM fv_customers`,
    sql`SELECT COUNT(*)::int AS cnt FROM fv_orders_index`,
    sql`SELECT COUNT(*)::int AS cnt FROM fv_customer_addresses`,
    sql`SELECT COUNT(*)::int AS cnt, COALESCE(SUM(size_bytes), 0)::bigint AS total_bytes FROM fv_media_assets`,
    sql`SELECT COALESCE(version, 1)::bigint AS version FROM fv_marketplace_state WHERE id = 'primary' LIMIT 1`,
  ]);
  return {
    customersCount: Number((cRow?.[0] as { cnt?: number })?.cnt ?? 0),
    ordersIndexedCount: Number((oRow?.[0] as { cnt?: number })?.cnt ?? 0),
    addressesIndexedCount: Number((aRow?.[0] as { cnt?: number })?.cnt ?? 0),
    mediaAssetsCount: Number((mRow?.[0] as { cnt?: number })?.cnt ?? 0),
    mediaTotalBytes: Number((mRow?.[0] as { total_bytes?: string | number })?.total_bytes ?? 0),
    stateVersion: Number((sRow?.[0] as { version?: string | number })?.version ?? 1),
  };
}

export async function readNeonMediaAsset(
  filename: string
): Promise<{
  contentType: string;
  bucket: string;
  buffer: Buffer;
  ownerId: string | null;
  shopId: string | null;
  orderId: string | null;
} | null> {
  if (!isNeonConfigured()) return null;
  await ensureNeonSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT content_type, bucket, data_base64, owner_id, shop_id, order_id
    FROM fv_media_assets WHERE filename = ${filename} LIMIT 1
  `;
  if (!rows || rows.length === 0) return null;
  const row = rows[0] as {
    content_type: string;
    bucket?: string;
    data_base64: string;
    owner_id?: string | null;
    shop_id?: string | null;
    order_id?: string | null;
  };
  return {
    contentType: row.content_type,
    bucket: String(row.bucket || "shop-assets"),
    buffer: Buffer.from(row.data_base64, "base64"),
    ownerId: row.owner_id ? String(row.owner_id) : null,
    shopId: row.shop_id ? String(row.shop_id) : null,
    orderId: row.order_id ? String(row.order_id) : null,
  };
}

export async function upsertVerifiedCustomerAccount(params: {
  phone10?: string;
  email?: string;
  fullName: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
}): Promise<{
  phone10: string;
  fullName: string;
  email?: string;
  emailVerified: boolean;
  phoneVerified: boolean;
}> {
  const cleanEmail = params.email?.trim().toLowerCase() || undefined;
  const cleanPhone10 = params.phone10?.replace(/\D/g, "").slice(-10) || "";
  const primaryKey = cleanPhone10.length === 10 ? cleanPhone10 : `email:${cleanEmail}`;
  const fullName = params.fullName.trim() || cleanEmail?.split("@")[0] || "Customer";

  if (!isNeonConfigured()) {
    return {
      phone10: cleanPhone10,
      fullName,
      email: cleanEmail,
      emailVerified: Boolean(params.emailVerified),
      phoneVerified: Boolean(params.phoneVerified),
    };
  }

  await ensureNeonSchema();
  const sql = getSql();

  // SECURITY: Only look up rows by the ACTUALLY VERIFIED identifier.
  // Never merge an email-OTP login into an unverified phone row or vice versa.
  const verifiedEmail = params.emailVerified ? cleanEmail : undefined;
  const verifiedPhone = params.phoneVerified && cleanPhone10.length === 10 ? cleanPhone10 : "";
  const safePrimaryKey = verifiedPhone ? verifiedPhone : verifiedEmail ? `email:${verifiedEmail}` : primaryKey;

  let existingRow:
    | {
        phone_10: string;
        full_name: string;
        email: string | null;
        email_verified: boolean;
        phone_verified: boolean;
      }
    | undefined;

  if (verifiedPhone) {
    const r = await sql`
      SELECT phone_10, full_name, email, email_verified, phone_verified
      FROM fv_customers WHERE phone_10 = ${verifiedPhone} LIMIT 1
    `;
    existingRow = r?.[0] as typeof existingRow;
  } else if (verifiedEmail) {
    const r = await sql`
      SELECT phone_10, full_name, email, email_verified, phone_verified
      FROM fv_customers WHERE LOWER(email) = ${verifiedEmail} ORDER BY updated_at DESC LIMIT 1
    `;
    existingRow = r?.[0] as typeof existingRow;
  }

  const keyToWrite = existingRow?.phone_10 || safePrimaryKey;
  const nextEmailVerified = Boolean(existingRow?.email_verified || params.emailVerified);
  const nextPhoneVerified = Boolean(existingRow?.phone_verified || params.phoneVerified);
  const nextName =
    existingRow?.full_name && existingRow.full_name !== "Customer"
      ? existingRow.full_name
      : fullName;

  await sql`
    INSERT INTO fv_customers (
      phone_10, full_name, email, email_verified, phone_verified, total_orders, updated_at
    )
    VALUES (
      ${keyToWrite},
      ${nextName},
      ${verifiedEmail || existingRow?.email || null},
      ${nextEmailVerified},
      ${nextPhoneVerified},
      0,
      NOW()
    )
    ON CONFLICT (phone_10) DO UPDATE SET
      full_name = CASE WHEN fv_customers.full_name = '' OR fv_customers.full_name = 'Customer' THEN EXCLUDED.full_name ELSE fv_customers.full_name END,
      email = COALESCE(fv_customers.email, EXCLUDED.email),
      email_verified = fv_customers.email_verified OR EXCLUDED.email_verified,
      phone_verified = fv_customers.phone_verified OR EXCLUDED.phone_verified,
      updated_at = NOW()
  `;

  return {
    phone10: nextPhoneVerified && !keyToWrite.startsWith("email:") ? keyToWrite : "",
    fullName: nextName,
    email: verifiedEmail || (existingRow?.email_verified ? existingRow.email || undefined : undefined),
    emailVerified: nextEmailVerified,
    phoneVerified: nextPhoneVerified,
  };
}

export async function createNeonOtpChallenge(params: {
  id: string;
  channel: string;
  destination: string;
  purpose: string;
  codeHash: string;
  expiresAtIso: string;
}): Promise<{ tooSoon: boolean }> {
  if (!isNeonConfigured()) return { tooSoon: false };
  await ensureNeonSchema();
  const sql = getSql();
  const recent = await sql`
    SELECT created_at FROM fv_otp_verifications
    WHERE destination = ${params.destination}
      AND purpose = ${params.purpose}
      AND created_at > NOW() - INTERVAL '25 seconds'
    ORDER BY created_at DESC LIMIT 1
  `;
  if (recent && recent.length > 0) {
    return { tooSoon: true };
  }
  await sql`
    INSERT INTO fv_otp_verifications (id, channel, destination, purpose, code_hash, expires_at)
    VALUES (${params.id}, ${params.channel}, ${params.destination}, ${params.purpose}, ${params.codeHash}, ${params.expiresAtIso}::timestamptz)
  `;
  return { tooSoon: false };
}

export async function deleteNeonOtpChallenge(id: string): Promise<void> {
  if (!isNeonConfigured() || !id) return;
  await ensureNeonSchema();
  const sql = getSql();
  await sql`DELETE FROM fv_otp_verifications WHERE id = ${id} AND verified_at IS NULL`;
}

export async function verifyNeonOtpChallenge(params: {
  destination: string;
  purpose: string;
  codeHash: string;
}): Promise<"ok" | "expired" | "mismatch" | "too_many_attempts" | "not_found"> {
  if (!isNeonConfigured()) return "not_found";
  await ensureNeonSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT id, code_hash, expires_at, attempts
    FROM fv_otp_verifications
    WHERE destination = ${params.destination}
      AND purpose = ${params.purpose}
      AND verified_at IS NULL
    ORDER BY created_at DESC
    LIMIT 1
  `;
  if (!rows || rows.length === 0) return "not_found";
  const row = rows[0] as {
    id: string;
    code_hash: string;
    expires_at: string;
    attempts: number;
  };
  if (row.attempts >= 5) return "too_many_attempts";
  if (new Date(row.expires_at).getTime() < Date.now()) return "expired";

  // Atomically reserve one verification attempt to block concurrent brute-force races
  const claimed = await sql`
    UPDATE fv_otp_verifications
    SET attempts = attempts + 1
    WHERE id = ${row.id} AND verified_at IS NULL AND attempts < 5
    RETURNING id
  `;
  if (!claimed || claimed.length === 0) return "too_many_attempts";

  const expectedBuf = Buffer.from(String(row.code_hash), "hex");
  const providedBuf = Buffer.from(String(params.codeHash), "hex");
  const match =
    expectedBuf.length > 0 &&
    expectedBuf.length === providedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!match) {
    return "mismatch";
  }

  await sql`UPDATE fv_otp_verifications SET verified_at = NOW() WHERE id = ${row.id} AND verified_at IS NULL`;
  return "ok";
}

export async function listOptedOutPhones(): Promise<Set<string>> {
  if (!isNeonConfigured()) return new Set();
  await ensureNeonSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT DISTINCT recipient_phone_10 FROM fv_messages
    WHERE direction = 'inbound' AND status = 'opt_out' AND recipient_phone_10 IS NOT NULL
  `;
  const out = new Set<string>();
  for (const r of rows as Array<{ recipient_phone_10?: string }>) {
    if (r.recipient_phone_10) out.add(String(r.recipient_phone_10).replace(/\D/g, "").slice(-10));
  }
  return out;
}

export interface NeonSavedMessage {
  id: string;
  shopId?: string;
  channel: string;
  direction: "inbound" | "outbound";
  recipientPhone10?: string;
  recipientEmail?: string;
  recipientName?: string;
  body: string;
  status: string;
  provider?: string;
  externalId?: string;
  createdAt: string;
}

export async function saveNeonMessage(params: {
  id: string;
  shopId?: string;
  channel: string;
  direction: "inbound" | "outbound";
  recipientPhone10?: string;
  recipientEmail?: string;
  recipientName?: string;
  body: string;
  status: string;
  provider?: string;
  externalId?: string;
}): Promise<void> {
  if (!isNeonConfigured()) return;
  await ensureNeonSchema();
  const sql = getSql();
  const cleanPhone = params.recipientPhone10
    ? params.recipientPhone10.replace(/\D/g, "").slice(-10) || null
    : null;
  await sql`
    INSERT INTO fv_messages (
      id, shop_id, channel, direction, recipient_phone_10, recipient_email,
      recipient_name, body, status, provider, external_id
    )
    VALUES (
      ${params.id},
      ${params.shopId || null},
      ${params.channel},
      ${params.direction},
      ${cleanPhone},
      ${params.recipientEmail ? params.recipientEmail.trim().toLowerCase() : null},
      ${params.recipientName || null},
      ${params.body.slice(0, 4000)},
      ${params.status},
      ${params.provider || null},
      ${params.externalId || null}
    )
  `;
}

export async function listNeonMessages(params: {
  shopId?: string;
  phone10?: string;
  limit?: number;
}): Promise<NeonSavedMessage[]> {
  if (!isNeonConfigured()) return [];
  await ensureNeonSchema();
  const sql = getSql();
  const lim = Math.min(200, Math.max(1, params.limit ?? 50));
  const rows = params.shopId
    ? await sql`
        SELECT id, shop_id, channel, direction, recipient_phone_10, recipient_email,
               recipient_name, body, status, provider, external_id, created_at
        FROM fv_messages
        WHERE shop_id = ${params.shopId}
        ORDER BY created_at DESC
        LIMIT ${lim}
      `
    : params.phone10
    ? await sql`
        SELECT id, shop_id, channel, direction, recipient_phone_10, recipient_email,
               recipient_name, body, status, provider, external_id, created_at
        FROM fv_messages
        WHERE recipient_phone_10 = ${params.phone10}
        ORDER BY created_at DESC
        LIMIT ${lim}
      `
    : await sql`
        SELECT id, shop_id, channel, direction, recipient_phone_10, recipient_email,
               recipient_name, body, status, provider, external_id, created_at
        FROM fv_messages
        ORDER BY created_at DESC
        LIMIT ${lim}
      `;
  return (rows as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    shopId: r.shop_id ? String(r.shop_id) : undefined,
    channel: String(r.channel),
    direction: r.direction === "inbound" ? "inbound" : "outbound",
    recipientPhone10: r.recipient_phone_10 ? String(r.recipient_phone_10) : undefined,
    recipientEmail: r.recipient_email ? String(r.recipient_email) : undefined,
    recipientName: r.recipient_name ? String(r.recipient_name) : undefined,
    body: String(r.body),
    status: String(r.status),
    provider: r.provider ? String(r.provider) : undefined,
    externalId: r.external_id ? String(r.external_id) : undefined,
    createdAt: String(r.created_at),
  }));
}

export interface NeonCustomerAccountRow {
  phoneKey: string;
  phone10: string;
  fullName: string;
  email?: string;
  passwordHash?: string;
  emailVerified: boolean;
  phoneVerified: boolean;
}

export async function findNeonCustomerForLogin(
  identifier: string
): Promise<NeonCustomerAccountRow | null> {
  if (!isNeonConfigured()) return null;
  await ensureNeonSchema();
  const sql = getSql();
  const trimmed = identifier.trim();
  const isEmail = trimmed.includes("@");
  const rows = isEmail
    ? await sql`
        SELECT phone_10, full_name, email, password_hash, email_verified, phone_verified
        FROM fv_customers
        WHERE LOWER(email) = ${trimmed.toLowerCase()}
        ORDER BY updated_at DESC
        LIMIT 1
      `
    : await sql`
        SELECT phone_10, full_name, email, password_hash, email_verified, phone_verified
        FROM fv_customers
        WHERE phone_10 = ${trimmed.replace(/\D/g, "").slice(-10)}
        LIMIT 1
      `;
  if (!rows || rows.length === 0) return null;
  const r = rows[0] as Record<string, unknown>;
  const pk = String(r.phone_10);
  return {
    phoneKey: pk,
    phone10: pk.startsWith("email:") ? "" : pk,
    fullName: String(r.full_name || "Customer"),
    email: r.email ? String(r.email) : undefined,
    passwordHash: r.password_hash ? String(r.password_hash) : undefined,
    emailVerified: Boolean(r.email_verified),
    phoneVerified: Boolean(r.phone_verified),
  };
}

export async function upsertNeonCustomerWithPassword(params: {
  phone10?: string;
  email?: string;
  fullName: string;
  passwordHash: string;
  marketingConsent?: boolean;
  consentSource?: string;
}): Promise<NeonCustomerAccountRow> {
  await ensureNeonSchema();
  const sql = getSql();
  const cleanPhone = params.phone10 ? params.phone10.replace(/\D/g, "").slice(-10) : "";
  const cleanEmail = params.email ? params.email.trim().toLowerCase() : "";
  const key = cleanPhone.length === 10 ? cleanPhone : `email:${cleanEmail}`;
  const consent = Boolean(params.marketingConsent);
  const consentSource = consent ? params.consentSource || "customer_signup" : null;

  await sql`
    INSERT INTO fv_customers (
      phone_10, full_name, email, password_hash, total_orders,
      marketing_consent, consent_timestamp, consent_source, email_unsubscribed, updated_at
    )
    VALUES (
      ${key},
      ${params.fullName.trim() || "Customer"},
      ${cleanEmail || null},
      ${params.passwordHash},
      0,
      ${consent},
      ${consent ? new Date().toISOString() : null},
      ${consentSource},
      FALSE,
      NOW()
    )
    ON CONFLICT (phone_10) DO UPDATE SET
      full_name = EXCLUDED.full_name,
      email = COALESCE(EXCLUDED.email, fv_customers.email),
      password_hash = EXCLUDED.password_hash,
      marketing_consent = CASE WHEN EXCLUDED.marketing_consent THEN TRUE ELSE fv_customers.marketing_consent END,
      consent_timestamp = CASE WHEN EXCLUDED.marketing_consent THEN NOW() ELSE fv_customers.consent_timestamp END,
      consent_source = CASE WHEN EXCLUDED.marketing_consent THEN EXCLUDED.consent_source ELSE fv_customers.consent_source END,
      email_unsubscribed = CASE WHEN EXCLUDED.marketing_consent THEN FALSE ELSE fv_customers.email_unsubscribed END,
      updated_at = NOW()
  `;

  return {
    phoneKey: key,
    phone10: cleanPhone.length === 10 ? cleanPhone : "",
    fullName: params.fullName.trim() || "Customer",
    email: cleanEmail || undefined,
    passwordHash: params.passwordHash,
    emailVerified: false,
    phoneVerified: false,
  };
}

export async function updateNeonCustomerPassword(params: {
  phone10?: string;
  email?: string;
  passwordHash: string;
}): Promise<boolean> {
  if (!isNeonConfigured()) return false;
  await ensureNeonSchema();
  const sql = getSql();
  const cleanPhone = params.phone10 ? params.phone10.replace(/\D/g, "").slice(-10) : "";
  const cleanEmail = params.email ? params.email.trim().toLowerCase() : "";

  if (cleanEmail) {
    const updated = await sql`
      UPDATE fv_customers
      SET password_hash = ${params.passwordHash}, email_verified = TRUE, updated_at = NOW()
      WHERE LOWER(email) = ${cleanEmail}
      RETURNING phone_10
    `;
    if (updated.length > 0) return true;
  }
  if (cleanPhone.length === 10) {
    const updated = await sql`
      UPDATE fv_customers
      SET password_hash = ${params.passwordHash}, phone_verified = TRUE, updated_at = NOW()
      WHERE phone_10 = ${cleanPhone}
      RETURNING phone_10
    `;
    if (updated.length > 0) return true;
  }

  // Create customer record cleanly if they verified OTP before setting a password
  const key = cleanPhone.length === 10 ? cleanPhone : cleanEmail ? `email:${cleanEmail}` : "";
  if (!key) return false;
  await sql`
    INSERT INTO fv_customers (phone_10, full_name, email, password_hash, email_verified, phone_verified, total_orders, updated_at)
    VALUES (${key}, 'Customer', ${cleanEmail || null}, ${params.passwordHash}, ${Boolean(cleanEmail)}, ${cleanPhone.length === 10}, 0, NOW())
    ON CONFLICT (phone_10) DO UPDATE SET
      password_hash = EXCLUDED.password_hash,
      updated_at = NOW()
  `;
  return true;
}
