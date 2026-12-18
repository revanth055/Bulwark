import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, ChevronsLeft, Lock, Search, SearchX, ShieldCheck } from "lucide-react";
import type { ApprovalRecord, BulwarkPolicy, DecisionRecord, TrustLabel } from "../types";
import { ago, dayLabel, priorityOf, splitRedaction, timeOf } from "../utils/format";
import { Inspector } from "./Inspector";
import { Meter, TrustTags, VerdictTag } from "./Tags";
import type { ConnectionMode } from "./AppHeader";

type VerdictFilter = "all" | "block" | "deny" | "require_approval" | "allow";

interface LedgerProps {
  decisions: DecisionRecord[];
  approvals: ApprovalRecord[];
  policy: BulwarkPolicy;
  mode: ConnectionMode;
  now: Date;
  newIds: Set<string>;
  onClearNew: () => void;
  onDecide: (approval: ApprovalRecord, kind: "approve" | "reject") => void;
  onOpenLab: () => void;
}

const FILTERS: Array<[VerdictFilter, string]> = [
  ["all", "All"],
  ["block", "Block"],
  ["deny", "Deny"],
  ["require_approval", "Approval"],
  ["allow", "Allow"]
];

function useWide(): boolean {
  const query = "(min-width: 1360px)";
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

export function Ledger(props: LedgerProps) {
  const { decisions, approvals, policy, mode, now } = props;
  const [filter, setFilter] = useState<VerdictFilter>("all");
  const [trust, setTrust] = useState<"any" | TrustLabel>("any");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(decisions[0]?.id ?? null);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const searchRef = useRef<HTMLInputElement>(null);
  const wide = useWide();
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());

  const pendingByDecision = useMemo(() => {
    const m = new Map<string, ApprovalRecord>();
    for (const a of approvals) if (a.status === "pending") m.set(a.decisionId, a);
    return m;
  }, [approvals]);
  const pendingIds = useMemo(() => new Set(pendingByDecision.keys()), [pendingByDecision]);

  const counts = useMemo(() => {
    const c: Record<VerdictFilter, number> = { all: decisions.length, block: 0, deny: 0, require_approval: 0, allow: 0 };
    for (const d of decisions) {
      if (d.verdict === "block" || d.verdict === "flag") c.block++;
      else if (d.verdict === "deny") c.deny++;
      else if (d.verdict === "require_approval") c.require_approval++;
      else if (d.verdict === "allow") c.allow++;
    }
    return c;
  }, [decisions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return decisions.filter((d) => {
      if (filter === "block" && d.verdict !== "block" && d.verdict !== "flag") return false;
      if (filter !== "all" && filter !== "block" && d.verdict !== filter) return false;
      if (trust !== "any" && !d.trustLabels.includes(trust)) return false;
      if (q && ![d.tool, d.reasonCode, d.ruleId, d.id].some((s) => s.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [decisions, filter, trust, query]);

  const reviewRows = filtered.filter((d) => pendingIds.has(d.id));
  const otherRows = filtered.filter((d) => !pendingIds.has(d.id));
  const groups = useMemo(() => {
    const out: Array<{ day: string; rows: DecisionRecord[] }> = [];
    for (const d of otherRows) {
      const day = d.at.slice(0, 10);
      const last = out[out.length - 1];
      if (last && last.day === day) last.rows.push(d);
      else out.push({ day, rows: [d] });
    }
    return out;
  }, [otherRows]);
  const order = useMemo(() => [...reviewRows, ...otherRows].map((d) => d.id), [reviewRows, otherRows]);

  const selected = decisions.find((d) => d.id === selectedId) ?? null;
  const selectedApproval = selected ? approvals.find((a) => a.decisionId === selected.id) : undefined;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const typing = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT";
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function select(id: string, focus = false) {
    setSelectedId(id);
    setDrawerOpen(true);
    if (focus) rowRefs.current.get(id)?.focus();
  }

  function onRowKey(e: React.KeyboardEvent, id: string) {
    const i = order.indexOf(id);
    if (e.key === "ArrowDown" && i < order.length - 1) {
      e.preventDefault();
      select(order[i + 1], true);
    } else if (e.key === "ArrowUp" && i > 0) {
      e.preventDefault();
      select(order[i - 1], true);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      select(id);
    } else if (e.key === "Escape") {
      setDrawerOpen(false);
    }
  }

  function rowProps(d: DecisionRecord) {
    const isSel = selected?.id === d.id;
    return {
      ref: (el: HTMLTableRowElement | null) => {
        if (el) rowRefs.current.set(d.id, el);
        else rowRefs.current.delete(d.id);
      },
      className: `${isSel ? "is-selected" : ""} ${props.newIds.has(d.id) ? "is-new" : ""}`,
      tabIndex: isSel || (!selected && order[0] === d.id) ? 0 : -1,
      "aria-selected": isSel,
      onClick: () => select(d.id),
      onKeyDown: (e: React.KeyboardEvent) => onRowKey(e, d.id)
    };
  }

  function showNew() {
    const first = order.find((id) => props.newIds.has(id));
    props.onClearNew();
    if (first) select(first, true);
  }

  const colgroup = (
    <colgroup>
      <col style={{ width: 52 }} />
      <col style={{ width: 96 }} />
      <col style={{ width: 150 }} />
      {wide && <col style={{ width: "16%" }} />}
      <col />
      <col style={{ width: 112 }} />
      {wide && <col style={{ width: "18%" }} />}
    </colgroup>
  );

  return (
    <main className="page">
      <div className="ledger-main">
        <section aria-label="Decisions" className="panel ledger-pane">
          <div className="toolbar">
            <label className="input" style={{ width: 230, flex: "0 1 230px" }}>
              <Search size={16} strokeWidth={1.6} color="var(--muted)" aria-hidden="true" />
              <input
                ref={searchRef}
                aria-label="Search decisions"
                placeholder="Search decisions"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setQuery("");
                    (e.target as HTMLInputElement).blur();
                  }
                }}
              />
              <span className="kbd" aria-hidden="true">/</span>
            </label>
            <div className="seg" role="group" aria-label="Filter by verdict">
              {FILTERS.map(([k, label]) => (
                <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>
                  {label} <span className="mono muted">{counts[k]}</span>
                </button>
              ))}
            </div>
            <select
              className="input hide-sm"
              style={{ width: "auto", height: 32, fontSize: 12, borderRadius: 11 }}
              value={trust}
              onChange={(e) => setTrust(e.target.value as "any" | TrustLabel)}
              aria-label="Filter by trust label"
            >
              <option value="any">Trust: any</option>
              <option value="external">Trust: external</option>
              <option value="user">Trust: user</option>
              <option value="system">Trust: system</option>
            </select>
            <div className="spacer" />
            {mode === "live" && (
              <p className="row ink-2" style={{ fontSize: 12 }}>
                <span className="live" aria-hidden="true" />
                <strong style={{ fontWeight: 600 }}>Live</strong>
                <span className="mono muted">{now.toISOString().slice(11, 19)} UTC</span>
              </p>
            )}
          </div>

          {props.newIds.size > 0 && (
            <div style={{ display: "flex", justifyContent: "center", padding: "10px 0 0" }}>
              <button className="btn btn-sm btn-sun" type="button" onClick={showNew}>
                <ArrowUp size={14} aria-hidden="true" />
                {props.newIds.size} new {props.newIds.size === 1 ? "decision" : "decisions"}. Show
              </button>
            </div>
          )}

          {decisions.length === 0 ? (
            <div className="empty">
              <span className="ico">
                <ShieldCheck size={20} strokeWidth={1.6} aria-hidden="true" />
              </span>
              <h2>No decisions yet</h2>
              <p>Every scan and tool call the proxy sees lands here as it happens. Send a payload from the Lab to see your first one.</p>
              <button className="btn btn-primary btn-sm" type="button" onClick={props.onOpenLab}>
                Open Firewall Lab
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="row" style={{ padding: "28px 18px", justifyContent: "center", gap: 10 }}>
              <SearchX size={18} strokeWidth={1.6} color="var(--muted)" aria-hidden="true" />
              <span className="ink-2">No decisions match these filters.</span>
              <button
                className="btn btn-ghost btn-sm"
                type="button"
                onClick={() => {
                  setFilter("all");
                  setTrust("any");
                  setQuery("");
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <>
              {reviewRows.length > 0 && (
                <>
                  <h2 className="group-head">
                    Needs review <span className="tag t-ochre tag-sm">{reviewRows.length}</span>
                    <span className="muted" style={{ fontWeight: 400 }}>Tool calls paused until a reviewer signs off</span>
                  </h2>
                  <table className="tbl clickable" aria-label="Decisions needing review">
                    {colgroup}
                    <thead>
                      <tr>
                        <th scope="col"><span className="hide-sm">Priority</span></th>
                        <th scope="col">Time UTC</th>
                        <th scope="col">Verdict</th>
                        {wide ? <th scope="col">Tool</th> : null}
                        <th scope="col">{wide ? "Reason and rule" : "Tool and reason"}</th>
                        <th scope="col">Trust</th>
                        {wide && <th scope="col">Waiting</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {reviewRows.map((d) => (
                        <tr key={d.id} {...rowProps(d)}>
                          <td><Meter level={3} /></td>
                          <td>
                            <div className="mono">{timeOf(d.at)}</div>
                            <div className="cell-sub">{ago(d.at, now)} ago</div>
                          </td>
                          <td><VerdictTag verdict={d.verdict} /></td>
                          {wide && <td className="mono ellipsis">{d.tool}</td>}
                          <td>
                            {!wide && <div className="mono ellipsis" style={{ fontWeight: 600 }}>{d.tool}</div>}
                            <div className="mono ellipsis" style={{ fontWeight: wide ? 600 : 400, fontSize: wide ? 12 : 11 }}>{d.reasonCode}</div>
                            <div className="mono ellipsis muted" style={{ fontSize: 11 }}>{d.ruleId}</div>
                          </td>
                          <td><TrustTags labels={d.trustLabels} /></td>
                          {wide && (
                            <td>
                              <span className="mono" style={{ color: "var(--ochre)", fontWeight: 600 }}>{ago(d.at, now)}</span>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}

              {groups.map((g, gi) => (
                <div key={g.day}>
                  <h2 className={`group-head ${reviewRows.length > 0 || gi > 0 ? "sep" : ""}`}>
                    {dayLabel(g.rows[0].at)}
                    <span className="muted" style={{ fontWeight: 400 }}>
                      {g.rows.length} {g.rows.length === 1 ? "decision" : "decisions"}
                    </span>
                  </h2>
                  <table className="tbl clickable" aria-label={`Decisions on ${dayLabel(g.rows[0].at)}`}>
                    {colgroup}
                    {reviewRows.length === 0 && gi === 0 && (
                      <thead>
                        <tr>
                          <th scope="col"><span className="hide-sm">Priority</span></th>
                          <th scope="col">Time UTC</th>
                          <th scope="col">Verdict</th>
                          {wide ? <th scope="col">Tool</th> : null}
                          <th scope="col">{wide ? "Reason and rule" : "Tool and reason"}</th>
                          <th scope="col">Trust</th>
                          {wide && <th scope="col">Excerpt</th>}
                        </tr>
                      </thead>
                    )}
                    <tbody>
                      {g.rows.map((d) => {
                        const { visible, note } = splitRedaction(d.redactedExcerpt);
                        const isNew = props.newIds.has(d.id);
                        const nFind = d.findings?.length ?? 0;
                        const topSev = d.findings?.some((f) => f.severity === "critical") ? "critical" : d.findings?.[0]?.severity;
                        return (
                          <tr key={d.id} {...rowProps(d)}>
                            <td><Meter level={priorityOf(d, pendingIds)} /></td>
                            <td>
                              <div className="mono">{timeOf(d.at)}</div>
                              {isNew ? (
                                <div className="row" style={{ fontSize: 12, fontWeight: 600, gap: 5 }}>
                                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--sun)" }} aria-hidden="true" />
                                  New · {ago(d.at, now)}
                                </div>
                              ) : (
                                <div className="cell-sub">{ago(d.at, now)} ago</div>
                              )}
                            </td>
                            <td><VerdictTag verdict={d.verdict} /></td>
                            {wide && <td className="mono ellipsis">{d.tool}</td>}
                            <td>
                              {!wide && <div className="mono ellipsis" style={{ fontWeight: 600 }}>{d.tool}</div>}
                              <div
                                className="mono ellipsis"
                                style={{ fontWeight: wide ? 600 : 400, fontSize: wide ? 12 : 11, color: d.verdict === "allow" ? "var(--ink-2)" : undefined }}
                              >
                                {d.reasonCode}
                              </div>
                              <div className="mono ellipsis muted" style={{ fontSize: 11 }}>
                                {d.ruleId}
                                {nFind > 0 && (
                                  <span style={{ color: "var(--crimson)" }}>
                                    {" "}
                                    · {topSev} · {nFind} {nFind === 1 ? "finding" : "findings"}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td><TrustTags labels={d.trustLabels} /></td>
                            {wide && (
                              <td>
                                <span className="mono muted row" style={{ fontSize: 11, gap: 5, minWidth: 0 }} title={note ?? undefined}>
                                  {note && <Lock size={11} aria-hidden="true" style={{ flex: "none" }} />}
                                  <span className="ellipsis">{visible}</span>
                                </span>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}
            </>
          )}

          <p className="legend">
            <span>Priority</span>
            <span className="row" style={{ gap: 6 }}><Meter level={3} decorative />needs review</span>
            <span className="row" style={{ gap: 6 }}><Meter level={2} decorative />stopped</span>
            <span className="row" style={{ gap: 6 }}><Meter level={1} decorative />passed</span>
            <span className="spacer" />
            <span className="row" style={{ gap: 6 }}><Lock size={12} aria-hidden="true" />Content is redacted by default</span>
          </p>
        </section>

        {selected && drawerOpen && (
          <Inspector
            decision={selected}
            approval={selectedApproval}
            policy={policy}
            mode={mode}
            now={now}
            onCollapse={() => setDrawerOpen(false)}
            onDecide={props.onDecide}
            onOpenLab={props.onOpenLab}
          />
        )}
        {selected && !drawerOpen && (
          <aside aria-label="Decision inspector, collapsed" className="panel drawer-collapsed">
            <button className="btn btn-ghost btn-sm btn-icon" type="button" aria-label="Expand inspector" onClick={() => setDrawerOpen(true)}>
              <ChevronsLeft size={16} />
            </button>
            <Meter level={priorityOf(selected, pendingIds)} decorative />
          </aside>
        )}
      </div>
    </main>
  );
}
