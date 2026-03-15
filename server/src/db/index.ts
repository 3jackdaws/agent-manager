import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { config } from "../config.js";
import * as schema from "./schema.js";

const sqlite = new Database(config.dbPath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });

type ContainerMode = "claude" | "ollama" | "default";

function migrate(sql: string) {
  try {
    sqlite.exec(sql);
  } catch {
    // already applied
  }
}

export function initDb() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS api_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      encrypted_key TEXT NOT NULL,
      iv TEXT NOT NULL,
      auth_tag TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      mount_path TEXT NOT NULL,
      cpu_limit INTEGER NOT NULL DEFAULT 2,
      memory_limit INTEGER NOT NULL DEFAULT 4096,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS instances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'created',
      container_id TEXT,
      mount_path TEXT NOT NULL,
      cpu_limit INTEGER NOT NULL DEFAULT 2,
      memory_limit INTEGER NOT NULL DEFAULT 4096,
      initial_prompt TEXT NOT NULL DEFAULT '',
      api_key_id INTEGER REFERENCES api_keys(id),
      template_id INTEGER REFERENCES templates(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      instance_id INTEGER NOT NULL REFERENCES instances(id),
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      ended_at TEXT,
      scrollback TEXT
    );
  `);

  // Migrations for existing databases
  migrate("ALTER TABLE instances ADD COLUMN initial_prompt TEXT NOT NULL DEFAULT ''");
  migrate("ALTER TABLE instances ADD COLUMN container_mode TEXT NOT NULL DEFAULT 'default'");
  migrate("ALTER TABLE instances ADD COLUMN ollama_model TEXT NOT NULL DEFAULT ''");
  migrate("ALTER TABLE instances ADD COLUMN is_full_auto INTEGER NOT NULL DEFAULT 0");

  // Initialize global container mode setting if not exists
  sqlite.exec(`
    INSERT OR IGNORE INTO settings (key, value) VALUES ('containerMode', 'claude')
  `);
}
