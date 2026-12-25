import { getAppDb } from "../../../../lib/db";
import {
  DB_UNAVAILABLE_MESSAGE,
  ensureAuthSchema,
  getAuthenticatedUser,
  getWorkspaceOwnerRow,
} from "../../../../lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getAppDb();
    if (!db) {
      return Response.json(
        { error: DB_UNAVAILABLE_MESSAGE },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    await ensureAuthSchema(db);
    const [user, workspace] = await Promise.all([
      getAuthenticatedUser(),
      getWorkspaceOwnerRow(db),
    ]);

    return Response.json(
      {
        user: user
          ? {
              userId: user.userId,
              email: user.email,
              displayName: user.displayName,
              provider: user.provider,
            }
          : null,
        hasOwner: Boolean(workspace),
        isOwner: Boolean(user && workspace && workspace.owner === user.userId),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/auth/me failed", err);
    return Response.json(
      { error: "Unable to check authentication status." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
