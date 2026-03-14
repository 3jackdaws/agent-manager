// Instance status
export type InstanceStatus = "created" | "running" | "stopped" | "error";

// API types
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
  templateId: number | null;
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
  templateId?: number;
}

export interface UpdateInstanceRequest {
  name?: string;
  mountPath?: string;
  cpuLimit?: number;
  memoryLimit?: number;
  initialPrompt?: string;
  apiKeyId?: number;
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

export interface Template {
  id: number;
  name: string;
  description: string;
  mountPath: string;
  cpuLimit: number;
  memoryLimit: number;
  createdAt: string;
}

export interface CreateTemplateRequest {
  name: string;
  description?: string;
  mountPath: string;
  cpuLimit?: number;
  memoryLimit?: number;
}

export interface Settings {
  defaultPrompt: string;
  fullAutoPrompt: string;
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
