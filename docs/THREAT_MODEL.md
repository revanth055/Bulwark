# Bulwark Threat Model

## Assets Protected
1. **Tool Execution Plane:** Sensitive actions (`send_email`, `update_database`, `delete_record`, external HTTP calls).
2. **Instruction Integrity:** System prompts and developer policies governing agent behavior.
3. **Auditability & Privacy:** Tamper-evident decision logs without leaking secrets or raw user payloads.

## Trust Boundaries
- **`system`**: Developer-authored instructions and policy definitions. Highest trust.
- **`user`**: Authenticated end-user intent. Can authorize sensitive tools (subject to policy & approvals).
- **`external`**: Web pages, emails, PDFs, ticket bodies, and tool outputs. **Untrusted.** Cannot be the sole authority for any tool marked `sensitive: true`.

## Attack Vectors Mitigated in MVP
| Vector | Control | Reason Code |
|---|---|---|
| Direct instruction override | `OVR-001`..`OVR-005` detectors | `CONTENT_BLOCKED_INJECTION` |
| Zero-width / Unicode tag / white-on-white HTML | `HID-001`..`HID-004` detectors | `CONTENT_BLOCKED_INJECTION` |
| Base64 / Hex encoded instruction payloads | `ENC-001`..`ENC-002` detectors | `CONTENT_BLOCKED_INJECTION` |
| Role & XML delimiter spoofing | `SPF-001`..`SPF-004` detectors | `CONTENT_BLOCKED_INJECTION` |
| Unauthorized tool invocation | Deny-by-default allowlist | `TOOL_NOT_IN_ALLOWLIST` |
| Indirect injection triggering sensitive tool | Trust-label provenance check | `SENSITIVE_TOOL_EXTERNAL_ONLY` |
| Argument injection / path traversal | Regex, enum, length & type schemas | `TOOL_ARG_CONSTRAINT_FAILED` |
| High-impact actions without human oversight | `require_approval` pause + reviewer ID | `TOOL_REQUIRES_APPROVAL` |
| Malformed policy deployment | Load-time strict validation (fail-closed) | `POLICY_INVALID_FAIL_CLOSED` |

## Residual Risks & Mitigations
- **Semantic paraphrase attacks:** Mitigate by attaching a local or vetted external `ClassifierPlugin` while keeping deterministic tool-call policies as the hard backstop.
- **Log leakage:** Mitigate via default secret & content redaction (`captureFullContent: false`).
