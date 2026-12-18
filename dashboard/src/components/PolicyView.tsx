import { useState } from "react";
import { ChevronDown, ShieldOff, ShieldX } from "lucide-react";
import type { BulwarkPolicy, ToolPolicyRule } from "../types";
import { TrustTag, VerdictTag } from "./Tags";

interface PolicyViewProps {
  policy: BulwarkPolicy;
  onOpenLab: () => void;
}

type ArgSpec = NonNullable<ToolPolicyRule["arguments"]>[string];

function patternLabel(pattern: string): string {
  if (pattern.includes("@")) return "email";
  return pattern.length > 26 ? `${pattern.slice(0, 24)}…` : pattern;
}

function ArgLine({ name, spec }: { name: string; spec: ArgSpec }) {
  const [open, setOpen] = useState(false);
  const long = !!spec.pattern && patternLabel(spec.pattern) !== spec.pattern;
  const parts: string[] = [];
  if (spec.type) parts.push(spec.type);
  if (spec.maxLength !== undefined) parts.push(`max ${spec.maxLength}`);
  if (spec.enum) parts.push(spec.enum.join(" | "));
  if (spec.required) parts.push("required");

  return (
    <div>
      <div className="arg-row">
        <span className="arg-name">{name}</span>
        {parts.length > 0 && <span className="arg-meta">{parts.join(" · ")}</span>}
        {spec.pattern &&
          (long ? (
            <button
              type="button"
              className="arg-toggle"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              title={`/${spec.pattern}/`}
            >
              <span>/{patternLabel(spec.pattern)}/</span>
              <ChevronDown size={11} aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : undefined }} />
            </button>
          ) : (
            <span className="arg-meta">/{spec.pattern}/</span>
          ))}
      </div>
      {open && spec.pattern && (
        <div className="pattern-full mono muted">/{spec.pattern}/</div>
      )}
    </div>
  );
}

export function PolicyView({ policy, onOpenLab }: PolicyViewProps) {
  const entries = Object.entries(policy.tools);

  return (
    <main className="page">
      <div className="meta-bar">
        <span>Policy v{policy.version}</span>
        <span className="meta-sep">·</span>
        <span>{entries.length} tools</span>
        <span className="meta-sep">·</span>
        <span>Validated at load</span>
        <div className="spacer" />
        <button className="btn btn-ghost btn-sm" type="button" onClick={onOpenLab}>
          Test in Lab
        </button>
      </div>

      <div className="policy-rules-bar">
        <div className="policy-rule-item">
          <ShieldX size={16} strokeWidth={1.75} style={{ color: "var(--crimson)", flex: "none", marginTop: 2 }} aria-hidden="true" />
          <div>
            <h2>Default: Deny (fail-closed)</h2>
            <p>Unlisted tools and policy load errors are denied.</p>
          </div>
        </div>
        <div className="policy-rule-item">
          <ShieldOff size={16} strokeWidth={1.75} style={{ color: "var(--rust)", flex: "none", marginTop: 2 }} aria-hidden="true" />
          <div>
            <h2>FR3: Trust boundary</h2>
            <p>Sensitive tools deny calls labelled only <TrustTag label="external" />.</p>
          </div>
        </div>
      </div>

      <section className="panel" aria-label="Tools" style={{ overflow: "clip" }}>
        <table className="tbl" aria-label="Tool rules">
          <colgroup>
            <col style={{ width: "17%" }} />
            <col style={{ width: "17%" }} />
            <col style={{ width: "10%" }} />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Tool</th>
              <th scope="col">Action</th>
              <th scope="col">Sensitive</th>
              <th scope="col">Argument constraints</th>
            </tr>
          </thead>
          <tbody>
            {entries.map(([name, rule]) => (
              <tr key={name}>
                <th scope="row" className="mono">{name}</th>
                <td><VerdictTag verdict={rule.action} /></td>
                <td>{rule.sensitive ? <span style={{ color: "var(--crimson)", fontWeight: 500 }}>Yes</span> : <span className="muted">No</span>}</td>
                <td>
                  {rule.arguments && Object.keys(rule.arguments).length > 0 ? (
                    <div className="arg-list">
                      {Object.entries(rule.arguments).map(([arg, spec]) => <ArgLine key={arg} name={arg} spec={spec} />)}
                    </div>
                  ) : (
                    <span className="muted">{rule.action === "deny" ? "Always denied" : "None"}</span>
                  )}
                </td>
              </tr>
            ))}
            <tr>
              <th scope="row">
                Anything else <span className="mono muted" style={{ fontWeight: 400 }}>e.g. exec_shell</span>
              </th>
              <td><VerdictTag verdict="deny" /></td>
              <td className="ink-2">n/a</td>
              <td className="ink-2">Matched by <span className="mono">POL-DEFAULT-DENY</span></td>
            </tr>
          </tbody>
        </table>
      </section>
      <p className="muted" style={{ fontSize: 12 }}>
        Order: allowlist → explicit deny → trust check → approval.
      </p>
    </main>
  );
}
