import { Router } from "express";
import { requireAuth, requireRole } from "../lib/auth";
import { diagnosisSchema } from "../lib/validation";
import * as diagnosisService from "../services/diagnosisService";
import { getCaseOwner } from "../services/caseService";

const router = Router();
router.use(requireAuth);

// Pathologist submits (or updates) their independent opinion
router.post("/", requireRole("pathologist"), async (req, res) => {
  const parsed = diagnosisSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const c = await getCaseOwner(parsed.data.case_id);
  if (!c) return res.status(404).json({ error: "Case not found" });
  if (c.status === "closed") return res.status(409).json({ error: "This case is closed" });

  res.status(201).json(await diagnosisService.submitDiagnosis(req.user!.id, parsed.data));
});

// Your own opinion on a case (to pre-fill the form)
router.get("/mine/:caseId", requireRole("pathologist"), async (req, res) => {
  res.json(await diagnosisService.getMyDiagnosis(String(req.params.caseId), req.user!.id));
});

export default router;
