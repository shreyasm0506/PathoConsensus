import { supabaseAdmin } from "../lib/supabase";
import { getSignedUrl } from "../lib/storage";
import { AuthUser } from "../lib/auth";

export async function createCase(hospitalId: string, input: Record<string, unknown>) {
  const { data, error } = await supabaseAdmin
    .from("cases")
    .insert({ ...input, hospital_id: hospitalId })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

// Hospitals see their own cases; pathologists see all open cases; patients see nothing yet.
export async function listCases(user: AuthUser) {
  let query = supabaseAdmin
    .from("cases")
    .select("id, title, tissue_type, status, created_at, hospital_id, diagnoses(count)")
    .order("created_at", { ascending: false });

  if (user.role === "hospital") query = query.eq("hospital_id", user.id);
  else if (user.role === "pathologist") query = query.eq("status", "open");
  else return [];

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

export async function getCase(id: string) {
  const { data: c, error } = await supabaseAdmin
    .from("cases")
    .select("*, hospital:profiles!cases_hospital_id_fkey(full_name, organization, country)")
    .eq("id", id)
    .single();
  if (error || !c) return null;

  const { data: images } = await supabaseAdmin
    .from("case_images")
    .select("id, storage_path, file_name")
    .eq("case_id", id);

  const withUrls = await Promise.all(
    (images ?? []).map(async (img) => ({
      id: img.id,
      file_name: img.file_name,
      url: await getSignedUrl(img.storage_path),
    }))
  );

  return { ...c, images: withUrls };
}

export async function updateCase(id: string, hospitalId: string, patch: Record<string, unknown>) {
  const { data, error } = await supabaseAdmin
    .from("cases")
    .update(patch)
    .eq("id", id)
    .eq("hospital_id", hospitalId) // only the owner can edit
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function getCaseOwner(id: string) {
  const { data } = await supabaseAdmin.from("cases").select("hospital_id, status").eq("id", id).single();
  return data;
}
