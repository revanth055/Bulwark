export type TrustLabel = "system" | "user" | "external";

export interface Finding {
  ruleId: string;
  category: string;
  severity: "medium" | "high" | "critical";
  message: string;
  excerpt: string;
  /** Character offsets of the match in the scanned text, when known. */
  start?: number;
  end?: number;
  /** Decoded text for encoded payloads. */
  decoded?: string;
}

export interface DecisionRecord {
  id: string;
  tenantId: string;
  at: string;
  tool: string;
  verdict: "allow" | "flag" | "block" | "deny" | "require_approval";
  reasonCode: string;
  ruleId: string;
  trustLabels: TrustLabel[];
  redactedExcerpt: string;
  latencyMs?: number;
  findings?: Finding[];
}

export interface ApprovalRecord {
  id: string;
  decisionId: string;
  tool: string;
  redactedArguments: string;
  trustLabels: TrustLabel[];
  status: "pending" | "approved" | "rejected";
  reviewerId: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface ToolPolicyRule {
  action: "allow" | "deny" | "require_approval";
  sensitive?: boolean;
  arguments?: Record<
    string,
    {
      type?: string;
      pattern?: string;
      maxLength?: number;
      enum?: Array<string | number | boolean>;
      required?: boolean;
    }
  >;
}

export interface BulwarkPolicy {
  version: string;
  defaultAction: "deny";
  tools: Record<string, ToolPolicyRule>;
}
