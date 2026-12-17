import { createClient, SupabaseClient } from "@supabase/supabase-js";

export type StorageBucketName =
  | "shop-assets"
  | "payment-proofs"
  | "parcel-proofs"
  | "quality-claims";

let cachedAdminClient: SupabaseClient | null | undefined;

export function getSupabaseAdmin(): SupabaseClient | null {
  if (cachedAdminClient !== undefined) return cachedAdminClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    cachedAdminClient = null;
    return null;
  }

  cachedAdminClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedAdminClient;
}

/**
 * Uploads an image buffer to Supabase Storage bucket (`shop-assets` or `payment-proofs`)
 * when Supabase env vars are configured. Returns null if not configured so callers
 * can fall back to local/serverless `/api/media/[filename]`.
 */
function optionsBucketIsPublic(bucket: StorageBucketName): boolean {
  return bucket === "shop-assets" || bucket === "parcel-proofs";
}

export async function uploadToSupabaseBucket(params: {
  bucket: StorageBucketName;
  objectPath: string;
  buffer: Buffer;
  contentType: string;
}): Promise<{ publicUrl: string } | null> {
  const client = getSupabaseAdmin();
  if (!client) return null;

  try {
    const { error } = await client.storage.from(params.bucket).upload(params.objectPath, params.buffer, {
      contentType: params.contentType,
      upsert: true,
    });
    if (error) return null;

    if (optionsBucketIsPublic(params.bucket)) {
      const { data } = client.storage.from(params.bucket).getPublicUrl(params.objectPath);
      return data?.publicUrl ? { publicUrl: data.publicUrl } : null;
    }

    const { data: signedData } = await client.storage
      .from(params.bucket)
      .createSignedUrl(params.objectPath, 60 * 60 * 24 * 30);
    return signedData?.signedUrl ? { publicUrl: signedData.signedUrl } : null;
  } catch {
    return null;
  }
}
