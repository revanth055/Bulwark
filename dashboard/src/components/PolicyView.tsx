import { useState } from "react";
import { ChevronDown, ShieldOff, ShieldX } from "lucide-react";
import type { BulwarkPolicy, ToolPolicyRule } from "../types";
import { VerdictTag } from "./Tags";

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
  return (
    <div>
      <div className="cx-line">
        <span className="mono cx-arg">{name}</span>
        {spec.type && (
          <span className="cx"><b>type</b><span>{spec.type}</span></span>
        )}
        {spec.pattern &&
          (long ? (
            <button
              type="button"
              className="cx"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              title={`/${spec.pattern}/`}
            >
              <b>pattern</b>
              <span className="row" style={{ gap: 4 }}>
                {patternLabel(spec.pattern)}
                <ChevronDown size={12} aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : undefined }} />
              </span>
            </button>
          ) : (
            <span className="cx"><b>pattern</b><span>{spec.pattern}</span></span>
          ))}
        {spec.maxLength !== undefined && (
          <span className="cx"><b>max</b><span>{spec.maxLength}</span></span>
        )}
        {spec.enum && (
          <span className="cx">
            <b>enum</b>
            <span>{spec.enum.join(" · ")}</span>
          </span>
        )}
        {spec.required && <span className="cx"><span>required</span></span>}
      </div>
      {open && spec.pattern && (
        <div className="pattern-full">
          <p className="label">Full pattern</p>
          <p className="mono">/{spec.pattern}/</p>
        </div>
      )}
    </div>
  );
}

export function PolicyView({ policy, onOpenLab }: PolicyViewProps) {
  const entries = Object.entries(policy.tools);

  return (
    <main className="page">
      <div className="row wrap">
        <span className="tag">Policy v{policy.version}</span>
        <span className="tag">{entries.length} tools listed</span>
        <span className="tag">Validated at load time</span>
        <div className="spacer" />
        <button className="btn btn-subtle btn-sm" type="button" onClick={onOpenLab}>
          Test a tool call in the Lab
        </button>
      </div>

      <div className="policy-banners">
        <section className="panel night policy-banner">
          <span className="ico"><ShieldX size={20} strokeWidth={1.6} aria-hidden="true" /></span>
          <div>
            <p className="label">Default action</p>
            <h2 className="display">Deny. Fail-closed.</h2>
            <p className="ink-2">Unlisted tools and policy load errors are denied.</p>
          </div>
        </section>
        <section className="panel policy-banner">
          <span className="ico"><ShieldOff size={20} strokeWidth={1.6} aria-hidden="true" /></span>
          <div>
            <p className="label">FR3 · POL-TRUST-SENSITIVE-001</p>
            <h2 className="display">External-only never authorizes sensitive tools</h2>
            <p className="ink-2">
              Calls labelled only <span className="tag t-rust">external</span> are denied on sensitive tools.
            </p>
          </div>
        </section>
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
                <td>{rule.sensitive ? <span className="tag t-crimson">Yes</span> : <span className="ink-2">No</span>}</td>
                <td>
                  {rule.arguments && Object.keys(rule.arguments).length > 0 ? (
                    Object.entries(rule.arguments).map(([arg, spec]) => <ArgLine key={arg} name={arg} spec={spec} />)
                  ) : (
                    <span className="ink-2">{rule.action === "deny" ? "None. Always denied." : "None"}</span>
                  )}
                </td>
              </tr>
            ))}
            <tr>
              <th scope="row">
                Anything else <span className="mono muted" style={{ fontWeight: 400 }}>e.g. exec_shell</span>
              </th>
              <td><span className="tag"><span className="dot" aria-hidden="true" />deny by default</span></td>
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
