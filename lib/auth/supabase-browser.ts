"use client";

import { createBrowserClient } from "@supabase/ssr";

function getBrowserSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return { url, anonKey };
}

export function isSupabaseBrowserConfigured(): boolean {
  const { url, anonKey } = getBrowserSupabaseConfig();
  return Boolean(url && anonKey);
}

export function createSupabaseBrowserClient() {
  const { url, anonKey } = getBrowserSupabaseConfig();
  if (!url || !anonKey) {
    throw new Error(
      "Supabase Auth is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }
  return createBrowserClient(url, anonKey);
}
