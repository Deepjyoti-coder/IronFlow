import { getAppDb } from "../../../../lib/db";
import {
  DB_UNAVAILABLE_MESSAGE,
  buildSessionCookie,
  createSession,
  ensureAuthSchema,
  getWorkspaceOwnerRow,
  isSameOriginRequest,
  isSecureRequest,
  isValidEmail,
  normalizeEmail,
  verifyPassword,
} from "../../../../lib/auth";

export const dynamic = "force-dynamic";

const json = (data: unknown, status = 200, headers?: HeadersInit) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) {
      return json({ error: "Cross-origin requests are not allowed." }, 403);
    }

    const db = getAppDb();
    if (!db) return json({ error: DB_UNAVAILABLE_MESSAGE }, 503);

    let body: Record<string, unknown>;
    try {
      const parsed = await request.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return json({ error: "Invalid request payload." }, 400);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid JSON body." }, 400);
    }

    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";

    if (!isValidEmail(email) || !password) {
      return json({ error: "Enter both email and password." }, 400);
    }

    await ensureAuthSchema(db);

    const user = await db.first<{
      id: string;
      email: string;
      name: string;
      password_hash: string;
    }>("SELECT id, email, name, password_hash FROM users WHERE email = ?", [
      email,
    ]);

    if (!user) {
      return json({ error: "Invalid email or password." }, 401);
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return json({ error: "Invalid email or password." }, 401);
    }

    const [{ token }, workspace] = await Promise.all([
      createSession(db, user.id),
      getWorkspaceOwnerRow(db),
    ]);

    const role = workspace && workspace.owner === user.id ? "admin" : "member";

    return json(
      {
        user: {
          userId: user.id,
          email: user.email,
          displayName: user.name || user.email,
          provider: "local",
        },
        role,
      },
      200,
      {
        "Set-Cookie": buildSessionCookie(token, isSecureRequest(request)),
      }
    );
  } catch (err) {
    console.error("POST /api/auth/login failed", err);
    return json({ error: "Unable to sign in. Please try again." }, 500);
  }
}
