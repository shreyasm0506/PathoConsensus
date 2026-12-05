import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL?.trim();
const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

function fail(message: string): never {
  console.error("\n==================== PathoConnect setup problem ====================");
  console.error(message);
  console.error("Edit backend/.env (Supabase -> Project Settings -> API), then restart `npm.cmd run dev`.");
  console.error("=====================================================================\n");
  process.exit(1);
}

const isPlaceholder = (v?: string) => !v || v.includes("YOUR-") || v.startsWith("your-");

if (isPlaceholder(url) || isPlaceholder(anonKey) || isPlaceholder(serviceKey)) {
  fail(
    "backend/.env is missing or still has placeholder values.\n" +
      "Fill in SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY."
  );
}

if (!/^https:\/\/.+\.supabase\.co\/?$/.test(url!)) {
  fail(`SUPABASE_URL looks wrong: "${url}". It should look like https://abcdxyz.supabase.co`);
}

// Admin client: full access, used for database + storage. Never expose this key.
export const supabaseAdmin = createClient(url!, serviceKey!, {
  auth: { persistSession: false },
});

// Public client: used only for login (signInWithPassword).
export const supabaseAuth = createClient(url!, anonKey!, {
  auth: { persistSession: false },
});
