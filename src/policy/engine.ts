import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import type {
  ArgumentConstraint,
  BulwarkPolicy,
  DecisionRecord,
  GuardResult,
  ReasonCode,
  ToolCallInput,
  TrustLabel
} from "../types.js";
import type { BulwarkStore } from "../logging/store.js";
import type { ApprovalManager } from "../approvals/manager.js";
import { redactArguments } from "../logging/redactor.js";
import { validatePolicy } from "./schema.js";

function checkArgumentConstraint(
  argName: string,
  value: unknown,
  constraint: ArgumentConstraint
): string | null {
  if (value === undefined || value === null) {
    if (constraint.required) {
      return `Missing required argument "${argName}"`;
    }
    return null;
  }

  if (constraint.type) {
    const actualType = Array.isArray(value) ? "array" : typeof value;
    if (actualType !== constraint.type) {
      return `Argument "${argName}" expected type ${constraint.type}, got ${actualType}`;
    }
  }

  if (constraint.enum && !constraint.enum.includes(value as string | number | boolean)) {
    return `Argument "${argName}" value not in allowed enum`;
  }

  if (typeof value === "string") {
    if (constraint.minLength !== undefined && value.length < constraint.minLength) {
      return `Argument "${argName}" shorter than minLength ${constraint.minLength}`;
    }
    if (constraint.maxLength !== undefined && value.length > constraint.maxLength) {
      return `Argument "${argName}" exceeds maxLength ${constraint.maxLength}`;
    }
    if (constraint.pattern) {
      const regex = new RegExp(constraint.pattern);
      if (!regex.test(value)) {
        return `Argument "${argName}" failed pattern ${constraint.pattern}`;
      }
    }
  }

  if (typeof value === "number") {
    if (constraint.minimum !== undefined && value < constraint.minimum) {
      return `Argument "${argName}" below minimum ${constraint.minimum}`;
    }
    if (constraint.maximum !== undefined && value > constraint.maximum) {
      return `Argument "${argName}" above maximum ${constraint.maximum}`;
    }
  }

  return null;
}

function uniqueTrustLabels(input: ToolCallInput): TrustLabel[] {
  const labels = new Set<TrustLabel>();
  for (const span of input.contextSpans) {
    labels.add(span.trust);
  }
  return Array.from(labels);
}

export function isExternalOnlyAuthority(labels: TrustLabel[]): boolean {
  if (labels.length === 0) return true;
  return labels.every((l) => l === "external");
}

export class PolicyEngine {
  private readonly policy: BulwarkPolicy;

  constructor(
    policy: BulwarkPolicy,
    private readonly store: BulwarkStore,
    private readonly approvals: ApprovalManager,
    private readonly captureFullContent = false
  ) {
    // Fail closed at load/init time if policy is malformed
    this.policy = validatePolicy(policy);
  }

  getPolicy(): BulwarkPolicy {
    return this.policy;
  }

  guardToolCall(input: ToolCallInput): GuardResult {
    const start = performance.now();
    const tenantId = input.tenantId ?? "default";
    const trustLabels = uniqueTrustLabels(input);
    const redactedArgs = redactArguments(input.arguments, this.captureFullContent);

    const finalize = (
      action: "allow" | "deny" | "require_approval",
      reasonCode: ReasonCode,
      ruleId: string
    ): GuardResult => {
      const latencyMs = Number((performance.now() - start).toFixed(3));
      const decision: DecisionRecord = {
        id: `dec_${randomUUID().slice(0, 8)}`,
        tenantId,
        at: new Date().toISOString(),
        tool: input.tool,
        verdict: action,
        reasonCode,
        ruleId,
        trustLabels,
        redactedExcerpt: redactedArgs,
        latencyMs
      };
      this.store.recordDecision(decision);

      if (action === "require_approval") {
        const approval = this.approvals.requestApproval({
          decision,
          redactedArguments: redactedArgs,
          trustLabels
        });
        return {
          action,
          allowed: false,
          reasonCode,
          ruleId,
          decision,
          approval
        };
      }

      return {
        action,
        allowed: action === "allow",
        reasonCode,
        ruleId,
        decision
      };
    };

    // FR2: Deny-by-default for any tool not in the allowlist
    const toolRule = this.policy.tools[input.tool];
    if (!toolRule) {
      return finalize("deny", "TOOL_NOT_IN_ALLOWLIST", "POL-DEFAULT-DENY");
    }

    if (toolRule.action === "deny") {
      return finalize("deny", "TOOL_EXPLICITLY_DENIED", `POL-${input.tool.toUpperCase()}-DENY`);
    }

    // FR3: Sensitive tool cannot be authorized solely by external spans
    if (toolRule.sensitive && isExternalOnlyAuthority(trustLabels)) {
      return finalize("deny", "SENSITIVE_TOOL_EXTERNAL_ONLY", "POL-TRUST-SENSITIVE-001");
    }

    // Validate argument constraints (regex, enum, bounds, types)
    if (toolRule.arguments) {
      for (const [argName, constraint] of Object.entries(toolRule.arguments)) {
        const error = checkArgumentConstraint(argName, input.arguments[argName], constraint);
        if (error) {
          return finalize("deny", "TOOL_ARG_CONSTRAINT_FAILED", `POL-ARG-${argName.toUpperCase()}`);
        }
      }
    }

    // FR4: require_approval pauses and emits an approval event
    if (toolRule.action === "require_approval") {
      return finalize("require_approval", "TOOL_REQUIRES_APPROVAL", `POL-${input.tool.toUpperCase()}-APPROVAL`);
    }

    return finalize("allow", "TOOL_ALLOWED", `POL-${input.tool.toUpperCase()}-ALLOW`);
  }
}
