import { createClient } from "@supabase/supabase-js";

// Keep only "https://<ref>.supabase.co" — a pasted ".../rest/v1/" or trailing
// slash breaks sign-up with "Invalid path specified in request URL".
const RAW_URL = (import.meta.env.VITE_SUPABASE_URL || "").trim();
export const SUPABASE_URL = (RAW_URL.match(/^https?:\/\/[^/]+/) || [""])[0];
export const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim().replace(/^["']|["']$/g, "");
export const isConfigured = !!(SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes("YOUR-PROJECT"));

export const supabase = isConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;
