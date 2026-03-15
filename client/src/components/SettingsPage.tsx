import { useState, useEffect } from "react";
import {
  useApiKeys,
  useCreateApiKey,
  useDeleteApiKey,
  useGlobalSettings,
  useUpdateSettings,
} from "../hooks/useSettings.ts";

export default function SettingsPage() {
  const { data: keys, isLoading } = useApiKeys();
  const createMut = useCreateApiKey();
  const deleteMut = useDeleteApiKey();
  const { data: globalSettings } = useGlobalSettings();
  const updateSettingsMut = useUpdateSettings();

  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [isDefault, setIsDefault] = useState(false);

  const [defaultPrompt, setDefaultPrompt] = useState("");
  const [promptDirty, setPromptDirty] = useState(false);
  const [fullAutoPrompt, setFullAutoPrompt] = useState("");
  const [fullAutoDirty, setFullAutoDirty] = useState(false);
  const [claudeConfigJson, setClaudeConfigJson] = useState("");
  const [claudeConfigDirty, setClaudeConfigDirty] = useState(false);

  useEffect(() => {
    if (globalSettings?.defaultPrompt !== undefined && !promptDirty) {
      setDefaultPrompt(globalSettings.defaultPrompt);
    }
    if (globalSettings?.fullAutoPrompt !== undefined && !fullAutoDirty) {
      setFullAutoPrompt(globalSettings.fullAutoPrompt);
    }
    if (globalSettings?.claudeConfigJson !== undefined && !claudeConfigDirty) {
      setClaudeConfigJson(globalSettings.claudeConfigJson);
    }
  }, [globalSettings?.defaultPrompt, globalSettings?.fullAutoPrompt, globalSettings?.claudeConfigJson, promptDirty, fullAutoDirty, claudeConfigDirty]);

  const handleSavePrompt = async () => {
    await updateSettingsMut.mutateAsync({ defaultPrompt });
    setPromptDirty(false);
  };

  const handleSaveFullAutoPrompt = async () => {
    await updateSettingsMut.mutateAsync({ fullAutoPrompt });
    setFullAutoDirty(false);
  };

  const handleClaudeConfigUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setClaudeConfigJson(reader.result as string);
      setClaudeConfigDirty(true);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleSaveClaudeConfig = async () => {
    await updateSettingsMut.mutateAsync({ claudeConfigJson });
    setClaudeConfigDirty(false);
  };

  const handleClearClaudeConfig = async () => {
    setClaudeConfigJson("");
    setClaudeConfigDirty(false);
    await updateSettingsMut.mutateAsync({ claudeConfigJson: "" });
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

      {/* Default Prompt */}
      <div className="mb-8 p-4 border border-gray-800 rounded-lg bg-gray-900">
        <h2 className="text-sm font-medium text-gray-300 mb-2">Default Initial Prompt</h2>
        <p className="text-xs text-gray-500 mb-3">
          This prompt is sent to Claude immediately when a container starts. Per-instance prompts override this.
        </p>
        <textarea
          value={defaultPrompt}
          onChange={(e) => {
            setDefaultPrompt(e.target.value);
            setPromptDirty(true);
          }}
          rows={4}
          className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white text-sm resize-y"
          placeholder="e.g. You are working on a TypeScript project. Always run tests before committing."
        />
        <div className="flex justify-end mt-2">
          <button
            onClick={handleSavePrompt}
            disabled={!promptDirty || updateSettingsMut.isPending}
            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded disabled:opacity-50"
          >
            {updateSettingsMut.isPending ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      {/* Full-Auto Prompt */}
      <div className="mb-8 p-4 border border-gray-800 rounded-lg bg-gray-900">
        <h2 className="text-sm font-medium text-gray-300 mb-2">Full-Auto Mode Prompt</h2>
        <p className="text-xs text-gray-500 mb-3">
          This prompt is sent to Claude when an instance transitions to full-auto mode (runs with --dangerously-skip-permissions).
        </p>
        <textarea
          value={fullAutoPrompt}
          onChange={(e) => {
            setFullAutoPrompt(e.target.value);
            setFullAutoDirty(true);
          }}
          rows={4}
          className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white text-sm resize-y"
          placeholder="e.g. Continue working autonomously. Run all tests and fix any failures."
        />
        <div className="flex justify-end mt-2">
          <button
            onClick={handleSaveFullAutoPrompt}
            disabled={!fullAutoDirty || updateSettingsMut.isPending}
            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded disabled:opacity-50"
          >
            {updateSettingsMut.isPending ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      {/* Claude Config (.claude.json) */}
      <div className="mb-8 p-4 border border-gray-800 rounded-lg bg-gray-900">
        <h2 className="text-sm font-medium text-gray-300 mb-2">Claude Config (.claude.json)</h2>
        <p className="text-xs text-gray-500 mb-3">
          Upload a .claude.json file to automatically copy into new instance work directories on container creation.
        </p>
        <div className="flex items-center gap-3 mb-3">
          <label className="px-4 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded cursor-pointer">
            Choose file...
            <input
              type="file"
              accept=".json"
              onChange={handleClaudeConfigUpload}
              className="hidden"
            />
          </label>
          {claudeConfigJson && (
            <span className="text-xs text-green-400">File loaded ({Math.round(claudeConfigJson.length / 1024) || '<1'} KB)</span>
          )}
        </div>
        {claudeConfigJson && (
          <pre className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-gray-300 text-xs overflow-auto max-h-48 mb-3">
            {claudeConfigJson}
          </pre>
        )}
        <div className="flex justify-end gap-2">
          {claudeConfigJson && (
            <button
              onClick={handleClearClaudeConfig}
              disabled={updateSettingsMut.isPending}
              className="px-4 py-1.5 bg-red-800 hover:bg-red-700 text-white text-sm rounded disabled:opacity-50"
            >
              Clear
            </button>
          )}
          <button
            onClick={handleSaveClaudeConfig}
            disabled={!claudeConfigDirty || updateSettingsMut.isPending}
            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded disabled:opacity-50"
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
