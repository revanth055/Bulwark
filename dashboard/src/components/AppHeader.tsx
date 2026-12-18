import { CircleAlert, Clock, Info, Moon, ShieldCheck, ShieldX, Sun, Timer, WifiOff } from "lucide-react";
import type { ApprovalRecord, DecisionRecord } from "../types";
import { nowLine } from "../utils/format";
import { BrandMark } from "./Tags";

export type TabId = "ledger" | "approvals" | "policy" | "lab" | "eval";
export type ConnectionMode = "loading" | "live" | "demo" | "lost";

const TABS: Array<{ id: TabId; label: string; title: string }> = [
  { id: "ledger", label: "Decision Ledger", title: "Decision Ledger" },
  { id: "approvals", label: "Approvals", title: "Approval Queue" },
  { id: "policy", label: "Policy", title: "Policy Matrix" },
  { id: "lab", label: "Firewall Lab", title: "Firewall Lab" },
  { id: "eval", label: "Eval Harness", title: "Eval Harness" }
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

  const bars = [
    { key: "Blocked", n: blocked, style: { background: "var(--primary)", color: "var(--primary-ink)" }, cls: "" },
    { key: "Denied", n: denied, style: { border: "1px solid var(--line-2)" }, cls: "hatch" },
    { key: "Sent for review", n: review, style: { background: "var(--sun)", color: "var(--sun-ink)", fontWeight: 600 }, cls: "" },
    { key: "Allowed", n: allowed, style: { border: "1.5px solid var(--ink-2)", background: "var(--surface)" }, cls: "" }
  ].filter((b) => b.n > 0);

  return (
    <div className="app-header">
      <header className="topline">
        <button type="button" className="brand" onClick={() => onTab("ledger")} aria-label="Bulwark, go to Decision Ledger">
          <BrandMark />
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
                  <span className="count" aria-label={`${pending} waiting`}>
                    {pending}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="row" style={{ justifyContent: "flex-end" }}>
          <span className="chip hide-sm" title="Default action when no rule matches">
            <ShieldCheck size={16} strokeWidth={1.6} aria-hidden="true" />
            Policy v{props.policyVersion} · fail-closed
          </span>
          {mode === "live" && (
            <span className="chip" aria-label="Connection: proxy live">
              <span className="live" aria-hidden="true" />
              Proxy live
            </span>
          )}
          {mode === "demo" && (
            <span className="chip sun" aria-label="Connection: standalone preview, sample data">
              <Info size={16} strokeWidth={1.8} aria-hidden="true" />
              Standalone preview
            </span>
          )}
          {mode === "lost" && (
            <span className="chip lost" aria-label="Connection: proxy disconnected">
              <WifiOff size={16} strokeWidth={1.8} aria-hidden="true" />
              Disconnected
            </span>
          )}
          {mode === "loading" && <span className="chip muted">Connecting…</span>}
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={props.onToggleTheme}
            aria-label={props.dark ? "Switch to light theme" : "Switch to dark theme"}
            title={props.dark ? "Light theme" : "Dark theme"}
          >
            {props.dark ? <Sun size={18} strokeWidth={1.6} /> : <Moon size={18} strokeWidth={1.6} />}
          </button>
        </div>
      </header>

      {mode === "demo" && (
        <div role="status" className="banner sun">
          <Info size={18} strokeWidth={1.8} aria-hidden="true" />
          <p style={{ fontWeight: 600 }}>Sample data. Not your agent.</p>
          <p>The proxy is not running, so every decision and number here comes from the built-in mock store.</p>
          <div className="spacer" />
          <a className="btn btn-primary btn-sm" href={SETUP_URL} target="_blank" rel="noreferrer">
            How to start the proxy
          </a>
        </div>
      )}
      {mode === "lost" && (
        <div role="alert" className="banner lost">
          <CircleAlert size={18} strokeWidth={1.8} color="var(--crimson)" aria-hidden="true" />
          <p style={{ fontWeight: 600, color: "var(--crimson)" }}>
            Lost the proxy{props.lostAt ? ` at ${props.lostAt.slice(11, 19)} UTC` : ""}
          </p>
          <p className="ink-2">
            Showing the last decisions received. New ones will not appear and approvals are paused until it is back.
          </p>
          <div className="spacer" />
          <span className="mono ink-2">Retrying…</span>
          <button className="btn btn-subtle btn-sm" type="button" onClick={props.onRetry}>
            Retry now
          </button>
        </div>
      )}

      <section aria-label="Session summary" className="summary">
        <div className="summary-left">
          <div className="row wrap" style={{ alignItems: "baseline", gap: 16 }}>
            <h1 className="display" style={{ fontSize: 52 }}>
              {title}
            </h1>
            <p className="muted">{nowLine(now)}</p>
          </div>
          {bars.length > 0 && (
            <div
              className="bars"
              role="img"
              aria-label={`${decisions.length} decisions: ${blocked} blocked, ${denied} denied, ${review} sent for review, ${allowed} allowed`}
            >
              {bars.map((b) => (
                <div key={b.key} style={{ flex: b.n }}>
                  <span className="label ellipsis">{b.key}</span>
                  <span className={`bar ${b.cls}`} style={b.style}>
                    {b.n}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="figures">
          <div className="figure">
            <p className="display" style={{ fontSize: 60 }}>
              {blocked + denied}
            </p>
            <p className="figure-cap">
              <span className="figure-ico">
                <ShieldX size={13} strokeWidth={1.8} aria-hidden="true" />
              </span>
              Stopped
            </p>
          </div>
          <div className="figure">
            <p className="display" style={{ fontSize: 60 }}>
              {pending}
            </p>
            <p className="figure-cap">
              <span className="figure-ico sun">
                <Clock size={13} strokeWidth={1.8} aria-hidden="true" />
              </span>
              Awaiting review
            </p>
          </div>
          <div className="figure">
            <p className="display" style={{ fontSize: 60 }}>
              {props.evalP95Ms.toFixed(2)}
              <span style={{ fontSize: 20, letterSpacing: 0, color: "var(--muted)" }}> ms</span>
            </p>
            <p className="figure-cap">
              <span className="figure-ico">
                <Timer size={13} strokeWidth={1.8} aria-hidden="true" />
              </span>
              Scan p95 · corpus {props.corpusVersion}
            </p>
          </div>
        </div>
      </section>
      <p className="row" style={{ justifyContent: "flex-end", fontSize: 12 }}>
        <a href="#limits" className="row muted" style={{ gap: 5 }}>
          <Info size={13} strokeWidth={1.8} aria-hidden="true" />
          What Bulwark does not protect against
        </a>
      </p>
    </div>
  );
}
