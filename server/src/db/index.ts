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
  migrate("ALTER TABLE instances ADD COLUMN profile_name TEXT");

  // Remove template_id FK and drop legacy templates table.
  // SQLite doesn't support DROP COLUMN, so recreate the table if template_id exists.
  const hasTemplateId = sqlite
    .prepare("SELECT COUNT(*) as cnt FROM pragma_table_info('instances') WHERE name = 'template_id'")
    .get() as { cnt: number };
  if (hasTemplateId.cnt > 0) {
    sqlite.exec("PRAGMA foreign_keys = OFF");
    sqlite.exec(`
      CREATE TABLE instances_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'created',
        container_id TEXT,
        mount_path TEXT NOT NULL,
        cpu_limit INTEGER NOT NULL DEFAULT 2,
        memory_limit INTEGER NOT NULL DEFAULT 4096,
        initial_prompt TEXT NOT NULL DEFAULT '',
        api_key_id INTEGER REFERENCES api_keys(id),
        profile_name TEXT,
        container_mode TEXT NOT NULL DEFAULT 'default',
        ollama_model TEXT NOT NULL DEFAULT '',
        is_full_auto INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO instances_new (id, name, status, container_id, mount_path, cpu_limit, memory_limit,
        initial_prompt, api_key_id, container_mode, ollama_model, is_full_auto, created_at, updated_at)
        SELECT id, name, status, container_id, mount_path, cpu_limit, memory_limit,
          initial_prompt, api_key_id, container_mode, ollama_model, is_full_auto, created_at, updated_at
        FROM instances;
      DROP TABLE instances;
      ALTER TABLE instances_new RENAME TO instances;
      DROP TABLE IF EXISTS templates;
    `);
    sqlite.exec("PRAGMA foreign_keys = ON");
  }

  // Initialize global container mode setting if not exists
  sqlite.exec(`
    INSERT OR IGNORE INTO settings (key, value) VALUES ('containerMode', 'claude')
  `);
}
