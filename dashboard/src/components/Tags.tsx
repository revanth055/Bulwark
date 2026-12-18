import type { TrustLabel } from "../types";
import { TRUST_TONE, VERDICT_TONE } from "../utils/format";

const VERDICT_LABEL: Record<string, string> = {
  require_approval: "review",
  block: "block",
  deny: "deny",
  allow: "allow",
  flag: "flag",
  approved: "approved",
  rejected: "rejected"
};

export function VerdictTag({ verdict }: { verdict: string }) {
  return (
    <span className={`tag ${VERDICT_TONE[verdict] ?? ""}`} title={verdict}>
      <span className="dot" aria-hidden="true" />
      {VERDICT_LABEL[verdict] ?? verdict}
    </span>
  );
}

export function TrustTag({ label, compact }: { label: TrustLabel; compact?: boolean }) {
  return <span className={`tag ${compact ? "tag-sm " : ""}${TRUST_TONE[label]}`}>{label}</span>;
}

export function TrustTags({ labels }: { labels: TrustLabel[] }) {
  return (
    <div className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
      {labels.map((l) => (
        <TrustTag key={l} label={l} compact />
      ))}
    </div>
  );
}

const PRIORITY_TEXT = { 3: "needs review", 2: "stopped", 1: "passed" } as const;

export function Meter({ level, decorative }: { level: 1 | 2 | 3; decorative?: boolean }) {
  return (
    <span
      className={`meter m${level}`}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : `Priority: ${PRIORITY_TEXT[level]}`}
    >
      <i />
      <i />
      <i />
    </span>
  );
}

export function SeverityTag({ severity }: { severity: string }) {
  const cls = severity === "critical" ? "t-crimson-solid" : severity === "high" ? "t-crimson" : "t-ochre";
  return <span className={`tag ${cls}`}>{severity}</span>;
}

/** A rampart seen side on: three merlons on a wall. */
export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      <rect width="16" height="16" rx="4.5" fill="var(--ink)" />
      <path d="M3 5h2v3h2V5h2v3h2V5h2v7H3z" fill="var(--sun)" />
    </svg>
  );
}

/** Pretty-prints redacted JSON arguments with light syntax colouring. Falls back to plain text. */
export function JsonBlock({ text }: { text: string }) {
  let parsed: Record<string, unknown> | null = null;
  try {
    const v = JSON.parse(text);
    if (v && typeof v === "object" && !Array.isArray(v)) parsed = v as Record<string, unknown>;
  } catch {
    parsed = null;
  }
  if (!parsed) {
    return <pre className="code">{text}</pre>;
  }
  const entries = Object.entries(parsed);
  return (
    <pre className="code">
      {"{\n"}
      {entries.map(([k, v], i) => {
        const str = typeof v === "string" ? v : JSON.stringify(v);
        const redacted = typeof v === "string" && /\[redacted/i.test(v);
        return (
          <span key={k}>
            {"  "}
            <span className="k">"{k}"</span>
            {": "}
            <span className={redacted ? "r" : "s"}>{typeof v === "string" ? `"${str}"` : str}</span>
            {i < entries.length - 1 ? ",\n" : "\n"}
          </span>
        );
      })}
      {"}"}
    </pre>
  );
}
