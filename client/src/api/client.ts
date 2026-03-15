import type {
  Instance,
  CreateInstanceRequest,
  UpdateInstanceRequest,
  ApiKey,
  CreateApiKeyRequest,
  Template,
  CreateTemplateRequest,
  Settings,
} from "@claude-manager/shared";

const BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// Instances
export const fetchInstances = () => request<Instance[]>("/instances");
export const fetchInstance = (id: number) => request<Instance>(`/instances/${id}`);
export const createInstance = (data: CreateInstanceRequest) =>
  request<Instance>("/instances", { method: "POST", body: JSON.stringify(data) });
export const updateInstance = (id: number, data: UpdateInstanceRequest) =>
  request<Instance>(`/instances/${id}`, { method: "PATCH", body: JSON.stringify(data) });
export const deleteInstance = (id: number) =>
  request<void>(`/instances/${id}`, { method: "DELETE" });
export const startInstance = (id: number) =>
  request<Instance>(`/instances/${id}/start`, { method: "POST" });
export const stopInstance = (id: number) =>
  request<Instance>(`/instances/${id}/stop`, { method: "POST" });
export const fullAutoInstance = (id: number) =>
  request<Instance>(`/instances/${id}/full-auto`, { method: "POST" });
export const normalModeInstance = (id: number) =>
  request<Instance>(`/instances/${id}/normal`, { method: "POST" });

// API Keys
export const fetchApiKeys = () => request<ApiKey[]>("/keys");
export const createApiKey = (data: CreateApiKeyRequest) =>
  request<ApiKey>("/keys", { method: "POST", body: JSON.stringify(data) });
export const deleteApiKey = (id: number) =>
  request<void>(`/keys/${id}`, { method: "DELETE" });

// Templates
export const fetchTemplates = () => request<Template[]>("/templates");
export const createTemplate = (data: CreateTemplateRequest) =>
  request<Template>("/templates", { method: "POST", body: JSON.stringify(data) });
export const deleteTemplate = (id: number) =>
  request<void>(`/templates/${id}`, { method: "DELETE" });

// Global Settings
export const fetchSettings = () => request<Settings>("/settings");
export const updateSettings = (data: Partial<Settings>) =>
  request<Settings>("/settings", { method: "PUT", body: JSON.stringify(data) });
