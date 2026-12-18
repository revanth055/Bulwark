import { appendFileSync, existsSync, readFileSync } from "node:fs";
import type { ApprovalRecord, ApprovalStatus, DecisionRecord } from "../types.js";

export interface DecisionFilter {
  verdict?: DecisionRecord["verdict"] | "all";
  tool?: string;
  reasonCode?: string;
  trustLabel?: string;
  limit?: number;
}

export interface BulwarkStore {
  recordDecision(decision: DecisionRecord): void;
  listDecisions(filter?: DecisionFilter): DecisionRecord[];
  getDecision(id: string): DecisionRecord | undefined;
  createApproval(approval: ApprovalRecord): void;
  listApprovals(status?: ApprovalStatus | "all"): ApprovalRecord[];
  getApproval(id: string): ApprovalRecord | undefined;
  updateApproval(id: string, status: ApprovalStatus, reviewerId: string, decidedAt: string): ApprovalRecord | undefined;
}

export class InMemoryStore implements BulwarkStore {
  private decisions: DecisionRecord[] = [];
  private approvals = new Map<string, ApprovalRecord>();

  recordDecision(decision: DecisionRecord): void {
    this.decisions.unshift(decision);
  }

  listDecisions(filter: DecisionFilter = {}): DecisionRecord[] {
    let items = this.decisions;
    if (filter.verdict && filter.verdict !== "all") {
      items = items.filter((d) => d.verdict === filter.verdict);
    }
    if (filter.tool) {
      const q = filter.tool.toLowerCase();
      items = items.filter((d) => d.tool.toLowerCase().includes(q));
    }
    if (filter.reasonCode) {
      items = items.filter((d) => d.reasonCode === filter.reasonCode);
    }
    if (filter.trustLabel) {
      items = items.filter((d) => d.trustLabels.includes(filter.trustLabel as DecisionRecord["trustLabels"][number]));
    }
    return items.slice(0, filter.limit ?? 200);
  }

  getDecision(id: string): DecisionRecord | undefined {
    return this.decisions.find((d) => d.id === id);
  }

  createApproval(approval: ApprovalRecord): void {
    this.approvals.set(approval.id, approval);
  }

  listApprovals(status: ApprovalStatus | "all" = "all"): ApprovalRecord[] {
    const all = Array.from(this.approvals.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    if (status === "all") return all;
    return all.filter((a) => a.status === status);
  }

  getApproval(id: string): ApprovalRecord | undefined {
    return this.approvals.get(id);
  }

  updateApproval(
    id: string,
    status: ApprovalStatus,
    reviewerId: string,
    decidedAt: string
  ): ApprovalRecord | undefined {
    const existing = this.approvals.get(id);
    if (!existing) return undefined;
    const updated: ApprovalRecord = {
      ...existing,
      status,
      reviewerId,
      decidedAt
    };
    this.approvals.set(id, updated);
    return updated;
  }
}

export class JsonlFileStore extends InMemoryStore {
  constructor(private readonly filePath: string) {
    super();
    if (existsSync(filePath)) {
      const lines = readFileSync(filePath, "utf8").split(/\r?\n/).filter(Boolean);
      for (const line of lines) {
        try {
          const parsed = JSON.parse(line) as DecisionRecord;
          super.recordDecision(parsed);
        } catch {
          // Skip malformed lines
        }
      }
    }
  }

  override recordDecision(decision: DecisionRecord): void {
    super.recordDecision(decision);
    appendFileSync(this.filePath, `${JSON.stringify(decision)}\n`, "utf8");
  }
}
