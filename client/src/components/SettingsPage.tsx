import { useState, useEffect } from "react";
import {
  useApiKeys,
  useCreateApiKey,
  useDeleteApiKey,
  useGlobalSettings,
  useUpdateSettings,
} from "../hooks/useSettings.ts";
import { createExampleProfile } from "../api/client.ts";

export default function SettingsPage() {
  const { data: keys, isLoading } = useApiKeys();
  const createMut = useCreateApiKey();
  const deleteMut = useDeleteApiKey();
  const { data: globalSettings } = useGlobalSettings();
  const updateSettingsMut = useUpdateSettings();

  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [isDefault, setIsDefault] = useState(false);

  const [profilesDir, setProfilesDir] = useState("");
  const [profilesDirDirty, setProfilesDirDirty] = useState(false);
  const [exampleStatus, setExampleStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [exampleError, setExampleError] = useState("");

  const [ollamaHost, setOllamaHost] = useState("");
  const [ollamaHostDirty, setOllamaHostDirty] = useState(false);

  useEffect(() => {
    if (globalSettings?.profilesDir !== undefined && !profilesDirDirty) {
      setProfilesDir(globalSettings.profilesDir);
    }
  }, [globalSettings?.profilesDir, profilesDirDirty]);

  useEffect(() => {
    if (globalSettings?.ollamaHost !== undefined && !ollamaHostDirty) {
      setOllamaHost(globalSettings.ollamaHost);
    }
  }, [globalSettings?.ollamaHost, ollamaHostDirty]);

  const handleSaveProfilesDir = async () => {
    await updateSettingsMut.mutateAsync({ profilesDir });
    setProfilesDirDirty(false);
  };

  const handleSaveOllamaHost = async () => {
    await updateSettingsMut.mutateAsync({ ollamaHost });
    setOllamaHostDirty(false);
  };

  const handleCreateExample = async () => {
    setExampleStatus("loading");
    setExampleError("");
    try {
      await createExampleProfile();
      setExampleStatus("done");
    } catch (err: unknown) {
      setExampleError(err instanceof Error ? err.message : "Unknown error");
      setExampleStatus("error");
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await createMut.mutateAsync({ label, key, isDefault });
    setLabel("");
    setKey("");
    setIsDefault(false);
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold mb-6">Settings</h1>

      {/* Profiles Directory */}
      <div className="mb-8 p-4 border border-gray-800 rounded-lg bg-gray-900">
        <h2 className="text-sm font-medium text-gray-300 mb-2">Profiles Directory</h2>
        <p className="text-xs text-gray-500 mb-3">
          Path to a directory containing profile subdirectories. Each profile bundles prompts, claude.json, and mount paths together.
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={profilesDir}
            onChange={(e) => {
              setProfilesDir(e.target.value);
              setProfilesDirDirty(true);
            }}
            className="flex-1 px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white text-sm"
            placeholder="/Users/you/claude-profiles"
          />
          <button
            onClick={handleSaveProfilesDir}
            disabled={!profilesDirDirty || updateSettingsMut.isPending}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded disabled:opacity-50"
          >
            {updateSettingsMut.isPending ? "Saving..." : "Save"}
          </button>
        </div>
        {profilesDir && !profilesDirDirty && (
          <div className="mt-3 flex items-center gap-3">
            <button
              onClick={handleCreateExample}
              disabled={exampleStatus === "loading"}
              className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded disabled:opacity-50"
            >
              {exampleStatus === "loading" ? "Creating..." : "Create Example Profile"}
            </button>
            {exampleStatus === "done" && (
              <span className="text-xs text-green-400">Created example-project/</span>
            )}
            {exampleStatus === "error" && (
              <span className="text-xs text-red-400">{exampleError}</span>
            )}
          </div>
        )}
      </div>

      {/* Ollama Host */}
      <div className="mb-8 p-4 border border-gray-800 rounded-lg bg-gray-900">
        <h2 className="text-sm font-medium text-gray-300 mb-2">Ollama Host</h2>
        <p className="text-xs text-gray-500 mb-3">
          The host address for the Ollama server. Passed as OLLAMA_HOST to ollama containers.
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={ollamaHost}
            onChange={(e) => {
              setOllamaHost(e.target.value);
              setOllamaHostDirty(true);
            }}
            className="flex-1 px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white text-sm"
            placeholder="http://host.docker.internal:11434"
          />
          <button
            onClick={handleSaveOllamaHost}
            disabled={!ollamaHostDirty || updateSettingsMut.isPending}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded disabled:opacity-50"
          >
            {updateSettingsMut.isPending ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      <h2 className="text-xl font-bold mb-4">API Keys</h2>

      {/* Add key form */}
      <form onSubmit={handleAdd} className="flex flex-col gap-3 mb-8 p-4 border border-gray-800 rounded-lg bg-gray-900">
        <h2 className="text-sm font-medium text-gray-300">Add API Key</h2>
        <div className="grid grid-cols-2 gap-3">
          <input
            type="text"
            placeholder="Label (e.g. Personal)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            required
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white text-sm"
          />
          <input
            type="password"
            placeholder="sk-ant-..."
            value={key}
            onChange={(e) => setKey(e.target.value)}
            required
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white text-sm"
          />
        </div>
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm text-gray-400">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded"
            />
            Set as default
          </label>
          <button
            type="submit"
            disabled={createMut.isPending}
            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded disabled:opacity-50"
          >
            Add Key
          </button>
        </div>
      </form>

      {/* Key list */}
      {isLoading ? (
        <p className="text-gray-400">Loading...</p>
      ) : !keys?.length ? (
        <p className="text-gray-500 text-center py-8">No API keys configured</p>
      ) : (
        <div className="flex flex-col gap-2">
          {keys.map((k) => (
            <div
              key={k.id}
              className="flex items-center justify-between px-4 py-3 border border-gray-800 rounded-lg bg-gray-900"
            >
              <div>
                <span className="text-white font-medium">{k.label}</span>
                {k.isDefault && (
                  <span className="ml-2 px-1.5 py-0.5 text-xs bg-blue-800 text-blue-200 rounded">
                    default
                  </span>
                )}
                <p className="text-xs text-gray-500 mt-0.5">
                  Added {new Date(k.createdAt).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={() => {
                  if (confirm("Delete this API key?")) deleteMut.mutate(k.id);
                }}
                disabled={deleteMut.isPending}
                className="text-red-400 hover:text-red-300 text-sm disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
