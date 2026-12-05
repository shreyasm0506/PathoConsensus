import { randomUUID } from "crypto";
import { supabaseAdmin } from "./supabase";

export const BUCKET = "biopsy-images";

export async function uploadImage(caseId: string, file: Express.Multer.File) {
  const ext = file.originalname.split(".").pop() || "bin";
  const path = `${caseId}/${randomUUID()}.${ext}`;
  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(path, file.buffer, { contentType: file.mimetype });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return path;
}

// Images are private, so we hand out temporary links (1 hour).
export async function getSignedUrl(path: string, expiresInSeconds = 3600) {
  const { data, error } = await supabaseAdmin.storage
    .from(BUCKET)
    .createSignedUrl(path, expiresInSeconds);
  if (error) return null;
  return data.signedUrl;
}
