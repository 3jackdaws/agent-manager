import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useInstances, useDeleteInstance, useStartInstance, useStopInstance } from "../hooks/useInstances.ts";
import type { Instance } from "@claude-manager/shared";

const IDLE_THRESHOLD_MS = 5000;

const statusColors: Record<string, string> = {
  created: "bg-gray-600",
  running: "bg-green-600",
  stopped: "bg-red-400",
  error: "bg-yellow-600",
};

function useIsIdle(instance: Instance): boolean {
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    if (instance.status !== "running") {
      setIdle(false);
      return;
    }
    // null means no terminal stream exists yet — treat as idle
    if (!instance.lastActivityAt) {
      setIdle(true);
      return;
    }
    const check = () => setIdle(Date.now() - instance.lastActivityAt! > IDLE_THRESHOLD_MS);
    check();
    const timer = setInterval(check, 2000);
    return () => clearInterval(timer);
  }, [instance.status, instance.lastActivityAt]);

  return idle;
}

function StatusDropdown({ instance, idle }: { instance: Instance; idle: boolean }) {
  const deleteMut = useDeleteInstance();
  const stopMut = useStopInstance();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const busy = deleteMut.isPending || stopMut.isPending;

  const isRunning = instance.status === "running";
  let buttonColor: string;
  let buttonLabel: string;
  if (isRunning) {
    buttonColor = idle ? "bg-gray-700" : "bg-emerald-700";
    buttonLabel = idle ? "idle" : "active";
  } else {
    buttonColor = statusColors[instance.status];
    buttonLabel = instance.status;
  }

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium leading-tight text-white cursor-pointer ${buttonColor}`}
      >
        {buttonLabel} ▾
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 bg-gray-800 border border-gray-700 rounded shadow-lg z-10 min-w-[120px] py-1">
          {instance.status === "running" && (
            <button
              onClick={() => { stopMut.mutate(instance.id); setOpen(false); }}
              disabled={busy}
              className="w-full text-left px-3 py-1.5 text-sm text-yellow-400 hover:bg-gray-700 disabled:opacity-50"
            >
              Stop
            </button>
          )}
          <button
            onClick={() => {
              if (confirm("Delete this instance?")) { deleteMut.mutate(instance.id); setOpen(false); }
            }}
            disabled={busy}
            className="w-full text-left px-3 py-1.5 text-sm text-red-400 hover:bg-gray-700 disabled:opacity-50"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

function InstanceCard({ instance }: { instance: Instance }) {
  const startMut = useStartInstance();
  const idle = useIsIdle(instance);

  return (
    <div className="border border-gray-800 rounded-lg p-4 bg-gray-900 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Link
          to={`/instances/${instance.id}`}
          className="text-lg font-medium text-white hover:text-blue-400"
        >
          {instance.name}
        </Link>
        <StatusDropdown instance={instance} idle={idle} />
      </div>
      {instance.statusLine && (
        <div className="flex flex-col gap-0.5 min-h-[3.75rem]">
          <p className="text-xs text-gray-500 font-medium">Status</p>
          {instance.statusLine.split("\n").map((line, i) => (
            <p key={i} className="text-xs text-blue-400 truncate" title={line}>
              {line}
            </p>

          ))}
          <p className="text-xs text-amber-400 truncate">{instance.notification}</p>
        </div>
      )}
      <div className="mt-auto flex items-end justify-between pt-2 border-t border-gray-800">
        <div className="text-xs text-gray-500">
          <p className="truncate">{instance.mountPath}</p>
          {/*<p>CPU: {instance.cpuLimit} cores | RAM: {instance.memoryLimit} MB</p>*/}
        </div>
        {instance.status !== "running" ? (
          <button
            onClick={() => startMut.mutate(instance.id)}
            disabled={startMut.isPending}
            className="px-3 py-1.5 bg-green-700 hover:bg-green-600 text-white text-sm rounded disabled:opacity-50 shrink-0"
          >
            Start
          </button>
        ) : (
          <Link
            to={`/instances/${instance.id}`}
            className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-400 text-sm rounded shrink-0"
          >
            View Terminal
          </Link>
        )}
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
