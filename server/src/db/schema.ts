import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const instances = sqliteTable("instances", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  status: text("status", {
    enum: ["created", "running", "stopped", "error"],
  })
    .notNull()
    .default("created"),
  containerId: text("container_id"),
  mountPath: text("mount_path").notNull(),
  cpuLimit: integer("cpu_limit").notNull().default(2),
  memoryLimit: integer("memory_limit").notNull().default(4096),
  initialPrompt: text("initial_prompt").notNull().default(""),
  apiKeyId: integer("api_key_id").references(() => apiKeys.id),
  templateId: integer("template_id").references(() => templates.id),
  containerMode: text("container_mode", {
    enum: ["claude", "ollama", "default"],
  })
    .notNull()
    .default("default"),
  ollamaModel: text("ollama_model").notNull().default(""),
  isFullAuto: integer("is_full_auto", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const apiKeys = sqliteTable("api_keys", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  label: text("label").notNull(),
  encryptedKey: text("encrypted_key").notNull(),
  iv: text("iv").notNull(),
  authTag: text("auth_tag").notNull(),
  isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const templates = sqliteTable("templates", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  mountPath: text("mount_path").notNull(),
  cpuLimit: integer("cpu_limit").notNull().default(2),
  memoryLimit: integer("memory_limit").notNull().default(4096),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
});

export const sessions = sqliteTable("sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  instanceId: integer("instance_id")
    .notNull()
    .references(() => instances.id),
  startedAt: text("started_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  endedAt: text("ended_at"),
  scrollback: text("scrollback"),
});
