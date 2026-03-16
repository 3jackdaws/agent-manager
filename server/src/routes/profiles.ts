import { Router } from "express";
import {
  listProfiles,
  createExampleProfile,
  getProfile,
  createProfile,
  updateProfile,
  deleteProfile,
  updateProfileFile,
} from "../services/profiles.js";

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

router.get("/:dirName", async (req, res) => {
  try {
    const profile = await getProfile(req.params.dirName);
    if (!profile) {
      res.status(404).json({ error: "Profile not found" });
      return;
    }
    res.json(profile);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(400).json({ error: message });
  }
});

router.post("/", async (req, res) => {
  try {
    const profile = await createProfile(req.body);
    res.status(201).json(profile);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(400).json({ error: message });
  }
});

router.patch("/:dirName", async (req, res) => {
  try {
    const profile = await updateProfile(req.params.dirName, req.body);
    res.json(profile);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(400).json({ error: message });
  }
});

router.delete("/:dirName", async (req, res) => {
  try {
    await deleteProfile(req.params.dirName);
    res.status(204).end();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(400).json({ error: message });
  }
});

router.put("/:dirName/files/:fileName", async (req, res) => {
  try {
    await updateProfileFile(req.params.dirName, req.params.fileName, req.body.content);
    res.status(204).end();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(400).json({ error: message });
  }
});

export default router;
