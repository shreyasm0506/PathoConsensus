import { Router } from "express";
import multer from "multer";
import { requireAuth, requireRole } from "../lib/auth";
import { createCaseSchema, updateCaseSchema } from "../lib/validation";
import * as caseService from "../services/caseService";
import { addImagesToCase } from "../services/imageService";

const router = Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 10 }, // 25 MB each, max 10
  fileFilter: (_req, file, cb) => cb(null, file.mimetype.startsWith("image/")),
});

router.get("/", async (req, res) => {
  res.json(await caseService.listCases(req.user!));
});

router.post("/", requireRole("hospital"), async (req, res) => {
  const parsed = createCaseSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  res.status(201).json(await caseService.createCase(req.user!.id, parsed.data));
});

router.get("/:id", async (req, res) => {
  const user = req.user!;
  if (user.role === "patient") {
    return res.status(403).json({ error: "Patients cannot view biopsy cases" });
  }
  const c = await caseService.getCase(String(req.params.id));
  if (!c) return res.status(404).json({ error: "Case not found" });
  // a hospital may only open its own cases; pathologists can open any case
  if (user.role === "hospital" && c.hospital_id !== user.id) {
    return res.status(403).json({ error: "Not your case" });
  }
  res.json(c);
});

router.patch("/:id", requireRole("hospital"), async (req, res) => {
  const parsed = updateCaseSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  res.json(await caseService.updateCase(String(req.params.id), req.user!.id, parsed.data));
});

// POST /api/cases/:id/images   (multipart form-data, field name: "images")
router.post("/:id/images", requireRole("hospital"), upload.array("images", 10), async (req, res) => {
  const caseId = String(req.params.id);
  const owner = await caseService.getCaseOwner(caseId);
  if (!owner) return res.status(404).json({ error: "Case not found" });
  if (owner.hospital_id !== req.user!.id) return res.status(403).json({ error: "Not your case" });

  const files = (req.files as Express.Multer.File[]) ?? [];
  if (files.length === 0) return res.status(400).json({ error: "No image files received" });
  res.status(201).json(await addImagesToCase(caseId, files));
});

export default router;
