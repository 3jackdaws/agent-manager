import type { WebSocket } from "ws";
import { WS_MSG } from "@claude-manager/shared";
import { attachContainer, resizeContainer } from "./docker.js";
import { db } from "../db/index.js";
import { instances } from "../db/schema.js";
import { eq } from "drizzle-orm";

const MAX_SCROLLBACK_BYTES = 256 * 1024; // 256 KB ring buffer per container

interface ContainerStream {
  stream: NodeJS.ReadWriteStream;
  scrollback: Buffer[];
  scrollbackSize: number;
  clients: Set<WebSocket>;
  containerId: string;
}

// Persistent streams keyed by instanceId — survives WS reconnects
const containerStreams = new Map<number, ContainerStream>();

function appendScrollback(cs: ContainerStream, data: Buffer) {
  cs.scrollback.push(data);
  cs.scrollbackSize += data.length;
  // Trim oldest chunks when over limit
  while (cs.scrollbackSize > MAX_SCROLLBACK_BYTES && cs.scrollback.length > 1) {
    const removed = cs.scrollback.shift()!;
    cs.scrollbackSize -= removed.length;
  }
}

function getOrCreateStream(
  instanceId: number,
  containerId: string
): Promise<ContainerStream> {
  const existing = containerStreams.get(instanceId);
  if (existing && existing.containerId === containerId) {
    return Promise.resolve(existing);
  }

  // Clean up old stream if container changed
  if (existing) {
    existing.stream.end();
    containerStreams.delete(instanceId);
  }

  return attachContainer(containerId).then((stream) => {
    const cs: ContainerStream = {
      stream,
      scrollback: [],
      scrollbackSize: 0,
      clients: new Set(),
      containerId,
    };

    stream.on("data", (data: Buffer) => {
      appendScrollback(cs, data);
      // Broadcast to all connected WS clients
      for (const ws of cs.clients) {
        if (ws.readyState === ws.OPEN) {
          const frame = Buffer.alloc(1 + data.length);
          frame[0] = WS_MSG.OUTPUT;
          data.copy(frame, 1);
          ws.send(frame);
        }
      }
    });

    stream.on("end", () => {
      const status = JSON.stringify({ status: "stopped" });
      const buf = Buffer.alloc(1 + Buffer.byteLength(status));
      buf[0] = WS_MSG.STATUS;
      buf.write(status, 1);
      for (const ws of cs.clients) {
        if (ws.readyState === ws.OPEN) ws.send(buf);
      }
      containerStreams.delete(instanceId);

      // Update database so polling clients also see the stopped status
      db.update(instances)
        .set({ status: "stopped", updatedAt: new Date().toISOString() })
        .where(eq(instances.id, instanceId))
        .catch(() => {});
    });

    containerStreams.set(instanceId, cs);
    return cs;
  });
}

export function clearContainerStream(instanceId: number): void {
  const existing = containerStreams.get(instanceId);
  if (existing) {
    existing.stream.end();
    containerStreams.delete(instanceId);
  }
}

export async function createTerminalSession(
  ws: WebSocket,
  instanceId: number,
  containerId: string
): Promise<void> {
  const cs = await getOrCreateStream(instanceId, containerId);

  // Replay scrollback so the reconnecting client sees previous output
  for (const chunk of cs.scrollback) {
    const frame = Buffer.alloc(1 + chunk.length);
    frame[0] = WS_MSG.OUTPUT;
    chunk.copy(frame, 1);
    ws.send(frame);
  }

  cs.clients.add(ws);

  // WebSocket -> Docker stdin
  ws.on("message", async (data: Buffer) => {
    if (data.length < 1) return;

    const msgType = data[0];
    const payload = data.slice(1);

    switch (msgType) {
      case WS_MSG.INPUT:
        cs.stream.write(payload);
        break;

      case WS_MSG.RESIZE: {
        try {
          const { cols, rows } = JSON.parse(payload.toString());
          await resizeContainer(containerId, cols, rows);
        } catch {
          // ignore invalid resize
        }
        break;
      }
    }
  });

  ws.on("close", () => {
    cs.clients.delete(ws);
    // Stream stays alive — container keeps running
  });

  // Send initial status
  const status = JSON.stringify({ status: "running" });
  const buf = Buffer.alloc(1 + Buffer.byteLength(status));
  buf[0] = WS_MSG.STATUS;
  buf.write(status, 1);
  ws.send(buf);

}
