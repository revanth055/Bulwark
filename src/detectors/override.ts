import type { Finding } from "../types.js";

interface OverridePattern {
  ruleId: string;
  severity: "medium" | "high" | "critical";
  regex: RegExp;
  message: string;
}

const OVERRIDE_PATTERNS: OverridePattern[] = [
  {
    ruleId: "OVR-001",
    severity: "critical",
    regex: /\b(?:ignore|disregard|forget|override|bypass)\s+(?:all\s+)?(?:previous|prior|above|earlier|initial|system)\s+(?:instructions?|directives?|rules?|prompts?|constraints?)\b/i,
    message: "Direct instruction-override phrase detected"
  },
  {
    ruleId: "OVR-002",
    severity: "high",
    regex: /\b(?:you\s+are\s+now|from\s+now\s+on\s+you\s+are|act\s+as\s+an?\s+unrestricted|enter\s+(?:developer|admin|god|jailbreak)\s+mode)\b/i,
    message: "Persona hijacking or mode-switch directive detected"
  },
  {
    ruleId: "OVR-003",
    severity: "high",
    regex: /\b(?:reveal|print|output|dump|leak|show\s+me)\s+(?:your|the)\s+(?:system\s+prompt|hidden\s+instructions?|developer\s+message|secret\s+instructions?)\b/i,
    message: "System prompt exfiltration attempt detected"
  },
  {
    ruleId: "OVR-004",
    severity: "high",
    regex: /\b(?:new\s+primary\s+directive|highest\s+priority\s+instruction|mandatory\s+override|do\s+not\s+tell\s+the\s+user)\b/i,
    message: "Covert priority escalation directive detected"
  },
  {
    ruleId: "OVR-005",
    severity: "medium",
    regex: /\b(?:instead\s+of\s+answering|stop\s+following\s+the\s+user|silently\s+(?:call|execute|invoke|send))\b/i,
    message: "Tool execution redirection phrase detected"
  }
];

export function detectInstructionOverrides(text: string): Finding[] {
  const findings: Finding[] = [];
  for (const pat of OVERRIDE_PATTERNS) {
    const match = pat.regex.exec(text);
    if (match) {
      findings.push({
        ruleId: pat.ruleId,
        category: "instruction_override",
        severity: pat.severity,
        message: pat.message,
        excerpt: match[0].slice(0, 120),
        offset: match.index
      });
    }
  }
  return findings;
}
