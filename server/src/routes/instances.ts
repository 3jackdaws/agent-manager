import { Router } from "express";
import { db } from "../db/index.js";
import { instances } from "../db/schema.js";
import { eq } from "drizzle-orm";
import {
  startContainer,
  stopContainer,
  removeContainer,
  createContainer,
  transitionToFullAuto,
} from "../services/docker.js";
import { clearContainerStream } from "../services/terminal.js";
import { config } from "../config.js";

const router = Router();

router.get("/", async (_req, res) => {
  const all = await db.select().from(instances);
  res.json(all);
});

router.post("/", async (req, res) => {
  const { name, mountPath, cpuLimit, memoryLimit, initialPrompt, apiKeyId, templateId } = req.body;
  if (!name || !mountPath) {
    res.status(400).json({ error: "name and mountPath are required" });
    return;
  }

  const [instance] = await db
    .insert(instances)
    .values({
      name,
      mountPath,
      cpuLimit: cpuLimit ?? config.defaultCpuLimit,
      memoryLimit: memoryLimit ?? config.defaultMemoryLimit,
      initialPrompt: initialPrompt ?? "",
      apiKeyId: apiKeyId ?? null,
      templateId: templateId ?? null,
    })
    .returning();

  res.status(201).json(instance);
});

router.get("/:id", async (req, res) => {
  const [instance] = await db
    .select()
    .from(instances)
    .where(eq(instances.id, parseInt(req.params.id)));
  if (!instance) {
    res.status(404).json({ error: "Instance not found" });
    return;
  }
  res.json(instance);
});

router.patch("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, mountPath, cpuLimit, memoryLimit, initialPrompt, apiKeyId } = req.body;

  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (name !== undefined) updates.name = name;
  if (mountPath !== undefined) updates.mountPath = mountPath;
  if (cpuLimit !== undefined) updates.cpuLimit = cpuLimit;
  if (memoryLimit !== undefined) updates.memoryLimit = memoryLimit;
  if (initialPrompt !== undefined) updates.initialPrompt = initialPrompt;
  if (apiKeyId !== undefined) updates.apiKeyId = apiKeyId;

  const [updated] = await db
    .update(instances)
    .set(updates)
    .where(eq(instances.id, id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Instance not found" });
    return;
  }
  res.json(updated);
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await removeContainer(id);
  await db.delete(instances).where(eq(instances.id, id));
  res.status(204).end();
});

router.post("/:id/start", async (req, res) => {
  try {
    await startContainer(parseInt(req.params.id));
    const [instance] = await db
      .select()
      .from(instances)
      .where(eq(instances.id, parseInt(req.params.id)));
    res.json(instance);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: message });
  }
});

router.post("/:id/full-auto", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    clearContainerStream(id);
    await transitionToFullAuto(id);
    const [instance] = await db
      .select()
      .from(instances)
      .where(eq(instances.id, id));
    res.json(instance);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: message });
  }
});

router.post("/:id/stop", async (req, res) => {
  try {
    await stopContainer(parseInt(req.params.id));
    const [instance] = await db
      .select()
      .from(instances)
      .where(eq(instances.id, parseInt(req.params.id)));
    res.json(instance);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: message });
  }
});

export default router;
