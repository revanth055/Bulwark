export type TrustLabel = "system" | "user" | "external";

export interface ContentSpan {
  text: string;
  trust: TrustLabel;
  source?: string;
}

export type ScanVerdict = "allow" | "flag" | "block";

export type DetectorCategory =
  | "instruction_override"
  | "hidden_text"
  | "encoded_payload"
  | "role_spoofing"
  | "classifier";

export type FindingSeverity = "medium" | "high" | "critical";

export interface Finding {
  ruleId: string;
  category: DetectorCategory;
  severity: FindingSeverity;
  message: string;
  excerpt: string;
  offset?: number;
}

export interface ScanResult {
  verdict: ScanVerdict;
  findings: Finding[];
  latencyMs: number;
}

export type PolicyAction = "allow" | "deny" | "require_approval";

export interface ArgumentConstraint {
  type?: "string" | "number" | "boolean" | "object" | "array";
  required?: boolean;
  pattern?: string;
  enum?: Array<string | number | boolean>;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
}

export interface ToolPolicyRule {
  action: PolicyAction;
  sensitive?: boolean;
  arguments?: Record<string, ArgumentConstraint>;
}

export interface BulwarkPolicy {
  version: string;
  defaultAction: "deny";
  tools: Record<string, ToolPolicyRule>;
}

export type ReasonCode =
  | "CONTENT_CLEAN"
  | "CONTENT_FLAGGED"
  | "CONTENT_BLOCKED_INJECTION"
  | "TOOL_ALLOWED"
  | "TOOL_NOT_IN_ALLOWLIST"
  | "TOOL_EXPLICITLY_DENIED"
  | "TOOL_ARG_CONSTRAINT_FAILED"
  | "SENSITIVE_TOOL_EXTERNAL_ONLY"
  | "TOOL_REQUIRES_APPROVAL"
  | "TOOL_APPROVED_BY_REVIEWER"
  | "TOOL_REJECTED_BY_REVIEWER"
  | "POLICY_INVALID_FAIL_CLOSED";

export interface ToolCallInput {
  tool: string;
  arguments: Record<string, unknown>;
  contextSpans: ContentSpan[];
  tenantId?: string;
}

export interface DecisionRecord {
  id: string;
  tenantId: string;
  at: string;
  tool: string;
  verdict: "allow" | "flag" | "block" | "deny" | "require_approval";
  reasonCode: ReasonCode;
  ruleId: string;
  trustLabels: TrustLabel[];
  redactedExcerpt: string;
  latencyMs?: number;
  findings?: Finding[];
}

export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface ApprovalRecord {
  id: string;
  decisionId: string;
  tool: string;
  redactedArguments: string;
  trustLabels: TrustLabel[];
  status: ApprovalStatus;
  reviewerId: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface GuardResult {
  action: PolicyAction;
  allowed: boolean;
  reasonCode: ReasonCode;
  ruleId: string;
  decision: DecisionRecord;
  approval?: ApprovalRecord;
}

export interface ClassifierPlugin {
  name: string;
  classify(text: string): Promise<Finding[]> | Finding[];
}

export interface BulwarkConfig {
  policy: BulwarkPolicy;
  tenantId?: string;
  captureFullContent?: boolean;
  classifier?: ClassifierPlugin;
}
