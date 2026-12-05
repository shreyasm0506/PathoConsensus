import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import multer from "multer";

import authRoutes from "./src/routes/auth";
import caseRoutes from "./src/routes/cases";
import diagnosisRoutes from "./src/routes/diagnoses";
import consensusRoutes from "./src/routes/consensus";
import hospitalRoutes from "./src/routes/hospitals";

const app = express();

app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:3000" }));
app.use(express.json());

app.get("/", (_req, res) => {
  res.send("PathoConnect Backend Running!");
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api/cases", caseRoutes);
app.use("/api/diagnoses", diagnosisRoutes);
app.use("/api/consensus", consensusRoutes);
app.use("/api/hospitals", hospitalRoutes);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Unknown API route" });
});

// Catches any error thrown in a route (Express 5 forwards async errors here automatically)
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: `Upload problem: ${err.message} (max 25 MB per image, 10 images)` });
  }
  console.error(err);
  res.status(500).json({ error: err.message || "Something went wrong" });
});

const PORT = Number(process.env.PORT) || 5000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
