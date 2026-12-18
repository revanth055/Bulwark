-- Bulwark Data Model (Compatible with PostgreSQL 15+ and SQLite 3.38+)

CREATE TABLE IF NOT EXISTS policies (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'default',
  version TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_policies_tenant_version
  ON policies (tenant_id, version);

CREATE TABLE IF NOT EXISTS decisions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'default',
  at TEXT NOT NULL,
  tool TEXT NOT NULL,
  verdict TEXT NOT NULL CHECK (verdict IN ('allow', 'flag', 'block', 'deny', 'require_approval')),
  reason_code TEXT NOT NULL,
  rule_id TEXT NOT NULL,
  trust_labels TEXT NOT NULL, -- JSON array of trust labels involved e.g. ["external"]
  redacted_excerpt TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_decisions_tenant_at
  ON decisions (tenant_id, at DESC);

CREATE INDEX IF NOT EXISTS idx_decisions_verdict
  ON decisions (verdict);

CREATE TABLE IF NOT EXISTS approvals (
  id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL REFERENCES decisions(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewer_id TEXT,
  decided_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_approvals_decision_id
  ON approvals (decision_id);
