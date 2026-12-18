import { useEffect, useRef, useState } from "react";
import { Check, CircleCheck, TriangleAlert } from "lucide-react";
import type { ApprovalRecord } from "../types";
import { ago, timeOf } from "../utils/format";
import { JsonBlock, TrustTag } from "./Tags";
import type { ConnectionMode } from "./AppHeader";

interface ConfirmDialogProps {
  approval: ApprovalRecord;
  kind: "approve" | "reject";
  mode: ConnectionMode;
  now: Date;
  onCancel: () => void;
  onConfirm: (reviewerId: string, reason: string) => Promise<void>;
  onViewInLedger: () => void;
}

const REVIEWER_KEY = "bulwark.reviewerId";

function consequence(tool: string, kind: "approve" | "reject"): string {
  if (kind === "reject") {
    return `The agent gets a rejection for this call and ${tool} does not run.`;
  }
  if (tool === "send_email") return "The agent will send this email once, with exactly these arguments. This cannot be undone.";
  if (tool === "update_database") return "The agent will write this change once, with exactly these arguments.";
  return `The agent will run ${tool} once, with exactly these arguments.`;
}

export function ConfirmDialog({ approval: a, kind, mode, now, onCancel, onConfirm, onViewInLedger }: ConfirmDialogProps) {
  const [reviewer, setReviewer] = useState(() => localStorage.getItem(REVIEWER_KEY) ?? "");
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState(false);
  const [triedEmpty, setTriedEmpty] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const resolved = a.status !== "pending";
  const hasExternal = a.trustLabels.includes("external");
  const disconnected = mode === "lost";
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    if (!resolved) inputRef.current?.focus();
    else dialogRef.current?.querySelector<HTMLButtonElement>("button.btn-primary")?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") cancelRef.current();
      if (e.key === "Tab" && dialogRef.current) {
        const items = dialogRef.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), textarea");
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const id = reviewer.trim();
  const canSubmit = !busy && !disconnected && id.length > 0 && (kind === "reject" || checked);

  async function submit() {
    if (!id) {
      setTriedEmpty(true);
      inputRef.current?.focus();
      return;
    }
    if (!canSubmit) return;
    setBusy(true);
    localStorage.setItem(REVIEWER_KEY, id);
    try {
      await onConfirm(id, reason.trim());
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div ref={dialogRef} className="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-title">
        <div className="dialog-body">
          <div className="stack" style={{ gap: 8 }}>
            <h2 id="dlg-title">
              {kind === "approve" ? "Approve " : "Reject "}
              <span className="mono" style={{ fontSize: 14 }}>{a.tool}</span>?
            </h2>
            {!resolved && <p className="muted" style={{ fontSize: 12.5 }}>{consequence(a.tool, kind)}</p>}
          </div>

          {resolved ? (
            <>
              <div role="alert" className="notice pine">
                <CircleCheck size={18} color="var(--pine)" aria-hidden="true" style={{ flex: "none" }} />
                <div className="stack" style={{ gap: 2 }}>
                  <p style={{ fontWeight: 600 }}>Another reviewer already {a.status} this call</p>
                  <p className="ink-2">
                    Signed by <span className="mono">{a.reviewerId}</span>
                    {a.decidedAt ? <> at <span className="mono">{timeOf(a.decidedAt)} UTC</span></> : null}. Nothing more is needed from you.
                  </p>
                </div>
              </div>
              <div className="field">
                <label className="label" htmlFor="rev-done">Reviewer ID</label>
                <input id="rev-done" className="input mono" disabled placeholder="Not needed" />
              </div>
            </>
          ) : (
            <>
              <JsonBlock text={a.redactedArguments} />
              <div className="row wrap" style={{ gap: 6 }}>
                {a.trustLabels.map((l) => (
                  <TrustTag key={l} label={l} />
                ))}
                {hasExternal && kind === "approve" && (
                  <span className="ink-2" style={{ fontSize: 12 }}>External content is in the context. Check the arguments before you approve.</span>
                )}
              </div>
              <p className="mono muted" style={{ fontSize: 11 }}>
                {a.id} · waiting {ago(a.createdAt, now)}
              </p>
              <div className="field">
                <label className="label" htmlFor="rev">
                  Reviewer ID <span style={{ color: "var(--crimson)" }}>*</span>
                </label>
                <input
                  id="rev"
                  ref={inputRef}
                  className={`input mono ${triedEmpty && !id ? "is-error" : ""}`}
                  value={reviewer}
                  onChange={(e) => setReviewer(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && submit()}
                  placeholder="e.g. sec_ops_01"
                  aria-invalid={triedEmpty && !id}
                  aria-describedby="rev-hint"
                  autoComplete="off"
                />
                <p id="rev-hint" className={`field-hint ${triedEmpty && !id ? "error" : ""}`}>
                  {triedEmpty && !id ? "Enter your reviewer ID to sign this decision." : "Saved to the ledger with the time you sign off."}
                </p>
              </div>
              {kind === "reject" && (
                <div className="field">
                  <label className="label" htmlFor="why">
                    Reason <span className="muted" style={{ fontWeight: 400 }}>optional</span>
                  </label>
                  <textarea id="why" className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why this call should not run" />
                </div>
              )}
              {kind === "approve" && (
                <label className="check">
                  <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
                  I checked the arguments above
                </label>
              )}
              {disconnected && (
                <div className="notice rust" role="alert">
                  <TriangleAlert size={16} color="var(--rust)" aria-hidden="true" style={{ flex: "none" }} />
                  The proxy is disconnected. Approvals are paused until it is back.
                </div>
              )}
            </>
          )}
        </div>
        <div className="dialog-foot">
          {resolved ? (
            <>
              <button className="btn btn-subtle btn-sm" type="button" onClick={onViewInLedger}>View in ledger</button>
              <button className="btn btn-primary btn-sm" type="button" onClick={onCancel}>Close</button>
            </>
          ) : (
            <>
              <button className="btn btn-ghost btn-sm" type="button" onClick={onCancel}>Cancel</button>
              {kind === "approve" ? (
                <button className="btn btn-approve btn-sm" type="button" disabled={!canSubmit && (id.length > 0 || triedEmpty)} onClick={submit}>
                  <Check size={14} aria-hidden="true" />
                  {busy ? "Sending…" : "Approve and run"}
                </button>
              ) : (
                <button className="btn btn-danger btn-sm" type="button" disabled={!canSubmit && (id.length > 0 || triedEmpty)} onClick={submit}>
                  {busy ? "Sending…" : "Reject call"}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
