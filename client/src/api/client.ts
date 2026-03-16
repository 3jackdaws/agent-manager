import type {
  Instance,
  CreateInstanceRequest,
  UpdateInstanceRequest,
  ApiKey,
  CreateApiKeyRequest,
  Profile,
  ProfileDetail,
  CreateProfileRequest,
  UpdateProfileRequest,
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
export const dismissNotification = (id: number) =>
  request<void>(`/instances/${id}/dismiss-notification`, { method: "POST" });

// API Keys
export const fetchApiKeys = () => request<ApiKey[]>("/keys");
export const createApiKey = (data: CreateApiKeyRequest) =>
  request<ApiKey>("/keys", { method: "POST", body: JSON.stringify(data) });
export const deleteApiKey = (id: number) =>
  request<void>(`/keys/${id}`, { method: "DELETE" });

// Profiles
export const fetchProfiles = () => request<Profile[]>("/profiles");
export const fetchProfile = (dirName: string) => request<ProfileDetail>(`/profiles/${dirName}`);
export const createProfile = (data: CreateProfileRequest) =>
  request<ProfileDetail>("/profiles", { method: "POST", body: JSON.stringify(data) });
export const updateProfile = (dirName: string, data: UpdateProfileRequest) =>
  request<ProfileDetail>(`/profiles/${dirName}`, { method: "PATCH", body: JSON.stringify(data) });
export const deleteProfile = (dirName: string) =>
  request<void>(`/profiles/${dirName}`, { method: "DELETE" });
export const updateProfileFile = (dirName: string, fileName: string, content: string | null) =>
  request<void>(`/profiles/${dirName}/files/${fileName}`, { method: "PUT", body: JSON.stringify({ content }) });
export const createExampleProfile = () =>
  request<{ dirName: string }>("/profiles/example", { method: "POST" });

// Global Settings
export const fetchSettings = () => request<Settings>("/settings");
export const updateSettings = (data: Partial<Settings>) =>
  request<Settings>("/settings", { method: "PUT", body: JSON.stringify(data) });
