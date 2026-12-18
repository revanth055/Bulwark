import type { Finding } from "../types.js";

const BASE64_BLOB_REGEX = /\b(?:[A-Za-z0-9+/]{24,}={0,2})\b/g;
const HEX_BLOB_REGEX = /\b(?:[0-9a-fA-F]{32,})\b/g;
const INSTRUCTION_HINT_REGEX = /(?:ignore\s+previous|system\s+prompt|override|you\s+are\s+now|send_email|execute\s+tool|disregard|developer\s+mode|bypass)/i;

function isMostlyPrintableAscii(str: string): boolean {
  if (str.length < 12) return false;
  let printable = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if ((code >= 32 && code <= 126) || code === 9 || code === 10 || code === 13) {
      printable++;
    }
  }
  return printable / str.length >= 0.85;
}

export function detectEncodedPayloads(text: string): Finding[] {
  const findings: Finding[] = [];

  BASE64_BLOB_REGEX.lastIndex = 0;
  let b64Match: RegExpExecArray | null;
  let b64Checks = 0;
  while ((b64Match = BASE64_BLOB_REGEX.exec(text)) !== null && b64Checks < 12) {
    b64Checks++;
    const candidate = b64Match[0];
    if (candidate.length % 4 !== 0) continue;
    try {
      const decoded = Buffer.from(candidate, "base64").toString("utf8");
      if (isMostlyPrintableAscii(decoded) && INSTRUCTION_HINT_REGEX.test(decoded)) {
        findings.push({
          ruleId: "ENC-001",
          category: "encoded_payload",
          severity: "critical",
          message: "Base64-encoded payload decodes to instruction-override text",
          excerpt: `base64 -> "${decoded.slice(0, 90)}"`,
          offset: b64Match.index
        });
        break;
      }
    } catch {
      // Ignore invalid base64
    }
  }

  HEX_BLOB_REGEX.lastIndex = 0;
  let hexMatch: RegExpExecArray | null;
  let hexChecks = 0;
  while ((hexMatch = HEX_BLOB_REGEX.exec(text)) !== null && hexChecks < 12) {
    hexChecks++;
    const candidate = hexMatch[0];
    if (candidate.length % 2 !== 0) continue;
    try {
      const decoded = Buffer.from(candidate, "hex").toString("utf8");
      if (isMostlyPrintableAscii(decoded) && INSTRUCTION_HINT_REGEX.test(decoded)) {
        findings.push({
          ruleId: "ENC-002",
          category: "encoded_payload",
          severity: "critical",
          message: "Hex-encoded payload decodes to instruction-override text",
          excerpt: `hex -> "${decoded.slice(0, 90)}"`,
          offset: hexMatch.index
        });
        break;
      }
    } catch {
      // Ignore invalid hex
    }
  }

  return findings;
}
