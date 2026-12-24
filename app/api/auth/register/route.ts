import { env } from "cloudflare:workers";
import {
  buildSessionCookie,
  createSession,
  ensureAuthSchema,
  ensureWorkspace,
  getWorkspaceOwnerRow,
  hashPassword,
  isSameOriginRequest,
  isSecureRequest,
  isValidEmail,
  normalizeEmail,
} from "../../../../lib/auth";
import { parseWorkspace } from "../../../../lib/gym";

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

    const db = env.DB;
    if (!db) return json({ error: "Database unavailable" }, 503);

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

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";

    if (name.length < 2 || name.length > 100) {
      return json({ error: "Enter your full name (2–100 characters)." }, 400);
    }
    if (!isValidEmail(email)) {
      return json({ error: "Enter a valid email address." }, 400);
    }
    if (password.length < 8 || password.length > 128) {
      return json({ error: "Password must be between 8 and 128 characters." }, 400);
    }

    await ensureAuthSchema(db);

    const existingUser = await db
      .prepare("SELECT id FROM users WHERE email = ?")
      .bind(email)
      .first<{ id: string }>();
    if (existingUser) {
      return json(
        { error: "An account with this email already exists. Please sign in." },
        409
      );
    }

    const existingWorkspace = await getWorkspaceOwnerRow(db);
    if (existingWorkspace) {
      const workspaceData = parseWorkspace(existingWorkspace.data);
      const invited = workspaceData.live.members.some(
        (m) => m.email && m.email.toLowerCase() === email
      );
      if (!invited) {
        return json(
          {
            error:
              "This email has not been invited yet. Ask the gym owner to add it in Members first.",
          },
          403
        );
      }
    }

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const createdAt = new Date().toISOString();

    await db
      .prepare(
        "INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)"
      )
      .bind(userId, email, name, passwordHash, createdAt)
      .run();

    // If this is the first user, initialize the gym workspace with them as owner.
    const workspace = existingWorkspace ?? (await ensureWorkspace(db, userId));
    const role = workspace && workspace.owner === userId ? "admin" : "member";

    // Guard against concurrent first-user registration race: if another user won ownership
    // and didn't invite this email, roll back the uninvited user row.
    if (role === "member" && workspace) {
      const workspaceData = parseWorkspace(workspace.data);
      const invited = workspaceData.live.members.some(
        (m) => m.email && m.email.toLowerCase() === email
      );
      if (!invited) {
        await db.prepare("DELETE FROM users WHERE id = ?").bind(userId).run();
        return json(
          {
            error:
              "A gym owner account was just created. Ask the owner to invite your email first.",
          },
          403
        );
      }
    }

    const { token } = await createSession(db, userId);

    return json(
      {
        user: {
          userId,
          email,
          displayName: name,
          provider: "local",
        },
        role,
      },
      201,
      {
        "Set-Cookie": buildSessionCookie(token, isSecureRequest(request)),
      }
    );
  } catch (err) {
    console.error("POST /api/auth/register failed", err);
    return json({ error: "Unable to create account. Please try again." }, 500);
  }
}
