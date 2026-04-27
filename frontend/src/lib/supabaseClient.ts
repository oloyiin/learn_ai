import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const isTestEnv = import.meta.env.MODE === "test";

if (!supabaseUrl || !supabaseAnonKey) {
  const message =
    "Supabase environment variables are missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.";
  if (isTestEnv) {
    console.warn(message);
  } else {
    throw new Error(message);
  }
}

const resolvedUrl = supabaseUrl ?? "https://testing.supabase.local";
const resolvedAnonKey = supabaseAnonKey ?? "public-anon-key";

export const supabase = createClient(resolvedUrl, resolvedAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true
  }
});
