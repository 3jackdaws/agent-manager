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
  lastActivityAt: number;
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
    console.log("[terminal] scrollback trimmed, removed", removed.length, "bytes, total:", cs.scrollbackSize);
  }
}

function getOrCreateStream(
  instanceId: number,
  containerId: string
): Promise<ContainerStream> {
  const existing = containerStreams.get(instanceId);
  if (existing && existing.containerId === containerId) {
    console.log("[terminal] reusing existing stream for instance", instanceId);
    return Promise.resolve(existing);
  }

  // Clean up old stream if container changed
  if (existing) {
    console.log("[terminal] cleaning up old stream for instance", instanceId, "(container changed)");
    existing.stream.end();
    containerStreams.delete(instanceId);
  }

  console.log("[terminal] attaching to container", containerId, "for instance", instanceId);
  return attachContainer(containerId).then((stream) => {
    const cs: ContainerStream = {
      stream,
      scrollback: [],
      scrollbackSize: 0,
      clients: new Set(),
      containerId,
      lastActivityAt: Date.now(),
    };

    stream.on("data", (data: Buffer) => {
      cs.lastActivityAt = Date.now();
      appendScrollback(cs, data);
      console.log("[terminal] data from container", instanceId, ":", data.length, "bytes, scrollback:", cs.scrollbackSize, "bytes, clients:", cs.clients.size);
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
      console.log("[terminal] stream ended for instance", instanceId);
      // Only handle if this stream is still the active one for this instance.
      // During transitions (full-auto ↔ normal), clearContainerStream removes
      // the entry before the end event fires, so we skip the DB update to
      // avoid overwriting the new container's "running" status.
      const stillActive = containerStreams.get(instanceId) === cs;

      if (stillActive) {
        console.log("[terminal] stream still active, notifying clients and updating DB for instance", instanceId);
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
      } else {
        console.log("[terminal] stream no longer active for instance", instanceId, "(superseded)");
      }
    });

    containerStreams.set(instanceId, cs);
    console.log("[terminal] stream attached for instance", instanceId);
    return cs;
  });
}

export function getLastActivityAt(instanceId: number): number | null {
  const cs = containerStreams.get(instanceId);
  return cs ? cs.lastActivityAt : null;
}

export function clearContainerStream(instanceId: number): void {
  const existing = containerStreams.get(instanceId);
  if (existing) {
    console.log("[terminal] clearing stream for instance", instanceId, ", closing", existing.clients.size, "clients");
    containerStreams.delete(instanceId);
    // Close all connected WS clients so they reconnect to the new container
    for (const ws of existing.clients) {
      if (ws.readyState === ws.OPEN) ws.close(4000, "Container restarting");
    }
    existing.clients.clear();
    existing.stream.end();
  } else {
    console.log("[terminal] clearContainerStream: no stream for instance", instanceId);
  }
}

const DEFAULT_COLS = 120;
const DEFAULT_ROWS = 30;

/**
 * Eagerly attach to a container's stream and resize the PTY so it starts
 * producing output into the scrollback buffer before any client connects.
 */


export async function createTerminalSession(
  ws: WebSocket,
  instanceId: number,
  containerId: string
): Promise<void> {
  console.log("[terminal] createTerminalSession for instance", instanceId, "container", containerId);
  const cs = await getOrCreateStream(instanceId, containerId);



  // Replay scrollback so the reconnecting client sees previous output

  if (cs.scrollbackSize == 0){
    console.log("[terminal] no scrollback. Resizing.")
    await resizeContainer(containerId, 50, 50);
    await resizeContainer(containerId, DEFAULT_COLS, DEFAULT_ROWS);
  }
  console.log("[terminal] replaying scrollback:", cs.scrollback.length, "chunks,", cs.scrollbackSize, "bytes");
  for (const chunk of cs.scrollback) {
    const frame = Buffer.alloc(1 + chunk.length);
    frame[0] = WS_MSG.OUTPUT;
    chunk.copy(frame, 1);
    ws.send(frame);
  }

  cs.clients.add(ws);
  console.log("[terminal] client added, total clients:", cs.clients.size);

  // WebSocket -> Docker stdin
  ws.on("message", async (data: Buffer) => {
    if (data.length < 1) return;

    const msgType = data[0];
    const payload = data.slice(1);

    switch (msgType) {
      case WS_MSG.INPUT:
        console.log("[terminal] input from client:", payload.length, "bytes");
        cs.stream.write(payload);
        break;

      case WS_MSG.RESIZE: {
        try {
          const { cols, rows } = JSON.parse(payload.toString());
          console.log("[terminal] resize from client:", cols, "x", rows);
          await resizeContainer(containerId, cols, rows);
        } catch {
          console.log("[terminal] invalid resize payload");
        }
        break;
      }
    }
  });

  ws.on("close", () => {
    cs.clients.delete(ws);
    console.log("[terminal] client disconnected, remaining clients:", cs.clients.size);
  });

  // Send initial status
  const status = JSON.stringify({ status: "running" });
  const buf = Buffer.alloc(1 + Buffer.byteLength(status));
  buf[0] = WS_MSG.STATUS;
  buf.write(status, 1);
  ws.send(buf);
  console.log("[terminal] sent initial running status to client");
}
