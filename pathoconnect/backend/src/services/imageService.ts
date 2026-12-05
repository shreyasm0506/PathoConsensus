import { supabaseAdmin } from "../lib/supabase";
import { uploadImage } from "../lib/storage";

export async function addImagesToCase(caseId: string, files: Express.Multer.File[]) {
  const saved = [];
  for (const file of files) {
    const path = await uploadImage(caseId, file);
    const { data, error } = await supabaseAdmin
      .from("case_images")
      .insert({ case_id: caseId, storage_path: path, file_name: file.originalname })
      .select("id, file_name")
      .single();
    if (error) throw new Error(error.message);
    saved.push(data);
  }
  return saved;
}
