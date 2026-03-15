import { Router } from "express";
import { db } from "../db/index.js";
import { settings } from "../db/schema.js";
import { eq } from "drizzle-orm";
import type { Settings } from "@claude-manager/shared";

const SETTINGS_KEYS: (keyof Settings)[] = ["defaultPrompt", "fullAutoPrompt", "claudeConfigJson"];

const router = Router();

router.get("/", async (_req, res) => {
  const rows = await db.select().from(settings);
  const result: Record<string, string> = {};
  for (const row of rows) {
    result[row.key] = row.value;
  }
  // Fill defaults
  for (const key of SETTINGS_KEYS) {
    if (!(key in result)) result[key] = "";
  }
  res.json(result);
});

router.put("/", async (req, res) => {
  const body = req.body as Partial<Settings>;
  for (const key of SETTINGS_KEYS) {
    if (key in body) {
      const value = (body[key] as string) ?? "";
      await db
        .insert(settings)
        .values({ key, value })
        .onConflictDoUpdate({ target: settings.key, set: { value } });
    }
  }
  // Return current state
  const rows = await db.select().from(settings);
  const result: Record<string, string> = {};
  for (const row of rows) result[row.key] = row.value;
  for (const key of SETTINGS_KEYS) {
    if (!(key in result)) result[key] = "";
  }
  res.json(result);
});

export default router;
