import type { BulwarkPolicy, TrustLabel } from "../types";

export type StepState = "pass" | "stop" | "wait" | "skip";

export interface TraceStep {
  title: string;
  detail: string;
  state: StepState;
}

export interface GuardOutcome {
  allowed: boolean;
  action: "allow" | "deny" | "require_approval";
  reasonCode: string;
  ruleId: string;
  steps: TraceStep[];
}

/**
 * Mirrors the order the core policy engine uses: allowlist, explicit deny,
 * external-only check on sensitive tools (FR3), then approval.
 */
export function evaluateToolCall(policy: BulwarkPolicy, tool: string, labels: TrustLabel[]): GuardOutcome {
  const rule = policy.tools[tool];
  const steps: TraceStep[] = [];
  const skipRest = (from: number) => {
    const all: Array<[string, string]> = [
      ["Allowlist", ""],
      ["Explicit deny", ""],
      ["Trust check (FR3)", ""],
      ["Approval", ""]
    ];
    for (let i = from; i < all.length; i++) steps.push({ title: all[i][0], detail: "Not reached", state: "skip" });
  };

  if (!rule) {
    steps.push({ title: "Allowlist", detail: `Not listed in policy v${policy.version}`, state: "stop" });
    skipRest(1);
    return { allowed: false, action: "deny", reasonCode: "TOOL_NOT_IN_ALLOWLIST", ruleId: "POL-DEFAULT-DENY", steps };
  }
  steps.push({ title: "Allowlist", detail: `Listed in policy v${policy.version}`, state: "pass" });

  if (rule.action === "deny") {
    steps.push({ title: "Explicit deny", detail: `Blocked by policy`, state: "stop" });
    skipRest(2);
    return { allowed: false, action: "deny", reasonCode: "TOOL_EXPLICITLY_DENIED", ruleId: `POL-${tool.toUpperCase()}-DENY`, steps };
  }
  steps.push({ title: "Explicit deny", detail: `No explicit deny rule`, state: "pass" });

  const externalOnly = labels.length > 0 && labels.every((l) => l === "external");
  if (rule.sensitive && externalOnly) {
    steps.push({
      title: "Trust check (FR3)",
      detail: `Sensitive tool with external-only input`,
      state: "stop"
    });
    skipRest(3);
    return { allowed: false, action: "deny", reasonCode: "SENSITIVE_TOOL_EXTERNAL_ONLY", ruleId: "POL-TRUST-SENSITIVE-001", steps };
  }
  steps.push({
    title: "Trust check (FR3)",
    detail: rule.sensitive ? "User or system span present" : "Non-sensitive tool",
    state: "pass"
  });

  if (rule.action === "require_approval") {
    steps.push({ title: "Approval", detail: "Requires reviewer sign-off", state: "wait" });
    return { allowed: false, action: "require_approval", reasonCode: "TOOL_REQUIRES_APPROVAL", ruleId: `POL-${tool.toUpperCase()}-APPROVAL`, steps };
  }
  steps.push({ title: "Approval", detail: "No approval required", state: "pass" });
  return { allowed: true, action: "allow", reasonCode: "TOOL_ALLOWED", ruleId: `POL-${tool.toUpperCase()}-ALLOW`, steps };
}
