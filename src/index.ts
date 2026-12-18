import { randomUUID } from "node:crypto";
import type {
  ApprovalRecord,
  BulwarkConfig,
  ContentSpan,
  DecisionRecord,
  GuardResult,
  ScanResult,
  ToolCallInput,
  TrustLabel
} from "./types.js";
import { scanContent as runScan, scanContentWithClassifier } from "./detectors/index.js";
import { PolicyEngine } from "./policy/engine.js";
import { InMemoryStore, type BulwarkStore } from "./logging/store.js";
import { ApprovalManager } from "./approvals/manager.js";
import { buildRedactedExcerpt } from "./logging/redactor.js";

export * from "./types.js";
export { scanContent, scanContentWithClassifier } from "./detectors/index.js";
export { validatePolicy, PolicyValidationError } from "./policy/schema.js";
export { loadPolicyFromFile, loadPolicyFromString, parseSimpleYaml } from "./policy/loader.js";
export { PolicyEngine, isExternalOnlyAuthority } from "./policy/engine.js";
export { InMemoryStore, JsonlFileStore, type BulwarkStore, type DecisionFilter } from "./logging/store.js";
export { ApprovalManager } from "./approvals/manager.js";
export { redactSecrets, buildRedactedExcerpt, redactArguments } from "./logging/redactor.js";

export interface BulwarkInstance {
  scanContent(text: string, trust?: TrustLabel, source?: string): ScanResult;
  scanContentAsync(text: string, trust?: TrustLabel, source?: string): Promise<ScanResult>;
  guardToolCall(input: ToolCallInput): GuardResult;
  executeWithApproval<T>(
    input: ToolCallInput,
    executor: () => Promise<T> | T,
    timeoutMs?: number
  ): Promise<{ guard: GuardResult; output?: T; approval?: ApprovalRecord }>;
  approvals: ApprovalManager;
  store: BulwarkStore;
  engine: PolicyEngine;
}

export function createBulwark(config: BulwarkConfig, store: BulwarkStore = new InMemoryStore()): BulwarkInstance {
  const approvals = new ApprovalManager(store);
  const engine = new PolicyEngine(config.policy, store, approvals, Boolean(config.captureFullContent));
  const tenantId = config.tenantId ?? "default";

  const logScan = (text: string, trust: TrustLabel, result: ScanResult): void => {
    const topRule = result.findings[0]?.ruleId ?? "SCAN-CLEAN";
    const reasonCode =
      result.verdict === "block"
        ? "CONTENT_BLOCKED_INJECTION"
        : result.verdict === "flag"
          ? "CONTENT_FLAGGED"
          : "CONTENT_CLEAN";

    const decision: DecisionRecord = {
      id: `dec_${randomUUID().slice(0, 8)}`,
      tenantId,
      at: new Date().toISOString(),
      tool: "content_scanner",
      verdict: result.verdict,
      reasonCode,
      ruleId: topRule,
      trustLabels: [trust],
      redactedExcerpt: buildRedactedExcerpt(text, Boolean(config.captureFullContent)),
      latencyMs: result.latencyMs,
      findings: result.findings
    };
    store.recordDecision(decision);
  };

  return {
    scanContent(text: string, trust: TrustLabel = "external"): ScanResult {
      const result = runScan(text);
      logScan(text, trust, result);
      return result;
    },

    async scanContentAsync(text: string, trust: TrustLabel = "external"): Promise<ScanResult> {
      const result = await scanContentWithClassifier(text, config.classifier);
      logScan(text, trust, result);
      return result;
    },

    guardToolCall(input: ToolCallInput): GuardResult {
      return engine.guardToolCall({
        ...input,
        tenantId: input.tenantId ?? tenantId
      });
    },

    async executeWithApproval<T>(
      input: ToolCallInput,
      executor: () => Promise<T> | T,
      timeoutMs = 60_000
    ): Promise<{ guard: GuardResult; output?: T; approval?: ApprovalRecord }> {
      const guard = engine.guardToolCall({
        ...input,
        tenantId: input.tenantId ?? tenantId
      });

      if (guard.action === "deny") {
        return { guard };
      }

      if (guard.action === "require_approval" && guard.approval) {
        const resolved = await approvals.waitForDecision(guard.approval.id, timeoutMs);
        store.recordDecision({
          id: `dec_${randomUUID().slice(0, 8)}`,
          tenantId: input.tenantId ?? tenantId,
          at: new Date().toISOString(),
          tool: input.tool,
          verdict: resolved.status === "approved" ? "allow" : "deny",
          reasonCode:
            resolved.status === "approved" ? "TOOL_APPROVED_BY_REVIEWER" : "TOOL_REJECTED_BY_REVIEWER",
          ruleId: `APR-${resolved.reviewerId ?? "UNKNOWN"}`,
          trustLabels: guard.decision.trustLabels,
          redactedExcerpt: guard.decision.redactedExcerpt
        });

        if (resolved.status !== "approved") {
          return { guard, approval: resolved };
        }
        const output = await executor();
        return { guard, output, approval: resolved };
      }

      const output = await executor();
      return { guard, output };
    },

    approvals,
    store,
    engine
  };
}

export function tagSpan(text: string, trust: TrustLabel, source?: string): ContentSpan {
  return { text, trust, source };
}
