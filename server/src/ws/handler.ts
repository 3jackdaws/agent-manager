import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "node:http";
import type { IncomingMessage } from "node:http";
import { db } from "../db/index.js";
import { instances } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { createTerminalSession } from "../services/terminal.js";
import { WS_MSG } from "@claude-manager/shared";

export function setupWebSocket(server: Server): void {
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request: IncomingMessage, socket, head) => {
    const url = new URL(request.url || "", `http://${request.headers.host}`);
    const match = url.pathname.match(/^\/ws\/terminal\/(\d+)$/);

    if (!match) {
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request, parseInt(match[1]));
    });
  });

  wss.on("connection", async (ws: WebSocket, _req: IncomingMessage, instanceId: number) => {
    try {
      const [instance] = await db
        .select()
        .from(instances)
        .where(eq(instances.id, instanceId));

      if (!instance || !instance.containerId || instance.status !== "running") {
        // Close with 4000 = "not ready, retry later" (no status message to avoid [Container stopped] noise)
        ws.close(4000, "Container not running");
        return;
      }

      await createTerminalSession(ws, instanceId, instance.containerId);
    } catch (err) {
      console.error(`WebSocket error for instance ${instanceId}:`, err);
      ws.close(1011, "Internal error");
    }
  });
}
