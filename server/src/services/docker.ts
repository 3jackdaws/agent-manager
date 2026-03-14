import Dockerode from "dockerode";
import { config } from "../config.js";
import { db } from "../db/index.js";
import { instances, apiKeys, settings } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { decrypt } from "./crypto.js";
import type { InstanceStatus } from "@claude-manager/shared";

const docker = new Dockerode();

export { docker };

function validateMountPath(mountPath: string): void {
  const forbidden = ["/etc", "/usr", "/bin", "/sbin", "/boot", "/dev", "/proc", "/sys"];
  const resolved = mountPath.replace(/\/+$/, "");
  for (const p of forbidden) {
    if (resolved === p || resolved.startsWith(p + "/")) {
      throw new Error(`Mount path '${mountPath}' is a protected system path`);
    }
  }
}

export async function createContainer(instanceId: number): Promise<string> {
  const [instance] = await db
    .select()
    .from(instances)
    .where(eq(instances.id, instanceId));

  if (!instance) throw new Error(`Instance ${instanceId} not found`);

  validateMountPath(instance.mountPath);

  // Resolve API key
  let anthropicKey = "";
  if (instance.apiKeyId) {
    const [key] = await db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.id, instance.apiKeyId));
    if (key) {
      anthropicKey = decrypt(key.encryptedKey, key.iv, key.authTag);
    }
  }

  // Resolve prompt: per-instance overrides global default
  let prompt = instance.initialPrompt;
  if (!prompt) {
    const [row] = await db
      .select()
      .from(settings)
      .where(eq(settings.key, "defaultPrompt"));
    prompt = row?.value ?? "";
  }

  // Build command: launch claude with initial prompt if provided
  const cmd = prompt
    ? ["/bin/bash", "-c", `claude "${prompt.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`]
    : ["/bin/bash", "-c", "claude"];

  const container = await docker.createContainer({
    Image: config.dockerImage,
    name: `claude-manager-${instance.id}-${Date.now()}`,
    Tty: true,
    OpenStdin: true,
    Cmd: cmd,
    Env: anthropicKey ? [`ANTHROPIC_API_KEY=${anthropicKey}`] : [],
    HostConfig: {
      Binds: [`${instance.mountPath}:/home/claude`],
      NanoCpus: instance.cpuLimit * 1e9,
      Memory: instance.memoryLimit * 1024 * 1024,
      CapDrop: ["ALL"],
      CapAdd: ["CHOWN", "FOWNER", "SETUID", "SETGID"],
      SecurityOpt: ["no-new-privileges:false"],
    },
  });

  const containerId = container.id;

  await db
    .update(instances)
    .set({ containerId, status: "created", updatedAt: new Date().toISOString() })
    .where(eq(instances.id, instanceId));

  return containerId;
}

export async function startContainer(instanceId: number): Promise<void> {
  const [instance] = await db
    .select()
    .from(instances)
    .where(eq(instances.id, instanceId));

  if (!instance) throw new Error(`Instance ${instanceId} not found`);

  let containerId = instance.containerId;

  if (!containerId) {
    containerId = await createContainer(instanceId);
  }

  const container = docker.getContainer(containerId);
  await container.start();

  await db
    .update(instances)
    .set({ status: "running", updatedAt: new Date().toISOString() })
    .where(eq(instances.id, instanceId));
}

export async function stopContainer(instanceId: number): Promise<void> {
  const [instance] = await db
    .select()
    .from(instances)
    .where(eq(instances.id, instanceId));

  if (!instance?.containerId) throw new Error(`No container for instance ${instanceId}`);

  const container = docker.getContainer(instance.containerId);
  await container.stop({ t: 5 });

  await db
    .update(instances)
    .set({ status: "stopped", updatedAt: new Date().toISOString() })
    .where(eq(instances.id, instanceId));
}

export async function removeContainer(instanceId: number): Promise<void> {
  const [instance] = await db
    .select()
    .from(instances)
    .where(eq(instances.id, instanceId));

  if (!instance?.containerId) return;

  const container = docker.getContainer(instance.containerId);
  try {
    await container.stop({ t: 2 });
  } catch {
    // already stopped
  }
  try {
    await container.remove({ force: true });
  } catch {
    // already removed
  }

  await db
    .update(instances)
    .set({ containerId: null, status: "stopped", updatedAt: new Date().toISOString() })
    .where(eq(instances.id, instanceId));
}

export async function transitionToFullAuto(instanceId: number): Promise<void> {
  // Stop and remove existing container
  await removeContainer(instanceId);

  const [instance] = await db
    .select()
    .from(instances)
    .where(eq(instances.id, instanceId));

  if (!instance) throw new Error(`Instance ${instanceId} not found`);

  validateMountPath(instance.mountPath);

  // Resolve API key
  let anthropicKey = "";
  if (instance.apiKeyId) {
    const [key] = await db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.id, instance.apiKeyId));
    if (key) {
      anthropicKey = decrypt(key.encryptedKey, key.iv, key.authTag);
    }
  }

  // Resolve full-auto prompt from settings
  const [row] = await db
    .select()
    .from(settings)
    .where(eq(settings.key, "fullAutoPrompt"));
  const prompt = row?.value ?? "";

  // Build command with --dangerously-skip-permissions
  const claudeCmd = prompt
    ? `claude --dangerously-skip-permissions "${prompt.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`
    : `claude --dangerously-skip-permissions`;
  const cmd = ["/bin/bash", "-c", claudeCmd];

  const container = await docker.createContainer({
    Image: config.dockerImage,
    name: `claude-manager-${instance.id}-${Date.now()}`,
    Tty: true,
    OpenStdin: true,
    Cmd: cmd,
    Env: anthropicKey ? [`ANTHROPIC_API_KEY=${anthropicKey}`] : [],
    HostConfig: {
      Binds: [`${instance.mountPath}:/home/claude`],
      NanoCpus: instance.cpuLimit * 1e9,
      Memory: instance.memoryLimit * 1024 * 1024,
      CapDrop: ["ALL"],
      CapAdd: ["CHOWN", "FOWNER", "SETUID", "SETGID"],
      SecurityOpt: ["no-new-privileges:false"],
    },
  });

  await db
    .update(instances)
    .set({ containerId: container.id, status: "created", updatedAt: new Date().toISOString() })
    .where(eq(instances.id, instanceId));

  await container.start();

  await db
    .update(instances)
    .set({ status: "running", updatedAt: new Date().toISOString() })
    .where(eq(instances.id, instanceId));
}

export async function attachContainer(
  containerId: string
): Promise<NodeJS.ReadWriteStream> {
  const container = docker.getContainer(containerId);
  const stream = await container.attach({
    stream: true,
    stdin: true,
    stdout: true,
    stderr: true,
    hijack: true,
  });
  return stream;
}

export async function resizeContainer(
  containerId: string,
  cols: number,
  rows: number
): Promise<void> {
  const container = docker.getContainer(containerId);
  await container.resize({ h: rows, w: cols });
}

export async function syncContainerStatuses(): Promise<void> {
  const allInstances = await db.select().from(instances);

  for (const instance of allInstances) {
    if (!instance.containerId) {
      if (instance.status === "running") {
        await db
          .update(instances)
          .set({ status: "stopped", updatedAt: new Date().toISOString() })
          .where(eq(instances.id, instance.id));
      }
      continue;
    }

    try {
      const container = docker.getContainer(instance.containerId);
      const info = await container.inspect();
      const newStatus: InstanceStatus = info.State.Running ? "running" : "stopped";
      if (newStatus !== instance.status) {
        await db
          .update(instances)
          .set({ status: newStatus, updatedAt: new Date().toISOString() })
          .where(eq(instances.id, instance.id));
      }
    } catch {
      await db
        .update(instances)
        .set({
          containerId: null,
          status: "stopped",
          updatedAt: new Date().toISOString(),
        })
        .where(eq(instances.id, instance.id));
    }
  }
}
