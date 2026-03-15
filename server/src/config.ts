export const config = {
  port: parseInt(process.env.PORT || "3005", 10),
  host: process.env.HOST || "0.0.0.0",
  dbPath: process.env.DB_PATH || "claude-manager.db",
  encryptionKey: process.env.ENCRYPTION_KEY || "",
  dockerImage: process.env.DOCKER_IMAGE || "claude-manager-claude:latest",
  ollamaDockerImage: process.env.OLLAMA_DOCKER_IMAGE || "claude-manager-ollama:latest",
  defaultCpuLimit: 2,
  defaultMemoryLimit: 4096, // MB
};
