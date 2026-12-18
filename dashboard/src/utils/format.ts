import type { DecisionRecord, TrustLabel } from "../types";

export function timeOf(iso: string): string {
  return iso.slice(11, 19);
}

export function dayLabel(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function fullStamp(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return `${date}, ${timeOf(iso)} UTC`;
}

export function nowLine(now: Date): string {
  const date = now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return `${date} · ${now.toISOString().slice(11, 16)} UTC`;
}

export function ago(iso: string, now: Date): string {
  const s = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

export const VERDICT_TONE: Record<string, string> = {
  block: "t-crimson",
  deny: "t-crimson",
  rejected: "t-crimson",
  require_approval: "t-ochre",
  flag: "t-ochre",
  pending: "t-ochre",
  allow: "t-pine",
  approved: "t-pine"
};

export const TRUST_TONE: Record<TrustLabel, string> = {
  user: "t-cobalt",
  external: "t-rust",
  system: "t-slate"
};

export const TRUST_COLOR: Record<TrustLabel, string> = {
  user: "var(--cobalt)",
  external: "var(--rust)",
  system: "var(--slate)"
};

/** Priority shown by the meter: 3 needs a human, 2 was stopped, 1 passed. */
export function priorityOf(d: DecisionRecord, pendingDecisionIds: Set<string>): 1 | 2 | 3 {
  if (pendingDecisionIds.has(d.id)) return 3;
  if (d.verdict === "block" || d.verdict === "deny" || d.verdict === "flag") return 2;
  return 1;
}

/** Splits a "text… [redacted N chars]" excerpt into its visible part and the redaction note. */
export function splitRedaction(excerpt: string): { visible: string; note: string | null } {
  const m = excerpt.match(/^(.*?)(\s*\[redacted[^\]]*\])\s*$/s);
  if (!m) return { visible: excerpt, note: null };
  return { visible: m[1], note: m[2].trim() };
}

export type FamilyKey = "ovr" | "hid" | "enc" | "spf";

export function familyOf(ruleIdOrCategory: string): FamilyKey | null {
  const v = ruleIdOrCategory.toLowerCase();
  if (v.startsWith("ovr") || v.includes("override")) return "ovr";
  if (v.startsWith("hid") || v.includes("hidden")) return "hid";
  if (v.startsWith("enc") || v.includes("encoded")) return "enc";
  if (v.startsWith("spf") || v.includes("spoof")) return "spf";
  return null;
}
