import { useState, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import { useInstance, useStartInstance, useStopInstance, useFullAutoInstance } from "../hooks/useInstances.ts";
import TerminalView from "./Terminal.tsx";

export default function InstancePage() {
  const { id } = useParams<{ id: string }>();
  const instanceId = parseInt(id!);
  const { data: instance, isLoading } = useInstance(instanceId);
  const startMut = useStartInstance();
  const stopMut = useStopInstance();
  const fullAutoMut = useFullAutoInstance();

  // Track whether we've ever been running, so the terminal stays mounted
  // during transitions (full-auto restarts the container briefly)
  const [transitioning, setTransitioning] = useState(false);
  const wasRunningRef = useRef(false);
  if (instance?.status === "running") wasRunningRef.current = true;
  if (instance?.status === "stopped" && !transitioning) wasRunningRef.current = false;

  const showTerminal = instance?.status === "running" || transitioning;

  const handleFullAuto = () => {
    if (!confirm("This will restart the container in full-auto mode with no permission checks. Continue?")) return;
    setTransitioning(true);
    fullAutoMut.mutate(instanceId, {
      onSettled: () => setTransitioning(false),
    });
  };

  if (isLoading) return <p className="p-6 text-gray-400">Loading...</p>;
  if (!instance) return <p className="p-6 text-red-400">Instance not found</p>;

  return (
    <div className="flex flex-col h-[calc(100vh-57px)]">
      {/* Header bar */}
      <div className="flex items-center gap-4 px-4 py-3 border-b border-gray-800 bg-gray-900 shrink-0">
        <Link to="/" className="text-gray-400 hover:text-white text-sm">
          &larr; Back
        </Link>
        <h2 className="text-lg font-medium">{instance.name}</h2>
        <span
          className={`px-2 py-0.5 rounded text-xs text-white ${
            instance.status === "running"
              ? "bg-green-600"
              : transitioning
                ? "bg-purple-600"
                : "bg-gray-600"
          }`}
        >
          {transitioning ? "transitioning" : instance.status}
        </span>
        <div className="ml-auto flex gap-2">
          {instance.status === "running" && !transitioning && (
            <button
              onClick={handleFullAuto}
              disabled={fullAutoMut.isPending}
              className="px-3 py-1 bg-purple-700 hover:bg-purple-600 text-white text-sm rounded disabled:opacity-50"
            >
              Transition to Full-Auto Mode
            </button>
          )}
          {instance.status !== "running" && !transitioning ? (
            <button
              onClick={() => startMut.mutate(instanceId)}
              disabled={startMut.isPending}
              className="px-3 py-1 bg-green-700 hover:bg-green-600 text-white text-sm rounded disabled:opacity-50"
            >
              Start
            </button>
          ) : (
            !transitioning && (
              <button
                onClick={() => stopMut.mutate(instanceId)}
                disabled={stopMut.isPending}
                className="px-3 py-1 bg-yellow-700 hover:bg-yellow-600 text-white text-sm rounded disabled:opacity-50"
              >
                Stop
              </button>
            )
          )}
        </div>
      </div>

      {/* Terminal area */}
      <div className="flex-1 min-h-0 p-4 flex flex-col">
        {showTerminal ? (
          <>
            {transitioning && (
              <div className="text-center text-purple-400 text-sm py-2 shrink-0">
                Transitioning to full-auto mode...
              </div>
            )}
            <TerminalView instanceId={instanceId} />
          </>
        ) : (
          <div className="flex items-center justify-center h-full text-gray-500">
            <div className="text-center">
              <p className="text-lg mb-3">Container is not running</p>
              <button
                onClick={() => startMut.mutate(instanceId)}
                disabled={startMut.isPending}
                className="px-4 py-2 bg-green-700 hover:bg-green-600 text-white rounded disabled:opacity-50"
              >
                Start Instance
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Info sidebar at bottom */}
      <div className="shrink-0 border-t border-gray-800 px-4 py-2 bg-gray-900 text-xs text-gray-500 flex gap-6">
        <span>Mount: {instance.mountPath}</span>
        <span>CPU: {instance.cpuLimit} cores</span>
        <span>RAM: {instance.memoryLimit} MB</span>
      </div>
    </div>
  );
}
