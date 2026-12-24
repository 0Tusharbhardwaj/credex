import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerConfig } from "@/lib/env";

let cachedClient: SupabaseClient | null = null;

/**
 * Returns a server-side Supabase client using the service role key.
 * Returns null if Supabase environment variables are not configured.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  const cfg = getServerConfig();
  if (!cfg.hasSupabase) return null;
  if (!cachedClient) {
    cachedClient = createClient(cfg.supabaseUrl, cfg.supabaseServiceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedClient;
}

export function generatePublicSlug(): string {
  const bytes = new Uint8Array(9); // 72 bits of entropy -> 12 URL-safe chars
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes)
    .toString("base64url")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 12);
}
