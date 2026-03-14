import { useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { WS_MSG } from "@claude-manager/shared";

export function useTerminal(instanceId: number, containerRef: React.RefObject<HTMLDivElement | null>) {
  const termRef = useRef<Terminal | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const queryClient = useQueryClient();

  const connect = useCallback(() => {
    const existing = wsRef.current;
    if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/terminal/${instanceId}`);
    ws.binaryType = "arraybuffer";
    wsRef.current = ws;

    ws.onopen = () => {
      // Send current terminal size so container PTY matches
      const term = termRef.current;
      const fit = fitRef.current;
      if (term && fit) {
        fit.fit();

        // Send a slightly wrong size first, then the correct size.
        // This forces a SIGWINCH in the container, making the running
        // program (bash/claude) redraw its screen on first connect.
        const sendSize = (cols: number, rows: number) => {
          const payload = JSON.stringify({ cols, rows });
          const encoded = new TextEncoder().encode(payload);
          const frame = new Uint8Array(1 + encoded.length);
          frame[0] = WS_MSG.RESIZE;
          frame.set(encoded, 1);
          ws.send(frame);
        };

        sendSize(term.cols + 1, term.rows);
        setTimeout(() => sendSize(term.cols, term.rows), 100);
      }
    };

    ws.onmessage = (event) => {
      const data = new Uint8Array(event.data);
      if (data.length < 1) return;

      const msgType = data[0];
      const payload = data.slice(1);

      switch (msgType) {
        case WS_MSG.OUTPUT:
          termRef.current?.write(payload);
          break;
        case WS_MSG.STATUS: {
          const text = new TextDecoder().decode(payload);
          try {
            const { status } = JSON.parse(text);
            if (status === "stopped" || status === "error") {
              termRef.current?.write("\r\n[Container stopped]\r\n");
              queryClient.invalidateQueries({ queryKey: ["instances"] });
            }
          } catch {}
          break;
        }
      }
    };

    ws.onclose = (event) => {
      wsRef.current = null;
      // Retry faster for 4000 (container not ready yet) vs normal close
      const delay = event.code === 4000 ? 1000 : 2000;
      setTimeout(() => {
        if (termRef.current && !termRef.current.element?.closest("[data-unmounted]")) {
          connect();
        }
      }, delay);
    };

    ws.onerror = () => ws.close();
  }, [instanceId, queryClient]);

  useEffect(() => {
    if (!containerRef.current) return;

    const term = new Terminal({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      theme: {
        background: "#0a0a0a",
        foreground: "#e5e5e5",
        cursor: "#e5e5e5",
        selectionBackground: "#3b82f680",
      },
    });

    const fit = new FitAddon();
    fitRef.current = fit;
    term.loadAddon(fit);
    term.loadAddon(new WebLinksAddon());
    term.open(containerRef.current);
    fit.fit();
    termRef.current = term;

    // Send keystrokes to WS
    term.onData((data) => {
      const ws = wsRef.current;
      if (ws?.readyState === WebSocket.OPEN) {
        const encoded = new TextEncoder().encode(data);
        const frame = new Uint8Array(1 + encoded.length);
        frame[0] = WS_MSG.INPUT;
        frame.set(encoded, 1);
        ws.send(frame);
      }
    });

    // Resize handling
    const sendResize = () => {
      fit.fit();
      const ws = wsRef.current;
      if (ws?.readyState === WebSocket.OPEN) {
        const payload = JSON.stringify({ cols: term.cols, rows: term.rows });
        const encoded = new TextEncoder().encode(payload);
        const frame = new Uint8Array(1 + encoded.length);
        frame[0] = WS_MSG.RESIZE;
        frame.set(encoded, 1);
        ws.send(frame);
      }
    };

    const observer = new ResizeObserver(() => sendResize());
    observer.observe(containerRef.current);

    connect();

    return () => {
      observer.disconnect();
      wsRef.current?.close();
      term.dispose();
      termRef.current = null;
    };
  }, [instanceId, containerRef, connect]);

  return { termRef, wsRef };
}
