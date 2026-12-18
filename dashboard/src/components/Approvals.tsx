import { useState } from "react";
import { Clock, Info, Lock, ShieldCheck } from "lucide-react";
import type { ApprovalRecord, BulwarkPolicy } from "../types";
import { ago, timeOf, TRUST_COLOR } from "../utils/format";
import { JsonBlock, TrustTag, VerdictTag } from "./Tags";
import type { ConnectionMode } from "./AppHeader";

interface ApprovalsProps {
  approvals: ApprovalRecord[];
  policy: BulwarkPolicy;
  mode: ConnectionMode;
  now: Date;
  onDecide: (approval: ApprovalRecord, kind: "approve" | "reject") => void;
  onOpenLedger: () => void;
}

function provenanceText(a: ApprovalRecord): string {
  const hasAuth = a.trustLabels.some((l) => l !== "external");
  const hasExt = a.trustLabels.includes("external");
  if (hasAuth && hasExt) return "A user instruction authorizes it. External content is in the context.";
  if (hasAuth) return "Only user or system content fed this call.";
  return "Only external content fed this call.";
}

export function Approvals({ approvals, policy, mode, now, onDecide, onOpenLedger }: ApprovalsProps) {
  const [view, setView] = useState<"waiting" | "resolved">("waiting");
  const waiting = approvals.filter((a) => a.status === "pending");
  const resolved = approvals.filter((a) => a.status !== "pending");
  const lost = mode === "lost";

  return (
    <main className="page">
      <div className="row wrap">
        <span className="tag t-ochre">{waiting.length} waiting</span>
        <div className="spacer" />
        <div className="seg" role="group" aria-label="Show">
          <button type="button" aria-pressed={view === "waiting"} onClick={() => setView("waiting")}>
            Waiting <span className="mono muted">{waiting.length}</span>
          </button>
          <button type="button" aria-pressed={view === "resolved"} onClick={() => setView("resolved")}>
            Resolved <span className="mono muted">{resolved.length}</span>
          </button>
        </div>
      </div>

      {view === "waiting" && (
        <>
          <p className="ink-2" style={{ maxWidth: 760 }}>
            Each card is a tool call the agent is holding. Approving runs exactly these arguments once. Every sign-off asks for a reviewer ID and is written to the ledger.
          </p>
          {lost && (
            <div className="notice rust" role="status">
              <Info size={16} color="var(--rust)" aria-hidden="true" style={{ flex: "none" }} />
              Approvals are paused while the proxy is disconnected.
            </div>
          )}
          {waiting.length === 0 && (
            <div className="panel empty">
              <span className="ico"><ShieldCheck size={20} strokeWidth={1.6} aria-hidden="true" /></span>
              <h2>Nothing is waiting</h2>
              <p>When a sensitive tool call needs a human, it pauses here until someone approves or rejects it.</p>
            </div>
          )}
          {waiting.map((a) => {
            const sensitive = policy.tools[a.tool]?.sensitive;
            return (
              <article key={a.id} className="panel appr-card" aria-label={`Approval ${a.id}, ${a.tool}`}>
                <div>
                  <p className="mono muted" style={{ fontSize: 11 }}>{a.id}</p>
                  <h2 className="mono" style={{ fontSize: 20, fontWeight: 400 }}>{a.tool}</h2>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <VerdictTag verdict="require_approval" />
                    {sensitive && <span className="tag">sensitive</span>}
                  </div>
                  <p className="row ink-2" style={{ fontSize: 12, gap: 6 }}>
                    <Clock size={14} aria-hidden="true" />
                    Waiting {ago(a.createdAt, now)} · since {timeOf(a.createdAt)} UTC
                  </p>
                  <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start", paddingLeft: 0, color: "var(--accent)" }} onClick={onOpenLedger}>
                    Open in ledger
                  </button>
                </div>
                <div>
                  <p className="label row" style={{ gap: 6 }}>
                    <Lock size={12} aria-hidden="true" />
                    Arguments, redacted
                  </p>
                  <JsonBlock text={a.redactedArguments} />
                </div>
                <div>
                  <p className="label">Trust provenance</p>
                  <div className="prov-bar" aria-hidden="true">
                    {a.trustLabels.map((l) => (
                      <span key={l} style={{ flex: 1, background: TRUST_COLOR[l] }} />
                    ))}
                  </div>
                  <div className="row wrap" style={{ gap: 4 }}>
                    {a.trustLabels.map((l) => (
                      <TrustTag key={l} label={l} />
                    ))}
                  </div>
                  <p className="ink-2" style={{ fontSize: 12 }}>{provenanceText(a)}</p>
                  <div className="spacer" />
                  <div className="row">
                    <button className="btn btn-approve" type="button" disabled={lost} onClick={() => onDecide(a, "approve")}>
                      Approve…
                    </button>
                    <button className="btn btn-reject" type="button" disabled={lost} onClick={() => onDecide(a, "reject")}>
                      Reject…
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </>
      )}

      {view === "resolved" && (
        <>
          {resolved.length === 0 ? (
            <p className="row muted" style={{ gap: 8 }}>
              <Info size={15} aria-hidden="true" />
              No approvals resolved yet in this session. Resolved calls show who signed off and when.
            </p>
          ) : (
            <div className="panel" style={{ overflow: "clip" }}>
              {resolved.map((a, i) => (
                <div key={a.id} className="resolved-row" style={{ borderTop: i ? "1px solid var(--line)" : undefined }}>
                  <span className="mono muted" style={{ fontSize: 11 }}>{a.id}</span>
                  <span className="mono" style={{ fontWeight: 600 }}>{a.tool}</span>
                  <VerdictTag verdict={a.status} />
                  <span className="spacer" />
                  <span className="row ink-2" style={{ fontSize: 12, gap: 6 }}>
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span className="mono">{a.reviewerId}</span>
                    {a.decidedAt ? ` · ${timeOf(a.decidedAt)} UTC` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
