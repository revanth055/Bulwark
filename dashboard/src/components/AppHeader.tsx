import { Activity, CircleAlert, FileCheck2, FlaskConical, ListFilter, Moon, Shield, Sun, WifiOff } from "lucide-react";
import type { ApprovalRecord, DecisionRecord } from "../types";
import { BrandMark } from "./Tags";

export type TabId = "ledger" | "approvals" | "policy" | "lab" | "eval";
export type ConnectionMode = "loading" | "live" | "demo" | "lost";

const TABS: Array<{ id: TabId; label: string; title: string; Icon: typeof ListFilter }> = [
  { id: "ledger", label: "Ledger", title: "Ledger", Icon: ListFilter },
  { id: "approvals", label: "Approvals", title: "Approvals", Icon: FileCheck2 },
  { id: "policy", label: "Policy", title: "Policy", Icon: Shield },
  { id: "lab", label: "Lab", title: "Lab", Icon: FlaskConical },
  { id: "eval", label: "Eval", title: "Eval", Icon: Activity }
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
  const stopped = decisions.filter((d) => d.verdict === "block" || d.verdict === "flag" || d.verdict === "deny").length;
  const title = TABS.find((t) => t.id === tab)?.title ?? "";
  const dateShort = now.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const timeShort = now.toISOString().slice(11, 16);

  return (
    <>
      {/* Separate floating top corners: liquid glass brand pill left, status/theme pill right */}
      <header className="top-corners">
        <button type="button" className="brand-pill" onClick={() => onTab("ledger")} aria-label="Bulwark, go to Ledger">
          <span className="brand-logo-bg" aria-hidden="true">
            <BrandMark size={22} bare />
          </span>
          <span className="brand-pill-text">Bulwark</span>
        </button>

        <div className="top-right-pill">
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
          {mode === "loading" && <span className="status-quiet">Connecting…</span>}
          <span className="pill-divider" aria-hidden="true" />
          <button
            type="button"
            className="theme-btn"
            onClick={props.onToggleTheme}
            aria-label={props.dark ? "Switch to light theme" : "Switch to dark theme"}
            title={props.dark ? "Light theme" : "Dark theme"}
          >
            {props.dark ? <Sun size={15} strokeWidth={1.7} /> : <Moon size={15} strokeWidth={1.7} />}
          </button>
        </div>
      </header>

      <div className="page-head">
        {mode === "lost" && (
          <div role="alert" className="banner lost" style={{ marginBottom: 12 }}>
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

        <div className="page-head-row">
          <div className="row" style={{ alignItems: "baseline", gap: 10 }}>
            <h1 className="page-title">{title}</h1>
            <span className="muted" style={{ fontSize: 12 }}>
              {dateShort}, {timeShort} UTC
            </span>
          </div>

          <div className="head-stats" aria-label="Session summary">
            <span><strong className="num">{stopped}</strong> stopped</span>
            <span className="head-sep" aria-hidden="true">·</span>
            <span><strong className="num" style={{ color: pending > 0 ? "var(--ochre)" : undefined }}>{pending}</strong> pending</span>
            <span className="head-sep" aria-hidden="true">·</span>
            <span><strong className="num">{props.evalP95Ms.toFixed(2)} ms</strong> p95</span>
          </div>
        </div>
      </div>

      {/* Apple-style floating Liquid Glass dock centered at bottom */}
      <nav className="glass-dock" aria-label="Sections">
        {TABS.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              className={`dock-item ${active ? "is-active" : ""}`}
              aria-current={active ? "page" : undefined}
              onClick={() => onTab(id)}
            >
              <Icon size={17} strokeWidth={active ? 2 : 1.7} aria-hidden="true" />
              <span className="dock-label">{label}</span>
              {id === "approvals" && pending > 0 && (
                <span className="dock-badge" aria-label={`${pending} waiting`}>
                  {pending}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
}
