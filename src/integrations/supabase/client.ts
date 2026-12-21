import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

const SUPABASE_URL = (
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  ""
).trim();

const SUPABASE_ANON_KEY = (
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  ""
).trim();

let browserClient: SupabaseClient<Database> | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

/**
 * Single typed Supabase browser client.
 * Reads ONLY public URL and anon/publishable key — NEVER service_role or private secrets.
 * Returns null when env vars are missing so the UI can show a graceful retry banner instead of crashing.
 */
export function getSupabaseClient(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured()) return null;
  if (!browserClient) {
    browserClient = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return browserClient;
}

export type PrivateBucket = "kyc-documents" | "payment-proofs" | "parcel-photos";
export type PublicBucket = "catalogue-media";

export async function getSignedStorageUrl(
  bucket: PrivateBucket,
  path: string,
  expiresInSeconds = 300
): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client || !path) return null;
  try {
    const { data, error } = await client.storage
      .from(bucket)
      .createSignedUrl(path, expiresInSeconds);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
}

export function getPublicMediaUrl(path: string): string | null {
  const client = getSupabaseClient();
  if (!client || !path) return null;
  const { data } = client.storage.from("catalogue-media").getPublicUrl(path);
  return data?.publicUrl || null;
}
