import { useState, useRef, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useInstance, useStartInstance, useStopInstance, useFullAutoInstance, useNormalModeInstance } from "../hooks/useInstances.ts";
import { dismissNotification } from "../api/client.ts";
import TerminalView from "./Terminal.tsx";
import type { TerminalHandle } from "./Terminal.tsx";

export default function InstancePage() {
  const { id } = useParams<{ id: string }>();
  const instanceId = parseInt(id!);
  const { data: instance, isLoading } = useInstance(instanceId);
  const startMut = useStartInstance();
  const stopMut = useStopInstance();
  const fullAutoMut = useFullAutoInstance();
  const normalModeMut = useNormalModeInstance();

  const [transitioning, setTransitioning] = useState(false);
  const terminalRef = useRef<TerminalHandle>(null);

  useEffect(() => {
    dismissNotification(instanceId).catch(() => {});
  }, [instanceId]);

  const handleFullAuto = () => {
    if (!confirm("This will restart the container in full-auto mode with no permission checks. Continue?")) return;
    setTransitioning(true);
    fullAutoMut.mutate(instanceId, {
      onSettled: () => setTransitioning(false),
    });
  };

  const handleNormalMode = () => {
    if (!confirm("This will restart the container in normal (ask permission) mode. Continue?")) return;
    setTransitioning(true);
    normalModeMut.mutate(instanceId, {
      onSettled: () => setTransitioning(false),
    });
  };

  if (isLoading) return <p className="p-6 text-gray-400">Loading...</p>;
  if (!instance) return <p className="p-6 text-red-400">Instance not found</p>;

  return (
    <div className="flex flex-col h-[calc(100vh-57px)]">
      {/* Header bar */}
      <div className={`flex items-center gap-4 px-4 py-3 border-b shrink-0 ${
        instance.isFullAuto
          ? "bg-red-950 border-red-800"
          : "bg-gray-900 border-gray-800"
      }`}>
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
        {instance.isFullAuto && (
          <span className="px-3 py-1 bg-red-700 text-white text-sm font-bold rounded uppercase tracking-wide animate-pulse">
            FULL AUTO
          </span>
        )}
        <div className="ml-auto flex gap-2">
          {instance.status === "running" && !transitioning && (
            instance.isFullAuto ? (
              <button
                onClick={handleNormalMode}
                disabled={normalModeMut.isPending}
                className="px-3 py-1 bg-blue-700 hover:bg-blue-600 text-white text-sm rounded disabled:opacity-50"
              >
                Switch to Ask Permission Mode
              </button>
            ) : (
              <button
                onClick={handleFullAuto}
                disabled={fullAutoMut.isPending}
                className="px-3 py-1 bg-purple-700 hover:bg-purple-600 text-white text-sm rounded disabled:opacity-50"
              >
                Transition to Full-Auto Mode
              </button>
            )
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
      <div className="flex-1 min-h-0 flex flex-col">
        {transitioning ? (
          <div className="flex items-center justify-center h-full text-gray-400">
            <div className="text-center">
              <svg className="animate-spin h-8 w-8 mx-auto mb-4 text-purple-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <p className="text-sm text-purple-300">Restarting container...</p>
            </div>
          </div>
        ) : instance?.status === "running" ? (
          <TerminalView ref={terminalRef} instanceId={instanceId} />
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
      <div className="shrink-0 border-t border-gray-800 px-4 py-2 bg-gray-900 text-xs text-gray-500 flex items-center gap-6">
        <span>Mount: {instance.mountPath}</span>
        <span>CPU: {instance.cpuLimit} cores</span>
        <span>RAM: {instance.memoryLimit} MB</span>
        {instance.status === "running" && (
          <button
            onClick={() => terminalRef.current?.scrollToBottom()}
            className="ml-auto px-2 py-1 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded text-xs"
          >
            Scroll to Bottom
          </button>
        )}
      </div>
    </div>
  );
}
