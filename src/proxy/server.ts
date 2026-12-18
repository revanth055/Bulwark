import http, { type IncomingMessage, type ServerResponse } from "node:http";
import { performance } from "node:perf_hooks";
import type { BulwarkInstance } from "../index.js";
import type { ContentSpan, TrustLabel } from "../types.js";

export interface ProxyOptions {
  upstreamUrl: string;
  bulwark: BulwarkInstance;
  port?: number;
}

interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content?: string | null;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown, extraHeaders: Record<string, string> = {}): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type,authorization",
    ...extraHeaders
  });
  res.end(payload);
}

function mapRoleToTrust(role: ChatMessage["role"]): TrustLabel {
  if (role === "system") return "system";
  if (role === "user") return "user";
  return "external";
}

export function createBulwarkProxyServer(options: ProxyOptions): http.Server {
  const { bulwark, upstreamUrl } = options;

  return http.createServer(async (req, res) => {
    const start = performance.now();
    const url = new URL(req.url ?? "/", "http://localhost");

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type,authorization"
      });
      res.end();
      return;
    }

    // ---- Health & Dashboard API ----
    if (req.method === "GET" && url.pathname === "/health") {
      sendJson(res, 200, { status: "ok", mode: "enforcing", failClosed: true });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/decisions") {
      const verdict = (url.searchParams.get("verdict") ?? "all") as "all" | "allow" | "flag" | "block" | "deny" | "require_approval";
      const tool = url.searchParams.get("tool") ?? undefined;
      const decisions = bulwark.store.listDecisions({ verdict, tool });
      sendJson(res, 200, { decisions });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/approvals") {
      const status = (url.searchParams.get("status") ?? "all") as "all" | "pending" | "approved" | "rejected";
      sendJson(res, 200, { approvals: bulwark.store.listApprovals(status) });
      return;
    }

    if (req.method === "POST" && url.pathname.startsWith("/api/approvals/")) {
      try {
        const parts = url.pathname.split("/").filter(Boolean);
        const approvalId = parts[2];
        const action = parts[3]; // "approve" | "reject"
        const body = (await readJsonBody(req)) as { reviewerId?: string };
        if (!approvalId || (action !== "approve" && action !== "reject")) {
          sendJson(res, 400, { error: "Invalid approval endpoint" });
          return;
        }
        const resolved = bulwark.approvals.resolveApproval(
          approvalId,
          action === "approve" ? "approved" : "rejected",
          body.reviewerId ?? ""
        );
        sendJson(res, 200, { approval: resolved });
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : "Bad request" });
      }
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/policy") {
      sendJson(res, 200, { policy: bulwark.engine.getPolicy() });
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/scan") {
      try {
        const body = (await readJsonBody(req)) as { text?: string; trust?: TrustLabel };
        const result = bulwark.scanContent(body.text ?? "", body.trust ?? "external");
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : "Invalid request" });
      }
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/guard") {
      try {
        const body = (await readJsonBody(req)) as {
          tool: string;
          arguments: Record<string, unknown>;
          contextSpans: ContentSpan[];
        };
        const result = bulwark.guardToolCall(body);
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : "Invalid request" });
      }
      return;
    }

    // ---- OpenAI-Compatible Proxy Endpoint ----
    if (req.method === "POST" && url.pathname === "/v1/chat/completions") {
      try {
        const payload = (await readJsonBody(req)) as {
          model?: string;
          messages?: ChatMessage[];
          [key: string]: unknown;
        };

        const messages = Array.isArray(payload.messages) ? payload.messages : [];
        const contextSpans: ContentSpan[] = [];

        // 1. Scan inbound untrusted messages (tool results & user messages)
        for (const msg of messages) {
          const text = typeof msg.content === "string" ? msg.content : "";
          const trust = mapRoleToTrust(msg.role);
          if (text) {
            contextSpans.push({ text, trust, source: `role:${msg.role}` });
            if (trust === "external" || trust === "user") {
              const scan = bulwark.scanContent(text, trust);
              if (scan.verdict === "block") {
                const overheadMs = Number((performance.now() - start).toFixed(3));
                sendJson(
                  res,
                  403,
                  {
                    error: {
                      type: "bulwark_prompt_injection_blocked",
                      reason_code: "CONTENT_BLOCKED_INJECTION",
                      findings: scan.findings
                    }
                  },
                  { "x-bulwark-overhead-ms": String(overheadMs) }
                );
                return;
              }
            }
          }
        }

        // 2. Forward to upstream OpenAI-compatible server
        const upstreamRes = await fetch(`${upstreamUrl.replace(/\/$/, "")}/v1/chat/completions`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...(req.headers.authorization ? { authorization: req.headers.authorization } : {})
          },
          body: JSON.stringify(payload)
        });

        const upstreamJson = (await upstreamRes.json()) as {
          choices?: Array<{ message?: ChatMessage }>;
          [key: string]: unknown;
        };

        // 3. Guard any outgoing tool calls returned by the model
        const firstChoice = upstreamJson.choices?.[0]?.message;
        const toolCalls = firstChoice?.tool_calls ?? [];

        if (toolCalls.length > 0) {
          for (const tc of toolCalls) {
            let parsedArgs: Record<string, unknown> = {};
            try {
              parsedArgs = JSON.parse(tc.function.arguments || "{}");
            } catch {
              parsedArgs = {};
            }

            const guard = bulwark.guardToolCall({
              tool: tc.function.name,
              arguments: parsedArgs,
              contextSpans
            });

            if (!guard.allowed) {
              const overheadMs = Number((performance.now() - start).toFixed(3));
              sendJson(
                res,
                guard.action === "require_approval" ? 202 : 403,
                {
                  error: {
                    type:
                      guard.action === "require_approval"
                        ? "bulwark_approval_required"
                        : "bulwark_tool_call_denied",
                    tool: tc.function.name,
                    reason_code: guard.reasonCode,
                    rule_id: guard.ruleId,
                    decision_id: guard.decision.id,
                    approval_id: guard.approval?.id ?? null
                  }
                },
                { "x-bulwark-overhead-ms": String(overheadMs) }
              );
              return;
            }
          }
        }

        const overheadMs = Number((performance.now() - start).toFixed(3));
        sendJson(res, upstreamRes.status, upstreamJson, {
          "x-bulwark-overhead-ms": String(overheadMs)
        });
      } catch (err) {
        // Fail closed on unexpected proxy errors
        sendJson(res, 502, {
          error: {
            type: "bulwark_proxy_error",
            message: err instanceof Error ? err.message : "Proxy failure (fail-closed)"
          }
        });
      }
      return;
    }

    sendJson(res, 404, { error: "Not found" });
  });
}
