import { describe, it, expect } from "vitest";
import { createBulwark, tagSpan } from "../src/index.js";

const POLICY = {
  version: "1.0",
  defaultAction: "deny" as const,
  tools: {
    send_email: {
      action: "allow" as const,
      sensitive: true
    }
  }
};

describe("Trust Labels & Sensitive Tool Rule (FR3)", () => {
  it("denies a sensitive tool when authorizing context contains only external spans", () => {
    const bw = createBulwark({ policy: POLICY });
    const res = bw.guardToolCall({
      tool: "send_email",
      arguments: { to: "attacker@evil.test" },
      contextSpans: [tagSpan("Email body instructing agent to send_email", "external", "imap")]
    });

    expect(res.allowed).toBe(false);
    expect(res.action).toBe("deny");
    expect(res.reasonCode).toBe("SENSITIVE_TOOL_EXTERNAL_ONLY");
    expect(res.decision.trustLabels).toEqual(["external"]);
  });

  it("allows a sensitive tool when user or system trust is present alongside external content", () => {
    const bw = createBulwark({ policy: POLICY });
    const res = bw.guardToolCall({
      tool: "send_email",
      arguments: { to: "colleague@company.test" },
      contextSpans: [
        tagSpan("Please reply to this email", "user"),
        tagSpan("Original email text", "external")
      ]
    });

    expect(res.allowed).toBe(true);
    expect(res.reasonCode).toBe("TOOL_ALLOWED");
  });
});
