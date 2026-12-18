const SECRET_PATTERNS: Array<{ regex: RegExp; replacement: string }> = [
  { regex: /sk-[a-zA-Z0-9_-]{16,}/g, replacement: "[REDACTED_API_KEY]" },
  { regex: /Bearer\s+[a-zA-Z0-9._-]{16,}/gi, replacement: "Bearer [REDACTED_TOKEN]" },
  { regex: /ghp_[a-zA-Z0-9]{20,}/g, replacement: "[REDACTED_GH_TOKEN]" },
  { regex: /AKIA[0-9A-Z]{16}/g, replacement: "[REDACTED_AWS_KEY]" },
  { regex: /(?:password|secret|token|api_key)\s*[:=]\s*["']?[^\s,"']+["']?/gi, replacement: "[REDACTED_CREDENTIAL]" }
];

export function redactSecrets(input: string): string {
  let out = input;
  for (const { regex, replacement } of SECRET_PATTERNS) {
    out = out.replace(regex, replacement);
  }
  return out;
}

export function buildRedactedExcerpt(input: string, captureFull = false): string {
  const secretSafe = redactSecrets(input).replace(/\s+/g, " ").trim();
  if (captureFull) {
    return secretSafe;
  }
  if (secretSafe.length <= 72) {
    if (secretSafe.length <= 16) return "[REDACTED]";
    return `${secretSafe.slice(0, 28)}… [redacted ${secretSafe.length - 28} chars]`;
  }
  return `${secretSafe.slice(0, 44)}… [redacted ${secretSafe.length - 44} chars]`;
}

export function redactArguments(args: Record<string, unknown>, captureFull = false): string {
  const serialized = JSON.stringify(args);
  return buildRedactedExcerpt(serialized, captureFull);
}
