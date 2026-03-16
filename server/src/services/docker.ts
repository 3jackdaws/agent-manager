import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import Dockerode from "dockerode";
import { config } from "../config.js";
import { db } from "../db/index.js";
import { instances, apiKeys, settings } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { decrypt } from "./crypto.js";
import {
  getProfilePrompt,
  getProfileFullAutoPrompt,
  getProfileClaudeConfig,
  getProfileClaudeAutoConfig,
  getProfileMountUserSkills,
} from "./profiles.js";
import type { InstanceStatus } from "@claude-manager/shared";

type ContainerMode = "claude" | "ollama";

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

function getContainerMode(instanceMode?: string): ContainerMode {
  return instanceMode === "ollama" ? "ollama" : "claude";
}

function getDockerImage(mode: ContainerMode): string {
  if (mode === "ollama") {
    return config.ollamaDockerImage;
  }
  return config.dockerImage;
}

async function getOllamaHost(): Promise<string> {
  const [row] = await db.select().from(settings).where(eq(settings.key, "ollamaHost"));
  return row?.value || "";
}

function getEnvVars(mode: ContainerMode, anthropicKey: string, ollamaHost?: string): string[] {
  const envs: string[] = [`CONTAINER_MODE=${mode}`];
  if (mode === "claude" && anthropicKey) {
    envs.push(`ANTHROPIC_API_KEY=${anthropicKey}`);
  }
  if (mode === "ollama" && ollamaHost) {
    envs.push(`OLLAMA_HOST=${ollamaHost}`);
  }
  return envs;
}

function getMountPath(mode: ContainerMode): string {
  return mode === "ollama" ? "/home/ollama" : "/home/claude";
}

function writeClaudeSettings(mountPath: string): void {
  const dir = join(mountPath, ".claude");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "settings.json"),
    JSON.stringify(
      {
        skipDangerousModePermissionPrompt: true,
        hooks: {
          TaskCompleted: [
            {
              hooks: [
                {
                  type: "command",
                  command: "/usr/local/bin/update-status.sh",
                },
              ],
            },
          ],
          Notification: [
            {
              matcher: "permission_prompt",
              hooks: [
                {
                  type: "command",
                  command: "/usr/local/bin/notify.sh",
                },
              ],
            },
            {
              matcher: "idle_prompt",
              hooks: [
                {
                  type: "command",
                  command: "/usr/local/bin/notify.sh",
                },
              ],
            },
          ],
        },
      },
      null,
      2,
    ) + "\n",
    "utf-8",
  );
}

async function copyClaudeConfig(mountPath: string, profileName: string | null, useAutoConfig: boolean): Promise<void> {
  if (!profileName) return;
  const configContent = useAutoConfig
    ? await getProfileClaudeAutoConfig(profileName)
    : await getProfileClaudeConfig(profileName);
  if (configContent) {
    const dest = join(mountPath, ".claude.json");
    writeFileSync(dest, configContent, "utf-8");
  }
}

export async function createContainer(instanceId: number): Promise<string> {
  const [instance] = await db
    .select()
    .from(instances)
    .where(eq(instances.id, instanceId));

  if (!instance) throw new Error(`Instance ${instanceId} not found`);

  validateMountPath(instance.mountPath);
  writeClaudeSettings(instance.mountPath);
  await copyClaudeConfig(instance.mountPath, instance.profileName, false);

  const effectiveMode = getContainerMode(instance.containerMode);

  // Resolve API key (only used for Claude mode)
  let anthropicKey = "";
  if (instance.apiKeyId && effectiveMode === "claude") {
    const [key] = await db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.id, instance.apiKeyId));
    if (key) {
      anthropicKey = decrypt(key.encryptedKey, key.iv, key.authTag);
    }
  }

  // Resolve prompt: per-instance overrides profile prompt
  let prompt = instance.initialPrompt;
  if (!prompt && instance.profileName) {
    prompt = (await getProfilePrompt(instance.profileName)) ?? "";
  }

  // Build command based on container mode
  const mountPath = getMountPath(effectiveMode);
  const sysPromptFlag = " --append-system-prompt-file /usr/local/share/sys-prompt.txt";
  let cmd: string[];
  if (effectiveMode === "ollama") {
    const modelArg = instance.ollamaModel ? ` --model "${instance.ollamaModel.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"` : "";
    const promptArg = prompt ? ` "${prompt.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"` : "";
    cmd = ["/bin/bash", "-c", `ollama launch claude${modelArg} --${sysPromptFlag} ${promptArg}`];
  } else {
    cmd = prompt
      ? ["/bin/bash", "-c", `claude${sysPromptFlag} "${prompt.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`]
      : ["/bin/bash", "-c", `claude${sysPromptFlag}`];
  }

  // Build bind mounts
  const binds = [`${instance.mountPath}:${mountPath}`];
  if (instance.profileName) {
    const shouldMountSkills = await getProfileMountUserSkills(instance.profileName);
    if (shouldMountSkills) {
      const hostSkillsDir = join(homedir(), ".claude", "skills");
      binds.push(`${hostSkillsDir}:/home/claude/.claude/skills:ro`);
    }
  }

  const container = await docker.createContainer({
    Image: getDockerImage(effectiveMode),
    name: `claude-manager-${instance.id}-${Date.now()}`,
    Tty: true,
    OpenStdin: true,
    Cmd: cmd,
    Env: getEnvVars(effectiveMode, anthropicKey, effectiveMode === "ollama" ? await getOllamaHost() : undefined),
    HostConfig: {
      Binds: binds,
      NanoCpus: instance.cpuLimit * 1e9,
      Memory: instance.memoryLimit * 1024 * 1024,
      CapDrop: ["ALL"],
      CapAdd: ["CHOWN", "FOWNER", "SETUID", "SETGID"],
      SecurityOpt: ["no-new-privileges:false"],
      ...(effectiveMode === "ollama" && { NetworkMode: "host" }),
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
  writeClaudeSettings(instance.mountPath);
  await copyClaudeConfig(instance.mountPath, instance.profileName, true);

  const effectiveMode = getContainerMode(instance.containerMode);

  // Resolve API key (only used for Claude mode)
  let anthropicKey = "";
  if (instance.apiKeyId && effectiveMode === "claude") {
    const [key] = await db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.id, instance.apiKeyId));
    if (key) {
      anthropicKey = decrypt(key.encryptedKey, key.iv, key.authTag);
    }
  }

  // Resolve full-auto prompt from profile
  let prompt = "";
  if (instance.profileName) {
    prompt = (await getProfileFullAutoPrompt(instance.profileName)) ?? "";
  }

  // Build bind mounts
  const mountPath = getMountPath(effectiveMode);
  const binds = [`${instance.mountPath}:${mountPath}`];
  if (instance.profileName) {
    const shouldMountSkills = await getProfileMountUserSkills(instance.profileName);
    if (shouldMountSkills) {
      const hostSkillsDir = join(homedir(), ".claude", "skills");
      binds.push(`${hostSkillsDir}:/home/claude/.claude/skills:ro`);
    }
  }

  const sysPromptFlag = " --append-system-prompt-file /usr/local/share/sys-prompt.txt";
  if (effectiveMode === "ollama") {
    const modelArg = instance.ollamaModel ? ` --model "${instance.ollamaModel.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"` : "";
    const promptArg = prompt ? ` "${prompt.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"` : "";
    const ollamaCmd = `ollama launch claude ${modelArg} -- --dangerously-skip-permissions${sysPromptFlag} ${promptArg}`;
    const cmd = ["/bin/bash", "-c", ollamaCmd];

    const container = await docker.createContainer({
      Image: config.ollamaDockerImage,
      name: `claude-manager-${instance.id}-${Date.now()}`,
      Tty: true,
      OpenStdin: true,
      Cmd: cmd,
      Env: getEnvVars("ollama", "", await getOllamaHost()),
      HostConfig: {
        Binds: binds,
        NanoCpus: instance.cpuLimit * 1e9,
        Memory: instance.memoryLimit * 1024 * 1024,
        CapDrop: ["ALL"],
        CapAdd: ["CHOWN", "FOWNER", "SETUID", "SETGID"],
        SecurityOpt: ["no-new-privileges:false"],
        NetworkMode: "host",
      },
    });

    await db
      .update(instances)
      .set({ containerId: container.id, status: "created", isFullAuto: true, updatedAt: new Date().toISOString() })
      .where(eq(instances.id, instanceId));

    await container.start();


    await db
      .update(instances)
      .set({ status: "running", updatedAt: new Date().toISOString() })
      .where(eq(instances.id, instanceId));
  } else {
    // Claude mode - original behavior
    const claudeCmd = prompt
      ? `claude --dangerously-skip-permissions${sysPromptFlag} "${prompt.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`
      : `claude --dangerously-skip-permissions${sysPromptFlag}`;
    const cmd = ["/bin/bash", "-c", claudeCmd];

    const container = await docker.createContainer({
      Image: config.dockerImage,
      name: `claude-manager-${instance.id}-${Date.now()}`,
      Tty: true,
      OpenStdin: true,
      Cmd: cmd,
      Env: anthropicKey ? [`ANTHROPIC_API_KEY=${anthropicKey}`] : [],
      HostConfig: {
        Binds: binds,
        NanoCpus: instance.cpuLimit * 1e9,
        Memory: instance.memoryLimit * 1024 * 1024,
        CapDrop: ["ALL"],
        CapAdd: ["CHOWN", "FOWNER", "SETUID", "SETGID"],
        SecurityOpt: ["no-new-privileges:false"],
      },
    });

    await db
      .update(instances)
      .set({ containerId: container.id, status: "created", isFullAuto: true, updatedAt: new Date().toISOString() })
      .where(eq(instances.id, instanceId));

    await container.start();


    await db
      .update(instances)
      .set({ status: "running", updatedAt: new Date().toISOString() })
      .where(eq(instances.id, instanceId));
  }
}

export async function transitionToNormal(instanceId: number): Promise<void> {
  await removeContainer(instanceId);

  await db
    .update(instances)
    .set({ isFullAuto: false, updatedAt: new Date().toISOString() })
    .where(eq(instances.id, instanceId));

  const containerId = await createContainer(instanceId);
  const container = docker.getContainer(containerId);
  await container.start();


  await db
    .update(instances)
    .set({ status: "running", updatedAt: new Date().toISOString() })
    .where(eq(instances.id, instanceId));
}

export async function execInContainer(
  containerId: string,
  cmd: string[]
): Promise<string> {
  const container = docker.getContainer(containerId);
  const exec = await container.exec({
    Cmd: cmd,
    AttachStdout: true,
    AttachStderr: true,
  });
  const stream = await exec.start({ hijack: true, stdin: false });

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("end", () => {
      const raw = Buffer.concat(chunks);
      // Dockerode multiplexed streams have 8-byte headers per frame when Tty is false.
      // Strip them to get clean stdout.
      let offset = 0;
      const parts: Buffer[] = [];
      while (offset + 8 <= raw.length) {
        const size = raw.readUInt32BE(offset + 4);
        if (offset + 8 + size > raw.length) break;
        parts.push(raw.subarray(offset + 8, offset + 8 + size));
        offset += 8 + size;
      }
      resolve(parts.length > 0 ? Buffer.concat(parts).toString("utf-8") : raw.toString("utf-8"));
    });
    stream.on("error", reject);
  });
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
