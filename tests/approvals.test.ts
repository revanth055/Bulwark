import { describe, it, expect } from "vitest";
import { createBulwark, tagSpan } from "../src/index.js";

describe("Approval Workflow (FR4)", () => {
  it("pauses require_approval tool calls and runs only after reviewer approval", async () => {
    const bw = createBulwark({
      policy: {
        version: "1.0",
        defaultAction: "deny",
        tools: {
          send_email: { action: "require_approval", sensitive: true }
        }
      }
    });

    let executed = false;
    bw.approvals.on("approval_required", (approval) => {
      setTimeout(() => {
        bw.approvals.resolveApproval(approval.id, "approved", "rev_alice");
      }, 15);
    });

    const outcome = await bw.executeWithApproval(
      {
        tool: "send_email",
        arguments: { to: "ops@company.test" },
        contextSpans: [tagSpan("Send ops alert", "user")]
      },
      () => {
        executed = true;
        return "sent";
      }
    );

    expect(executed).toBe(true);
    expect(outcome.output).toBe("sent");
    expect(outcome.approval?.reviewerId).toBe("rev_alice");
    expect(outcome.approval?.status).toBe("approved");
  });
});
