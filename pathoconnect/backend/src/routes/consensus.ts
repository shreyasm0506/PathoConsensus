import { Router } from "express";
import { requireAuth } from "../lib/auth";
import { getCaseOwner } from "../services/caseService";
import { getConsensus } from "../services/diagnosisService";

const router = Router();
router.use(requireAuth);

router.get("/:caseId", async (req, res) => {
  const caseId = String(req.params.caseId);
  const c = await getCaseOwner(caseId);
  if (!c) return res.status(404).json({ error: "Case not found" });

  const result = await getConsensus(caseId, req.user!, c.hospital_id);
  if (result.locked) {
    return res.status(403).json({ error: "Submit your own diagnosis first to see the consensus" });
  }
  res.json(result);
});

export default router;
