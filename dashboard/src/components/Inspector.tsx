import { useState } from "react";
import { Check, ChevronsRight, Clock, Copy, Lock, ShieldCheck, X } from "lucide-react";
import type { ApprovalRecord, BulwarkPolicy, DecisionRecord, TrustLabel } from "../types";
import { ago, familyOf, fullStamp, splitRedaction } from "../utils/format";
import { evaluateToolCall } from "../utils/policyEval";
import { JsonBlock, SeverityTag, TrustTag, VerdictTag } from "./Tags";
import type { ConnectionMode } from "./AppHeader";

interface InspectorProps {
  decision: DecisionRecord;
  approval: ApprovalRecord | undefined;
  policy: BulwarkPolicy;
  mode: ConnectionMode;
  now: Date;
  onCollapse: () => void;
  onDecide: (approval: ApprovalRecord, kind: "approve" | "reject") => void;
  onOpenLab: () => void;
}

const ROLE_TEXT: Record<TrustLabel, string> = {
  user: "Authorizes",
  system: "System",
  external: "Context only"
};

export function Inspector({ decision: d, approval, policy, mode, now, onCollapse, onDecide, onOpenLab }: InspectorProps) {
  const [copied, setCopied] = useState(false);
  const isScan = d.tool === "content_scanner";
  const isPending = approval?.status === "pending";
  const { visible, note } = splitRedaction(d.redactedExcerpt);
  const trace = !isScan ? evaluateToolCall(policy, d.tool, d.trustLabels) : null;

  async function copyId() {
    try {
      await navigator.clipboard.writeText(d.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard not available
    }
  }

  return (
    <aside aria-label="Decision inspector" className="panel drawer night">
      {/* Header: Linear / Vercel anchor bar */}
      <div className="insp-head">
        <div className="stack" style={{ gap: 4, minWidth: 0, flex: 1 }}>
          <div className="row" style={{ gap: 8, minWidth: 0 }}>
            <VerdictTag verdict={d.verdict} />
            <span className="meta-sep">·</span>
            <h3 className="mono ellipsis" style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>
              {d.tool}
            </h3>
          </div>
          <p className="insp-sub">
            <span className="mono">{d.id}</span>
            <span className="meta-sep">·</span>
            <span title={fullStamp(d.at)}>{isPending ? `waiting ${ago(d.at, now)}` : `${ago(d.at, now)} ago`}</span>
          </p>
        </div>
        <button
          className="btn btn-ghost btn-sm btn-icon"
          type="button"
          onClick={copyId}
          aria-label={copied ? "ID copied" : "Copy decision ID"}
          title={copied ? "Copied" : "Copy ID"}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
        </button>
        <button
          className="btn btn-ghost btn-sm btn-icon"
          type="button"
          aria-label="Collapse inspector"
          title="Collapse (Esc)"
          onClick={onCollapse}
        >
          <ChevronsRight size={15} />
        </button>
      </div>

      {/* Metadata rows: flat key-value list with hairlines, no boxes */}
      <div className="insp-section">
        <dl className="kv-list">
          <div className="kv-row">
            <dt>Timestamp</dt>
            <dd className="mono">{fullStamp(d.at)}</dd>
          </div>
          <div className="kv-row">
            <dt>Rule</dt>
            <dd className="mono ellipsis" title={d.ruleId}>{d.ruleId}</dd>
          </div>
          <div className="kv-row">
            <dt>Reason</dt>
            <dd className="mono ellipsis" title={d.reasonCode}>{d.reasonCode}</dd>
          </div>
          <div className="kv-row">
            <dt>Latency</dt>
            <dd className="mono">{d.latencyMs !== undefined ? `${d.latencyMs.toFixed(2)} ms` : "n/a"}</dd>
          </div>
          <div className="kv-row" style={{ alignItems: "flex-start" }}>
            <dt style={{ paddingTop: 1 }}>Trust</dt>
            <dd className="stack" style={{ gap: 4, alignItems: "flex-end" }}>
              {d.trustLabels.map((l) => (
                <span key={l} className="row" style={{ gap: 6 }}>
                  <TrustTag label={l} />
                  {!isScan && <span className="muted" style={{ fontSize: 11.5 }}>{ROLE_TEXT[l]}</span>}
                </span>
              ))}
            </dd>
          </div>
        </dl>
      </div>

      {/* Policy evaluation trace */}
      {trace && (
        <div className="insp-section">
          <p className="insp-label">Evaluation</p>
          <ol className="insp-trace" aria-label="How the policy decided">
            {trace.steps
              .filter((s) => s.state !== "skip")
              .map((s) => (
                <li key={s.title}>
                  <span
                    className="insp-trace-ico"
                    style={{ color: s.state === "pass" ? "var(--pine)" : s.state === "wait" ? "var(--ochre)" : "var(--crimson)" }}
                    aria-hidden="true"
                  >
                    {s.state === "pass" ? <Check size={12} strokeWidth={2.2} /> : s.state === "wait" ? <Clock size={12} strokeWidth={2} /> : <X size={12} strokeWidth={2.2} />}
                  </span>
                  <span className="insp-trace-txt">
                    <span className="sr-only">{s.state === "pass" ? "Passed: " : s.state === "wait" ? "Needs review: " : "Stopped: "}</span>
                    {s.detail}
                  </span>
                </li>
              ))}
          </ol>
        </div>
      )}

      {/* Payload / Excerpt */}
      <div className="insp-section">
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
          <p className="insp-label row" style={{ gap: 5, marginBottom: 0 }}>
            <Lock size={11} aria-hidden="true" />
            {approval ? "Arguments" : "Excerpt"}
          </p>
          {note && <span className="muted" style={{ fontSize: 11 }}>{note.replace(/^\[|\]$/g, "")}</span>}
        </div>
        {approval ? (
          <JsonBlock text={approval.redactedArguments} />
        ) : (
          <pre className="insp-code">{visible}</pre>
        )}
      </div>

      {/* Detector findings (hairline-separated, no nested boxes) */}
      {d.findings && d.findings.length > 0 && (
        <div className="insp-section">
          <p className="insp-label">Findings · {d.findings.length}</p>
          <div className="insp-findings">
            {d.findings.map((f, i) => {
              const fam = familyOf(f.ruleId);
              return (
                <article key={`${f.ruleId}-${i}`} className="insp-finding">
                  <div className="row" style={{ gap: 8 }}>
                    <SeverityTag severity={f.severity} />
                    <span className="mono" style={{ fontSize: 11.5, fontWeight: 500 }}>{f.ruleId}</span>
                    <div className="spacer" />
                    <span className="muted" style={{ fontSize: 11 }}>{f.category}</span>
                  </div>
                  <p className="ink-2" style={{ fontSize: 12 }}>{f.message}</p>
                  <p className="mono" style={{ fontSize: 11.5, lineHeight: 1.55, wordBreak: "break-word" }}>
                    <mark className={fam ?? undefined}>{f.excerpt}</mark>
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {isScan && (
        <div className="insp-section" style={{ borderBottom: 0 }}>
          <button className="btn btn-subtle btn-sm" type="button" onClick={onOpenLab}>
            Open in Lab
          </button>
        </div>
      )}

      {approval && approval.status === "pending" && (
        <div className="insp-section">
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
            <span style={{ fontSize: 12.5, fontWeight: 500, color: "var(--ochre)" }}>
              {mode === "lost" ? "Paused — proxy offline" : "Awaiting sign-off"}
            </span>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-approve btn-sm" type="button" disabled={mode === "lost"} onClick={() => onDecide(approval, "approve")}>
              Approve…
            </button>
            <button className="btn btn-reject btn-sm" type="button" disabled={mode === "lost"} onClick={() => onDecide(approval, "reject")}>
              Reject…
            </button>
          </div>
        </div>
      )}

      {approval && approval.status !== "pending" && (
        <div className="insp-section row" style={{ fontSize: 12, gap: 8 }}>
          <ShieldCheck size={14} aria-hidden="true" className="muted" />
          <VerdictTag verdict={approval.status} />
          <span className="muted">
            by <span className="mono ink-2">{approval.reviewerId}</span>
            {approval.decidedAt ? ` · ${approval.decidedAt.slice(11, 19)} UTC` : ""}
          </span>
        </div>
      )}

      <p className="insp-foot">
        ↑ ↓ navigate · esc close
      </p>
    </aside>
  );
}
