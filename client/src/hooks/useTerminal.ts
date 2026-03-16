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
  const clearOnReconnectRef = useRef(false);
  const queryClient = useQueryClient();

  const connect = useCallback(() => {
    const existing = wsRef.current;
    if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) {
      console.log("[terminal] connect skipped — already open/connecting");
      return;
    }

    console.log("[terminal] connecting ws for instance", instanceId);
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/terminal/${instanceId}`);
    ws.binaryType = "arraybuffer";
    wsRef.current = ws;



    ws.onopen = () => {
      console.log("[terminal] ws open");
      const wasTransition = clearOnReconnectRef.current;
      if (wasTransition) {
        console.log("[terminal] clearing terminal (was transition)");
        termRef.current?.clear();
        clearOnReconnectRef.current = false;
      }
      // Send current terminal size so container PTY matches
      const term = termRef.current;
      const fit = fitRef.current;
      if (term && fit) {
        fit.fit();
        console.log("[terminal] fit on open, size:", term.cols, "x", term.rows);
        // sendResize(term)
        // Scroll to bottom after scrollback replay finishes (only if there's content)
        setTimeout(() => {
          if (term.buffer.active.length > term.rows) {
            console.log("[terminal] scrolling to bottom (scrollback:", term.buffer.active.length, "rows)");
            term.scrollToBottom();
          }
        }, 200);
      }
    };

    ws.onmessage = (event) => {
      const data = new Uint8Array(event.data);
      if (data.length < 1) return;

      const msgType = data[0];
      const payload = data.slice(1);

      switch (msgType) {
        case WS_MSG.OUTPUT:
          console.log("[terminal] output received:", payload.length, "bytes");
          termRef.current?.write(payload);
          break;
        case WS_MSG.STATUS: {
          const text = new TextDecoder().decode(payload);
          console.log("[terminal] status message:", text);
          try {
            const { status } = JSON.parse(text);
            if (status === "stopped" || status === "error") {
              console.log("[terminal] container stopped/error, marking for clear on reconnect");
              termRef.current?.write("\r\n[Container stopped]\r\n");
              clearOnReconnectRef.current = true;
              queryClient.invalidateQueries({ queryKey: ["instances"] });
            }
          } catch {}
          break;
        }
      }
    };

    ws.onclose = (event) => {
      console.log("[terminal] ws closed, code:", event.code, "reason:", event.reason);
      wsRef.current = null;
      // Retry faster for 4000 (container not ready yet) vs normal close
      const delay = event.code === 4000 ? 1000 : 2000;
      console.log("[terminal] reconnecting in", delay, "ms");
      setTimeout(() => {
        if (termRef.current && !termRef.current.element?.closest("[data-unmounted]")) {
          connect();
        } else {
          console.log("[terminal] skipping reconnect (unmounted)");
        }
      }, delay);
    };

    ws.onerror = (event) => {
      console.log("[terminal] ws error", event);
      ws.close();
    };
  }, [instanceId, queryClient]);

  useEffect(() => {
    if (!containerRef.current) return;

    console.log("[terminal] mounting terminal for instance", instanceId);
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
    term.focus();
    termRef.current = term;

     // Resize handling
    const sendResize = () => {
      fit.fit();
      console.log("[terminal] resize:", term.cols, "x", term.rows);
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

    sendResize()

    // Send keystrokes to WS
    term.onData((data) => {
      console.log("[terminal] input:", JSON.stringify(data));
      const ws = wsRef.current;
      if (ws?.readyState === WebSocket.OPEN) {
        const encoded = new TextEncoder().encode(data);
        const frame = new Uint8Array(1 + encoded.length);
        frame[0] = WS_MSG.INPUT;
        frame.set(encoded, 1);
        ws.send(frame);
      }
    });



    const observer = new ResizeObserver(() => sendResize());
    observer.observe(containerRef.current);

    connect();



    return () => {
      console.log("[terminal] unmounting terminal for instance", instanceId);
      observer.disconnect();
      wsRef.current?.close();
      term.dispose();
      termRef.current = null;
    };
  }, [instanceId, containerRef, connect]);

  return { termRef, wsRef };
}
