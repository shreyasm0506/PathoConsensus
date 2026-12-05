// Fills Supabase with demo accounts + sample cases so the app is demo-ready in one command:
//   npm.cmd run seed        (from the pathoconnect/ folder)
// Safe to run more than once: existing users/cases are reused, not duplicated.
import { readFileSync } from "fs";
import { join } from "path";
import { randomUUID } from "crypto";
import { supabaseAdmin } from "../src/lib/supabase";
import { BUCKET } from "../src/lib/storage";

const PASSWORD = "Demo@12345";
const IMAGE = readFileSync(join(__dirname, "../database/sample-biopsy.jpg"));

const USERS = [
  { email: "hospital@demo-patho.com", full_name: "Dr. Priya Nair", role: "hospital", organization: "City General Hospital", country: "India" },
  { email: "path1@demo-patho.com", full_name: "Dr. Asha Rao", role: "pathologist", organization: "AIIMS Pathology", country: "India" },
  { email: "path2@demo-patho.com", full_name: "Dr. Liam O'Connor", role: "pathologist", organization: "St. James's Hospital", country: "Ireland" },
  { email: "path3@demo-patho.com", full_name: "Dr. Mei Tanaka", role: "pathologist", organization: "Tokyo Medical Centre", country: "Japan" },
  { email: "patient@demo-patho.com", full_name: "Rahul Sharma", role: "patient", organization: undefined, country: "India" },
] as const;

async function ensureUser(u: (typeof USERS)[number]): Promise<string> {
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: u.email,
    password: PASSWORD,
    email_confirm: true,
  });
  let id = data?.user?.id;
  if (!id) {
    // already exists -> look it up
    const { data: list, error: lErr } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
    if (lErr) throw new Error(lErr.message);
    id = list.users.find((x) => x.email === u.email)?.id;
    if (!id) throw new Error(`Could not create or find ${u.email}: ${error?.message}`);
  }
  const { error: pErr } = await supabaseAdmin.from("profiles").upsert({
    id, full_name: u.full_name, role: u.role, organization: u.organization, country: u.country,
  });
  if (pErr) throw new Error(`Profile for ${u.email}: ${pErr.message}`);
  return id;
}

async function ensureCase(
  hospitalId: string,
  c: { title: string; description: string; tissue_type: string; patient_age: number; patient_sex: string; status: "open" | "closed" },
  opinions: { pathologistId: string; diagnosis: string; confidence: number; notes: string }[]
) {
  const { data: existing } = await supabaseAdmin
    .from("cases").select("id").eq("hospital_id", hospitalId).eq("title", c.title).maybeSingle();
  if (existing) { console.log(`  = case already exists: ${c.title}`); return; }

  const { data: created, error } = await supabaseAdmin
    .from("cases").insert({ ...c, status: "open", hospital_id: hospitalId }).select().single();
  if (error || !created) throw new Error(`Case "${c.title}": ${error?.message}`);

  const path = `${created.id}/${randomUUID()}.jpg`;
  const up = await supabaseAdmin.storage.from(BUCKET).upload(path, IMAGE, { contentType: "image/jpeg" });
  if (up.error) throw new Error(`Image upload failed (did you run schema.sql?): ${up.error.message}`);
  await supabaseAdmin.from("case_images").insert({ case_id: created.id, storage_path: path, file_name: "sample-slide-4800x3600.jpg" });

  for (const o of opinions) {
    const { error: dErr } = await supabaseAdmin.from("diagnoses").insert({
      case_id: created.id, pathologist_id: o.pathologistId, diagnosis: o.diagnosis, confidence: o.confidence, notes: o.notes,
    });
    if (dErr) throw new Error(dErr.message);
  }
  if (c.status === "closed") await supabaseAdmin.from("cases").update({ status: "closed" }).eq("id", created.id);
  console.log(`  + case created: ${c.title} (${opinions.length} opinion(s), ${c.status})`);
}

async function main() {
  console.log("Seeding demo data...");
  const ids: Record<string, string> = {};
  for (const u of USERS) { ids[u.email] = await ensureUser(u); console.log(`  + user ready: ${u.email} (${u.role})`); }
  const hospital = ids["hospital@demo-patho.com"];
  const [p1, p2, p3] = ["path1", "path2", "path3"].map((n) => ids[`${n}@demo-patho.com`]);
  const note = "SYNTHETIC demo slide, not real patient data.";

  // Open case: 2 of 3 pathologists already voted. Log in as path3 and cast the deciding vote live.
  await ensureCase(
    hospital,
    { title: "Breast core biopsy, 54F, palpable mass", description: `Left breast, upper outer quadrant. 1.8 cm irregular mass on ultrasound. ${note}`, tissue_type: "Breast", patient_age: 54, patient_sex: "female", status: "open" },
    [
      { pathologistId: p1, diagnosis: "Malignant", confidence: 4, notes: "Crowded, hyperchromatic nuclei with loss of normal gland architecture." },
      { pathologistId: p2, diagnosis: "Malignant", confidence: 5, notes: "Cribriform clusters with nuclear pleomorphism." },
    ]
  );

  // Closed case with a finished result and a disagreement, to show the "Final result" view.
  await ensureCase(
    hospital,
    { title: "Colon polyp, 61M, screening colonoscopy", description: `Sessile 8 mm polyp, sigmoid colon. ${note}`, tissue_type: "Colon", patient_age: 61, patient_sex: "male", status: "closed" },
    [
      { pathologistId: p1, diagnosis: "Atypical", confidence: 3, notes: "Borderline dysplasia, focal." },
      { pathologistId: p2, diagnosis: "Benign", confidence: 4, notes: "Architecture preserved overall." },
      { pathologistId: p3, diagnosis: "Atypical", confidence: 4, notes: "Low-grade dysplasia features in the upper third." },
    ]
  );

  console.log(`\nDone. All demo accounts use password: ${PASSWORD}`);
  console.log("  hospital@demo-patho.com | path1@... path2@... path3@... | patient@demo-patho.com");
  console.log("Demo tip: log in as path3 to review the open case and cast the 3rd vote.");
}

main().catch((e) => { console.error("\nSeed failed:", e.message); process.exit(1); });
