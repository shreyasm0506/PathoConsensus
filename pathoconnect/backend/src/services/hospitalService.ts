import { supabaseAdmin } from "../lib/supabase";

export async function listHospitals() {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("id, full_name, organization, country")
    .eq("role", "hospital")
    .order("full_name");
  if (error) throw new Error(error.message);
  return data;
}
