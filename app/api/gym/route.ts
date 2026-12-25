import { getAppDb, type AppDatabase } from "../../../lib/db";
import {
  DB_UNAVAILABLE_MESSAGE,
  ensureWorkspace,
  getAuthenticatedUser,
  isSameOriginRequest,
  type AuthUser,
} from "../../../lib/auth";
import {
  blankMember,
  parseWorkspace,
  today,
  uid,
  type Workspace,
  type State,
  type Member,
} from "../../../lib/gym";

export const dynamic = "force-dynamic";

type WorkspaceRow = {
  owner: string;
  data: string;
  revision: number;
};

type GymContext = {
  db: AppDatabase;
  row: WorkspaceRow;
  data: Workspace;
  owner: boolean;
  member?: Member;
  user: AuthUser;
};

const response = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

const fail = (message: string): never => {
  throw new Error(message);
};

const str = (v: unknown, max = 120): string => {
  if (typeof v !== "string" || v.trim().length > max) fail("Invalid text");
  return (v as string).trim();
};

const req = (v: unknown, max = 120): string => {
  const x = str(v, max);
  if (!x) fail("Please complete all required fields");
  return x;
};

const num = (v: unknown, min: number, max: number): number => {
  const x = Number(v);
  if (!Number.isFinite(x) || x < min || x > max) {
    fail("Value outside allowed range");
  }
  return x;
};

const date = (v: unknown): string => {
  const x = str(v, 10);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(x) ||
    !Number.isFinite(Date.parse(x)) ||
    new Date(x + "T00:00:00Z").toISOString().slice(0, 10) !== x
  ) {
    fail("Invalid date");
  }
  return x;
};

const email = (v: unknown): string => {
  const x = str(v, 254).toLowerCase();
  if (x && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)) fail("Invalid email");
  return x;
};

function publicState(s: State, owner: boolean, member?: Member) {
  if (!owner && member) {
    return {
      ...s,
      members: [member],
      visits: s.visits.filter((v) => v.memberId === member.id),
      payments: s.payments.filter((p) => p.memberId === member.id),
      tickets: s.tickets.filter((t) => t.memberId === member.id),
      notes: {},
      occupancy: s.visits.filter((v) => !v.out).length,
    };
  }
  return {
    ...s,
    members: s.members.map((m) =>
      m.share ? m : { ...m, logs: [], body: [], nutrition: [] }
    ),
  };
}

async function context(): Promise<
  { error: Response } | { error?: undefined; ctx: GymContext }
> {
  const user = await getAuthenticatedUser();
  if (!user) return { error: response({ error: "Sign in to continue" }, 401) };

  const db = getAppDb();
  if (!db) return { error: response({ error: DB_UNAVAILABLE_MESSAGE }, 503) };

  const row = await ensureWorkspace(db, user.userId);
  if (!row) {
    return { error: response({ error: "Couldn't initialize workspace" }, 500) };
  }

  const data = parseWorkspace(row.data);

  const owner = row.owner === user.userId;
  const member = data.live.members.find(
    (m) => m.email && m.email.toLowerCase() === user.email.toLowerCase()
  );

  if (!owner && !member) {
    return {
      error: response(
        { error: "Your email has not been invited by the gym owner." },
        403
      ),
    };
  }

  return { ctx: { db, row, data, owner, member, user } };
}

function safe(c: GymContext) {
  if (c.owner) {
    return {
      role: "admin" as const,
      user: c.user.displayName,
      userEmail: c.user.email,
      authProvider: c.user.provider,
      live: publicState(c.data.live, true),
    };
  }
  if (!c.member) {
    throw new Error("Member account not linked");
  }
  return {
    role: "member" as const,
    user: c.member.name,
    userEmail: c.user.email,
    authProvider: c.user.provider,
    memberId: c.member.id,
    live: publicState(c.data.live, false, c.member),
  };
}

export async function GET() {
  try {
    const result = await context();
    if (result.error) return result.error;
    return response(safe(result.ctx));
  } catch (err) {
    console.error("GET /api/gym failed", err);
    return response({ error: "Unable to load workspace. Please retry." }, 500);
  }
}

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) {
      return response({ error: "Cross-origin requests are not allowed." }, 403);
    }

    const result = await context();
    if (result.error) return result.error;
    const c = result.ctx;
    const { data, owner, member, row, db } = c;

    let b: Record<string, unknown>;
    try {
      const parsed = await request.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return response({ error: "Invalid request payload" }, 400);
      }
      b = parsed as Record<string, unknown>;
    } catch {
      return response({ error: "Invalid JSON body" }, 400);
    }

    const s = data.live;
    const action = req(b.action, 50);
    const p =
      b.payload && typeof b.payload === "object" && !Array.isArray(b.payload)
        ? (b.payload as Record<string, unknown>)
        : {};

    const admin = () => {
      if (!owner) fail("Admin access required");
    };
    const getMember = (): Member => {
      const targetId = owner ? p.memberId : member?.id;
      const found = s.members.find((m) => m.id === targetId);
      if (!found) throw new Error("Member not found");
      return found;
    };
    const fitnessMember = (): Member => {
      if (owner) {
        fail("Only members can edit their personal fitness records");
      }
      return getMember();
    };

    switch (action) {
      case "settings":
        admin();
        s.gym = req(p.gym, 80);
        s.capacity = Math.round(num(p.capacity, 1, 10000));
        break;
      case "addMember": {
        admin();
        const e = email(p.email);
        if (!e) fail("Email is required for member access");
        if (s.members.some((m) => m.email.toLowerCase() === e)) {
          fail("Email already registered");
        }
        const m = blankMember(
          req(p.name, 100),
          e,
          str(p.phone, 30),
          req(p.plan, 40),
          num(p.fee, 0, 1000000),
          date(p.expiry)
        );
        s.members.push(m);
        break;
      }
      case "updateMember": {
        admin();
        const m = getMember();
        const e = email(p.email);
        if (!e) fail("Email required");
        if (
          s.members.some((x) => x.id !== m.id && x.email.toLowerCase() === e)
        ) {
          fail("Email already registered");
        }
        m.name = req(p.name, 100);
        m.email = e;
        m.phone = str(p.phone, 30);
        m.plan = req(p.plan, 40);
        m.fee = num(p.fee, 0, 1000000);
        m.expiry = date(p.expiry);
        break;
      }
      case "freeze": {
        admin();
        const m = getMember();
        m.status = m.status === "active" ? "frozen" : "active";
        break;
      }
      case "renew": {
        admin();
        const m = getMember();
        const expiry = date(p.expiry);
        if (expiry < today() || expiry <= m.expiry) {
          fail("New expiry must extend the membership");
        }
        const charge = num(p.charge, 0, 1000000);
        m.expiry = expiry;
        m.due = Math.round((m.due + charge) * 100) / 100;
        m.status = "active";
        break;
      }
      case "payment": {
        admin();
        const m = getMember();
        if (m.due <= 0) fail("No outstanding balance to record");
        const amount = num(p.amount, 0.01, m.due);
        m.due = Math.max(0, Math.round((m.due - amount) * 100) / 100);
        s.payments.push({
          id: uid(),
          memberId: m.id,
          amount,
          date: today(),
          method: req(p.method, 30),
        });
        break;
      }
      case "attendance": {
        const m = getMember();
        const openVisit = s.visits.find((v) => v.memberId === m.id && !v.out);
        if (openVisit) {
          openVisit.out = new Date().toISOString();
        } else {
          if (m.status === "frozen" || m.expiry < today()) {
            fail("Membership is not active");
          }
          s.visits.push({
            id: uid(),
            memberId: m.id,
            in: new Date().toISOString(),
            out: null,
          });
        }
        break;
      }
      case "note":
        admin();
        s.notes[getMember().id] = str(p.note, 500);
        break;
      case "addEquipment":
        admin();
        s.equipment.push({
          id: uid(),
          name: req(p.name, 90),
          muscle: req(p.muscle, 100),
          location: req(p.location, 80),
          instructions: req(p.instructions, 800),
          status: "Available",
        });
        break;
      case "equipmentStatus": {
        admin();
        const equipmentId = req(p.equipmentId, 80);
        const eq = s.equipment.find((e) => e.id === equipmentId);
        if (!eq) throw new Error("Equipment not found");
        eq.status = eq.status === "Available" ? "Maintenance" : "Available";
        break;
      }
      case "ticket": {
        const m = fitnessMember();
        const equipmentId = req(p.equipmentId, 80);
        if (!s.equipment.some((e) => e.id === equipmentId)) {
          fail("Equipment not found");
        }
        s.tickets.push({
          id: uid(),
          equipmentId,
          memberId: m.id,
          detail: req(p.detail, 500),
          date: today(),
          done: false,
        });
        break;
      }
      case "resolve": {
        admin();
        const ticketId = req(p.ticketId, 80);
        const t = s.tickets.find((item) => item.id === ticketId);
        if (!t) throw new Error("Issue not found");
        t.done = true;
        break;
      }
      case "preferences": {
        const m = fitnessMember();
        m.goal = req(p.goal, 120);
        m.split = req(p.split, 500);
        m.share = p.share === true;
        m.consentBuddy = p.consentBuddy === true;
        break;
      }
      case "workout": {
        const m = fitnessMember();
        m.logs.push({
          id: uid(),
          date: date(p.date),
          exercise: req(p.exercise, 90),
          sets: num(p.sets, 1, 30),
          reps: num(p.reps, 1, 300),
          weight: num(p.weight, 0, 1000),
        });
        break;
      }
      case "body": {
        const m = fitnessMember();
        m.body.push({
          id: uid(),
          date: date(p.date),
          weight: num(p.weight, 20, 400),
          waist: num(p.waist, 0, 250),
        });
        break;
      }
      case "nutrition": {
        const m = fitnessMember();
        m.nutrition.push({
          id: uid(),
          date: date(p.date),
          meal: req(p.meal, 80),
          calories: num(p.calories, 0, 10000),
          protein: num(p.protein, 0, 500),
        });
        break;
      }
      case "deleteRecord": {
        const m = fitnessMember();
        const recordId = req(p.id, 80);
        if (p.kind === "logs") {
          m.logs = m.logs.filter((x) => x.id !== recordId);
        } else if (p.kind === "body") {
          m.body = m.body.filter((x) => x.id !== recordId);
        } else if (p.kind === "nutrition") {
          m.nutrition = m.nutrition.filter((x) => x.id !== recordId);
        } else {
          fail("Invalid record");
        }
        break;
      }
      default:
        fail("Action not supported");
    }

    const updated = await db.run(
      "UPDATE workspaces SET data = ?, revision = revision + 1 WHERE id = ? AND revision = ?",
      [JSON.stringify(data), "gym", row.revision]
    );

    if (!updated.changes) {
      return response(
        { error: "Another update occurred. Refresh and retry." },
        409
      );
    }

    return response(
      safe({
        ...c,
        data,
        member: owner
          ? undefined
          : data.live.members.find((m) => m.id === member?.id),
      })
    );
  } catch (e) {
    return response(
      { error: e instanceof Error ? e.message : "Update failed" },
      400
    );
  }
}
