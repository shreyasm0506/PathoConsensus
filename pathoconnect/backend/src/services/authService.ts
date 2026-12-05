import { supabaseAdmin, supabaseAuth } from "../lib/supabase";

export async function register(input: {
  email: string; password: string; full_name: string;
  role: "pathologist" | "hospital" | "patient";
  country?: string; organization?: string;
}) {
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true, // skip email verification (fine for a hackathon demo)
  });
  if (error || !data.user) throw new Error(error?.message ?? "Could not create user");

  const { error: pErr } = await supabaseAdmin.from("profiles").insert({
    id: data.user.id,
    full_name: input.full_name,
    role: input.role,
    country: input.country,
    organization: input.organization,
  });
  if (pErr) {
    await supabaseAdmin.auth.admin.deleteUser(data.user.id); // roll back
    throw new Error(pErr.message);
  }
  return { id: data.user.id, email: input.email, role: input.role };
}

export async function login(email: string, password: string) {
  const { data, error } = await supabaseAuth.auth.signInWithPassword({ email, password });
  if (error || !data.session) return null;

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("id, full_name, role, country, organization")
    .eq("id", data.user.id)
    .single();

  return { access_token: data.session.access_token, user: profile };
}
