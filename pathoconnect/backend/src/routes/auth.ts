import { Router } from "express";
import { requireAuth } from "../lib/auth";
import { loginSchema, registerSchema } from "../lib/validation";
import * as authService from "../services/authService";

const router = Router();

router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  try {
    const user = await authService.register(parsed.data);
    res.status(201).json(user);
  } catch (e) {
    // e.g. "User already registered" -> a client error, not a server crash
    res.status(400).json({ error: (e as Error).message });
  }
});

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const result = await authService.login(parsed.data.email, parsed.data.password);
  if (!result) return res.status(401).json({ error: "Wrong email or password" });
  res.json(result);
});

router.get("/me", requireAuth, (req, res) => {
  res.json(req.user);
});

export default router;
