import { Router } from "express";
import { listProfiles, createExampleProfile } from "../services/profiles.js";

const router = Router();

router.get("/", async (_req, res) => {
  const profiles = await listProfiles();
  res.json(profiles);
});

router.post("/example", async (_req, res) => {
  try {
    const dirName = await createExampleProfile();
    res.status(201).json({ dirName });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(400).json({ error: message });
  }
});

export default router;
