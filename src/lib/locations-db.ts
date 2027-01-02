import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";

export interface PlatformLocationRow {
  id: string;
  city_slug: string;
  city_name: string;
  area_slug: string;
  area_name: string;
  state: string;
  pincode: string | null;
  delivery_supported: boolean;
  is_primary_city: boolean;
  enabled: boolean;
  sort_order: number;
  updated_at: string;
}

const DEFAULT_COIMBATORE_AREAS = [
  { area_slug: "podanur", area_name: "Podanur", pincode: "641023", sort_order: 1 },
  { area_slug: "saravanampatti", area_name: "Saravanampatti", pincode: "641035", sort_order: 2 },
  { area_slug: "peelamedu", area_name: "Peelamedu", pincode: "641004", sort_order: 3 },
  { area_slug: "rs-puram", area_name: "RS Puram", pincode: "641002", sort_order: 4 },
  { area_slug: "saibaba-colony", area_name: "Saibaba Colony", pincode: "641011", sort_order: 5 },
  { area_slug: "race-course", area_name: "Race Course", pincode: "641018", sort_order: 6 },
  { area_slug: "singanallur", area_name: "Singanallur", pincode: "641005", sort_order: 7 },
  { area_slug: "vadavalli", area_name: "Vadavalli", pincode: "641041", sort_order: 8 },
  { area_slug: "gandhipuram", area_name: "Gandhipuram", pincode: "641012", sort_order: 9 },
];

let locInit = false;
let locPromise: Promise<void> | null = null;

export async function ensureLocationsSchema(): Promise<void> {
  if (locInit) return;
  if (locPromise) return locPromise;
  locPromise = (async () => {
    const sql = getAdminSql();
    try {
      const probe = await sql`
        SELECT (to_regclass('public.platform_locations') IS NOT NULL) AS ready
      `;
      if (probe[0]?.ready) {
        locInit = true;
        return;
      }
    } catch {
      // run DDL below
    }

    await ensureAdminSchema();
    await sql`
      CREATE TABLE IF NOT EXISTS platform_locations (
        id TEXT PRIMARY KEY,
        city_slug TEXT NOT NULL,
        city_name TEXT NOT NULL,
        area_slug TEXT NOT NULL,
        area_name TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT 'Tamil Nadu',
        pincode TEXT,
        delivery_supported BOOLEAN NOT NULL DEFAULT TRUE,
        is_primary_city BOOLEAN NOT NULL DEFAULT FALSE,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order INT NOT NULL DEFAULT 50,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (city_slug, area_slug)
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_platform_locations_city ON platform_locations (city_slug, enabled, sort_order ASC)`;

    const seeds = DEFAULT_COIMBATORE_AREAS.map((a) => ({
      id: `loc_coimbatore_${a.area_slug}`,
      city_slug: "coimbatore",
      city_name: "Coimbatore",
      area_slug: a.area_slug,
      area_name: a.area_name,
      state: "Tamil Nadu",
      pincode: a.pincode,
      sort_order: a.sort_order,
    }));

    await sql`
      INSERT INTO platform_locations (
        id, city_slug, city_name, area_slug, area_name, state, pincode,
        delivery_supported, is_primary_city, enabled, sort_order
      )
      SELECT id, city_slug, city_name, area_slug, area_name, state, pincode, TRUE, TRUE, TRUE, sort_order
      FROM jsonb_to_recordset(${JSON.stringify(seeds)}::jsonb)
        AS x(id TEXT, city_slug TEXT, city_name TEXT, area_slug TEXT, area_name TEXT, state TEXT, pincode TEXT, sort_order INT)
      ON CONFLICT (city_slug, area_slug) DO NOTHING
    `;

    locInit = true;
  })().catch((err) => {
    locPromise = null;
    throw err;
  });
  return locPromise;
}

export async function listPlatformLocations(opts?: {
  includeDisabled?: boolean;
  citySlug?: string;
}): Promise<PlatformLocationRow[]> {
  await ensureLocationsSchema();
  const sql = getAdminSql();
  const rows = opts?.citySlug
    ? await sql`
        SELECT * FROM platform_locations
        WHERE city_slug = ${opts.citySlug.trim().toLowerCase()}
        ORDER BY sort_order ASC, area_name ASC
      `
    : await sql`
        SELECT * FROM platform_locations
        ORDER BY is_primary_city DESC, city_name ASC, sort_order ASC, area_name ASC
      `;
  return (rows as Array<Record<string, unknown>>)
    .map((r) => ({
      id: String(r.id),
      city_slug: String(r.city_slug),
      city_name: String(r.city_name),
      area_slug: String(r.area_slug),
      area_name: String(r.area_name),
      state: String(r.state || "Tamil Nadu"),
      pincode: r.pincode ? String(r.pincode) : null,
      delivery_supported: r.delivery_supported !== false,
      is_primary_city: Boolean(r.is_primary_city),
      enabled: r.enabled !== false,
      sort_order: Number(r.sort_order || 50),
      updated_at: String(r.updated_at || ""),
    }))
    .filter((l) => opts?.includeDisabled || l.enabled);
}
