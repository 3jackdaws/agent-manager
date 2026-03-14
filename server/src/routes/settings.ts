import { Router } from "express";
import { db } from "../db/index.js";
import { apiKeys } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { encrypt } from "../services/crypto.js";

const router = Router();

router.get("/", async (_req, res) => {
  const keys = await db
    .select({
      id: apiKeys.id,
      label: apiKeys.label,
      isDefault: apiKeys.isDefault,
      createdAt: apiKeys.createdAt,
    })
    .from(apiKeys);
  res.json(keys);
});

router.post("/", async (req, res) => {
  const { label, key, isDefault } = req.body;
  if (!label || !key) {
    res.status(400).json({ error: "label and key are required" });
    return;
  }

  // If setting as default, unset other defaults
  if (isDefault) {
    await db.update(apiKeys).set({ isDefault: false });
  }

  const { encrypted, iv, authTag } = encrypt(key);

  const [apiKey] = await db
    .insert(apiKeys)
    .values({
      label,
      encryptedKey: encrypted,
      iv,
      authTag,
      isDefault: isDefault ?? false,
    })
    .returning({
      id: apiKeys.id,
      label: apiKeys.label,
      isDefault: apiKeys.isDefault,
      createdAt: apiKeys.createdAt,
    });

  res.status(201).json(apiKey);
});

router.delete("/:id", async (req, res) => {
  await db.delete(apiKeys).where(eq(apiKeys.id, parseInt(req.params.id)));
  res.status(204).end();
});

export default router;
