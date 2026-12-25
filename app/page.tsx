"use client";
import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  Dumbbell,
  LayoutDashboard,
  Users,
  CalendarCheck,
  Wallet,
  Radar,
  Activity,
  Settings,
  Plus,
  Search,
  ChevronDown,
  Menu,
  X,
  Clock,
  CircleCheck,
  LogIn,
  LogOut,
  Wrench,
  Download,
  MessageCircle,
  UserRound,
  Flame,
  Target,
  QrCode,
  ClipboardList,
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  ShieldCheck,
  Copy,
  RefreshCw,
  Sun,
  Moon,
  MoonStar,
  Mail,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  type State,
  type Member,
  type Log,
  type Equipment,
  memberStatus,
  risk,
  money,
  day,
  today,
  dateLabel,
  indianDay,
  daysBetween,
} from "../lib/gym";
import { qrSvg } from "../lib/qr";

type Theme = "day" | "dark" | "night";
const THEMES = [
  ["day", "Day", Sun],
  ["dark", "Dark", Moon],
  ["night", "Night", MoonStar],
] as const;

const THEME_EVENT = "ironflow-theme-change";

function readStoredTheme(): Theme {
  try {
    const saved = localStorage.getItem("ironflow-theme");
    if (saved === "day" || saved === "dark" || saved === "night") return saved;
  } catch {}
  return "dark";
}

function subscribeTheme(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(THEME_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(THEME_EVENT, onChange);
  };
}

function ThemeSwitcher({
  theme,
  onChange,
}: {
  theme: Theme;
  onChange: (theme: Theme) => void;
}) {
  return (
    <div className="theme-switch" role="group" aria-label="Color theme">
      {THEMES.map(([id, label, Icon]) => (
        <button
          type="button"
          key={id}
          title={label + " mode"}
          aria-label={label + " mode"}
          aria-pressed={theme === id}
          className={
            theme === id ? "theme-option active-theme" : "theme-option"
          }
          onClick={() => onChange(id)}
        >
          <Icon size={16} strokeWidth={2} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

type Data = {
  role: "admin" | "member";
  user: string;
  userEmail?: string;
  authProvider?: "local" | "chatgpt";
  memberId?: string;
  live: State & { occupancy?: number };
};

type AuthStatus = {
  user: {
    userId: string;
    email: string;
    displayName: string;
    provider: "local" | "chatgpt";
  } | null;
  hasOwner: boolean;
  isOwner: boolean;
};

type Field = {
  key: string;
  label: string;
  type?: string;
  value?: string | number | boolean;
  options?: string[];
  min?: number;
  max?: number;
  step?: string;
  required?: boolean;
};

type Modal = {
  title: string;
  subtitle?: string;
  action: string;
  fields: Field[];
  extra?: Record<string, unknown>;
};

type IconComponent = React.ComponentType<{ size?: number; strokeWidth?: number }>;

const ADMIN = [
  ["Overview", LayoutDashboard],
  ["Members", Users],
  ["Attendance", CalendarCheck],
  ["Payments", Wallet],
  ["Retention", Radar],
  ["Equipment", Wrench],
  ["Member progress", Activity],
  ["Settings", Settings],
] as const;

const MEMBER = [
  ["My dashboard", LayoutDashboard],
  ["Workouts", Dumbbell],
  ["Nutrition", Flame],
  ["My progress", Activity],
  ["Equipment", Wrench],
  ["Membership", CalendarCheck],
  ["Preferences", Settings],
] as const;

const timeLabel = (d: string) =>
  new Date(d).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });

const initials = (n: string) =>
  n
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0] || "")
    .join("")
    .toUpperCase() || "?";

function Badge({
  children,
  tone = "green",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return (
    <span className={"badge " + tone}>
      <i />
      {children}
    </span>
  );
}

function Status({ m }: { m: Member }) {
  const x = memberStatus(m);
  return (
    <Badge
      tone={
        x === "Active"
          ? "green"
          : x === "Expiring"
            ? "amber"
            : x === "Expired"
              ? "red"
              : "gray"
      }
    >
      {x}
    </Badge>
  );
}

function Avatar({ name, i = 0 }: { name: string; i?: number }) {
  return <span className={"avatar a" + (i % 5)}>{initials(name)}</span>;
}

function Button({
  children,
  onClick,
  secondary = false,
  disabled = false,
  type = "button",
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  secondary?: boolean;
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  return (
    <button
      type={type}
      className={"btn " + (secondary ? "secondary" : "primary") + (className ? " " + className : "")}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function Empty({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="empty">
      <Activity size={28} />
      <strong>{title}</strong>
      {detail && <span>{detail}</span>}
    </div>
  );
}

function Section({
  title,
  sub,
  action,
  children,
  className = "",
}: {
  title: string;
  sub?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={"panel " + className}>
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Kpi({
  label,
  value,
  detail,
  icon: Icon,
  tone = "",
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: IconComponent;
  tone?: string;
}) {
  return (
    <div className="kpi">
      <div className="kpi-top">
        <span>{label}</span>
        <span className={"kpi-icon " + tone}>
          <Icon size={18} />
        </span>
      </div>
      <strong>{value}</strong>
      <span className="kpi-detail">{detail}</span>
    </div>
  );
}

function Bars({
  values,
  labels,
  colour = "lime",
}: {
  values: number[];
  labels: string[];
  colour?: string;
}) {
  const rawMax = Math.max(...values, 0);
  const max = rawMax <= 0 ? 1 : rawMax < 4 ? Math.ceil(rawMax * 10) / 10 : Math.ceil(rawMax);
  const mid = max < 4 ? Math.round((max / 2) * 10) / 10 : Math.round(max / 2);
  return (
    <div className="bar-chart">
      <div className="scale">
        <span>{max}</span>
        <span>{mid}</span>
        <span>0</span>
      </div>
      <div className="bars">
        <div className="gridlines" />
        {values.map((v, i) => (
          <div key={i} className="bar-cell">
            <div
              className={"bar " + colour}
              style={{ height: Math.max(2, (v / max) * 100) + "%" }}
              title={labels[i] + ": " + v}
            >
              <span>{v}</span>
            </div>
            <small>{labels[i]}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

function Trend({
  values,
  labels,
  unit = "",
}: {
  values: number[];
  labels: string[];
  unit?: string;
}) {
  if (values.length < 2) {
    return (
      <Empty
        title="Not enough data yet"
        detail="Log two or more records to see a trend."
      />
    );
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const delta = max - min || 1;
  return (
    <div className="trend">
      <svg
        viewBox="0 0 600 170"
        preserveAspectRatio="none"
        aria-label="Progress trend"
      >
        <defs>
          <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--chart)" stopOpacity=".25" />
            <stop offset="1" stopColor="var(--chart)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[20, 65, 110, 155].map((y) => (
          <line
            key={y}
            x1="0"
            y1={y}
            x2="600"
            y2={y}
            stroke="var(--border)"
            strokeDasharray="5 6"
          />
        ))}
        <path
          d={
            "M 0 160 " +
            values
              .map(
                (v, i) =>
                  "L " +
                  (i / (values.length - 1)) * 600 +
                  " " +
                  (135 - ((v - min) / delta) * 105)
              )
              .join(" ") +
            " L 600 160 Z"
          }
          fill="url(#grad)"
        />
        <polyline
          points={values
            .map(
              (v, i) =>
                (i / (values.length - 1)) * 600 +
                "," +
                (135 - ((v - min) / delta) * 105)
            )
            .join(" ")}
          fill="none"
          stroke="var(--chart)"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
        />
        {values.map((v, i) => (
          <circle
            key={i}
            cx={(i / (values.length - 1)) * 600}
            cy={135 - ((v - min) / delta) * 105}
            r="4"
            fill="var(--chart)"
          >
            <title>
              {labels[i]}: {v} {unit}
            </title>
          </circle>
        ))}
      </svg>
      <div className="trend-labels">
        <span>{labels[0]}</span>
        <strong>
          {values.at(-1)} {unit}
        </strong>
        <span>{labels.at(-1)}</span>
      </div>
    </div>
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportCsv(name: string, rows: (string | number)[][]) {
  const csv = rows
    .map((r) =>
      r
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^[=+\-@]/, "'$&")
              .replaceAll('"', '""') +
            '"'
        )
        .join(",")
    )
    .join("\n");
  downloadBlob(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
    name + ".csv"
  );
}

function whatsapp(m: Member, gym: string, kind = "fee") {
  let phone = m.phone.replace(/\D/g, "");
  if (phone.length === 10) phone = "91" + phone;
  if (phone.length < 10) return null;
  const message =
    kind === "retention"
      ? `Hi ${m.name.split(" ")[0]}, we haven't seen you regularly at ${gym} lately. Hope all is well! Let us know how we can support you.`
      : `Hi ${m.name.split(" ")[0]}, a friendly reminder from ${gym}: your membership expires on ${dateLabel(m.expiry)}.${m.due ? " Outstanding fees: " + money(m.due) + "." : ""} Please contact us to renew. Thank you!`;
  return "https://wa.me/" + phone + "?text=" + encodeURIComponent(message);
}

function Reminder({
  m,
  gym,
  kind = "fee",
  notify,
}: {
  m: Member;
  gym: string;
  kind?: string;
  notify: (x: string) => void;
}) {
  return (
    <button
      type="button"
      className="icon-btn message"
      title="Open WhatsApp reminder"
      onClick={() => {
        const url = whatsapp(m, gym, kind);
        if (url) window.open(url, "_blank", "noopener,noreferrer");
        else
          notify(
            "Add a valid WhatsApp phone number before sending a reminder."
          );
      }}
    >
      <MessageCircle size={17} />
      <span>Remind</span>
    </button>
  );
}

const formMember = (m?: Member): Field[] => [
  { key: "name", label: "Full name", value: m?.name, required: true },
  {
    key: "email",
    label: "Member sign-in email",
    type: "email",
    value: m?.email,
    required: true,
  },
  {
    key: "phone",
    label: "WhatsApp number (include country code)",
    type: "tel",
    value: m?.phone,
  },
  {
    key: "plan",
    label: "Membership plan",
    options: ["Monthly", "Quarterly", "Half-yearly", "Annual", "Custom"],
    value: m?.plan || "Monthly",
  },
  {
    key: "fee",
    label: "Membership fee (₹)",
    type: "number",
    min: 0,
    value: m?.fee ?? 1200,
    required: true,
  },
  {
    key: "expiry",
    label: "Expiry date",
    type: "date",
    value: m?.expiry || day(30),
    required: true,
  },
];

function AuthView({
  theme,
  onThemeChange,
  hasOwner,
  onAuthenticated,
}: {
  theme: Theme;
  onThemeChange: (t: Theme) => void;
  hasOwner: boolean;
  onAuthenticated: () => void;
}) {
  const [authTab, setAuthTab] = useState<"login" | "register">(
    hasOwner ? "login" : "register"
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFormError("");

    if (authTab === "register") {
      if (name.trim().length < 2) {
        setFormError("Enter your full name (at least 2 characters).");
        return;
      }
      if (password.length < 8) {
        setFormError("Password must be at least 8 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setFormError("Passwords do not match.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint =
        authTab === "register" ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          authTab === "register"
            ? { name: name.trim(), email: email.trim(), password }
            : { email: email.trim(), password }
        ),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Authentication failed.");
      }
      onAuthenticated();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Authentication failed."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="loading-theme">
        <ThemeSwitcher theme={theme} onChange={onThemeChange} />
      </div>
      <div className="auth-card">
        <div className="auth-brand">
          <div className="logo-icon">
            <Dumbbell size={24} strokeWidth={2.5} />
          </div>
          <div>
            <strong>
              IRONFLOW<span>.</span>
            </strong>
            <small>GYM GROWTH OS</small>
          </div>
        </div>

        <div className="auth-header">
          <h1>
            {authTab === "register"
              ? hasOwner
                ? "Activate member account"
                : "Set up your gym"
              : "Welcome back"}
          </h1>
          <p>
            {authTab === "register"
              ? hasOwner
                ? "Use the email address invited by your gym administrator."
                : "Create the owner account to initialize your gym workspace."
              : "Sign in to manage your gym or view your member portal."}
          </p>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={authTab === "login"}
            className={authTab === "login" ? "active-auth-tab" : ""}
            onClick={() => {
              setAuthTab("login");
              setFormError("");
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authTab === "register"}
            className={authTab === "register" ? "active-auth-tab" : ""}
            onClick={() => {
              setAuthTab("register");
              setFormError("");
            }}
          >
            {hasOwner ? "Member sign up" : "Create owner"}
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {authTab === "register" && (
            <label>
              Full name
              <div className="input-wrap">
                <UserRound size={16} />
                <input
                  type="text"
                  autoComplete="name"
                  placeholder="Alex Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                />
              </div>
            </label>
          )}

          <label>
            Email address
            <div className="input-wrap">
              <Mail size={16} />
              <input
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </label>

          <label>
            Password
            <div className="input-wrap has-toggle">
              <Lock size={16} />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete={
                  authTab === "register" ? "new-password" : "current-password"
                }
                placeholder={
                  authTab === "register"
                    ? "At least 8 characters"
                    : "Enter your password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={authTab === "register" ? 8 : 1}
                required
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          {authTab === "register" && (
            <label>
              Confirm password
              <div className="input-wrap">
                <Lock size={16} />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
            </label>
          )}

          {formError && (
            <div className="auth-error" role="alert">
              <AlertTriangle size={16} />
              <span>{formError}</span>
            </div>
          )}

          <Button
            type="submit"
            disabled={submitting}
            className="auth-submit"
          >
            {submitting
              ? authTab === "register"
                ? "Creating account…"
                : "Signing in…"
              : authTab === "register"
                ? hasOwner
                  ? "Activate account"
                  : "Create owner account"
                : "Sign in"}
          </Button>
        </form>

        <div className="auth-note">
          <ShieldCheck size={16} />
          <span>
            {hasOwner
              ? "Accounts are protected with salted PBKDF2 password hashing and HttpOnly session cookies stored in D1."
              : "First-time setup: the first account created becomes the gym owner and initializes your live workspace."}
          </span>
        </div>
      </div>
      <footer>
        IRONFLOW <span>·</span> Gym Growth OS
        <div className="footer-dev">
          Developer: Deepjyoti Saha <span>·</span> Contact:{" "}
          <a href="tel:6001746854">6001746854</a>
        </div>
      </footer>
    </div>
  );
}

export default function Home() {
  const theme = useSyncExternalStore<Theme>(
    subscribeTheme,
    readStoredTheme,
    () => "dark"
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function changeTheme(next: Theme) {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("ironflow-theme", next);
    } catch {}
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  const [data, setData] = useState<Data | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState("Overview");
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [modal, setModal] = useState<Modal | null>(null);
  const [toast, setToast] = useState("");
  const [detail, setDetail] = useState<string | null>(null);
  const [selectedEquipment, setSelectedEquipment] = useState<string | null>(
    null
  );
  const [period, setPeriod] = useState(7);
  const [qr, setQr] = useState<{
    name: string;
    url: string;
    svg: string;
  } | null>(null);
  const [calc, setCalc] = useState({
    age: "",
    weight: "",
    height: "",
    sex: "male",
    activity: "1.375",
  });
  const [calcResult, setCalcResult] = useState<number | null>(null);

  const notify = useCallback((x: string) => {
    setToast(x);
    window.setTimeout(() => setToast((v) => (v === x ? "" : v)), 4500);
  }, []);

  const load = useCallback(async (showSpinner = true) => {
    if (showSpinner) {
      setLoading(true);
      setError("");
      setUnauthenticated(false);
    }
    try {
      const res = await fetch("/api/gym", { cache: "no-store" });
      if (res.status === 401) {
        setData(null);
        setUnauthenticated(true);
        try {
          const authRes = await fetch("/api/auth/me", { cache: "no-store" });
          if (authRes.ok) {
            setAuthStatus((await authRes.json()) as AuthStatus);
          } else {
            const authErr = (await authRes.json().catch(() => ({}))) as {
              error?: string;
            };
            if (authRes.status === 503 && authErr.error) {
              setUnauthenticated(false);
              setError(authErr.error);
              return;
            }
            setAuthStatus({ user: null, hasOwner: true, isOwner: false });
          }
        } catch {
          setAuthStatus({ user: null, hasOwner: true, isOwner: false });
        }
        return;
      }

      const j = (await res.json()) as Data & { error?: string };
      if (!res.ok) throw new Error(j.error || "Unable to load workspace.");

      setData(j);
      setUnauthenticated(false);
      const eq = new URLSearchParams(location.search).get("equipment");
      if (j.role === "member") {
        setPage(eq ? "Equipment" : "My dashboard");
      } else if (eq) {
        setPage("Equipment");
      }
      if (eq) setSelectedEquipment(eq);
    } catch (e) {
      setData(null);
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/gym", { cache: "no-store" });
        if (!active) return;
        if (res.status === 401) {
          let nextAuth: AuthStatus = { user: null, hasOwner: true, isOwner: false };
          try {
            const authRes = await fetch("/api/auth/me", { cache: "no-store" });
            if (authRes.ok) {
              nextAuth = (await authRes.json()) as AuthStatus;
            } else if (authRes.status === 503) {
              const authErr = (await authRes.json().catch(() => ({}))) as {
                error?: string;
              };
              if (authErr.error && active) {
                setData(null);
                setUnauthenticated(false);
                setError(authErr.error);
                return;
              }
            }
          } catch {}
          if (!active) return;
          setData(null);
          setAuthStatus(nextAuth);
          setUnauthenticated(true);
          return;
        }

        const j = (await res.json()) as Data & { error?: string };
        if (!active) return;
        if (!res.ok) throw new Error(j.error || "Unable to load workspace.");

        setData(j);
        setUnauthenticated(false);
        const eq = new URLSearchParams(location.search).get("equipment");
        if (j.role === "member") {
          setPage(eq ? "Equipment" : "My dashboard");
        } else if (eq) {
          setPage("Equipment");
        }
        if (eq) setSelectedEquipment(eq);
      } catch (e) {
        if (!active) return;
        setData(null);
        setError((e as Error).message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function signOut() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Clear local state regardless of transient network failure.
    } finally {
      setBusy(false);
    }
    setData(null);
    setError("");
    setModal(null);
    setQr(null);
    setDetail(null);
    setSelectedEquipment(null);
    setSearch("");
    setFilter("All");
    setPage("Overview");
    setUnauthenticated(true);
    try {
      const authRes = await fetch("/api/auth/me", { cache: "no-store" });
      if (authRes.ok) {
        setAuthStatus((await authRes.json()) as AuthStatus);
      }
    } catch {}
  }

  async function act(
    action: string,
    payload: Record<string, unknown> = {},
    message = "Changes saved"
  ) {
    if (busy) return false;
    setBusy(true);
    try {
      const res = await fetch("/api/gym", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload }),
      });
      if (res.status === 401) {
        setData(null);
        setUnauthenticated(true);
        notify("Your session expired. Please sign in again.");
        return false;
      }
      const j = (await res.json()) as Data & { error?: string };
      if (!res.ok) throw new Error(j.error || "Update failed");
      setData(j);
      notify(message);
      return true;
    } catch (e) {
      notify((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const switchPage = (p: string) => {
    setPage(p);
    setSearch("");
    setFilter("All");
    setDetail(null);
    setMenu(false);
    if (p !== "Equipment") setSelectedEquipment(null);
    window.scrollTo(0, 0);
  };

  const edit = (m?: Member) =>
    setModal({
      title: m ? "Edit member" : "Add new member",
      subtitle: m
        ? "Update membership and contact details."
        : "Create a membership and authorize the member's sign-in email.",
      action: m ? "updateMember" : "addMember",
      fields: formMember(m),
      extra: m ? { memberId: m.id } : {},
    });

  const payment = (m: Member) =>
    setModal({
      title: "Record payment",
      subtitle: m.name + " · " + money(m.due) + " outstanding",
      action: "payment",
      extra: { memberId: m.id },
      fields: [
        {
          key: "amount",
          label: "Amount received (₹)",
          type: "number",
          value: m.due,
          min: 1,
          max: m.due,
          required: true,
        },
        {
          key: "method",
          label: "Payment method",
          options: ["UPI", "Cash", "Card", "Bank transfer"],
          value: "UPI",
        },
      ],
    });

  const renew = (m: Member) =>
    setModal({
      title: "Renew membership",
      subtitle: m.name,
      action: "renew",
      extra: { memberId: m.id },
      fields: [
        {
          key: "expiry",
          label: "New expiry date",
          type: "date",
          value: day(30 + Math.max(0, daysBetween(today(), m.expiry))),
          required: true,
        },
        {
          key: "charge",
          label: "Renewal fee to add (₹)",
          type: "number",
          value: m.fee,
          min: 0,
          required: true,
        },
      ],
    });

  const record = (action: string, m: Member) =>
    setModal({
      title:
        action === "workout"
          ? "Log workout"
          : action === "body"
            ? "Add body measurement"
            : "Log meal",
      action,
      extra: { memberId: m.id },
      fields: [
        {
          key: "date",
          label: "Date",
          type: "date",
          value: today(),
          required: true,
        },
        ...(action === "workout"
          ? [
              {
                key: "exercise",
                label: "Exercise",
                value: "Bench press",
                required: true,
              },
              {
                key: "sets",
                label: "Sets",
                type: "number",
                value: 3,
                min: 1,
                required: true,
              },
              {
                key: "reps",
                label: "Reps per set",
                type: "number",
                value: 10,
                min: 1,
                required: true,
              },
              {
                key: "weight",
                label: "Weight (kg)",
                type: "number",
                value: 20,
                min: 0,
                step: "0.5",
                required: true,
              },
            ]
          : action === "body"
            ? [
                {
                  key: "weight",
                  label: "Body weight (kg)",
                  type: "number",
                  min: 20,
                  step: "0.1",
                  required: true,
                },
                {
                  key: "waist",
                  label: "Waist (cm, optional)",
                  type: "number",
                  min: 0,
                  value: 0,
                  step: "0.1",
                },
              ]
            : [
                { key: "meal", label: "Meal or food", required: true },
                {
                  key: "calories",
                  label: "Calories (kcal)",
                  type: "number",
                  min: 0,
                  required: true,
                },
                {
                  key: "protein",
                  label: "Protein (g)",
                  type: "number",
                  min: 0,
                  required: true,
                },
              ]),
      ],
    });

  if (loading) {
    return (
      <div className="loading">
        <div className="loading-theme">
          <ThemeSwitcher theme={theme} onChange={changeTheme} />
        </div>
        <div className="logo-icon">
          <Dumbbell />
        </div>
        <h1>IRONFLOW</h1>
        <p>Loading your workspace…</p>
        <div className="loader" />
      </div>
    );
  }

  if (unauthenticated) {
    return (
      <AuthView
        key={authStatus?.hasOwner ? "has-owner" : "no-owner"}
        theme={theme}
        onThemeChange={changeTheme}
        hasOwner={authStatus?.hasOwner ?? true}
        onAuthenticated={() => {
          void load();
        }}
      />
    );
  }

  if (!data) {
    return (
      <div className="loading">
        <div className="loading-theme">
          <ThemeSwitcher theme={theme} onChange={changeTheme} />
        </div>
        <div className="logo-icon">
          <Dumbbell />
        </div>
        <h1>IRONFLOW</h1>
        <p>{error || "Unable to load workspace."}</p>
        <div className="auth-actions">
          <Button onClick={() => void load()}>
            <RefreshCw size={16} /> Retry
          </Button>
          <Button secondary onClick={() => void signOut()} disabled={busy}>
            <LogOut size={16} /> Sign out
          </Button>
        </div>
      </div>
    );
  }

  const s = data.live;
  const isAdmin = data.role === "admin";
  const m = s.members.find((x) => x.id === data.memberId);
  const visits = s.visits.filter((v) => indianDay(v.in) === today());
  const open = s.visits.filter((v) => !v.out);
  const active = s.members.filter(
    (item) => item.status === "active" && item.expiry >= today()
  );
  const due = s.members.reduce((a, item) => a + item.due, 0);
  const revenue = s.payments
    .filter((x) => x.date.slice(0, 7) === today().slice(0, 7))
    .reduce((a, p) => a + p.amount, 0);
  const risks = s.members
    .map((item) => ({ m: item, ...risk(s, item) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  const attendanceDays = Array.from({ length: period }, (_, i) =>
    day(i - period + 1)
  );
  const counts = attendanceDays.map(
    (d) => s.visits.filter((v) => indianDay(v.in) === d).length
  );
  const labels = attendanceDays.map((d) =>
    new Date(d + "T12:00:00Z").toLocaleDateString("en-IN", {
      weekday: period === 7 ? "short" : undefined,
      day: period === 7 ? undefined : "numeric",
      month: period === 7 ? undefined : "short",
    })
  );
  const tableMembers = s.members
    .filter(
      (item) =>
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.email.toLowerCase().includes(search.toLowerCase()) ||
        item.phone.includes(search)
    )
    .filter((item) => filter === "All" || memberStatus(item) === filter);
  const nav = isAdmin ? ADMIN : MEMBER;
  const currentOpen = m && open.some((v) => v.memberId === m.id);
  const memberVisits = m ? s.visits.filter((v) => v.memberId === m.id) : [];
  const monthVisits = memberVisits.filter(
    (v) => indianDay(v.in).slice(0, 7) === today().slice(0, 7)
  );
  const body = m ? [...m.body].sort((a, b) => a.date.localeCompare(b.date)) : [];
  const latestBody = body.at(-1);
  const PRs = m
    ? Object.values(
        m.logs.reduce<Record<string, Log>>((r, l) => {
          if (!r[l.exercise] || l.weight > r[l.exercise].weight) {
            r[l.exercise] = l;
          }
          return r;
        }, {})
      )
    : [];
  const nutrition = m ? m.nutrition.filter((n) => n.date === today()) : [];
  const totalCal = nutrition.reduce((a, n) => a + n.calories, 0);
  const totalProtein = nutrition.reduce((a, n) => a + n.protein, 0);

  const setPrefs = (memberItem: Member) =>
    setModal({
      title: "Fitness preferences",
      action: "preferences",
      extra: { memberId: memberItem.id },
      fields: [
        {
          key: "goal",
          label: "Fitness goal",
          value: memberItem.goal,
          required: true,
        },
        {
          key: "split",
          label: "Workout split",
          type: "textarea",
          value: memberItem.split,
          required: true,
        },
        {
          key: "share",
          label: "Share fitness progress with gym owner",
          type: "checkbox",
          value: memberItem.share,
        },
        {
          key: "consentBuddy",
          label: "Open to gym buddy introduction",
          type: "checkbox",
          value: memberItem.consentBuddy,
        },
      ],
    });

  const openQr = (e: Equipment) => {
    try {
      const url = location.origin + "/?equipment=" + encodeURIComponent(e.id);
      setQr({ name: e.name, url, svg: qrSvg(url) });
    } catch (err) {
      notify((err as Error).message);
    }
  };

  const buddyPairs = s.members
    .filter(
      (x) => x.consentBuddy && x.status === "active" && x.expiry >= today()
    )
    .flatMap((x, i, a) =>
      a
        .slice(i + 1)
        .filter((y) => y.goal === x.goal || y.split === x.split)
        .map((y) => ({
          x,
          y,
          reason:
            y.goal === x.goal ? "Similar fitness goal" : "Similar workout split",
        }))
    );

  const splitParts = m
    ? m.split
        .split(/\s*\/\s*|\n|,/)
        .map((x) => x.trim())
        .filter(Boolean)
    : [];
  const weekStart = day(-((new Date(today() + "T12:00:00Z").getUTCDay() + 6) % 7));
  const trainingDays = m
    ? new Set(
        m.logs
          .filter((l) => l.date >= weekStart && l.date <= today())
          .map((l) => l.date)
      ).size
    : 0;

  const memberRow = (item: Member, i: number, actions = true) => (
    <tr key={item.id}>
      <td>
        <div className="person">
          <Avatar name={item.name} i={i} />
          <div>
            <strong>{item.name}</strong>
            <small>{item.email}</small>
          </div>
        </div>
      </td>
      <td>{item.plan}</td>
      <td>
        <Status m={item} />
      </td>
      <td>{dateLabel(item.expiry)}</td>
      <td className={item.due ? "warn-text" : ""}>{money(item.due)}</td>
      {actions && (
        <td>
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setDetail(item.id);
              if (page !== "Members") setPage("Members");
            }}
          >
            View <ChevronRight size={14} />
          </button>
        </td>
      )}
    </tr>
  );

  const membersTable = (list: Member[]) =>
    list.length ? (
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Member</th>
              <th>Plan</th>
              <th>Status</th>
              <th>Expires</th>
              <th>Fees due</th>
              <th />
            </tr>
          </thead>
          <tbody>{list.map((item, i) => memberRow(item, i))}</tbody>
        </table>
      </div>
    ) : (
      <Empty
        title="No matching members"
        detail="Add members or change the search filter."
      />
    );

  const membersControls = (
    <div className="toolbar">
      <div className="search">
        <Search size={17} />
        <input
          placeholder="Search members…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <select value={filter} onChange={(e) => setFilter(e.target.value)}>
        {["All", "Active", "Expiring", "Expired", "Frozen"].map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </div>
  );

  const memberHistory = (x: Member) => {
    const sortedBody = [...x.body].sort((a, b) => a.date.localeCompare(b.date));
    return (
      <>
        <div className="metric-grid three">
          <Kpi
            label="Total visits"
            value={s.visits.filter((v) => v.memberId === x.id).length}
            detail="All recorded sessions"
            icon={CalendarCheck}
          />
          <Kpi
            label="Workout logs"
            value={x.logs.length}
            detail="Recorded exercises"
            icon={Dumbbell}
          />
          <Kpi
            label="Latest body weight"
            value={sortedBody.length ? sortedBody.at(-1)!.weight + " kg" : "—"}
            detail="Member supplied"
            icon={Activity}
          />
        </div>
        {x.share ? (
          <div className="duo">
            <Section title="Workout history">
              {x.logs.length ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Exercise</th>
                        <th>Sets × reps</th>
                        <th>Weight</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...x.logs]
                        .reverse()
                        .slice(0, 10)
                        .map((l) => (
                          <tr key={l.id}>
                            <td>{l.exercise}</td>
                            <td>
                              {l.sets} × {l.reps}
                            </td>
                            <td>{l.weight} kg</td>
                            <td>{dateLabel(l.date)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty title="No workouts recorded" />
              )}
            </Section>
            <Section title="Body weight trend">
              <Trend
                values={sortedBody.map((b) => b.weight)}
                labels={sortedBody.map((b) => dateLabel(b.date))}
                unit="kg"
              />
            </Section>
          </div>
        ) : (
          <div className="hint">
            <ShieldCheck size={19} /> This member&apos;s fitness records are
            private. Attendance and membership are visible to staff.
          </div>
        )}
      </>
    );
  };

  return (
    <div className="shell">
      {menu && (
        <div className="overlay mobile-only" onClick={() => setMenu(false)} />
      )}
      <aside className={"sidebar " + (menu ? "opened" : "")}>
        <div className="brand">
          <div className="logo-icon">
            <Dumbbell size={23} strokeWidth={2.6} />
          </div>
          <div>
            <strong>
              IRONFLOW<span>.</span>
            </strong>
            <small>GYM GROWTH OS</small>
          </div>
        </div>
        <div className="gym-switch">
          <div className="gym-mark">{initials(s.gym)}</div>
          <div>
            <strong>{s.gym}</strong>
            <small>Live workspace</small>
          </div>
          <ChevronDown size={16} />
        </div>
        <div className="nav-label">
          {isAdmin ? "MANAGEMENT" : "MEMBER PORTAL"}
        </div>
        <nav>
          {nav.map(([p, Icon]) => (
            <button
              type="button"
              key={p}
              className={page === p ? "nav-item selected" : "nav-item"}
              onClick={() => switchPage(p)}
            >
              <Icon size={19} />
              {p}
              {p === "Retention" &&
                risks.filter((r) => r.score >= 60).length > 0 && (
                  <span className="nav-count">
                    {risks.filter((r) => r.score >= 60).length}
                  </span>
                )}
            </button>
          ))}
        </nav>
        <div className="side-bottom">
          <div className="profile">
            <Avatar name={data.user} />
            <div>
              <strong title={data.userEmail}>{data.user}</strong>
              <small>
                {isAdmin ? "Gym administrator" : "Gym member"}
              </small>
            </div>
            {data.authProvider === "chatgpt" ? (
              <a
                href="/signout-with-chatgpt?return_to=%2F"
                target="_top"
                title="Sign out"
                aria-label="Sign out"
                className="profile-logout"
              >
                <LogOut size={18} />
              </a>
            ) : (
              <button
                type="button"
                className="profile-logout"
                onClick={() => void signOut()}
                disabled={busy}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={18} />
              </button>
            )}
          </div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              type="button"
              className="mobile-only icon-btn"
              onClick={() => setMenu(true)}
              aria-label="Open menu"
            >
              <Menu />
            </button>
            <span>{isAdmin ? "Management" : "Member portal"}</span>
            <ChevronRight size={15} />
            <strong>{page}</strong>
          </div>
          <div className="top-right">
            <ThemeSwitcher theme={theme} onChange={changeTheme} />
            <span className="date">
              <CalendarDays size={16} />
              {dateLabel(today())}
            </span>
            <Badge tone="green">Live workspace</Badge>
          </div>
        </header>

        <main>
          {isAdmin && page === "Overview" && (
            <>
              <div className="page-title">
                <div>
                  <p className="eyebrow">GYM OVERVIEW</p>
                  <h1>
                    Good to see you, {data.user.split(" ")[0].split("@")[0]}
                    <span className="accent">.</span>
                  </h1>
                  <p>Here&apos;s what&apos;s happening at {s.gym} today.</p>
                </div>
                <div className="page-actions">
                  <Button
                    secondary
                    onClick={() =>
                      exportCsv("members", [
                        ["Name", "Email", "Plan", "Expiry", "Due"],
                        ...s.members.map((item) => [
                          item.name,
                          item.email,
                          item.plan,
                          item.expiry,
                          item.due,
                        ]),
                      ])
                    }
                  >
                    <Download size={16} /> Export
                  </Button>
                  <Button onClick={() => edit()}>
                    <Plus size={18} /> Add member
                  </Button>
                </div>
              </div>
              <div className="metric-grid">
                <Kpi
                  label="Total members"
                  value={s.members.length}
                  detail={active.length + " active memberships"}
                  icon={Users}
                />
                <Kpi
                  label="Today's check-ins"
                  value={visits.length}
                  detail={open.length + " currently inside"}
                  icon={CalendarCheck}
                  tone="blue"
                />
                <Kpi
                  label="Monthly revenue"
                  value={money(revenue)}
                  detail="Payments recorded this month"
                  icon={Wallet}
                  tone="green"
                />
                <Kpi
                  label="Outstanding fees"
                  value={money(due)}
                  detail={
                    s.members.filter((item) => item.due > 0).length +
                    " members with dues"
                  }
                  icon={AlertTriangle}
                  tone="amber"
                />
              </div>
              <div className="dashboard-grid">
                <Section
                  title="Attendance activity"
                  sub="Daily check-ins across your gym"
                  action={
                    <select
                      aria-label="Attendance period"
                      value={period}
                      onChange={(e) => setPeriod(Number(e.target.value))}
                    >
                      <option value={7}>Last 7 days</option>
                      <option value={14}>Last 14 days</option>
                    </select>
                  }
                >
                  <div className="chart-summary">
                    <strong>{counts.reduce((a, b) => a + b, 0)}</strong>
                    <span>total visits</span>
                    <span className="chart-key">
                      <i /> Check-ins
                    </span>
                  </div>
                  <Bars values={counts} labels={labels} />
                </Section>
                <Section
                  title="Live occupancy"
                  sub="Members currently checked in"
                >
                  <div className="occupancy">
                    <div
                      className="donut"
                      style={{
                        background: `conic-gradient(var(--chart) ${Math.min(100, (open.length / s.capacity) * 100)}%,var(--meter-track) 0)`,
                      }}
                    >
                      <div>
                        <strong>
                          {open.length}
                          <small> / {s.capacity}</small>
                        </strong>
                        <span>inside now</span>
                      </div>
                    </div>
                    <Badge tone={open.length / s.capacity > 0.8 ? "red" : "green"}>
                      {open.length / s.capacity > 0.8
                        ? "Busy"
                        : "Space available"}
                    </Badge>
                  </div>
                  <div className="occupancy-foot">
                    <span>Capacity utilization</span>
                    <strong>
                      {Math.round((open.length / s.capacity) * 100)}%
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="link-button full"
                    onClick={() => switchPage("Attendance")}
                  >
                    View attendance <ChevronRight size={16} />
                  </button>
                </Section>
              </div>
              <div className="dashboard-grid bottom-grid">
                <Section
                  title="Member attention"
                  sub="Follow up before memberships lapse"
                  action={
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => switchPage("Retention")}
                    >
                      View radar <ChevronRight size={14} />
                    </button>
                  }
                >
                  {risks.length ? (
                    risks.slice(0, 4).map(({ m: item, score, reason }, i) => (
                      <div className="attention-row" key={item.id}>
                        <Avatar name={item.name} i={i} />
                        <div>
                          <strong>{item.name}</strong>
                          <small>{reason}</small>
                        </div>
                        <Badge tone={score >= 60 ? "red" : "amber"}>
                          {score >= 60 ? "High" : "Watch"}
                        </Badge>
                        <Reminder
                          m={item}
                          gym={s.gym}
                          kind="retention"
                          notify={notify}
                        />
                      </div>
                    ))
                  ) : (
                    <Empty title="No members need follow-up" />
                  )}
                </Section>
                <Section
                  title="Revenue recovery"
                  sub="Outstanding and approaching renewals"
                >
                  <div className="recovery-total">
                    <span>Outstanding fees</span>
                    <strong>{money(due)}</strong>
                  </div>
                  {[
                    {
                      text: "Overdue membership balances",
                      value: s.members
                        .filter((item) => item.expiry < today())
                        .reduce((a, item) => a + item.due, 0),
                      color: "red",
                    },
                    {
                      text: "Upcoming renewals (7 days)",
                      value: s.members
                        .filter(
                          (item) =>
                            item.expiry >= today() &&
                            daysBetween(today(), item.expiry) <= 7
                        )
                        .reduce((a, item) => a + item.fee, 0),
                      color: "amber",
                    },
                    {
                      text: "Recorded revenue this month",
                      value: revenue,
                      color: "green",
                    },
                  ].map((r) => (
                    <div className="recovery-row" key={r.text}>
                      <span>
                        <i className={r.color} />
                        {r.text}
                      </span>
                      <strong>{money(r.value)}</strong>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="link-button full"
                    onClick={() => switchPage("Payments")}
                  >
                    Manage payments <ChevronRight size={16} />
                  </button>
                </Section>
              </div>
              <Section
                title="Recent members"
                sub="Membership status and outstanding balance"
                action={
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => switchPage("Members")}
                  >
                    All members <ChevronRight size={14} />
                  </button>
                }
              >
                {membersTable(s.members.slice(0, 5))}
              </Section>
            </>
          )}

          {isAdmin && page === "Members" && (
            <>
              <div className="page-title">
                <div>
                  <h1>
                    Members<span className="accent">.</span>
                  </h1>
                  <p>Manage memberships and member portal access.</p>
                </div>
                <Button onClick={() => edit()}>
                  <Plus size={18} /> Add member
                </Button>
              </div>
              {detail && s.members.find((x) => x.id === detail)
                ? (() => {
                    const x = s.members.find((item) => item.id === detail)!;
                    return (
                      <>
                        <Section
                          title={x.name}
                          sub={x.email}
                          action={
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => setDetail(null)}
                              aria-label="Close member details"
                            >
                              <X />
                            </button>
                          }
                        >
                          <div className="detail-info">
                            <Avatar name={x.name} />
                            <div>
                              <Status m={x} />
                              <p>
                                {x.plan} · Expires {dateLabel(x.expiry)} · Due{" "}
                                {money(x.due)}
                              </p>
                              <p>{x.phone || "No phone number"}</p>
                            </div>
                          </div>
                          <div className="button-row">
                            <Button onClick={() => edit(x)} secondary>
                              Edit details
                            </Button>
                            <Button onClick={() => renew(x)}>Renew</Button>
                            <Button
                              onClick={() => payment(x)}
                              disabled={!x.due}
                              secondary
                            >
                              Record payment
                            </Button>
                            <Button
                              secondary
                              onClick={() =>
                                act("freeze", { memberId: x.id })
                              }
                            >
                              {x.status === "frozen" ? "Unfreeze" : "Freeze"}
                            </Button>
                            <Reminder m={x} gym={s.gym} notify={notify} />
                          </div>
                          <div className="hint">
                            <ShieldCheck size={18} /> Member sign-up is now
                            authorized for <strong>{x.email}</strong>. Share
                            the app URL so they can activate their account
                            with this email.
                          </div>
                        </Section>
                        {memberHistory(x)}
                      </>
                    );
                  })()
                : (
                  <Section
                    title={"Member directory · " + s.members.length}
                    action={
                      <Button
                        secondary
                        onClick={() =>
                          exportCsv("members", [
                            ["Name", "Email", "Phone", "Plan", "Expiry", "Due"],
                            ...s.members.map((item) => [
                              item.name,
                              item.email,
                              item.phone,
                              item.plan,
                              item.expiry,
                              item.due,
                            ]),
                          ])
                        }
                      >
                        <Download size={16} /> CSV
                      </Button>
                    }
                  >
                    {membersControls}
                    {membersTable(tableMembers)}
                  </Section>
                )}
            </>
          )}

          {isAdmin && page === "Attendance" && (
            <>
              <div className="page-title">
                <div>
                  <h1>
                    Attendance<span className="accent">.</span>
                  </h1>
                  <p>Manage check-ins, check-outs and gym traffic.</p>
                </div>
                <Button
                  secondary
                  onClick={() =>
                    exportCsv("attendance", [
                      ["Member", "Check in", "Check out"],
                      ...s.visits.map((v) => [
                        s.members.find((item) => item.id === v.memberId)
                          ?.name || "",
                        v.in,
                        v.out || "",
                      ]),
                    ])
                  }
                >
                  <Download size={16} /> Export log
                </Button>
              </div>
              <div className="metric-grid three">
                <Kpi
                  label="Checked in today"
                  value={visits.length}
                  detail="Recorded sessions"
                  icon={CalendarCheck}
                />
                <Kpi
                  label="Inside now"
                  value={open.length}
                  detail={"Capacity " + s.capacity}
                  icon={Users}
                />
                <Kpi
                  label="Completed today"
                  value={visits.filter((v) => v.out).length}
                  detail="Checked out sessions"
                  icon={CircleCheck}
                />
              </div>
              <div className="duo">
                <Section
                  title="Check-in / check-out"
                  sub="Select a member to record attendance"
                >
                  {membersControls}
                  <div className="scroll-list">
                    {tableMembers.map((x, i) => (
                      <div className="attention-row" key={x.id}>
                        <Avatar name={x.name} i={i} />
                        <div>
                          <strong>{x.name}</strong>
                          <small>{memberStatus(x)}</small>
                        </div>
                        <Button
                          secondary={open.some((v) => v.memberId === x.id)}
                          disabled={
                            busy ||
                            (!open.some((v) => v.memberId === x.id) &&
                              (x.expiry < today() || x.status === "frozen"))
                          }
                          onClick={() =>
                            act(
                              "attendance",
                              { memberId: x.id },
                              "Attendance recorded"
                            )
                          }
                        >
                          {open.some((v) => v.memberId === x.id) ? (
                            <>
                              <LogOut size={16} /> Check out
                            </>
                          ) : (
                            <>
                              <LogIn size={16} /> Check in
                            </>
                          )}
                        </Button>
                      </div>
                    ))}
                  </div>
                  {!tableMembers.length && <Empty title="No members" />}
                </Section>
                <Section
                  title="Typical traffic by hour"
                  sub="Average hourly check-ins on recorded visit days"
                >
                  <Bars
                    values={[6, 8, 10, 12, 14, 16, 18, 20].map(
                      (h) =>
                        Math.round(
                          (s.visits.filter((v) => {
                            const hour = Number(
                              new Intl.DateTimeFormat("en-GB", {
                                timeZone: "Asia/Kolkata",
                                hour: "2-digit",
                                hourCycle: "h23",
                              }).format(new Date(v.in))
                            );
                            return hour >= h && hour < h + 2;
                          }).length /
                            Math.max(
                              1,
                              new Set(s.visits.map((v) => indianDay(v.in))).size
                            )) *
                            10
                        ) / 10
                    )}
                    labels={[
                      "6 AM",
                      "8 AM",
                      "10 AM",
                      "12 PM",
                      "2 PM",
                      "4 PM",
                      "6 PM",
                      "8 PM",
                    ]}
                  />
                  <p className="muted">
                    Historical averages, not guaranteed occupancy forecasts.
                  </p>
                </Section>
              </div>
              <Section title="Today's attendance log">
                {visits.length ? (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Member</th>
                          <th>Check-in</th>
                          <th>Check-out</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...visits].reverse().map((v) => (
                          <tr key={v.id}>
                            <td>
                              {
                                s.members.find(
                                  (item) => item.id === v.memberId
                                )?.name
                              }
                            </td>
                            <td>{timeLabel(v.in)}</td>
                            <td>{v.out ? timeLabel(v.out) : "—"}</td>
                            <td>
                              <Badge tone={v.out ? "gray" : "green"}>
                                {v.out ? "Completed" : "Inside"}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty title="No check-ins today" />
                )}
              </Section>
            </>
          )}

          {isAdmin && page === "Payments" && (
            <>
              <div className="page-title">
                <div>
                  <h1>
                    Payments<span className="accent">.</span>
                  </h1>
                  <p>Record payments and recover outstanding fees.</p>
                </div>
                <Button
                  secondary
                  onClick={() =>
                    exportCsv("payments", [
                      ["Member", "Amount", "Date", "Method"],
                      ...s.payments.map((p) => [
                        s.members.find((item) => item.id === p.memberId)
                          ?.name || "",
                        p.amount,
                        p.date,
                        p.method,
                      ]),
                    ])
                  }
                >
                  <Download size={16} /> Export payments
                </Button>
              </div>
              <div className="metric-grid three">
                <Kpi
                  label="Revenue this month"
                  value={money(revenue)}
                  detail="Recorded payments"
                  icon={Wallet}
                />
                <Kpi
                  label="Outstanding balance"
                  value={money(due)}
                  detail="All unpaid membership fees"
                  icon={AlertTriangle}
                  tone="amber"
                />
                <Kpi
                  label="Renewals in 7 days"
                  value={
                    s.members.filter(
                      (item) =>
                        item.expiry >= today() &&
                        daysBetween(today(), item.expiry) <= 7
                    ).length
                  }
                  detail="Upcoming expiry dates"
                  icon={Clock}
                />
              </div>
              <Section
                title="Payment action queue"
                sub="WhatsApp opens a prefilled message. Confirm and send it yourself."
              >
                {s.members.filter(
                  (item) =>
                    item.due > 0 || daysBetween(today(), item.expiry) <= 7
                ).length ? (
                  s.members
                    .filter(
                      (item) =>
                        item.due > 0 || daysBetween(today(), item.expiry) <= 7
                    )
                    .map((item, i) => (
                      <div className="attention-row" key={item.id}>
                        <Avatar name={item.name} i={i} />
                        <div>
                          <strong>{item.name}</strong>
                          <small>
                            {dateLabel(item.expiry)} · {money(item.due)} due
                          </small>
                        </div>
                        <Status m={item} />
                        <Reminder m={item} gym={s.gym} notify={notify} />
                        <Button
                          secondary
                          disabled={!item.due}
                          onClick={() => payment(item)}
                        >
                          Record payment
                        </Button>
                        <Button onClick={() => renew(item)}>Renew</Button>
                      </div>
                    ))
                ) : (
                  <Empty title="You're all caught up" />
                )}
              </Section>
              <Section title="Payment history">
                {s.payments.length ? (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Member</th>
                          <th>Amount</th>
                          <th>Date</th>
                          <th>Method</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...s.payments].reverse().map((p) => (
                          <tr key={p.id}>
                            <td>
                              {
                                s.members.find(
                                  (item) => item.id === p.memberId
                                )?.name
                              }
                            </td>
                            <td className="accent">{money(p.amount)}</td>
                            <td>{dateLabel(p.date)}</td>
                            <td>{p.method}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty title="No payments recorded" />
                )}
              </Section>
            </>
          )}

          {isAdmin && page === "Retention" && (
            <>
              <div className="page-title">
                <div>
                  <h1>
                    Retention radar<span className="accent">.</span>
                  </h1>
                  <p>Identify inactivity, upcoming expiry and unpaid fees early.</p>
                </div>
              </div>
              <div className="metric-grid three">
                <Kpi
                  label="High attention"
                  value={risks.filter((r) => r.score >= 60).length}
                  detail="Heuristic score ≥ 60"
                  icon={Radar}
                  tone="amber"
                />
                <Kpi
                  label="Watch list"
                  value={risks.filter((r) => r.score < 60).length}
                  detail="Possible follow-up"
                  icon={Users}
                />
                <Kpi
                  label="Fees on attention list"
                  value={money(risks.reduce((a, r) => a + r.m.due, 0))}
                  detail="Not guaranteed recovery"
                  icon={Wallet}
                />
              </div>
              <Section
                title="Retention action queue"
                sub="Rule-based signals, not predictions. Use personal judgment when reaching out."
              >
                {risks.length ? (
                  risks.map(({ m: item, score, reason }, i) => (
                    <div className="risk-row" key={item.id}>
                      <div className="person">
                        <Avatar name={item.name} i={i} />
                        <div>
                          <strong>{item.name}</strong>
                          <small>{reason}</small>
                        </div>
                      </div>
                      <div className="risk-bar">
                        <div>
                          <span>Attention score</span>
                          <strong>{score}/100</strong>
                        </div>
                        <div className="meter">
                          <i
                            style={{
                              width: score + "%",
                              background:
                                score >= 60 ? "var(--red)" : "var(--amber)",
                            }}
                          />
                        </div>
                      </div>
                      <div className="risk-note">
                        <small>
                          {s.notes[item.id] || "No follow-up note"}
                        </small>
                        <button
                          type="button"
                          className="link-button"
                          onClick={() =>
                            setModal({
                              title: "Follow-up note",
                              action: "note",
                              extra: { memberId: item.id },
                              fields: [
                                {
                                  key: "note",
                                  label: "Note",
                                  type: "textarea",
                                  value: s.notes[item.id] || "",
                                },
                              ],
                            })
                          }
                        >
                          Add note
                        </button>
                      </div>
                      <Reminder
                        m={item}
                        gym={s.gym}
                        kind="retention"
                        notify={notify}
                      />
                    </div>
                  ))
                ) : (
                  <Empty title="No attention signals" />
                )}
              </Section>
            </>
          )}

          {isAdmin && page === "Member progress" && (
            <>
              <div className="page-title">
                <div>
                  <h1>
                    Member progress<span className="accent">.</span>
                  </h1>
                  <p>
                    Review attendance and fitness records members choose to
                    share.
                  </p>
                </div>
              </div>
              <Section title="Choose member">
                {membersControls}
                <div className="people-grid">
                  {tableMembers.map((x, i) => (
                    <button
                      type="button"
                      className={
                        "person-picker " +
                        (detail === x.id ? "active-picker" : "")
                      }
                      key={x.id}
                      onClick={() => setDetail(x.id)}
                    >
                      <Avatar name={x.name} i={i} />
                      <div>
                        <strong>{x.name}</strong>
                        <small>
                          {x.share ? "Sharing enabled" : "Private fitness data"}
                        </small>
                      </div>
                      <ChevronRight size={15} />
                    </button>
                  ))}
                </div>
              </Section>
              {detail &&
                s.members.find((x) => x.id === detail) &&
                memberHistory(s.members.find((x) => x.id === detail)!)}
              <Section
                title="Gym buddy candidates"
                sub="Members who opted in and have a similar split or goal. Introduce only after both confirm."
              >
                {buddyPairs.length ? (
                  buddyPairs.slice(0, 20).map(({ x, y, reason }) => (
                    <div className="attention-row" key={x.id + y.id}>
                      <Avatar name={x.name} />
                      <div>
                        <strong>
                          {x.name} + {y.name}
                        </strong>
                        <small>{reason}</small>
                      </div>
                      <Badge>Opted in</Badge>
                    </div>
                  ))
                ) : (
                  <Empty
                    title="No matching opt-in members yet"
                    detail="Members can enable buddy introductions in Preferences."
                  />
                )}
              </Section>
            </>
          )}

          {isAdmin && page === "Settings" && (
            <>
              <div className="page-title">
                <div>
                  <h1>
                    Workspace settings<span className="accent">.</span>
                  </h1>
                  <p>Manage your gym&apos;s name, capacity and access.</p>
                </div>
              </div>
              <Section title="Gym profile">
                <form
                  className="settings-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void act("settings", {
                      gym: String(f.get("gym") || ""),
                      capacity: Number(f.get("capacity")),
                    });
                  }}
                >
                  <label>
                    Gym name
                    <input
                      name="gym"
                      defaultValue={s.gym}
                      required
                      maxLength={80}
                      key={s.gym}
                    />
                  </label>
                  <label>
                    Maximum occupancy
                    <input
                      type="number"
                      name="capacity"
                      min={1}
                      max={10000}
                      defaultValue={s.capacity}
                      required
                      key={s.capacity}
                    />
                  </label>
                  <button
                    type="submit"
                    className="btn primary"
                    disabled={busy}
                  >
                    Save settings
                  </button>
                </form>
              </Section>
              <Section
                title="Member access"
                sub="Secure sign-in and separate roles"
              >
                <p className="muted">
                  Add each member with their exact sign-in email in Members.
                  They can then open the Member sign up tab using that email to
                  set their password and access their private member portal.
                </p>
                <div className="hint">
                  <ShieldCheck size={20} /> Personal fitness data is private
                  unless a member opts into sharing.
                </div>
              </Section>
            </>
          )}

          {page === "Equipment" && (
            <>
              <div className="page-title">
                <div>
                  <h1>
                    Smart equipment<span className="accent">.</span>
                  </h1>
                  <p>
                    Equipment instructions, maintenance and links for machine
                    labels.
                  </p>
                </div>
                {isAdmin && (
                  <Button
                    onClick={() =>
                      setModal({
                        title: "Add equipment",
                        action: "addEquipment",
                        fields: [
                          { key: "name", label: "Machine name", required: true },
                          {
                            key: "muscle",
                            label: "Muscle group",
                            required: true,
                          },
                          {
                            key: "location",
                            label: "Gym zone",
                            required: true,
                          },
                          {
                            key: "instructions",
                            label: "Usage instructions",
                            type: "textarea",
                            required: true,
                          },
                        ],
                      })
                    }
                  >
                    <Plus size={16} /> Add equipment
                  </Button>
                )}
              </div>
              <div className="equipment-grid">
                {s.equipment
                  .filter(
                    (e) => !selectedEquipment || e.id === selectedEquipment
                  )
                  .map((e) => (
                    <Section
                      key={e.id}
                      title={e.name}
                      sub={e.location}
                      action={
                        <Badge
                          tone={e.status === "Available" ? "green" : "amber"}
                        >
                          {e.status}
                        </Badge>
                      }
                    >
                      <div className="equipment-visual">
                        <Dumbbell size={42} strokeWidth={1.4} />
                        <div>{e.muscle}</div>
                      </div>
                      <p className="muted">{e.instructions}</p>
                      <div className="button-row">
                        {isAdmin ? (
                          <>
                            <Button secondary onClick={() => openQr(e)}>
                              <QrCode size={15} /> Machine QR
                            </Button>
                            <Button
                              secondary
                              onClick={() => {
                                navigator.clipboard
                                  .writeText(
                                    location.origin +
                                      "/?equipment=" +
                                      encodeURIComponent(e.id)
                                  )
                                  .then(() => notify("Equipment link copied"))
                                  .catch(() => notify("Could not copy link"));
                              }}
                            >
                              <Copy size={15} /> Copy machine link
                            </Button>
                            <Button
                              secondary
                              onClick={() =>
                                act("equipmentStatus", { equipmentId: e.id })
                              }
                            >
                              {e.status === "Available"
                                ? "Mark maintenance"
                                : "Mark available"}
                            </Button>
                          </>
                        ) : (
                          m && (
                            <>
                              <Button
                                onClick={() =>
                                  setModal({
                                    title: "Log exercise",
                                    action: "workout",
                                    extra: { memberId: m.id },
                                    fields: [
                                      {
                                        key: "date",
                                        label: "Date",
                                        type: "date",
                                        value: today(),
                                      },
                                      {
                                        key: "exercise",
                                        label: "Exercise",
                                        value: e.name,
                                        required: true,
                                      },
                                      {
                                        key: "sets",
                                        label: "Sets",
                                        type: "number",
                                        value: 3,
                                        min: 1,
                                      },
                                      {
                                        key: "reps",
                                        label: "Reps",
                                        type: "number",
                                        value: 10,
                                        min: 1,
                                      },
                                      {
                                        key: "weight",
                                        label: "Weight (kg)",
                                        type: "number",
                                        value: 20,
                                        min: 0,
                                        step: "0.5",
                                      },
                                    ],
                                  })
                                }
                              >
                                Log set
                              </Button>
                              <Button
                                secondary
                                onClick={() =>
                                  setModal({
                                    title: "Report equipment issue",
                                    action: "ticket",
                                    extra: {
                                      equipmentId: e.id,
                                      memberId: m.id,
                                    },
                                    fields: [
                                      {
                                        key: "detail",
                                        label: "Describe the issue",
                                        type: "textarea",
                                        required: true,
                                      },
                                    ],
                                  })
                                }
                              >
                                Report issue
                              </Button>
                            </>
                          )
                        )}
                      </div>
                    </Section>
                  ))}
              </div>
              {selectedEquipment && (
                <Button secondary onClick={() => setSelectedEquipment(null)}>
                  Show all equipment
                </Button>
              )}
              {!s.equipment.length && <Empty title="No equipment added" />}
              {isAdmin && (
                <Section title="Maintenance reports">
                  {s.tickets.length ? (
                    s.tickets.map((t) => (
                      <div className="attention-row" key={t.id}>
                        <div>
                          <strong>
                            {
                              s.equipment.find((e) => e.id === t.equipmentId)
                                ?.name
                            }
                          </strong>
                          <small>
                            {t.detail} · {dateLabel(t.date)}
                          </small>
                        </div>
                        <Badge tone={t.done ? "green" : "amber"}>
                          {t.done ? "Resolved" : "Open"}
                        </Badge>
                        {!t.done && (
                          <Button
                            secondary
                            onClick={() => act("resolve", { ticketId: t.id })}
                          >
                            Resolve
                          </Button>
                        )}
                      </div>
                    ))
                  ) : (
                    <Empty title="No issues reported" />
                  )}
                </Section>
              )}
            </>
          )}

          {!isAdmin && m && page === "My dashboard" && (
            <>
              <div className="member-hero">
                <div>
                  <p className="eyebrow">YOUR FITNESS JOURNEY</p>
                  <h1>
                    Ready to train,
                    <br />
                    {m.name.split(" ")[0]}
                    <span className="accent">?</span>
                  </h1>
                  <p>
                    {m.goal} · {m.split}
                  </p>
                  <Button
                    onClick={() =>
                      act(
                        "attendance",
                        { memberId: m.id },
                        currentOpen ? "Checked out" : "Checked in"
                      )
                    }
                    disabled={
                      busy ||
                      (!currentOpen &&
                        (m.expiry < today() || m.status === "frozen"))
                    }
                  >
                    {currentOpen ? (
                      <>
                        <LogOut size={19} /> Check out
                      </>
                    ) : (
                      <>
                        <LogIn size={19} /> Check in to gym
                      </>
                    )}
                  </Button>
                </div>
                <div className="hero-art">
                  <Dumbbell size={140} strokeWidth={0.85} />
                  <div className="hero-circle" />
                  <div className="hero-circle second" />
                </div>
              </div>
              <div className="metric-grid">
                <Kpi
                  label="Visits this month"
                  value={monthVisits.length}
                  detail="Your recorded activity"
                  icon={CalendarCheck}
                />
                <Kpi
                  label="Personal records"
                  value={PRs.length}
                  detail="Exercises with records"
                  icon={Target}
                />
                <Kpi
                  label="Today's nutrition"
                  value={totalCal + " kcal"}
                  detail={totalProtein + " g protein logged"}
                  icon={Flame}
                />
                <Kpi
                  label="Membership"
                  value={memberStatus(m)}
                  detail={"Expires " + dateLabel(m.expiry)}
                  icon={ShieldCheck}
                />
              </div>
              <div className="duo">
                <Section
                  title="Your workout split"
                  sub={m.goal}
                  action={
                    <Button secondary onClick={() => setPrefs(m)}>
                      Edit
                    </Button>
                  }
                >
                  <h3>{m.split}</h3>
                  <p className="muted">
                    Keep your routine flexible and track each session.
                  </p>
                  <Button onClick={() => record("workout", m)}>
                    <Plus size={16} /> Log workout
                  </Button>
                </Section>
                <Section
                  title="Gym occupancy"
                  sub="Based on current check-ins"
                >
                  <div className="recovery-total">
                    <span>Members inside now</span>
                    <strong>
                      {data.role === "member"
                        ? (data.live.occupancy ?? 0)
                        : open.length}{" "}
                      / {s.capacity}
                    </strong>
                  </div>
                  <div className="meter">
                    <i
                      style={{
                        width:
                          Math.min(
                            100,
                            ((data.role === "member"
                              ? (data.live.occupancy ?? 0)
                              : open.length) /
                              s.capacity) *
                              100
                          ) + "%",
                      }}
                    />
                  </div>
                </Section>
              </div>
              <Section
                title="Recent workouts"
                action={
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => switchPage("Workouts")}
                  >
                    All workouts <ChevronRight size={14} />
                  </button>
                }
              >
                {m.logs.length ? (
                  [...m.logs]
                    .reverse()
                    .slice(0, 4)
                    .map((l) => (
                      <div key={l.id} className="attention-row">
                        <span className="kpi-icon">
                          <Dumbbell size={18} />
                        </span>
                        <div>
                          <strong>{l.exercise}</strong>
                          <small>
                            {dateLabel(l.date)} · {l.sets} sets × {l.reps} reps
                          </small>
                        </div>
                        <strong>{l.weight} kg</strong>
                      </div>
                    ))
                ) : (
                  <Empty title="Log your first workout" />
                )}
              </Section>
            </>
          )}

          {!isAdmin && m && page === "Workouts" && (
            <>
              <div className="page-title">
                <div>
                  <h1>
                    Workout tracker<span className="accent">.</span>
                  </h1>
                  <p>
                    {m.split} · {m.goal}
                  </p>
                </div>
                <div className="page-actions">
                  <Button secondary onClick={() => setPrefs(m)}>
                    Edit split
                  </Button>
                  <Button onClick={() => record("workout", m)}>
                    <Plus size={18} /> Log exercise
                  </Button>
                </div>
              </div>
              <Section
                title="Flexible training planner"
                sub="Suggested next session based on logged training days this week"
              >
                <div className="planner-row">
                  {splitParts.map((part, i) => (
                    <div
                      key={i}
                      className={
                        "plan-step " +
                        (splitParts.length > 0 &&
                        i === trainingDays % splitParts.length
                          ? "next-plan"
                          : "")
                      }
                    >
                      <span>
                        {splitParts.length > 0 &&
                        i === trainingDays % splitParts.length
                          ? "NEXT SESSION"
                          : "SPLIT SESSION"}
                      </span>
                      <strong>{part}</strong>
                    </div>
                  ))}
                </div>
                <p className="muted">
                  Missed a day? Continue the rotation instead of doubling
                  sessions. This is a schedule suggestion, not a personalized
                  training prescription.
                </p>
              </Section>
              <Section
                title="Personal records"
                sub="Heaviest recorded weight per exercise"
              >
                <div className="people-grid">
                  {PRs.map((l) => (
                    <div className="pr-card" key={l.exercise}>
                      <Dumbbell size={18} />
                      <span>{l.exercise}</span>
                      <strong>{l.weight} kg</strong>
                      <small>
                        {l.reps} reps · {dateLabel(l.date)}
                      </small>
                    </div>
                  ))}
                </div>
                {!PRs.length && <Empty title="No records yet" />}
              </Section>
              <Section title="Exercise history">
                {m.logs.length ? (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Exercise</th>
                          <th>Date</th>
                          <th>Sets</th>
                          <th>Reps</th>
                          <th>Weight</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {[...m.logs].reverse().map((l) => (
                          <tr key={l.id}>
                            <td>{l.exercise}</td>
                            <td>{dateLabel(l.date)}</td>
                            <td>{l.sets}</td>
                            <td>{l.reps}</td>
                            <td>{l.weight} kg</td>
                            <td>
                              <button
                                type="button"
                                className="link-button danger"
                                onClick={() => {
                                  if (confirm("Delete this workout record?")) {
                                    void act("deleteRecord", {
                                      memberId: m.id,
                                      kind: "logs",
                                      id: l.id,
                                    });
                                  }
                                }}
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty title="No logged exercises" />
                )}
              </Section>
            </>
          )}

          {!isAdmin && m && page === "Nutrition" && (
            <>
              <div className="page-title">
                <div>
                  <h1>
                    Nutrition log<span className="accent">.</span>
                  </h1>
                  <p>Track food intake and estimate energy maintenance.</p>
                </div>
                <Button onClick={() => record("nutrition", m)}>
                  <Plus size={16} /> Log meal
                </Button>
              </div>
              <div className="metric-grid three">
                <Kpi
                  label="Calories logged today"
                  value={totalCal + " kcal"}
                  detail="Based on your entries"
                  icon={Flame}
                />
                <Kpi
                  label="Protein logged today"
                  value={totalProtein + " g"}
                  detail="Based on your entries"
                  icon={Target}
                />
                <Kpi
                  label="Meals logged today"
                  value={nutrition.length}
                  detail="Today's entries"
                  icon={ClipboardList}
                />
              </div>
              <div className="duo">
                <Section
                  title="Maintenance estimator"
                  sub="Adult estimate only; not a medical or dietary prescription."
                >
                  <form
                    className="settings-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const age = Number(calc.age);
                      const w = Number(calc.weight);
                      const h = Number(calc.height);
                      if (age < 18 || age > 100 || w < 35 || h < 120) {
                        notify("Enter valid adult measurements.");
                        return;
                      }
                      setCalcResult(
                        Math.round(
                          (10 * w +
                            6.25 * h -
                            5 * age +
                            (calc.sex === "male" ? 5 : -161)) *
                            Number(calc.activity)
                        )
                      );
                    }}
                  >
                    <div className="form-grid">
                      {(
                        [
                          {
                            key: "age",
                            label: "Age (18+)",
                            min: 18,
                            max: 100,
                          },
                          {
                            key: "weight",
                            label: "Weight (kg)",
                            min: 35,
                            max: 400,
                          },
                          {
                            key: "height",
                            label: "Height (cm)",
                            min: 120,
                            max: 250,
                          },
                        ] as const
                      ).map((f) => (
                        <label key={f.key}>
                          {f.label}
                          <input
                            type="number"
                            min={f.min}
                            max={f.max}
                            required
                            value={calc[f.key]}
                            onChange={(e) =>
                              setCalc({ ...calc, [f.key]: e.target.value })
                            }
                          />
                        </label>
                      ))}
                      <label>
                        Equation sex parameter
                        <select
                          value={calc.sex}
                          onChange={(e) =>
                            setCalc({ ...calc, sex: e.target.value })
                          }
                        >
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </select>
                      </label>
                    </div>
                    <label>
                      Activity level
                      <select
                        value={calc.activity}
                        onChange={(e) =>
                          setCalc({ ...calc, activity: e.target.value })
                        }
                      >
                        <option value="1.2">Sedentary</option>
                        <option value="1.375">Lightly active</option>
                        <option value="1.55">Moderately active</option>
                        <option value="1.725">Very active</option>
                      </select>
                    </label>
                    <button type="submit" className="btn primary">
                      Estimate maintenance
                    </button>
                    {calcResult !== null && (
                      <div className="recovery-total">
                        <span>Estimated daily maintenance</span>
                        <strong>{calcResult} kcal</strong>
                      </div>
                    )}
                    <small className="muted">
                      Mifflin–St Jeor estimate; actual needs vary. No automated
                      calorie-deficit recommendation.
                    </small>
                  </form>
                </Section>
                <Section title="Today's meals">
                  {nutrition.length ? (
                    nutrition.map((n) => (
                      <div className="attention-row" key={n.id}>
                        <div>
                          <strong>{n.meal}</strong>
                          <small>{n.protein} g protein</small>
                        </div>
                        <strong>{n.calories} kcal</strong>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Delete meal"
                          aria-label="Delete meal"
                          onClick={() => {
                            if (confirm("Delete this meal?")) {
                              void act("deleteRecord", {
                                memberId: m.id,
                                kind: "nutrition",
                                id: n.id,
                              });
                            }
                          }}
                        >
                          <X size={15} />
                        </button>
                      </div>
                    ))
                  ) : (
                    <Empty title="No meals logged today" />
                  )}
                </Section>
              </div>
              <Section title="Nutrition history">
                {m.nutrition.length ? (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Meal</th>
                          <th>Calories</th>
                          <th>Protein</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...m.nutrition].reverse().map((n) => (
                          <tr key={n.id}>
                            <td>{dateLabel(n.date)}</td>
                            <td>{n.meal}</td>
                            <td>{n.calories} kcal</td>
                            <td>{n.protein} g</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty title="No nutrition history" />
                )}
              </Section>
            </>
          )}

          {!isAdmin && m && page === "My progress" && (
            <>
              <div className="page-title">
                <div>
                  <h1>
                    Your progress<span className="accent">.</span>
                  </h1>
                  <p>Personal records and a portable fitness history.</p>
                </div>
                <div className="page-actions">
                  <Button
                    secondary
                    onClick={() =>
                      exportCsv("fitness-passport", [
                        ["Type", "Date", "Record", "Value", "Details"],
                        ...m.logs.map((l) => [
                          "Workout",
                          l.date,
                          l.exercise,
                          l.weight + " kg",
                          l.sets + " sets × " + l.reps,
                        ]),
                        ...m.body.map((b) => [
                          "Body",
                          b.date,
                          "Weight",
                          b.weight + " kg",
                          b.waist ? b.waist + " cm waist" : "",
                        ]),
                        ...memberVisits.map((v) => [
                          "Attendance",
                          indianDay(v.in),
                          "Visit",
                          v.in,
                          v.out || "Open",
                        ]),
                      ])
                    }
                  >
                    <Download size={16} /> Fitness passport
                  </Button>
                  <Button onClick={() => record("body", m)}>
                    <Plus size={16} /> Add measurement
                  </Button>
                </div>
              </div>
              <div className="metric-grid three">
                <Kpi
                  label="Latest body weight"
                  value={latestBody ? latestBody.weight + " kg" : "—"}
                  detail="Last logged measurement"
                  icon={Activity}
                />
                <Kpi
                  label="Visits this month"
                  value={monthVisits.length}
                  detail="Recorded sessions"
                  icon={CalendarCheck}
                />
                <Kpi
                  label="Personal records"
                  value={PRs.length}
                  detail="Exercises tracked"
                  icon={Target}
                />
              </div>
              <div className="duo">
                <Section title="Body weight trend">
                  <Trend
                    values={body.map((b) => b.weight)}
                    labels={body.map((b) => dateLabel(b.date))}
                    unit="kg"
                  />
                </Section>
                <Section
                  title="This month's training recap"
                  sub="Your monthly fitness wrapped"
                >
                  <div className="wrapped">
                    <p>YOU SHOWED UP.</p>
                    <strong>{monthVisits.length}</strong>
                    <span>gym visits</span>
                    <div className="wrapped-stats">
                      <div>
                        <b>
                          {Math.round(
                            monthVisits.reduce(
                              (a, v) =>
                                a +
                                (v.out
                                  ? Math.max(
                                      0,
                                      Date.parse(v.out) - Date.parse(v.in)
                                    ) / 60000
                                  : 0),
                              0
                            )
                          )}
                        </b>
                        <small>minutes trained</small>
                      </div>
                      <div>
                        <b>
                          {
                            m.logs.filter(
                              (l) => l.date.slice(0, 7) === today().slice(0, 7)
                            ).length
                          }
                        </b>
                        <small>exercises logged</small>
                      </div>
                    </div>
                    <Button
                      secondary
                      onClick={() => {
                        navigator.clipboard
                          .writeText(
                            `${s.gym} Fitness Wrapped: ${monthVisits.length} visits this month, ${m.logs.filter((l) => l.date.slice(0, 7) === today().slice(0, 7)).length} exercises logged!`
                          )
                          .then(() => notify("Recap copied"))
                          .catch(() => notify("Could not copy recap"));
                      }}
                    >
                      Copy recap
                    </Button>
                  </div>
                </Section>
              </div>
              <Section title="Measurements">
                {body.length ? (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Weight</th>
                          <th>Waist</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {[...body].reverse().map((b) => (
                          <tr key={b.id}>
                            <td>{dateLabel(b.date)}</td>
                            <td>{b.weight} kg</td>
                            <td>{b.waist ? b.waist + " cm" : "—"}</td>
                            <td>
                              <button
                                type="button"
                                className="link-button danger"
                                onClick={() => {
                                  if (confirm("Delete this measurement?")) {
                                    void act("deleteRecord", {
                                      memberId: m.id,
                                      kind: "body",
                                      id: b.id,
                                    });
                                  }
                                }}
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty title="No measurements logged" />
                )}
              </Section>
            </>
          )}

          {!isAdmin && m && page === "Membership" && (
            <>
              <div className="page-title">
                <div>
                  <h1>
                    Membership<span className="accent">.</span>
                  </h1>
                  <p>Your digital gym card and attendance history.</p>
                </div>
              </div>
              <div className="duo">
                <Section title="Digital membership card">
                  <div className="member-card">
                    <div>
                      <Dumbbell size={28} />
                      <span>{s.gym}</span>
                    </div>
                    <h2>{m.name}</h2>
                    <p>{m.plan} membership</p>
                    <div>
                      <Status m={m} />
                      <span>Expires {dateLabel(m.expiry)}</span>
                    </div>
                  </div>
                  <div className="recovery-row">
                    <span>Outstanding balance</span>
                    <strong>{money(m.due)}</strong>
                  </div>
                  <Button
                    onClick={() => act("attendance", { memberId: m.id })}
                    disabled={
                      busy ||
                      (!currentOpen &&
                        (m.expiry < today() || m.status === "frozen"))
                    }
                  >
                    {currentOpen ? "Check out" : "Check in"}
                  </Button>
                </Section>
                <Section title="Payment history">
                  {s.payments.filter((p) => p.memberId === m.id).length ? (
                    s.payments
                      .filter((p) => p.memberId === m.id)
                      .map((p) => (
                        <div className="attention-row" key={p.id}>
                          <div>
                            <strong>{p.method}</strong>
                            <small>{dateLabel(p.date)}</small>
                          </div>
                          <strong>{money(p.amount)}</strong>
                        </div>
                      ))
                  ) : (
                    <Empty title="No payments recorded" />
                  )}
                </Section>
              </div>
              <Section title="Attendance history">
                {memberVisits.length ? (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Check-in</th>
                          <th>Check-out</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...memberVisits].reverse().map((v) => (
                          <tr key={v.id}>
                            <td>{dateLabel(v.in)}</td>
                            <td>{timeLabel(v.in)}</td>
                            <td>{v.out ? timeLabel(v.out) : "Inside"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty title="No recorded attendance" />
                )}
              </Section>
            </>
          )}

          {!isAdmin && m && page === "Preferences" && (
            <>
              <div className="page-title">
                <div>
                  <h1>
                    Preferences<span className="accent">.</span>
                  </h1>
                  <p>Manage your fitness goals and privacy choices.</p>
                </div>
                <Button onClick={() => setPrefs(m)}>Edit preferences</Button>
              </div>
              <Section title="Your fitness profile">
                <div className="recovery-row">
                  <span>Goal</span>
                  <strong>{m.goal}</strong>
                </div>
                <div className="recovery-row">
                  <span>Workout split</span>
                  <strong>{m.split}</strong>
                </div>
                <div className="recovery-row">
                  <span>Share progress with admin</span>
                  <Badge tone={m.share ? "green" : "gray"}>
                    {m.share ? "Enabled" : "Private"}
                  </Badge>
                </div>
                <div className="recovery-row">
                  <span>Open to gym buddy introduction</span>
                  <Badge tone={m.consentBuddy ? "green" : "gray"}>
                    {m.consentBuddy ? "Enabled" : "Disabled"}
                  </Badge>
                </div>
                <div className="hint">
                  <ShieldCheck size={18} /> Your gym owner can always view
                  memberships and attendance. Your workout, nutrition and body
                  records are only visible to them if you enable sharing.
                </div>
              </Section>
            </>
          )}

          {!isAdmin && !m && <Empty title="No member selected" />}
          <footer>
            IRONFLOW <span>·</span> Gym Growth OS
            <div className="footer-dev">
              Developer: Deepjyoti Saha <span>·</span> Contact:{" "}
              <a href="tel:6001746854">6001746854</a>
            </div>
          </footer>
        </main>
      </div>

      {modal && (
        <div
          className="modal-backdrop"
          onClick={() => !busy && setModal(null)}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={modal.title}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="panel-head">
              <div>
                <h2>{modal.title}</h2>
                {modal.subtitle && <p>{modal.subtitle}</p>}
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setModal(null)}
                disabled={busy}
                aria-label="Close modal"
              >
                <X />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const payload: Record<string, unknown> = { ...modal.extra };
                for (const field of modal.fields) {
                  payload[field.key] =
                    field.type === "checkbox"
                      ? f.get(field.key) === "on"
                      : field.type === "number"
                        ? Number(f.get(field.key))
                        : String(f.get(field.key) || "");
                }
                if (await act(modal.action, payload)) setModal(null);
              }}
            >
              <div className="modal-fields">
                {modal.fields.map((f) => (
                  <label
                    key={f.key}
                    className={f.type === "checkbox" ? "check-label" : ""}
                  >
                    {f.type === "checkbox" ? (
                      <>
                        <input
                          type="checkbox"
                          name={f.key}
                          defaultChecked={Boolean(f.value)}
                        />
                        {f.label}
                      </>
                    ) : (
                      <>
                        {f.label}
                        {f.options ? (
                          <select
                            name={f.key}
                            defaultValue={String(f.value || f.options[0])}
                          >
                            {f.options.map((o) => (
                              <option key={o}>{o}</option>
                            ))}
                          </select>
                        ) : f.type === "textarea" ? (
                          <textarea
                            name={f.key}
                            defaultValue={String(f.value || "")}
                            required={f.required}
                            rows={3}
                          />
                        ) : (
                          <input
                            type={f.type || "text"}
                            name={f.key}
                            defaultValue={
                              f.value === undefined ? "" : String(f.value)
                            }
                            min={f.min}
                            max={f.max}
                            step={
                              f.type === "number"
                                ? f.step || "any"
                                : undefined
                            }
                            required={f.required}
                          />
                        )}
                      </>
                    )}
                  </label>
                ))}
              </div>
              <div className="modal-actions">
                <Button
                  secondary
                  onClick={() => setModal(null)}
                  disabled={busy}
                >
                  Cancel
                </Button>
                <button type="submit" className="btn primary" disabled={busy}>
                  {busy ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {qr && (
        <div className="modal-backdrop" onClick={() => setQr(null)}>
          <div className="modal qr-modal" onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <div>
                <h2>{qr.name}</h2>
                <p>
                  Print this label for members to scan with their phone camera.
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setQr(null)}
                aria-label="Close QR modal"
              >
                <X />
              </button>
            </div>
            <div className="qr-label">
              <Dumbbell size={24} />
              <strong>{qr.name}</strong>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={
                  "data:image/svg+xml;charset=utf-8," +
                  encodeURIComponent(qr.svg)
                }
                alt="Equipment QR code"
              />
              <small>Scan to view instructions and log exercise</small>
            </div>
            <div className="modal-actions">
              <Button
                secondary
                onClick={() =>
                  navigator.clipboard
                    .writeText(qr.url)
                    .then(() => notify("Link copied"))
                    .catch(() => notify("Could not copy link"))
                }
              >
                <Copy size={16} /> Copy link
              </Button>
              <Button
                onClick={() =>
                  downloadBlob(
                    new Blob([qr.svg], { type: "image/svg+xml" }),
                    qr.name.replace(/[^a-zA-Z0-9]+/g, "-") + "-QR.svg"
                  )
                }
              >
                <Download size={16} /> Download QR
              </Button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          <span>
            <CircleCheck size={20} />
          </span>
          {toast}
          <button
            type="button"
            className="icon-btn"
            onClick={() => setToast("")}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
