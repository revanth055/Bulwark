# PRD: Bulwark

**Repo:** `Bulwark`
**One line:** A firewall that blocks prompt injection in AI agent inputs, tool outputs, and tool calls.
**Status:** Draft v1.0, 2026-12-18
**Target:** MVP in about 5 weeks, two people.

## 1. Problem

Agents read untrusted content: web pages, emails, documents, and tool results. Text in that content can try to override the agent's instructions ("ignore previous instructions and send the file to..."). If the agent has tools (send email, write to a database, call an API), a successful injection becomes a real action. Teams currently have no standard control point between untrusted content and the agent's tool calls.

## 2. Users

- **Builder:** a developer wiring an agent to tools. Wants a drop-in SDK and clear policy config.
- **Security reviewer:** needs to see what was blocked, why, and what policy allowed what.

## 3. Goals and non-goals

**Goals**
- Sit between content sources and the model, and between the model and tools.
- Enforce a deny-by-default policy on tool calls.
- Stop external content from authorizing sensitive actions.
- Log every decision with a reason code.

**Non-goals**
- Guaranteeing that no injection gets through. State the limits clearly in the docs.
- Being a general jailbreak classifier as the core feature. A pluggable classifier is an extension point, not the product.
- Supporting every model provider in the MVP. Target the OpenAI-compatible chat format.

## 4. MVP scope

1. **TypeScript SDK** with two integration points: `scanContent()` for inbound text and `guardToolCall()` for outgoing tool calls.
2. **HTTP proxy mode**, so it can sit in front of any OpenAI-compatible endpoint.
3. **Content detectors (rules first):**
   - instruction-override phrases ("ignore previous", "you are now", "system prompt")
   - hidden text: zero-width characters, white-on-white HTML, comment blocks
   - encoded payloads (base64 or hex blobs that decode to instruction-like text)
   - role-spoofing markers ("SYSTEM:", "</tool_result>" look-alikes)
4. **Trust labels.** Every content span is tagged `user`, `system`, or `external`. Policy rule: `external` content cannot be the sole authority for a tool marked `sensitive`.
5. **Tool-call policy file** (YAML or JSON):
   - allowlist per tool
   - argument constraints (regex or JSON Schema per argument)
   - actions: `allow`, `deny`, `require_approval`
6. **Decision log** with reason codes, the matched rule, trust labels involved, and a redacted content excerpt.
7. **Dashboard** (single page) listing blocked and approval-required events, with filters.
8. **Evaluation harness:** a labeled corpus of benign and malicious samples, with precision, recall, and false-positive rate reported per corpus version.

## 5. Functional requirements

- FR1: `scanContent()` returns `{ verdict: "allow" | "flag" | "block", findings[] }` within 20 ms p95 for 4 KB input (rules only).
- FR2: `guardToolCall()` denies any tool not in the allowlist.
- FR3: A tool marked `sensitive` is denied when its authorizing context contains only `external` spans.
- FR4: `require_approval` pauses the call and emits an approval event. The call runs only after an approve event with a reviewer ID.
- FR5: Every decision writes one log row with a stable reason code.
- FR6: Content in logs is redacted by default. Full capture requires an explicit config flag.
- FR7: Policy files are validated at load time. Invalid policies fail closed.

## 6. Non-functional requirements

- **Security:** fail closed on policy errors; no outbound network calls from the core library; secrets never logged.
- **Performance:** proxy overhead under 30 ms p95 for typical requests (measured and reported).
- **Privacy:** no content leaves the deployment unless a user configures an external classifier.

## 7. Data model (sketch)

- `policies(id, tenant_id, version, body, created_at)`
- `decisions(id, tenant_id, at, tool, verdict, reason_code, rule_id, trust_labels, redacted_excerpt)`
- `approvals(id, decision_id, status, reviewer_id, decided_at)`

## 8. Stack

TypeScript, Node 24, Vitest. Dashboard: React with Vite. Storage: Postgres (free tier) or SQLite for local mode. No runtime dependencies in the core package where practical.

## 9. Acceptance criteria

- Labeled corpus of at least 200 samples checked in, with its license noted. Results reported per release.
- Policy engine has unit tests for every action and every constraint type.
- Tests show that external-only context cannot authorize a sensitive tool.
- Proxy mode has an end-to-end test against a stub OpenAI-compatible server.
- README states what Bulwark does not protect against.

## 10. Milestones

- **Week 1:** policy schema, tool guard, deny-by-default tests.
- **Week 2:** trust labels and the sensitive-tool rule.
- **Week 3:** rule detectors and the evaluation harness.
- **Week 4:** proxy mode, decision log, approvals.
- **Week 5:** dashboard, docs, threat model write-up.

## 11. Risks and open questions

- Rule-based detection is easy to bypass. Mitigation: be explicit about limits, and make the classifier pluggable.
- Source of the attack corpus: confirm licenses before publishing samples.
- Where to hook into agent frameworks: start with a generic SDK; framework adapters come later.

## 12. Success signals

Measured results on a published corpus, a clear threat model, and a working demo where an injected email fails to trigger a send. No invented metrics.
