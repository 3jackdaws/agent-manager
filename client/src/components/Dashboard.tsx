import { Link } from "react-router-dom";
import { useInstances, useDeleteInstance, useStartInstance, useStopInstance } from "../hooks/useInstances.ts";
import type { Instance } from "@claude-manager/shared";

const statusColors: Record<string, string> = {
  created: "bg-gray-600",
  running: "bg-green-600",
  stopped: "bg-red-600",
  error: "bg-yellow-600",
};

function InstanceCard({ instance }: { instance: Instance }) {
  const deleteMut = useDeleteInstance();
  const startMut = useStartInstance();
  const stopMut = useStopInstance();
  const busy = deleteMut.isPending || startMut.isPending || stopMut.isPending;

  return (
    <div className="border border-gray-800 rounded-lg p-4 bg-gray-900 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Link
          to={`/instances/${instance.id}`}
          className="text-lg font-medium text-white hover:text-blue-400"
        >
          {instance.name}
        </Link>
        <span
          className={`px-2 py-0.5 rounded text-xs font-medium text-white ${statusColors[instance.status]}`}
        >
          {instance.status}
        </span>
      </div>
      <p className="text-sm text-gray-400 truncate">{instance.mountPath}</p>
      <div className="text-xs text-gray-500">
        CPU: {instance.cpuLimit} cores | RAM: {instance.memoryLimit} MB
      </div>
      <div className="flex gap-2 mt-auto">
        {instance.status !== "running" ? (
          <button
            onClick={() => startMut.mutate(instance.id)}
            disabled={busy}
            className="px-3 py-1.5 bg-green-700 hover:bg-green-600 text-white text-sm rounded disabled:opacity-50"
          >
            Start
          </button>
        ) : (
          <>
            <Link
              to={`/instances/${instance.id}`}
              className="px-3 py-1.5 bg-blue-700 hover:bg-blue-600 text-white text-sm rounded"
            >
              Terminal
            </Link>
            <button
              onClick={() => stopMut.mutate(instance.id)}
              disabled={busy}
              className="px-3 py-1.5 bg-yellow-700 hover:bg-yellow-600 text-white text-sm rounded disabled:opacity-50"
            >
              Stop
            </button>
          </>
        )}
        <button
          onClick={() => {
            if (confirm("Delete this instance?")) deleteMut.mutate(instance.id);
          }}
          disabled={busy}
          className="px-3 py-1.5 bg-red-800 hover:bg-red-700 text-white text-sm rounded ml-auto disabled:opacity-50"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: instances, isLoading } = useInstances();

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Instances</h1>
        <Link
          to="/instances/new"
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded text-sm"
        >
          New Instance
        </Link>
      </div>

      {isLoading ? (
        <p className="text-gray-400">Loading...</p>
      ) : !instances?.length ? (
        <div className="text-center py-16 text-gray-500">
          <p className="text-lg mb-2">No instances yet</p>
          <Link to="/instances/new" className="text-blue-400 hover:underline">
            Create your first instance
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {instances.map((inst) => (
            <InstanceCard key={inst.id} instance={inst} />
          ))}
        </div>
      )}
    </div>
  );
}
