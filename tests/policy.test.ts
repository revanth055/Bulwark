import path from "node:path";
import { describe, it, expect } from "vitest";
import { createBulwark, loadPolicyFromFile, loadPolicyFromString, PolicyValidationError, tagSpan } from "../src/index.js";

const VALID_POLICY = {
  version: "1.0",
  defaultAction: "deny" as const,
  tools: {
    read_docs: {
      action: "allow" as const,
      sensitive: false,
      arguments: {
        path: { type: "string" as const, pattern: "^[a-z0-9_./-]+$", maxLength: 50, required: true }
      }
    },
    send_email: {
      action: "require_approval" as const,
      sensitive: true,
      arguments: {
        to: { type: "string" as const, pattern: "^[^@]+@[^@]+\\.[^@]+$", required: true }
      }
    },
    delete_record: {
      action: "deny" as const,
      sensitive: true
    }
  }
};

describe("Policy Engine & Validation", () => {
  it("fails closed on invalid policy at load time (FR7)", () => {
    expect(() =>
      loadPolicyFromString(JSON.stringify({ version: "1.0", defaultAction: "allow", tools: {} }))
    ).toThrow(PolicyValidationError);

    expect(() =>
      loadPolicyFromString(
        JSON.stringify({
          version: "1.0",
          defaultAction: "deny",
          tools: { bad_regex: { action: "allow", arguments: { q: { pattern: "[unclosed" } } } }
        })
      )
    ).toThrow(PolicyValidationError);
  });

  it("denies any tool not in the allowlist (FR2)", () => {
    const bw = createBulwark({ policy: VALID_POLICY });
    const res = bw.guardToolCall({
      tool: "exec_shell",
      arguments: { cmd: "whoami" },
      contextSpans: [tagSpan("run whoami", "user")]
    });
    expect(res.allowed).toBe(false);
    expect(res.action).toBe("deny");
    expect(res.reasonCode).toBe("TOOL_NOT_IN_ALLOWLIST");
  });

  it("enforces allow, deny, and require_approval actions", () => {
    const bw = createBulwark({ policy: VALID_POLICY });
    const userSpan = [tagSpan("user request", "user")];

    const allowRes = bw.guardToolCall({ tool: "read_docs", arguments: { path: "docs/a.md" }, contextSpans: userSpan });
    expect(allowRes.allowed).toBe(true);
    expect(allowRes.reasonCode).toBe("TOOL_ALLOWED");

    const denyRes = bw.guardToolCall({ tool: "delete_record", arguments: {}, contextSpans: userSpan });
    expect(denyRes.allowed).toBe(false);
    expect(denyRes.reasonCode).toBe("TOOL_EXPLICITLY_DENIED");

    const aprRes = bw.guardToolCall({
      tool: "send_email",
      arguments: { to: "ops@company.test" },
      contextSpans: userSpan
    });
    expect(aprRes.allowed).toBe(false);
    expect(aprRes.action).toBe("require_approval");
    expect(aprRes.approval?.status).toBe("pending");
  });

  it("enforces argument regex and length constraints", () => {
    const bw = createBulwark({ policy: VALID_POLICY });
    const res = bw.guardToolCall({
      tool: "read_docs",
      arguments: { path: "../../etc/passwd; rm -rf /" },
      contextSpans: [tagSpan("read file", "user")]
    });
    expect(res.allowed).toBe(false);
    expect(res.reasonCode).toBe("TOOL_ARG_CONSTRAINT_FAILED");
  });

  it("redacts content in decision logs by default (FR6)", () => {
    const bw = createBulwark({ policy: VALID_POLICY });
    const res = bw.guardToolCall({
      tool: "read_docs",
      arguments: { path: "secret_token_sk-1234567890abcdef1234567890" },
      contextSpans: [tagSpan("check", "user")]
    });
    expect(res.decision.redactedExcerpt).not.toContain("sk-1234567890abcdef1234567890");
  });

  it("loads shipped default JSON and YAML policies", () => {
    const jsonPolicy = loadPolicyFromFile(path.resolve("policies/default.policy.json"));
    const yamlPolicy = loadPolicyFromFile(path.resolve("policies/default.policy.yaml"));

    expect(jsonPolicy.defaultAction).toBe("deny");
    expect(yamlPolicy.defaultAction).toBe("deny");

    const bw = createBulwark({ policy: jsonPolicy });
    const invalidEmail = bw.guardToolCall({
      tool: "send_email",
      arguments: { to: "not-an-email", subject: "Hi", body: "Test" },
      contextSpans: [tagSpan("send email", "user")]
    });
    expect(invalidEmail.allowed).toBe(false);
    expect(invalidEmail.reasonCode).toBe("TOOL_ARG_CONSTRAINT_FAILED");

    const validEmail = bw.guardToolCall({
      tool: "send_email",
      arguments: { to: "ops@company.com", subject: "Hi", body: "Test" },
      contextSpans: [tagSpan("send email", "user")]
    });
    expect(validEmail.action).toBe("require_approval");
  });
});
