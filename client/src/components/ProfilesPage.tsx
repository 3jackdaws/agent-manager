import { Link } from "react-router-dom";
import { useProfiles, useDeleteProfile } from "../hooks/useProfiles.ts";

export default function ProfilesPage() {
  const { data: profiles, isLoading } = useProfiles();
  const deleteMut = useDeleteProfile();

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Profiles</h1>
        <Link
          to="/profiles/new"
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded"
        >
          New Profile
        </Link>
      </div>

      {isLoading ? (
        <p className="text-gray-400">Loading...</p>
      ) : !profiles?.length ? (
        <p className="text-gray-500 text-center py-8">No profiles found</p>
      ) : (
        <div className="flex flex-col gap-3">
          {profiles.map((p) => (
            <div
              key={p.dirName}
              className="p-4 border border-gray-800 rounded-lg bg-gray-900 flex items-start justify-between"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-white font-medium">{p.name}</span>
                  <span className="text-xs text-gray-500">{p.dirName}/</span>
                </div>
                {p.description && (
                  <p className="text-sm text-gray-400 mt-1">{p.description}</p>
                )}
                <div className="flex gap-3 mt-2 text-xs text-gray-500">
                  <span>{p.mounts.length} mount{p.mounts.length !== 1 ? "s" : ""}</span>
                  {p.cpuLimit && <span>{p.cpuLimit} CPU</span>}
                  {p.memoryLimit && <span>{p.memoryLimit} MB</span>}
                  {p.mountUserSkills && <span>User skills</span>}
                </div>
              </div>
              <div className="flex gap-2 ml-4">
                <Link
                  to={`/profiles/${p.dirName}`}
                  className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded"
                >
                  Edit
                </Link>
                <button
                  onClick={() => {
                    if (confirm(`Delete profile "${p.name}"?`)) {
                      deleteMut.mutate(p.dirName);
                    }
                  }}
                  disabled={deleteMut.isPending}
                  className="text-red-400 hover:text-red-300 text-sm px-3 py-1.5 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
