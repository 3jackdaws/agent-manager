import express from "express";
import cors from "cors";
import helmet from "helmet";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { initDb } from "./db/index.js";
import { syncContainerStatuses } from "./services/docker.js";
import { setupWebSocket } from "./ws/handler.js";
import instanceRoutes from "./routes/instances.js";
import templateRoutes from "./routes/templates.js";
import settingsRoutes from "./routes/settings.js";
import globalSettingsRoutes from "./routes/globalSettings.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const server = createServer(app);

// Middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json());

// API routes
app.use("/api/instances", instanceRoutes);
app.use("/api/templates", templateRoutes);
app.use("/api/keys", settingsRoutes);
app.use("/api/settings", globalSettingsRoutes);

// Serve static client build in production
const clientDist = path.resolve(__dirname, "../../client/dist");
app.use(express.static(clientDist));
app.get("*", (_req, res, next) => {
  if (_req.path.startsWith("/api") || _req.path.startsWith("/ws")) {
    return next();
  }
  res.sendFile(path.join(clientDist, "index.html"));
});

// WebSocket
setupWebSocket(server);

// Start
async function main() {
  initDb();
  console.log("Database initialized");

  await syncContainerStatuses();
  console.log("Container statuses synced");

  server.listen(config.port, config.host, () => {
    console.log(`Server running at http://${config.host}:${config.port}`);
  });
}

main().catch(console.error);
