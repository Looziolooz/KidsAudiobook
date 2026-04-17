// Deprecated shim — prefer:
//   - server code  → import { createClient, createAdmin, requireUser } from '@/lib/db/supabase-server'
//   - client code  → import { createClient } from '@/lib/db/supabase-browser'
export { createClient as createBrowserSupabase } from '@/lib/db/supabase-browser';
