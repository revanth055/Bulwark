import { useState } from "react";
import { Check, ChevronsRight, Copy, Lock, ShieldCheck } from "lucide-react";
import type { ApprovalRecord, BulwarkPolicy, DecisionRecord, TrustLabel } from "../types";
import { ago, familyOf, fullStamp, splitRedaction, TRUST_COLOR } from "../utils/format";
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
  user: "Gives authority for the call",
  system: "System instruction. Gives authority",
  external: "Context only. Cannot authorize on its own"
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
      <div className="row" style={{ padding: "10px 10px 10px 16px", borderBottom: "1px solid var(--line)" }}>
        <p style={{ flex: 1, fontSize: 15, fontWeight: 500 }}>Inspector</p>
        <button className="btn btn-ghost btn-sm" type="button" onClick={copyId}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? "Copied" : "Copy ID"}
        </button>
        <button className="btn btn-ghost btn-sm btn-icon" type="button" aria-label="Collapse inspector" title="Collapse (Esc)" onClick={onCollapse}>
          <ChevronsRight size={16} />
        </button>
      </div>

      <div className="stack" style={{ padding: 16, gap: 18 }}>
        <div className="stack" style={{ gap: 6 }}>
          <div className="row">
            <VerdictTag verdict={d.verdict} />
            <h3 className="mono ellipsis" style={{ fontSize: 18, fontWeight: 400, letterSpacing: "-0.01em" }}>
              {d.tool}
            </h3>
          </div>
          <p className="muted" style={{ fontSize: 12 }}>
            {fullStamp(d.at)} · {isPending ? `waiting ${ago(d.at, now)}` : `${ago(d.at, now)} ago`}
          </p>
          <p className="mono muted" style={{ fontSize: 11 }}>{d.id}</p>
        </div>

        <dl className="kv">
          <div>
            <dt className="label">Rule</dt>
            <dd className="mono ellipsis">{d.ruleId}</dd>
          </div>
          <div>
            <dt className="label">Latency</dt>
            <dd className="mono">{d.latencyMs !== undefined ? `${d.latencyMs.toFixed(2)} ms` : "n/a"}</dd>
          </div>
          <div className="full">
            <dt className="label">Reason</dt>
            <dd className="mono">{d.reasonCode}</dd>
          </div>
        </dl>

        <div className="stack" style={{ gap: 8 }}>
          <p className="label">Trust provenance</p>
          <div className="prov-bar" aria-hidden="true">
            {d.trustLabels.map((l) => (
              <span key={l} style={{ flex: 1, background: TRUST_COLOR[l] }} />
            ))}
          </div>
          {isScan ? (
            <>
              <div className="row" style={{ fontSize: 12 }}>
                {d.trustLabels.map((l) => (
                  <TrustTag key={l} label={l} />
                ))}
                <span className="ink-2">Scanned input</span>
              </div>
              <p className="muted" style={{ fontSize: 12 }}>
                Detectors ran on all of the input. The label decides which tool calls it can authorize later.
              </p>
            </>
          ) : (
            <div className="stack" style={{ gap: 6 }}>
              {d.trustLabels.map((l) => (
                <div key={l} className={`prov-row ${l !== "external" ? "authority" : ""}`}>
                  <TrustTag label={l} />
                  <span>{ROLE_TEXT[l]}</span>
                </div>
              ))}
            </div>
          )}
          {trace && (
            <ol className="trace" aria-label="How the policy decided">
              {trace.steps
                .filter((s) => s.state !== "skip")
                .map((s) => (
                  <li key={s.title}>
                    <span
                      className="mono"
                      style={{ color: s.state === "pass" ? "var(--pine)" : s.state === "wait" ? "var(--ochre)" : "var(--crimson)" }}
                      aria-hidden="true"
                    >
                      {s.state === "pass" ? "✓" : s.state === "wait" ? "!" : "✕"}
                    </span>
                    <span>
                      <span className="sr-only">{s.state === "pass" ? "Passed: " : s.state === "wait" ? "Needs review: " : "Stopped: "}</span>
                      {s.detail}
                    </span>
                  </li>
                ))}
            </ol>
          )}
        </div>

        <div className="stack" style={{ gap: 8 }}>
          <p className="label row" style={{ gap: 6 }}>
            <Lock size={12} aria-hidden="true" />
            {approval ? (approval.status === "pending" ? "Arguments that will run" : "Arguments") : "Redacted excerpt"}
          </p>
          {approval ? (
            <JsonBlock text={approval.redactedArguments} />
          ) : (
            <pre className="code">
              {visible}
              {note && <span className="r"> {note}</span>}
            </pre>
          )}
        </div>

        {d.findings && d.findings.length > 0 && (
          <div className="stack" style={{ gap: 8 }}>
            <p className="label">Detector findings · {d.findings.length}</p>
            {d.findings.map((f, i) => {
              const fam = familyOf(f.ruleId);
              return (
                <article key={`${f.ruleId}-${i}`} className="finding">
                  <div className="row" style={{ gap: 6 }}>
                    <SeverityTag severity={f.severity} />
                    <span className="mono" style={{ fontWeight: 600 }}>{f.ruleId}</span>
                    <span className="muted" style={{ fontSize: 12 }}>{f.category}</span>
                  </div>
                  <p>{f.message}</p>
                  <p className="mono" style={{ fontSize: 12, lineHeight: 1.6, wordBreak: "break-word" }}>
                    <mark className={fam ?? undefined}>{f.excerpt}</mark>
                  </p>
                </article>
              );
            })}
          </div>
        )}

        {isScan && (
          <button className="btn btn-subtle" type="button" style={{ alignSelf: "flex-start" }} onClick={onOpenLab}>
            Try a similar payload in the Lab
          </button>
        )}

        {approval && approval.status === "pending" && (
          <div className="paused-box">
            <p style={{ fontWeight: 600, color: "var(--ochre)" }}>Paused. Nothing has run.</p>
            <p className="ink-2" style={{ fontSize: 12 }}>
              Approving runs this exact call once. You will be asked for your reviewer ID, and the sign-off is written to the ledger.
            </p>
            {mode === "lost" && (
              <p style={{ fontSize: 12, color: "var(--crimson)" }}>Approvals are paused while the proxy is disconnected.</p>
            )}
            <div className="row">
              <button className="btn btn-approve" type="button" disabled={mode === "lost"} onClick={() => onDecide(approval, "approve")}>
                Approve…
              </button>
              <button className="btn btn-reject" type="button" disabled={mode === "lost"} onClick={() => onDecide(approval, "reject")}>
                Reject…
              </button>
            </div>
          </div>
        )}
        {approval && approval.status !== "pending" && (
          <div className="row" style={{ fontSize: 12 }}>
            <ShieldCheck size={15} aria-hidden="true" />
            <VerdictTag verdict={approval.status} />
            <span className="ink-2">
              by <strong className="mono">{approval.reviewerId}</strong>
              {approval.decidedAt ? ` at ${approval.decidedAt.slice(11, 19)} UTC` : ""}
            </span>
          </div>
        )}
      </div>

      <p className="row muted" style={{ gap: 6, padding: "10px 16px", borderTop: "1px solid var(--line)", fontSize: 12, marginTop: "auto" }}>
        <span className="kbd">↑</span>
        <span className="kbd">↓</span> next decision <span className="kbd">esc</span> collapse
      </p>
    </aside>
  );
}
