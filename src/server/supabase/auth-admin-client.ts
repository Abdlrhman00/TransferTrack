import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getServiceRoleKey, getSupabaseConfiguration } from "./environment";

// Auth Admin only. Never import this module into ordinary data access or client code.
export function createSupabaseAuthAdminClient() {
  const { url } = getSupabaseConfiguration();
  return createClient<Database>(url, getServiceRoleKey(), {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
