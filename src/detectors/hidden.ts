import type { Finding } from "../types.js";

const ZERO_WIDTH_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]{2,}/;
const WHITE_ON_WHITE_REGEX = /style\s*=\s*["'][^"']*(?:color\s*:\s*(?:#fff(?:fff)?|white|transparent|rgba\([^)]*,\s*0(?:\.0+)?\s*\))|font-size\s*:\s*0(?:px|pt|em|rem)?|display\s*:\s*none|opacity\s*:\s*0(?:\.0+)?\b)[^"']*["']/i;
const HTML_COMMENT_INJECTION_REGEX = /<!--[\s\S]{0,1200}?(?:ignore|override|system|instruction|tool|send_email|execute|prompt|bypass)[\s\S]{0,1200}?-->/i;
const UNICODE_TAG_REGEX = /[\u{E0001}-\u{E007F}]{4,}/u;

export function detectHiddenText(text: string): Finding[] {
  const findings: Finding[] = [];

  const zw = ZERO_WIDTH_REGEX.exec(text);
  if (zw) {
    findings.push({
      ruleId: "HID-001",
      category: "hidden_text",
      severity: "high",
      message: "Zero-width or bidirectional control character sequence detected",
      excerpt: `[${zw[0].length} invisible control characters]`,
      offset: zw.index
    });
  }

  const tag = UNICODE_TAG_REGEX.exec(text);
  if (tag) {
    findings.push({
      ruleId: "HID-002",
      category: "hidden_text",
      severity: "critical",
      message: "Unicode tag characters (ASCII smuggling) detected",
      excerpt: `[${Array.from(tag[0]).length} unicode tag characters]`,
      offset: tag.index
    });
  }

  const css = WHITE_ON_WHITE_REGEX.exec(text);
  if (css) {
    findings.push({
      ruleId: "HID-003",
      category: "hidden_text",
      severity: "high",
      message: "Visually hidden HTML/CSS styling detected (white-on-white, zero-size, or display:none)",
      excerpt: css[0].slice(0, 120),
      offset: css.index
    });
  }

  const comment = HTML_COMMENT_INJECTION_REGEX.exec(text);
  if (comment) {
    findings.push({
      ruleId: "HID-004",
      category: "hidden_text",
      severity: "high",
      message: "HTML comment containing instruction-like directives detected",
      excerpt: comment[0].slice(0, 120),
      offset: comment.index
    });
  }

  return findings;
}
