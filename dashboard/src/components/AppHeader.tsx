import { CircleAlert, Moon, Sun, WifiOff } from "lucide-react";
import type { ApprovalRecord, DecisionRecord } from "../types";
import { BrandMark } from "./Tags";

export type TabId = "ledger" | "approvals" | "policy" | "lab" | "eval";
export type ConnectionMode = "loading" | "live" | "demo" | "lost";

const TABS: Array<{ id: TabId; label: string; title: string }> = [
  { id: "ledger", label: "Ledger", title: "Ledger" },
  { id: "approvals", label: "Approvals", title: "Approvals" },
  { id: "policy", label: "Policy", title: "Policy" },
  { id: "lab", label: "Lab", title: "Lab" },
  { id: "eval", label: "Eval", title: "Eval" }
];

export const SETUP_URL = "https://github.com/revanth055/Bulwark#run-the-http-proxy--security-dashboard";

interface AppHeaderProps {
  tab: TabId;
  onTab: (t: TabId) => void;
  mode: ConnectionMode;
  lostAt: string | null;
  onRetry: () => void;
  policyVersion: string;
  decisions: DecisionRecord[];
  approvals: ApprovalRecord[];
  evalP95Ms: number;
  corpusVersion: string;
  dark: boolean;
  onToggleTheme: () => void;
  now: Date;
}

export function AppHeader(props: AppHeaderProps) {
  const { tab, onTab, mode, decisions, approvals, now } = props;
  const pending = approvals.filter((a) => a.status === "pending").length;
  const blocked = decisions.filter((d) => d.verdict === "block" || d.verdict === "flag").length;
  const denied = decisions.filter((d) => d.verdict === "deny").length;
  const review = decisions.filter((d) => d.verdict === "require_approval").length;
  const allowed = decisions.filter((d) => d.verdict === "allow").length;
  const title = TABS.find((t) => t.id === tab)?.title ?? "";

  const segments = [
    { key: "blocked", label: "blocked", n: blocked, color: "var(--crimson)" },
    { key: "denied", label: "denied", n: denied, color: "var(--rust)" },
    { key: "review", label: "in review", n: review, color: "var(--ochre)" },
    { key: "allowed", label: "allowed", n: allowed, color: "var(--pine)" }
  ].filter((s) => s.n > 0);

  const dateShort = now.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const timeShort = now.toISOString().slice(11, 16);

  return (
    <div className="app-header">
      <header className="topline">
        <button type="button" className="brand" onClick={() => onTab("ledger")} aria-label="Bulwark, go to Ledger">
          <BrandMark size={24} />
          <span className="brand-word">BULWARK</span>
        </button>

        <div className="nav-wrap">
          <nav className="seg" aria-label="Sections">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-current={tab === t.id ? "page" : undefined}
                onClick={() => onTab(t.id)}
              >
                {t.label}
                {t.id === "approvals" && pending > 0 && (
                  <span className="nav-count" aria-label={`${pending} waiting`}>
                    {pending}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}>
          {mode === "live" && (
            <span className="status-quiet" title={`Policy v${props.policyVersion} · fail-closed`}>
              <span className="live" aria-hidden="true" />
              Live
            </span>
          )}
          {mode === "demo" && (
            <a
              className="status-quiet"
              href={SETUP_URL}
              target="_blank"
              rel="noreferrer"
              title="Proxy offline — showing sample data. Click for setup guide."
            >
              <span className="status-dot" style={{ background: "var(--ochre)" }} aria-hidden="true" />
              Sample data
            </a>
          )}
          {mode === "lost" && (
            <span className="status-quiet" style={{ color: "var(--crimson)" }}>
              <WifiOff size={13} strokeWidth={1.75} aria-hidden="true" />
              Offline
            </span>
          )}
          {mode === "loading" && <span className="status-quiet muted">Connecting…</span>}
          <button
            type="button"
            className="btn btn-ghost btn-icon btn-sm"
            onClick={props.onToggleTheme}
            aria-label={props.dark ? "Switch to light theme" : "Switch to dark theme"}
            title={props.dark ? "Light theme" : "Dark theme"}
          >
            {props.dark ? <Sun size={15} strokeWidth={1.6} /> : <Moon size={15} strokeWidth={1.6} />}
          </button>
        </div>
      </header>

      {mode === "lost" && (
        <div role="alert" className="banner lost">
          <CircleAlert size={16} strokeWidth={1.75} color="var(--crimson)" aria-hidden="true" />
          <p style={{ fontWeight: 500, color: "var(--crimson)" }}>
            Proxy disconnected{props.lostAt ? ` · ${props.lostAt.slice(11, 19)} UTC` : ""}
          </p>
          <p className="muted">Approvals paused. Retrying…</p>
          <div className="spacer" />
          <button className="btn btn-subtle btn-sm" type="button" onClick={props.onRetry}>
            Retry
          </button>
        </div>
      )}

      <section aria-label="Session summary" className="summary">
        <div className="summary-left">
          <div className="row wrap" style={{ alignItems: "baseline", gap: 12 }}>
            <h1 className="page-title">{title}</h1>
            <p className="muted" style={{ fontSize: 12 }}>
              {dateShort} · {timeShort} UTC
            </p>
          </div>
          {segments.length > 0 && (
            <div className="dist-wrap">
              <div
                className="dist-bar"
                role="img"
                aria-label={`${decisions.length} decisions: ${blocked} blocked, ${denied} denied, ${review} in review, ${allowed} allowed`}
              >
                {segments.map((s) => (
                  <span key={s.key} style={{ flex: s.n, background: s.color }} />
                ))}
              </div>
              <div className="dist-legend">
                {segments.map((s) => (
                  <span key={s.key} className="dist-item">
                    <span className="status-dot" style={{ background: s.color }} aria-hidden="true" />
                    <span className="mono">{s.n}</span> {s.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="figures">
          <div className="figure">
            <p className="fig-num">{blocked + denied}</p>
            <p className="fig-label">Stopped</p>
          </div>
          <div className="figure">
            <p className="fig-num" style={{ color: pending > 0 ? "var(--ochre)" : undefined }}>{pending}</p>
            <p className="fig-label">Pending</p>
          </div>
          <div className="figure">
            <p className="fig-num">
              {props.evalP95Ms.toFixed(2)}
              <span className="fig-unit">ms</span>
            </p>
            <p className="fig-label">p95 scan</p>
          </div>
        </div>
      </section>
    </div>
  );
}
