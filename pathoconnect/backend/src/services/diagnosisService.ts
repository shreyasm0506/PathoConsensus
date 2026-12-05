import { supabaseAdmin } from "../lib/supabase";
import { calculateConsensus } from "../lib/consensus";
import { AuthUser } from "../lib/auth";

export async function submitDiagnosis(
  pathologistId: string,
  input: { case_id: string; diagnosis: string; confidence: number; notes?: string }
) {
  // upsert on (case_id, pathologist_id): resubmitting updates your opinion
  const { data, error } = await supabaseAdmin
    .from("diagnoses")
    .upsert({ ...input, pathologist_id: pathologistId }, { onConflict: "case_id,pathologist_id" })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function getMyDiagnosis(caseId: string, pathologistId: string) {
  const { data } = await supabaseAdmin
    .from("diagnoses")
    .select("*")
    .eq("case_id", caseId)
    .eq("pathologist_id", pathologistId)
    .maybeSingle();
  return data;
}

// Independence rule: a pathologist can only see the consensus AFTER submitting their own opinion.
export async function getConsensus(caseId: string, user: AuthUser, caseOwnerId: string) {
  const isOwner = user.role === "hospital" && user.id === caseOwnerId;
  if (!isOwner) {
    const mine = await getMyDiagnosis(caseId, user.id);
    if (!mine) return { locked: true as const };
  }

  const { data, error } = await supabaseAdmin
    .from("diagnoses")
    .select("diagnosis, confidence, notes, created_at, pathologist:profiles(full_name, country)")
    .eq("case_id", caseId);
  if (error) throw new Error(error.message);

  return {
    locked: false as const,
    consensus: calculateConsensus(data ?? []),
    opinions: data,
  };
}
