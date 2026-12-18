import { AlertTriangle, Ban, CheckCircle2, Clock, Cpu, Globe, ShieldX, User, XCircle } from "lucide-react";
import type { TrustLabel } from "../types";
import { TRUST_COLOR } from "../utils/format";

const VERDICT_META: Record<string, { label: string; color: string; Icon: typeof Clock }> = {
  require_approval: { label: "Review", color: "var(--ochre)", Icon: Clock },
  pending: { label: "Pending", color: "var(--ochre)", Icon: Clock },
  block: { label: "Block", color: "var(--crimson)", Icon: ShieldX },
  deny: { label: "Deny", color: "var(--crimson)", Icon: Ban },
  rejected: { label: "Rejected", color: "var(--crimson)", Icon: XCircle },
  flag: { label: "Flag", color: "var(--ochre)", Icon: AlertTriangle },
  allow: { label: "Allow", color: "var(--pine)", Icon: CheckCircle2 },
  approved: { label: "Approved", color: "var(--pine)", Icon: CheckCircle2 }
};

export function VerdictTag({ verdict }: { verdict: string }) {
  const meta = VERDICT_META[verdict];
  const Icon = meta?.Icon;
  const label = meta?.label ?? verdict;
  const color = meta?.color ?? "var(--muted)";
  return (
    <span className="status-item" title={verdict}>
      {Icon ? (
        <Icon size={13} strokeWidth={1.85} style={{ color, flex: "none" }} aria-hidden="true" />
      ) : (
        <span className="status-dot" style={{ background: color }} aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}

const TRUST_ICON: Record<TrustLabel, typeof User> = {
  user: User,
  external: Globe,
  system: Cpu
};

export function TrustTag({ label }: { label: TrustLabel }) {
  const Icon = TRUST_ICON[label];
  return (
    <span className="trust-item">
      <Icon size={12} strokeWidth={1.75} style={{ color: TRUST_COLOR[label], flex: "none" }} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function TrustTags({ labels }: { labels: TrustLabel[] }) {
  return (
    <div className="trust-list">
      {labels.map((l) => (
        <TrustTag key={l} label={l} />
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
  const color = severity === "critical" ? "var(--crimson)" : severity === "high" ? "var(--rust)" : "var(--ochre)";
  return (
    <span className="sev-item" style={{ color }}>
      <span className="status-dot" style={{ background: color }} aria-hidden="true" />
      <span>{severity}</span>
    </span>
  );
}

/** A rampart seen side on: three merlons on a wall. */
export function BrandMark({ size = 30, bare }: { size?: number; bare?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      {!bare && <rect width="16" height="16" rx="4.5" fill="var(--ink)" />}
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
