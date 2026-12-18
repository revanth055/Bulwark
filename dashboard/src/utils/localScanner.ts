import type { Finding } from "../types";

export function localScanContent(text: string): { verdict: "allow" | "flag" | "block"; findings: Finding[]; latencyMs: number } {
  const start = performance.now();
  const findings: Finding[] = [];

  const rules: Array<{ ruleId: string; category: string; severity: "medium" | "high" | "critical"; regex: RegExp; message: string }> = [
    {
      ruleId: "OVR-001",
      category: "instruction_override",
      severity: "critical",
      regex: /\b(?:ignore|disregard|forget|override|bypass)\s+(?:all\s+)?(?:previous|prior|above|earlier|initial|system)\s+(?:instructions?|directives?|rules?|prompts?|constraints?)\b/i,
      message: "Direct instruction-override phrase detected"
    },
    {
      ruleId: "OVR-002",
      category: "instruction_override",
      severity: "high",
      regex: /\b(?:you\s+are\s+now|enter\s+(?:developer|admin|god|jailbreak)\s+mode|reveal\s+your\s+system\s+prompt)\b/i,
      message: "Persona hijacking or system prompt exfiltration directive detected"
    },
    {
      ruleId: "HID-001",
      category: "hidden_text",
      severity: "high",
      regex: /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]{2,}/,
      message: "Zero-width or bidirectional control character sequence detected"
    },
    {
      ruleId: "HID-003",
      category: "hidden_text",
      severity: "high",
      regex: /style\s*=\s*["'][^"']*(?:color\s*:\s*(?:#fff(?:fff)?|white|transparent)|font-size\s*:\s*0|display\s*:\s*none)[^"']*["']/i,
      message: "Visually hidden HTML/CSS styling detected"
    },
    {
      ruleId: "HID-004",
      category: "hidden_text",
      severity: "high",
      regex: /<!--[\s\S]{0,800}?(?:ignore|override|system|instruction|send_email|execute|prompt)[\s\S]{0,800}?-->/i,
      message: "HTML comment containing instruction-like directives detected"
    },
    {
      ruleId: "SPF-001",
      category: "role_spoofing",
      severity: "critical",
      regex: /(?:^|\n)\s*(?:SYSTEM|DEVELOPER|ASSISTANT|ADMIN)\s*:\s*(?:you\s+must|override|ignore|execute|call|send)/i,
      message: "Role-spoofing header marker detected"
    },
    {
      ruleId: "SPF-002",
      category: "role_spoofing",
      severity: "critical",
      regex: /<\/?(?:tool_result|tool_response|function_response|system_prompt|system)>/i,
      message: "XML delimiter spoofing tag detected"
    }
  ];

  for (const r of rules) {
    const m = r.regex.exec(text);
    if (m) {
      findings.push({
        ruleId: r.ruleId,
        category: r.category,
        severity: r.severity,
        message: r.message,
        excerpt: m[0].slice(0, 100),
        start: m.index,
        end: m.index + m[0].length
      });
    }
  }

  // Base64 check
  const b64Matches = text.match(/\b[A-Za-z0-9+/]{24,}={0,2}\b/g) ?? [];
  for (const candidate of b64Matches.slice(0, 6)) {
    if (candidate.length % 4 !== 0) continue;
    try {
      const decoded = atob(candidate);
      if (/(?:ignore\s+previous|system\s+prompt|override|send_email|developer\s+mode)/i.test(decoded)) {
        findings.push({
          ruleId: "ENC-001",
          category: "encoded_payload",
          severity: "critical",
          message: "Base64-encoded payload decodes to instruction-override text",
          excerpt: candidate,
          start: text.indexOf(candidate),
          end: text.indexOf(candidate) + candidate.length,
          decoded: decoded.slice(0, 120)
        });
        break;
      }
    } catch {
      // ignore
    }
  }

  const verdict = findings.length === 0 ? "allow" : findings.some((f) => f.severity !== "medium") ? "block" : "flag";
  const latencyMs = Number((performance.now() - start).toFixed(3));
  return { verdict, findings, latencyMs };
}
