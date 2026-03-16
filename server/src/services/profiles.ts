import { readdir, readFile, writeFile, mkdir, access, rm, unlink } from "node:fs/promises";
import { join } from "node:path";
import { db } from "../db/index.js";
import { settings } from "../db/schema.js";
import { eq } from "drizzle-orm";
import type { Profile, ProfileDetail, CreateProfileRequest, UpdateProfileRequest } from "@claude-manager/shared";

async function getProfilesDir(): Promise<string | null> {
  const [row] = await db
    .select()
    .from(settings)
    .where(eq(settings.key, "profilesDir"));
  return row?.value || null;
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

export async function listProfiles(): Promise<Profile[]> {
  const profilesDir = await getProfilesDir();
  if (!profilesDir) return [];

  let entries: string[];
  try {
    const dirents = await readdir(profilesDir, { withFileTypes: true });
    entries = dirents.filter((d) => d.isDirectory()).map((d) => d.name);
  } catch {
    return [];
  }

  const profiles: Profile[] = [];
  for (const dirName of entries) {
    const profileJsonPath = join(profilesDir, dirName, "profile.json");
    try {
      const raw = await readFile(profileJsonPath, "utf-8");
      const data = JSON.parse(raw);
      const dir = join(profilesDir, dirName);
      profiles.push({
        dirName,
        name: data.name ?? dirName,
        description: data.description ?? "",
        mounts: Array.isArray(data.mounts) ? data.mounts : [],
        cpuLimit: data.cpuLimit,
        memoryLimit: data.memoryLimit,
        mountUserSkills: data.mountUserSkills ?? false,
        hasPrompt: await fileExists(join(dir, "prompt.txt")),
        hasFullAutoPrompt: await fileExists(join(dir, "fullAutoPrompt.txt")),
        hasClaudeConfig: await fileExists(join(dir, "claude.json")),
        hasClaudeAutoConfig: await fileExists(join(dir, "claude-auto.json")),
      });
    } catch {
      // skip directories without valid profile.json
    }
  }

  return profiles;
}

export async function getProfilePrompt(dirName: string): Promise<string | null> {
  const profilesDir = await getProfilesDir();
  if (!profilesDir) return null;
  try {
    return await readFile(join(profilesDir, dirName, "prompt.txt"), "utf-8");
  } catch {
    return null;
  }
}

export async function getProfileFullAutoPrompt(dirName: string): Promise<string | null> {
  const profilesDir = await getProfilesDir();
  if (!profilesDir) return null;
  try {
    return await readFile(join(profilesDir, dirName, "fullAutoPrompt.txt"), "utf-8");
  } catch {
    return null;
  }
}

export async function getProfileClaudeConfig(dirName: string): Promise<string | null> {
  const profilesDir = await getProfilesDir();
  if (!profilesDir) return null;
  try {
    return await readFile(join(profilesDir, dirName, "claude.json"), "utf-8");
  } catch {
    return null;
  }
}

export async function getProfileClaudeAutoConfig(dirName: string): Promise<string | null> {
  const profilesDir = await getProfilesDir();
  if (!profilesDir) return null;
  try {
    return await readFile(join(profilesDir, dirName, "claude-auto.json"), "utf-8");
  } catch {
    return null;
  }
}

export async function createExampleProfile(): Promise<string> {
  const profilesDir = await getProfilesDir();
  if (!profilesDir) throw new Error("Profiles directory is not configured");

  const dirName = "example-project";
  const dir = join(profilesDir, dirName);

  if (await fileExists(join(dir, "profile.json"))) {
    throw new Error(`Profile "${dirName}" already exists`);
  }

  await mkdir(dir, { recursive: true });

  await writeFile(
    join(dir, "profile.json"),
    JSON.stringify(
      {
        name: "Example Project",
        description: "An example profile to get started",
        mounts: ["/path/to/your/project"],
        cpuLimit: 4,
        memoryLimit: 8192,
        mountUserSkills: false,
      },
      null,
      2,
    ) + "\n",
    "utf-8",
  );

  await writeFile(
    join(dir, "prompt.txt"),
    "You are working on Example Project. Follow the existing code style and run tests before committing.\n",
    "utf-8",
  );

  await writeFile(
    join(dir, "fullAutoPrompt.txt"),
    "Continue working autonomously on the current task. Run all tests and fix any failures before finishing.\n",
    "utf-8",
  );

  await writeFile(
    join(dir, "claude.json"),
    JSON.stringify(
      {
        permissions: {
          allow: ["Bash(npm test)", "Bash(npm run lint)"],
          deny: ["Bash(rm -rf *)"],
        },
      },
      null,
      2,
    ) + "\n",
    "utf-8",
  );

  await writeFile(
    join(dir, "claude-auto.json"),
    JSON.stringify(
      {
        permissions: {
          allow: ["Bash(npm test)", "Bash(npm run lint)", "Bash(npm run build)"],
          deny: ["Bash(rm -rf *)"],
        },
      },
      null,
      2,
    ) + "\n",
    "utf-8",
  );

  return dirName;
}

const ALLOWED_FILES = ["prompt.txt", "fullAutoPrompt.txt", "claude.json", "claude-auto.json"];

export function validateDirName(dirName: string): void {
  if (!dirName || dirName.includes("/") || dirName.includes("..") || dirName.includes("\\")) {
    throw new Error("Invalid directory name");
  }
}

export async function getProfile(dirName: string): Promise<ProfileDetail | null> {
  validateDirName(dirName);
  const profilesDir = await getProfilesDir();
  if (!profilesDir) return null;

  const dir = join(profilesDir, dirName);
  const profileJsonPath = join(dir, "profile.json");
  try {
    const raw = await readFile(profileJsonPath, "utf-8");
    const data = JSON.parse(raw);

    const readOptional = async (fileName: string): Promise<string | null> => {
      try {
        return await readFile(join(dir, fileName), "utf-8");
      } catch {
        return null;
      }
    };

    return {
      dirName,
      name: data.name ?? dirName,
      description: data.description ?? "",
      mounts: Array.isArray(data.mounts) ? data.mounts : [],
      cpuLimit: data.cpuLimit,
      memoryLimit: data.memoryLimit,
      mountUserSkills: data.mountUserSkills ?? false,
      hasPrompt: await fileExists(join(dir, "prompt.txt")),
      hasFullAutoPrompt: await fileExists(join(dir, "fullAutoPrompt.txt")),
      hasClaudeConfig: await fileExists(join(dir, "claude.json")),
      hasClaudeAutoConfig: await fileExists(join(dir, "claude-auto.json")),
      prompt: await readOptional("prompt.txt"),
      fullAutoPrompt: await readOptional("fullAutoPrompt.txt"),
      claudeConfig: await readOptional("claude.json"),
      claudeAutoConfig: await readOptional("claude-auto.json"),
    };
  } catch {
    return null;
  }
}

export async function createProfile(data: CreateProfileRequest): Promise<ProfileDetail> {
  validateDirName(data.dirName);
  const profilesDir = await getProfilesDir();
  if (!profilesDir) throw new Error("Profiles directory is not configured");

  const dir = join(profilesDir, data.dirName);
  if (await fileExists(join(dir, "profile.json"))) {
    throw new Error(`Profile "${data.dirName}" already exists`);
  }

  await mkdir(dir, { recursive: true });

  const profileData = {
    name: data.name,
    description: data.description,
    mounts: data.mounts,
    cpuLimit: data.cpuLimit,
    memoryLimit: data.memoryLimit,
    mountUserSkills: data.mountUserSkills,
  };

  await writeFile(join(dir, "profile.json"), JSON.stringify(profileData, null, 2) + "\n", "utf-8");

  return (await getProfile(data.dirName))!;
}

export async function updateProfile(dirName: string, data: UpdateProfileRequest): Promise<ProfileDetail> {
  validateDirName(dirName);
  const profilesDir = await getProfilesDir();
  if (!profilesDir) throw new Error("Profiles directory is not configured");

  const profileJsonPath = join(profilesDir, dirName, "profile.json");
  let existing: Record<string, unknown>;
  try {
    existing = JSON.parse(await readFile(profileJsonPath, "utf-8"));
  } catch {
    throw new Error(`Profile "${dirName}" not found`);
  }

  const merged = { ...existing, ...data };
  await writeFile(profileJsonPath, JSON.stringify(merged, null, 2) + "\n", "utf-8");

  return (await getProfile(dirName))!;
}

export async function deleteProfile(dirName: string): Promise<void> {
  validateDirName(dirName);
  const profilesDir = await getProfilesDir();
  if (!profilesDir) throw new Error("Profiles directory is not configured");

  const dir = join(profilesDir, dirName);
  if (!(await fileExists(join(dir, "profile.json")))) {
    throw new Error(`Profile "${dirName}" not found`);
  }

  await rm(dir, { recursive: true, force: true });
}

export async function updateProfileFile(dirName: string, fileName: string, content: string | null): Promise<void> {
  validateDirName(dirName);
  if (!ALLOWED_FILES.includes(fileName)) {
    throw new Error(`File "${fileName}" is not allowed`);
  }

  const profilesDir = await getProfilesDir();
  if (!profilesDir) throw new Error("Profiles directory is not configured");

  const filePath = join(profilesDir, dirName, fileName);
  if (content === null || content === "") {
    try {
      await unlink(filePath);
    } catch {
      // file didn't exist, that's fine
    }
  } else {
    await writeFile(filePath, content, "utf-8");
  }
}

export async function getProfileMountUserSkills(dirName: string): Promise<boolean> {
  const profilesDir = await getProfilesDir();
  if (!profilesDir) return false;
  try {
    const raw = await readFile(join(profilesDir, dirName, "profile.json"), "utf-8");
    const data = JSON.parse(raw);
    return data.mountUserSkills ?? false;
  } catch {
    return false;
  }
}
