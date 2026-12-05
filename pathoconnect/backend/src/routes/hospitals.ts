import { Router } from "express";
import { listHospitals } from "../services/hospitalService";

const router = Router();

// Public list, handy for the "care" page
router.get("/", async (_req, res) => {
  res.json(await listHospitals());
});

export default router;
