import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import type { ApprovalRecord, DecisionRecord, TrustLabel } from "../types.js";
import type { BulwarkStore } from "../logging/store.js";

export interface ApprovalEvents {
  approval_required: [approval: ApprovalRecord];
  approval_resolved: [approval: ApprovalRecord];
}

export class ApprovalManager extends EventEmitter<ApprovalEvents> {
  private waiters = new Map<string, Array<(approved: boolean, approval: ApprovalRecord) => void>>();

  constructor(private readonly store: BulwarkStore) {
    super();
  }

  requestApproval(params: {
    decision: DecisionRecord;
    redactedArguments: string;
    trustLabels: TrustLabel[];
  }): ApprovalRecord {
    const approval: ApprovalRecord = {
      id: `apr_${randomUUID().slice(0, 8)}`,
      decisionId: params.decision.id,
      tool: params.decision.tool,
      redactedArguments: params.redactedArguments,
      trustLabels: params.trustLabels,
      status: "pending",
      reviewerId: null,
      decidedAt: null,
      createdAt: new Date().toISOString()
    };

    this.store.createApproval(approval);
    this.emit("approval_required", approval);
    return approval;
  }

  waitForDecision(approvalId: string, timeoutMs = 60_000): Promise<ApprovalRecord> {
    const existing = this.store.getApproval(approvalId);
    if (!existing) {
      return Promise.reject(new Error(`Approval ${approvalId} not found`));
    }
    if (existing.status !== "pending") {
      return Promise.resolve(existing);
    }

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Approval ${approvalId} timed out after ${timeoutMs}ms (fail-closed)`));
      }, timeoutMs);

      const list = this.waiters.get(approvalId) ?? [];
      list.push((_approved, record) => {
        clearTimeout(timer);
        resolve(record);
      });
      this.waiters.set(approvalId, list);
    });
  }

  resolveApproval(approvalId: string, decision: "approved" | "rejected", reviewerId: string): ApprovalRecord {
    if (!reviewerId || !reviewerId.trim()) {
      throw new Error("A non-empty reviewerId is required to resolve an approval.");
    }
    const updated = this.store.updateApproval(
      approvalId,
      decision,
      reviewerId.trim(),
      new Date().toISOString()
    );
    if (!updated) {
      throw new Error(`Approval ${approvalId} not found`);
    }

    this.emit("approval_resolved", updated);
    const callbacks = this.waiters.get(approvalId) ?? [];
    for (const cb of callbacks) {
      cb(decision === "approved", updated);
    }
    this.waiters.delete(approvalId);
    return updated;
  }
}
