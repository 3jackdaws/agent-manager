import { Router } from "express";
import { db } from "../db/index.js";
import { templates } from "../db/schema.js";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/", async (_req, res) => {
  const all = await db.select().from(templates);
  res.json(all);
});

router.post("/", async (req, res) => {
  const { name, description, mountPath, cpuLimit, memoryLimit } = req.body;
  if (!name || !mountPath) {
    res.status(400).json({ error: "name and mountPath are required" });
    return;
  }

  const [template] = await db
    .insert(templates)
    .values({
      name,
      description: description ?? "",
      mountPath,
      cpuLimit: cpuLimit ?? 2,
      memoryLimit: memoryLimit ?? 4096,
    })
    .returning();

  res.status(201).json(template);
});

router.delete("/:id", async (req, res) => {
  await db.delete(templates).where(eq(templates.id, parseInt(req.params.id)));
  res.status(204).end();
});

export default router;
