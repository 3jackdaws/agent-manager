// Instance status
export type InstanceStatus = "created" | "running" | "stopped" | "error";

// API types
// Container mode types
export type ContainerMode = "claude" | "ollama" | "default";

export interface Instance {
  id: number;
  name: string;
  status: InstanceStatus;
  containerId: string | null;
  mountPath: string;
  cpuLimit: number;
  memoryLimit: number;
  initialPrompt: string;
  apiKeyId: number | null;
  profileName: string | null;
  containerMode: ContainerMode;
  ollamaModel: string;
  isFullAuto: boolean;
  lastActivityAt: number | null;
  statusLine: string | null;
  notification: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateInstanceRequest {
  name: string;
  mountPath: string;
  cpuLimit?: number;
  memoryLimit?: number;
  initialPrompt?: string;
  apiKeyId?: number;
  profileName?: string;
  containerMode?: ContainerMode;
  ollamaModel?: string;
}

export interface UpdateInstanceRequest {
  name?: string;
  mountPath?: string;
  cpuLimit?: number;
  memoryLimit?: number;
  initialPrompt?: string;
  apiKeyId?: number;
  containerMode?: ContainerMode;
  ollamaModel?: string;
}

export interface ApiKey {
  id: number;
  label: string;
  isDefault: boolean;
  createdAt: string;
}

export interface CreateApiKeyRequest {
  label: string;
  key: string;
  isDefault?: boolean;
}

export interface Profile {
  dirName: string;
  name: string;
  description: string;
  mounts: string[];
  cpuLimit?: number;
  memoryLimit?: number;
  mountUserSkills: boolean;
  hasPrompt: boolean;
  hasFullAutoPrompt: boolean;
  hasClaudeConfig: boolean;
  hasClaudeAutoConfig: boolean;
}

export interface ProfileDetail extends Profile {
  prompt: string | null;
  fullAutoPrompt: string | null;
  claudeConfig: string | null;
  claudeAutoConfig: string | null;
}

export interface CreateProfileRequest {
  dirName: string;
  name: string;
  description: string;
  mounts: string[];
  cpuLimit?: number;
  memoryLimit?: number;
  mountUserSkills: boolean;
}

export interface UpdateProfileRequest {
  name?: string;
  description?: string;
  mounts?: string[];
  cpuLimit?: number;
  memoryLimit?: number;
  mountUserSkills?: boolean;
}

export interface Settings {
  profilesDir: string;
  ollamaHost: string;
}

// WebSocket binary protocol message types
export const WS_MSG = {
  INPUT: 0x01,
  OUTPUT: 0x02,
  RESIZE: 0x03,
  STATUS: 0x04,
} as const;

export interface WsResizePayload {
  cols: number;
  rows: number;
}

export interface WsStatusPayload {
  status: InstanceStatus;
}
