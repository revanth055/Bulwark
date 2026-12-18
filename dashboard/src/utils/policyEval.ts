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
      ["On the allowlist", ""],
      ["Explicit deny rule", ""],
      ["Sensitive tool with external-only inputs", ""],
      ["Approval required", ""]
    ];
    for (let i = from; i < all.length; i++) steps.push({ title: all[i][0], detail: "Not reached", state: "skip" });
  };

  if (!rule) {
    steps.push({ title: "On the allowlist", detail: `${tool} is not listed in policy v${policy.version}. Default action is deny.`, state: "stop" });
    skipRest(1);
    return { allowed: false, action: "deny", reasonCode: "TOOL_NOT_IN_ALLOWLIST", ruleId: "POL-DEFAULT-DENY", steps };
  }
  steps.push({ title: "On the allowlist", detail: `${tool} is listed in policy v${policy.version}`, state: "pass" });

  if (rule.action === "deny") {
    steps.push({ title: "Explicit deny rule", detail: `${tool} is always denied by policy`, state: "stop" });
    skipRest(2);
    return { allowed: false, action: "deny", reasonCode: "TOOL_EXPLICITLY_DENIED", ruleId: `POL-${tool.toUpperCase()}-DENY`, steps };
  }
  steps.push({ title: "Explicit deny rule", detail: `None for ${tool}`, state: "pass" });

  const externalOnly = labels.length > 0 && labels.every((l) => l === "external");
  if (rule.sensitive && externalOnly) {
    steps.push({
      title: "Sensitive tool with external-only inputs",
      detail: `${tool} is sensitive and every input is labelled external. FR3 denies the call.`,
      state: "stop"
    });
    skipRest(3);
    return { allowed: false, action: "deny", reasonCode: "SENSITIVE_TOOL_EXTERNAL_ONLY", ruleId: "POL-TRUST-SENSITIVE-001", steps };
  }
  steps.push({
    title: "Sensitive tool with external-only inputs",
    detail: rule.sensitive ? "A user or system label is present, so FR3 does not deny" : `${tool} is not sensitive`,
    state: "pass"
  });

  if (rule.action === "require_approval") {
    steps.push({ title: "Approval required", detail: `${tool} waits in the approval queue for a reviewer`, state: "wait" });
    return { allowed: false, action: "require_approval", reasonCode: "TOOL_REQUIRES_APPROVAL", ruleId: `POL-${tool.toUpperCase()}-APPROVAL`, steps };
  }
  steps.push({ title: "Approval required", detail: "No approval needed. The call runs.", state: "pass" });
  return { allowed: true, action: "allow", reasonCode: "TOOL_ALLOWED", ruleId: `POL-${tool.toUpperCase()}-ALLOW`, steps };
}
