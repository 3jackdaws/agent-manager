import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCreateInstance } from "../hooks/useInstances.ts";
import { useApiKeys } from "../hooks/useSettings.ts";
import { useProfiles } from "../hooks/useProfiles.ts";
import type { ContainerMode, Profile } from "@claude-manager/shared";

export default function InstanceForm() {
  const navigate = useNavigate();
  const createMut = useCreateInstance();
  const { data: apiKeys } = useApiKeys();
  const { data: profiles } = useProfiles();

  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [mountPath, setMountPath] = useState("");
  const [cpuLimit, setCpuLimit] = useState(2);
  const [memoryLimit, setMemoryLimit] = useState(4096);
  const [initialPrompt, setInitialPrompt] = useState("");
  const [apiKeyId, setApiKeyId] = useState<number | undefined>(undefined);
  const [containerMode, setContainerMode] = useState<ContainerMode>("default");
  const [ollamaModel, setOllamaModel] = useState("");

  const handleProfileChange = (dirName: string) => {
    if (!dirName) {
      setSelectedProfile(null);
      return;
    }
    const profile = profiles?.find((p) => p.dirName === dirName) ?? null;
    setSelectedProfile(profile);
    if (profile) {
      if (profile.mounts[0]) setMountPath(profile.mounts[0]);
      if (profile.cpuLimit) setCpuLimit(profile.cpuLimit);
      if (profile.memoryLimit) setMemoryLimit(profile.memoryLimit);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await createMut.mutateAsync({
      name,
      mountPath,
      cpuLimit,
      memoryLimit,
      initialPrompt: initialPrompt || undefined,
      apiKeyId,
      profileName: selectedProfile?.dirName,
      containerMode,
      ollamaModel: containerMode === "ollama" ? ollamaModel : undefined,
    });
    navigate("/");
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold mb-6">Create Instance</h1>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {profiles && profiles.length > 0 && (
          <label className="flex flex-col gap-1">
            <span className="text-sm text-gray-300">Profile</span>
            <select
              value={selectedProfile?.dirName ?? ""}
              onChange={(e) => handleProfileChange(e.target.value)}
              className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white"
            >
              <option value="">None</option>
              {profiles.map((p) => (
                <option key={p.dirName} value={p.dirName}>
                  {p.name}{p.description ? ` — ${p.description}` : ""}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="flex flex-col gap-1">
          <span className="text-sm text-gray-300">Name</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white"
            placeholder="my-project"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm text-gray-300">Mount Path</span>
          <input
            type="text"
            value={mountPath}
            onChange={(e) => setMountPath(e.target.value)}
            required
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white"
            placeholder="/Users/you/project"
          />
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="flex flex-col gap-1">
            <span className="text-sm text-gray-300">CPU Limit (cores)</span>
            <input
              type="number"
              value={cpuLimit}
              onChange={(e) => setCpuLimit(Number(e.target.value))}
              min={1}
              max={16}
              className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm text-gray-300">Memory Limit (MB)</span>
            <input
              type="number"
              value={memoryLimit}
              onChange={(e) => setMemoryLimit(Number(e.target.value))}
              min={256}
              step={256}
              className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-sm text-gray-300">Initial Prompt</span>
          {selectedProfile?.hasPrompt && (
            <span className="text-xs text-gray-500">
              Leave blank to use profile prompt, or enter text to override
            </span>
          )}
          <textarea
            value={initialPrompt}
            onChange={(e) => setInitialPrompt(e.target.value)}
            rows={3}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white text-sm resize-y"
            placeholder="Sent to Claude immediately when the container starts (optional)"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm text-gray-300">API Key</span>
          <select
            value={apiKeyId ?? ""}
            onChange={(e) => setApiKeyId(e.target.value ? Number(e.target.value) : undefined)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white"
          >
            <option value="">None</option>
            {apiKeys?.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label} {k.isDefault ? "(default)" : ""}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm text-gray-300">Container Mode</span>
          <select
            value={containerMode}
            onChange={(e) => setContainerMode(e.target.value as ContainerMode)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white"
          >
            <option value="default">Default (use global setting)</option>
            <option value="claude">Claude</option>
            <option value="ollama">Ollama</option>
          </select>
        </label>

        {containerMode === "ollama" && (
          <label className="flex flex-col gap-1">
            <span className="text-sm text-gray-300">Ollama Model</span>
            <input
              type="text"
              value={ollamaModel}
              onChange={(e) => setOllamaModel(e.target.value)}
              className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white"
              placeholder="llama3"
            />
          </label>
        )}

        {createMut.isError && (
          <p className="text-red-400 text-sm">{(createMut.error as Error).message}</p>
        )}

        <div className="flex gap-3 mt-2">
          <button
            type="submit"
            disabled={createMut.isPending}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded disabled:opacity-50"
          >
            {createMut.isPending ? "Creating..." : "Create"}
          </button>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
