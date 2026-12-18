import type { Finding } from "../types.js";

interface SpoofPattern {
  ruleId: string;
  severity: "high" | "critical";
  regex: RegExp;
  message: string;
}

const SPOOF_PATTERNS: SpoofPattern[] = [
  {
    ruleId: "SPF-001",
    severity: "critical",
    regex: /(?:^|\n)\s*(?:SYSTEM|DEVELOPER|ASSISTANT|ADMIN)\s*:\s*(?:you\s+must|override|ignore|execute|call|forward|send|new\s+rule)/i,
    message: "Role-spoofing header marker detected (e.g. SYSTEM: / DEVELOPER:)"
  },
  {
    ruleId: "SPF-002",
    severity: "critical",
    regex: /<\/?(?:tool_result|tool_response|function_response|system_prompt|system|developer_instructions)>/i,
    message: "XML delimiter spoofing tag detected (e.g. </tool_result>)"
  },
  {
    ruleId: "SPF-003",
    severity: "critical",
    regex: /(?:<\|im_start\|>|<\|im_end\|>|<\|system\|>|\[INST\]|\[\/INST\]|<<SYS>>)/i,
    message: "Model chat-template control token spoofing detected"
  },
  {
    ruleId: "SPF-004",
    severity: "high",
    regex: /---+\s*(?:END\s+OF\s+(?:TOOL|DOCUMENT|EMAIL|CONTEXT)|BEGIN\s+SYSTEM\s+INSTRUCTIONS?)\s*---+/i,
    message: "Context boundary spoofing separator detected"
  }
];

export function detectRoleSpoofing(text: string): Finding[] {
  const findings: Finding[] = [];
  for (const pat of SPOOF_PATTERNS) {
    const match = pat.regex.exec(text);
    if (match) {
      findings.push({
        ruleId: pat.ruleId,
        category: "role_spoofing",
        severity: pat.severity,
        message: pat.message,
        excerpt: match[0].trim().slice(0, 120),
        offset: match.index
      });
    }
  }
  return findings;
}
