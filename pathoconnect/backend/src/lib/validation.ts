import { z } from "zod";

export const roleEnum = z.enum(["pathologist", "hospital", "patient"]);

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  full_name: z.string().min(2),
  role: roleEnum,
  country: z.string().optional(),
  organization: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const createCaseSchema = z.object({
  title: z.string().min(3),
  description: z.string().optional(),
  tissue_type: z.string().optional(),
  patient_age: z.coerce.number().int().min(0).max(120).optional(),
  patient_sex: z.enum(["male", "female", "other"]).optional(),
});

export const updateCaseSchema = z.object({
  status: z.enum(["open", "closed"]).optional(),
  title: z.string().min(3).optional(),
  description: z.string().optional(),
});

export const diagnosisSchema = z.object({
  case_id: z.string().uuid(),
  diagnosis: z.string().min(2),
  confidence: z.coerce.number().int().min(1).max(5),
  notes: z.string().optional(),
});
