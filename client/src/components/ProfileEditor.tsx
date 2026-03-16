import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  useProfile,
  useCreateProfile,
  useUpdateProfile,
  useUpdateProfileFile,
} from "../hooks/useProfiles.ts";

export default function ProfileEditor() {
  const { dirName: paramDirName } = useParams<{ dirName: string }>();
  const isNew = !paramDirName;
  const navigate = useNavigate();

  const { data: existing, isLoading } = useProfile(paramDirName ?? "");
  const createMut = useCreateProfile();
  const updateMut = useUpdateProfile();
  const fileMut = useUpdateProfileFile();

  const [dirName, setDirName] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [mounts, setMounts] = useState<string[]>([""]);
  const [cpuLimit, setCpuLimit] = useState("");
  const [memoryLimit, setMemoryLimit] = useState("");
  const [mountUserSkills, setMountUserSkills] = useState(false);

  const [prompt, setPrompt] = useState("");
  const [fullAutoPrompt, setFullAutoPrompt] = useState("");
  const [claudeConfig, setClaudeConfig] = useState("");
  const [claudeAutoConfig, setClaudeAutoConfig] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [savedIndicator, setSavedIndicator] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setDirName(existing.dirName);
      setName(existing.name);
      setDescription(existing.description);
      setMounts(existing.mounts.length ? existing.mounts : [""]);
      setCpuLimit(existing.cpuLimit?.toString() ?? "");
      setMemoryLimit(existing.memoryLimit?.toString() ?? "");
      setMountUserSkills(existing.mountUserSkills);
      setPrompt(existing.prompt ?? "");
      setFullAutoPrompt(existing.fullAutoPrompt ?? "");
      setClaudeConfig(existing.claudeConfig ?? "");
      setClaudeAutoConfig(existing.claudeAutoConfig ?? "");
    }
  }, [existing]);

  const showSaved = (key: string) => {
    setSavedIndicator(key);
    setTimeout(() => setSavedIndicator((cur) => (cur === key ? null : cur)), 2000);
  };

  const handleSaveProfile = async () => {
    setError(null);
    setSavedIndicator(null);
    try {
      const filteredMounts = mounts.filter((m) => m.trim());
      if (isNew) {
        await createMut.mutateAsync({
          dirName,
          name,
          description,
          mounts: filteredMounts,
          cpuLimit: cpuLimit ? Number(cpuLimit) : undefined,
          memoryLimit: memoryLimit ? Number(memoryLimit) : undefined,
          mountUserSkills,
        });
        navigate(`/profiles/${dirName}`);
      } else {
        await updateMut.mutateAsync({
          dirName: paramDirName!,
          data: {
            name,
            description,
            mounts: filteredMounts,
            cpuLimit: cpuLimit ? Number(cpuLimit) : undefined,
            memoryLimit: memoryLimit ? Number(memoryLimit) : undefined,
            mountUserSkills,
          },
        });
        showSaved("profile");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error");
    }
  };

  const handleSaveFile = async (fileName: string, content: string) => {
    setError(null);
    setSavedIndicator(null);
    try {
      if (fileName.endsWith(".json") && content.trim()) {
        try {
          JSON.parse(content);
        } catch {
          setError(`Invalid JSON in ${fileName}`);
          return;
        }
      }
      await fileMut.mutateAsync({
        dirName: paramDirName!,
        fileName,
        content: content || null,
      });
      showSaved(fileName);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error");
    }
  };

  if (!isNew && isLoading) return <p className="text-gray-400 p-6">Loading...</p>;

  const inputClass = "w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white text-sm";
  const btnClass = "px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded disabled:opacity-50";
  const sectionClass = "mb-6 p-4 border border-gray-800 rounded-lg bg-gray-900";

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold mb-6">{isNew ? "New Profile" : `Edit: ${name}`}</h1>

      {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

      {/* Section 1: Profile Settings */}
      <div className={sectionClass}>
        <h2 className="text-sm font-medium text-gray-300 mb-3">Profile Settings</h2>
        <div className="flex flex-col gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Directory Name</label>
            <input
              type="text"
              value={dirName}
              onChange={(e) => setDirName(e.target.value)}
              disabled={!isNew}
              placeholder="my-project"
              className={`${inputClass} ${!isNew ? "opacity-50" : ""}`}
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Description</label>
            <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
          </div>

          {/* Mounts */}
          <div>
            <label className="block text-xs text-gray-500 mb-1">Default Mounts</label>
            {mounts.map((m, i) => (
              <div key={i} className="flex gap-2 mb-1">
                <input
                  type="text"
                  value={m}
                  onChange={(e) => {
                    const next = [...mounts];
                    next[i] = e.target.value;
                    setMounts(next);
                  }}
                  placeholder="/path/to/mount"
                  className={inputClass}
                />
                {mounts.length > 1 && (
                  <button
                    onClick={() => setMounts(mounts.filter((_, j) => j !== i))}
                    className="text-red-400 hover:text-red-300 text-sm px-2"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            <button
              onClick={() => setMounts([...mounts, ""])}
              className="text-xs text-blue-400 hover:text-blue-300 mt-1"
            >
              + Add mount
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">CPU Limit</label>
              <input
                type="number"
                value={cpuLimit}
                onChange={(e) => setCpuLimit(e.target.value)}
                placeholder="4"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Memory Limit (MB)</label>
              <input
                type="number"
                value={memoryLimit}
                onChange={(e) => setMemoryLimit(e.target.value)}
                placeholder="8192"
                className={inputClass}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-400">
            <input
              type="checkbox"
              checked={mountUserSkills}
              onChange={(e) => setMountUserSkills(e.target.checked)}
              className="rounded"
              title="Give claude code access to user skills directory (~/.claude/skills)"
            />
            Mount user skills
          </label>

          <div className="flex items-center gap-3">
            <button
              onClick={handleSaveProfile}
              disabled={createMut.isPending || updateMut.isPending}
              className={btnClass}
            >
              {createMut.isPending || updateMut.isPending ? "Saving..." : isNew ? "Create Profile" : "Save Profile"}
            </button>
            {savedIndicator === "profile" && (
              <span className="text-xs text-green-400">Saved</span>
            )}
          </div>
        </div>
      </div>

      {/* Section 2 & 3: Files (only for existing profiles) */}
      {!isNew && (
        <>
          <div className={sectionClass}>
            <h2 className="text-sm font-medium text-gray-300 mb-3">Text Files</h2>
            <FileEditor
              label="prompt.txt"
              value={prompt}
              onChange={setPrompt}
              onSave={() => handleSaveFile("prompt.txt", prompt)}
              saving={fileMut.isPending}
              saved={savedIndicator === "prompt.txt"}
              inputClass={inputClass}
              btnClass={btnClass}
            />
            <FileEditor
              label="fullAutoPrompt.txt"
              value={fullAutoPrompt}
              onChange={setFullAutoPrompt}
              onSave={() => handleSaveFile("fullAutoPrompt.txt", fullAutoPrompt)}
              saving={fileMut.isPending}
              saved={savedIndicator === "fullAutoPrompt.txt"}
              inputClass={inputClass}
              btnClass={btnClass}
            />
          </div>

          <div className={sectionClass}>
            <h2 className="text-sm font-medium text-gray-300 mb-3">JSON Config Files</h2>
            <FileEditor
              label="claude.json"
              value={claudeConfig}
              onChange={setClaudeConfig}
              onSave={() => handleSaveFile("claude.json", claudeConfig)}
              saving={fileMut.isPending}
              saved={savedIndicator === "claude.json"}
              inputClass={inputClass}
              btnClass={btnClass}
            />
            <FileEditor
              label="claude-auto.json"
              value={claudeAutoConfig}
              onChange={setClaudeAutoConfig}
              onSave={() => handleSaveFile("claude-auto.json", claudeAutoConfig)}
              saving={fileMut.isPending}
              saved={savedIndicator === "claude-auto.json"}
              inputClass={inputClass}
              btnClass={btnClass}
            />
          </div>
        </>
      )}
    </div>
  );
}

function FileEditor({
  label,
  value,
  onChange,
  onSave,
  saving,
  saved,
  inputClass,
  btnClass,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onSave: () => void;
  saving: boolean;
  saved: boolean;
  inputClass: string;
  btnClass: string;
}) {
  return (
    <div className="mb-4 last:mb-0">
      <label className="block text-xs text-gray-500 mb-1">{label}</label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={5}
        className={`${inputClass} font-mono`}
      />
      <div className="flex items-center gap-3 mt-1">
        <button onClick={onSave} disabled={saving} className={btnClass}>
          {saving ? "Saving..." : `Save ${label}`}
        </button>
        {saved && <span className="text-xs text-green-400">Saved</span>}
      </div>
    </div>
  );
}
