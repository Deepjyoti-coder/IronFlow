import { env } from "cloudflare:workers";
import { cookies, headers } from "next/headers";
import { getChatGPTUser } from "../app/chatgpt-auth";
import { emptyState, type Workspace } from "./gym";

export type AuthUser = {
  userId: string;
  email: string;
  displayName: string;
  fullName: string | null;
  provider: "local" | "chatgpt";
};

export const SESSION_COOKIE_NAME = "ironflow_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const PBKDF2_ITERATIONS = 100_000;
const WORKSPACE_ID = "gym";

let schemaReady = false;
let schemaReadyPromise: Promise<void> | null = null;

function getDatabase(): D1Database | null {
  return env.DB ?? null;
}

export function resetAuthSchemaCache(): void {
  schemaReady = false;
  schemaReadyPromise = null;
}

export async function ensureAuthSchema(db: D1Database): Promise<void> {
  if (schemaReady) return;
  if (!schemaReadyPromise) {
    schemaReadyPromise = db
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
      .then(() => {
        schemaReady = true;
      })
      .catch((error) => {
        schemaReadyPromise = null;
        throw error;
      });
  }
  await schemaReadyPromise;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) return null;
  const out = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  );
  return bytesToHex(new Uint8Array(digest));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt,
      iterations: PBKDF2_ITERATIONS,
    },
    key,
    256
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(
    new Uint8Array(derived)
  )}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 100_000) {
    return false;
  }
  const salt = hexToBytes(parts[2]);
  const expected = hexToBytes(parts[3]);
  if (!salt || !expected) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt,
      iterations,
    },
    key,
    expected.length * 8
  );
  return constantTimeEqual(new Uint8Array(derived), expected);
}

export function normalizeEmail(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().toLowerCase();
}

export function isValidEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export function isSecureRequest(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function buildSessionCookie(
  token: string,
  secure: boolean,
  maxAge = SESSION_TTL_SECONDS
): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function buildClearSessionCookie(secure: boolean): string {
  return buildSessionCookie("", secure, 0);
}

export async function createSession(
  db: D1Database,
  userId: string
): Promise<{ token: string; expiresAt: number }> {
  await ensureAuthSchema(db);
  const token = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_SECONDS * 1000;

  await db.batch([
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(now),
    db
      .prepare(
        "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
      )
      .bind(tokenHash, userId, expiresAt, new Date(now).toISOString()),
  ]);

  return { token, expiresAt };
}

export async function revokeSessionToken(
  db: D1Database,
  token: string | undefined
): Promise<void> {
  if (!token) return;
  await ensureAuthSchema(db);
  const tokenHash = await sha256Hex(token);
  await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
}

export async function getWorkspaceOwnerRow(db: D1Database): Promise<{
  owner: string;
  data: string;
  revision: number;
} | null> {
  await ensureAuthSchema(db);
  return db
    .prepare("SELECT owner, data, revision FROM workspaces WHERE id = ?")
    .bind(WORKSPACE_ID)
    .first<{ owner: string; data: string; revision: number }>();
}

export async function ensureWorkspace(
  db: D1Database,
  ownerId: string
): Promise<{ owner: string; data: string; revision: number } | null> {
  await ensureAuthSchema(db);
  let row = await getWorkspaceOwnerRow(db);
  if (!row) {
    await db
      .prepare(
        "INSERT OR IGNORE INTO workspaces (id, owner, data, revision) VALUES (?, ?, ?, 0)"
      )
      .bind(
        WORKSPACE_ID,
        ownerId,
        JSON.stringify({ live: emptyState() } satisfies Workspace)
      )
      .run();
    row = await getWorkspaceOwnerRow(db);
  }
  return row;
}

export async function getAuthenticatedUser(): Promise<AuthUser | null> {
  const db = getDatabase();
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (sessionToken && db) {
    await ensureAuthSchema(db);
    const tokenHash = await sha256Hex(sessionToken);
    const now = Date.now();
    const row = await db
      .prepare(
        `SELECT u.id, u.email, u.name, s.expires_at
         FROM sessions s
         INNER JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?`
      )
      .bind(tokenHash)
      .first<{ id: string; email: string; name: string; expires_at: number }>();

    if (row && row.expires_at > now) {
      return {
        userId: row.id,
        email: row.email,
        displayName: row.name || row.email,
        fullName: row.name || null,
        provider: "local",
      };
    }

    if (row && row.expires_at <= now) {
      await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
    }
  }

  // Fallback for OpenAI Sites dispatch-owned identity headers when deployed there.
  const requestHeaders = await headers();
  if (
    requestHeaders.get("oai-authenticated-user-id") &&
    requestHeaders.get("oai-authenticated-user-email")
  ) {
    const chatGptUser = await getChatGPTUser();
    if (chatGptUser) {
      return {
        ...chatGptUser,
        provider: "chatgpt",
      };
    }
  }

  return null;
}

export async function getSessionCookieToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value;
}
