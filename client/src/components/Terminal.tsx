import { useRef } from "react";
import { useTerminal } from "../hooks/useTerminal.ts";
import "@xterm/xterm/css/xterm.css";

export default function TerminalView({ instanceId }: { instanceId: number }) {
  const containerRef = useRef<HTMLDivElement>(null);
  useTerminal(instanceId, containerRef);

  return (
    <div
      ref={containerRef}
      className="w-full flex-1 min-h-0 bg-[#0a0a0a] rounded-lg overflow-hidden"
    />
  );
}
