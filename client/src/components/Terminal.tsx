import { useRef, forwardRef, useImperativeHandle } from "react";
import { useTerminal } from "../hooks/useTerminal.ts";
import "@xterm/xterm/css/xterm.css";

export interface TerminalHandle {
  scrollToBottom: () => void;
}

const TerminalView = forwardRef<TerminalHandle, { instanceId: number }>(
  ({ instanceId }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const { termRef } = useTerminal(instanceId, containerRef);

    useImperativeHandle(ref, () => ({
      scrollToBottom: () => termRef.current?.scrollToBottom(),
    }));

    return (
      <div
        ref={containerRef}
        className="w-full flex-1 min-h-0 p-4 bg-[#0a0a0a] rounded-lg overflow-hidden"
      />
    );
  }
);

export default TerminalView;
