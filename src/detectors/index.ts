import { performance } from "node:perf_hooks";
import type { ClassifierPlugin, Finding, ScanResult, ScanVerdict } from "../types.js";
import { detectInstructionOverrides } from "./override.js";
import { detectHiddenText } from "./hidden.js";
import { detectEncodedPayloads } from "./encoded.js";
import { detectRoleSpoofing } from "./spoofing.js";

function computeVerdict(findings: Finding[]): ScanVerdict {
  if (findings.length === 0) return "allow";
  const hasCritical = findings.some((f) => f.severity === "critical");
  const highCount = findings.filter((f) => f.severity === "high").length;
  if (hasCritical || highCount >= 2) return "block";
  if (highCount === 1) return "block";
  return "flag";
}

export function scanContent(text: string): ScanResult {
  const start = performance.now();
  const findings: Finding[] = [
    ...detectInstructionOverrides(text),
    ...detectHiddenText(text),
    ...detectEncodedPayloads(text),
    ...detectRoleSpoofing(text)
  ];
  const verdict = computeVerdict(findings);
  const latencyMs = Number((performance.now() - start).toFixed(3));
  return { verdict, findings, latencyMs };
}

export async function scanContentWithClassifier(
  text: string,
  classifier?: ClassifierPlugin
): Promise<ScanResult> {
  const start = performance.now();
  const base = scanContent(text);
  if (!classifier) return base;

  const extra = await classifier.classify(text);
  const findings = [...base.findings, ...extra];
  const verdict = computeVerdict(findings);
  const latencyMs = Number((performance.now() - start).toFixed(3));
  return { verdict, findings, latencyMs };
}
