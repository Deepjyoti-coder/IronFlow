import { Pool } from "pg";
import { getRequestD1 } from "./db-context";

export type SqlParam = string | number | null;
export type RunResult = { changes: number };

export interface AppDatabase {
  readonly kind: "d1" | "postgres";
  ensureSchema(): Promise<void>;
  first<T>(sql: string, params?: SqlParam[]): Promise<T | null>;
  run(sql: string, params?: SqlParam[]): Promise<RunResult>;
}

const globalForPg = globalThis as typeof globalThis & {
  __ironflowPgPool?: Pool;
  __ironflowPgUrl?: string;
  __ironflowPgSchemaReady?: Promise<void>;
};

let d1SchemaReady: Promise<void> | null = null;

function getPostgresUrl(): string | null {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    null
  );
}

function getPostgresPool(connectionString: string): Pool {
  if (
    globalForPg.__ironflowPgPool &&
    globalForPg.__ironflowPgUrl === connectionString
  ) {
    return globalForPg.__ironflowPgPool;
  }

  let useSsl: boolean | { rejectUnauthorized: boolean } | undefined;
  try {
    const parsed = new URL(connectionString);
    const isLocal =
      parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (!isLocal && !parsed.searchParams.has("sslmode")) {
      useSsl = { rejectUnauthorized: false };
    }
  } catch {
    // Let pg parse non-standard connection strings directly.
  }

  const pool = new Pool({
    connectionString,
    ssl: useSsl,
    max: 5,
  });
  globalForPg.__ironflowPgPool = pool;
  globalForPg.__ironflowPgUrl = connectionString;
  globalForPg.__ironflowPgSchemaReady = undefined;
  return pool;
}

function toPgSql(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

function createD1Adapter(db: D1Database): AppDatabase {
  return {
    kind: "d1",
    async ensureSchema() {
      if (!d1SchemaReady) {
        d1SchemaReady = db
          .batch([
            db.prepare(
              `CREATE TABLE IF NOT EXISTS workspaces (
                id text PRIMARY KEY NOT NULL,
                owner text NOT NULL,
                data text NOT NULL,
                revision integer DEFAULT 0 NOT NULL
              )`
            ),
            db.prepare(
              `CREATE TABLE IF NOT EXISTS users (
                id text PRIMARY KEY NOT NULL,
                email text NOT NULL UNIQUE,
                name text NOT NULL,
                password_hash text NOT NULL,
                created_at text NOT NULL
              )`
            ),
            db.prepare(
              `CREATE TABLE IF NOT EXISTS sessions (
                token_hash text PRIMARY KEY NOT NULL,
                user_id text NOT NULL,
                expires_at integer NOT NULL,
                created_at text NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
              )`
            ),
            db.prepare(
              `CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id)`
            ),
            db.prepare(
              `CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions (expires_at)`
            ),
          ])
          .then(() => undefined)
          .catch((error) => {
            d1SchemaReady = null;
            throw error;
          });
      }
      await d1SchemaReady;
    },
    async first<T>(sql: string, params: SqlParam[] = []) {
      const result = await db
        .prepare(sql)
        .bind(...params)
        .first<T>();
      return result ?? null;
    },
    async run(sql: string, params: SqlParam[] = []) {
      const result = await db
        .prepare(sql)
        .bind(...params)
        .run();
      return { changes: result.meta.changes ?? 0 };
    },
  };
}

function createPostgresAdapter(pool: Pool): AppDatabase {
  return {
    kind: "postgres",
    async ensureSchema() {
      if (!globalForPg.__ironflowPgSchemaReady) {
        globalForPg.__ironflowPgSchemaReady = (async () => {
          await pool.query(`
            CREATE TABLE IF NOT EXISTS workspaces (
              id TEXT PRIMARY KEY NOT NULL,
              owner TEXT NOT NULL,
              data TEXT NOT NULL,
              revision INTEGER NOT NULL DEFAULT 0
            )
          `);
          await pool.query(`
            CREATE TABLE IF NOT EXISTS users (
              id TEXT PRIMARY KEY NOT NULL,
              email TEXT NOT NULL UNIQUE,
              name TEXT NOT NULL,
              password_hash TEXT NOT NULL,
              created_at TEXT NOT NULL
            )
          `);
          await pool.query(`
            CREATE TABLE IF NOT EXISTS sessions (
              token_hash TEXT PRIMARY KEY NOT NULL,
              user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              expires_at BIGINT NOT NULL,
              created_at TEXT NOT NULL
            )
          `);
          await pool.query(`
            CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id)
          `);
          await pool.query(`
            CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions (expires_at)
          `);
        })().catch((error) => {
          globalForPg.__ironflowPgSchemaReady = undefined;
          throw error;
        });
      }
      await globalForPg.__ironflowPgSchemaReady;
    },
    async first<T>(sql: string, params: SqlParam[] = []) {
      const result = await pool.query(toPgSql(sql), params);
      return (result.rows[0] as T | undefined) ?? null;
    },
    async run(sql: string, params: SqlParam[] = []) {
      const result = await pool.query(toPgSql(sql), params);
      return { changes: result.rowCount ?? 0 };
    },
  };
}

export function getAppDb(): AppDatabase | null {
  const d1 = getRequestD1();
  if (d1) {
    return createD1Adapter(d1);
  }

  const pgUrl = getPostgresUrl();
  if (pgUrl) {
    return createPostgresAdapter(getPostgresPool(pgUrl));
  }

  return null;
}

export function resetSchemaCache(): void {
  d1SchemaReady = null;
  globalForPg.__ironflowPgSchemaReady = undefined;
}
