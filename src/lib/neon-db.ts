import { neon } from "@neondatabase/serverless";
import type { MarketplaceOrder, MarketplaceState } from "./marketplace-types";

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
        state JSONB NOT NULL
      )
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
      CREATE TABLE IF NOT EXISTS fv_media_assets (
        filename TEXT PRIMARY KEY,
        bucket TEXT NOT NULL,
        content_type TEXT NOT NULL,
        data_base64 TEXT NOT NULL,
        size_bytes INT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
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
    INSERT INTO fv_marketplace_state (id, updated_at, state)
    VALUES ('primary', ${state.updatedAt}::timestamptz, ${payload}::jsonb)
    ON CONFLICT (id) DO UPDATE SET
      updated_at = EXCLUDED.updated_at,
      state = EXCLUDED.state
  `;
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
}): Promise<boolean> {
  if (!isNeonConfigured()) return false;
  await ensureNeonSchema();
  const sql = getSql();
  const b64 = params.buffer.toString("base64");
  await sql`
    INSERT INTO fv_media_assets (filename, bucket, content_type, data_base64, size_bytes)
    VALUES (${params.filename}, ${params.bucket}, ${params.contentType}, ${b64}, ${params.buffer.byteLength})
    ON CONFLICT (filename) DO UPDATE SET
      bucket = EXCLUDED.bucket,
      content_type = EXCLUDED.content_type,
      data_base64 = EXCLUDED.data_base64,
      size_bytes = EXCLUDED.size_bytes
  `;
  return true;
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
