import { getAppDb } from "../../../../lib/db";
import {
  buildClearSessionCookie,
  getSessionCookieToken,
  isSameOriginRequest,
  isSecureRequest,
  revokeSessionToken,
} from "../../../../lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) {
      return Response.json(
        { error: "Cross-origin requests are not allowed." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    const db = getAppDb();
    const token = await getSessionCookieToken();
    if (db && token) {
      await revokeSessionToken(db, token);
    }

    return Response.json(
      { ok: true },
      {
        headers: {
          "Cache-Control": "no-store",
          "Set-Cookie": buildClearSessionCookie(isSecureRequest(request)),
        },
      }
    );
  } catch (err) {
    console.error("POST /api/auth/logout failed", err);
    return Response.json(
      { ok: true },
      {
        headers: {
          "Cache-Control": "no-store",
          "Set-Cookie": buildClearSessionCookie(isSecureRequest(request)),
        },
      }
    );
  }
}
