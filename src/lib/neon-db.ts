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

function getSql() {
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
        last_address TEXT,
        last_lat DOUBLE PRECISION,
        last_lng DOUBLE PRECISION,
        total_orders INT NOT NULL DEFAULT 0,
        last_order_at TIMESTAMPTZ,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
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
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      ALTER TABLE fv_media_assets
      ADD COLUMN IF NOT EXISTS sha256 TEXT
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_fv_media_sha256 ON fv_media_assets (sha256)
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
}): Promise<{ filename: string; deduplicated: boolean }> {
  if (!isNeonConfigured()) return { filename: params.filename, deduplicated: false };
  await ensureNeonSchema();
  const sql = getSql();
  if (params.sha256) {
    const existing = await sql`
      SELECT filename FROM fv_media_assets
      WHERE sha256 = ${params.sha256} AND bucket = ${params.bucket}
      LIMIT 1
    `;
    if (existing && existing.length > 0) {
      const reused = (existing[0] as { filename: string }).filename;
      return { filename: reused, deduplicated: true };
    }
  }
  const b64 = params.buffer.toString("base64");
  await sql`
    INSERT INTO fv_media_assets (filename, bucket, content_type, data_base64, size_bytes, sha256)
    VALUES (${params.filename}, ${params.bucket}, ${params.contentType}, ${b64}, ${params.buffer.byteLength}, ${params.sha256 ?? null})
    ON CONFLICT (filename) DO UPDATE SET
      bucket = EXCLUDED.bucket,
      content_type = EXCLUDED.content_type,
      data_base64 = EXCLUDED.data_base64,
      size_bytes = EXCLUDED.size_bytes,
      sha256 = COALESCE(EXCLUDED.sha256, fv_media_assets.sha256)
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
): Promise<{ contentType: string; buffer: Buffer } | null> {
  if (!isNeonConfigured()) return null;
  await ensureNeonSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT content_type, data_base64 FROM fv_media_assets WHERE filename = ${filename} LIMIT 1
  `;
  if (!rows || rows.length === 0) return null;
  const row = rows[0] as { content_type: string; data_base64: string };
  return {
    contentType: row.content_type,
    buffer: Buffer.from(row.data_base64, "base64"),
  };
}
