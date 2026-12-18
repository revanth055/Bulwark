import { useCallback, useEffect, useRef, useState } from "react";
import type { ApprovalRecord, BulwarkPolicy, DecisionRecord } from "./types";
import { EVAL_REPORT_V1, INITIAL_APPROVALS, INITIAL_DECISIONS, INITIAL_POLICY } from "./data/mockData";
import { AppHeader, type ConnectionMode, type TabId } from "./components/AppHeader";
import { Ledger } from "./components/Ledger";
import { Approvals } from "./components/Approvals";
import { PolicyView } from "./components/PolicyView";
import { Lab } from "./components/Lab";
import { EvalReport } from "./components/EvalReport";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Limits } from "./components/Limits";
import { Toasts, type ToastItem } from "./components/Toasts";
import { LiquidGlassCanvas } from "./components/LiquidGlassCanvas";

const THEME_KEY = "bulwark.theme";
const POLL_MS = 10_000;

function initialDark(): boolean {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved) return saved === "dark";
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

export function App() {
  const [tab, setTab] = useState<TabId>("ledger");
  const [mode, setMode] = useState<ConnectionMode>("loading");
  const [lostAt, setLostAt] = useState<string | null>(null);
  const [dark, setDark] = useState(initialDark);
  const [now, setNow] = useState(() => new Date());

  const [decisions, setDecisions] = useState<DecisionRecord[]>(INITIAL_DECISIONS);
  const [approvals, setApprovals] = useState<ApprovalRecord[]>(INITIAL_APPROVALS);
  const [policy, setPolicy] = useState<BulwarkPolicy>(INITIAL_POLICY);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());

  const [dialog, setDialog] = useState<{ approvalId: string; kind: "approve" | "reject" } | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [glActive, setGlActive] = useState(false);
  const toastSeq = useRef(0);
  const modeRef = useRef<ConnectionMode>("loading");
  const knownIds = useRef<Set<string> | null>(null);

  const setModeBoth = (m: ConnectionMode) => {
    modeRef.current = m;
    setMode(m);
  };

  const toast = useCallback((t: Omit<ToastItem, "id">) => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev, { ...t, id }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 6000);
  }, []);

  const sync = useCallback(async () => {
    try {
      const health = await fetch("/health");
      if (!health.ok || !(health.headers.get("content-type") ?? "").includes("json")) throw new Error("no proxy");
      const [decRes, aprRes, polRes] = await Promise.all([fetch("/api/decisions"), fetch("/api/approvals"), fetch("/api/policy")]);
      if (decRes.ok) {
        const d = await decRes.json();
        if (Array.isArray(d.decisions)) {
          const list = d.decisions as DecisionRecord[];
          if (knownIds.current) {
            const fresh = list.filter((x) => !knownIds.current!.has(x.id)).map((x) => x.id);
            if (fresh.length) setNewIds((prev) => new Set([...prev, ...fresh]));
          }
          knownIds.current = new Set(list.map((x) => x.id));
          setDecisions(list);
        }
      }
      if (aprRes.ok) {
        const a = await aprRes.json();
        if (Array.isArray(a.approvals)) setApprovals(a.approvals);
      }
      if (polRes.ok) {
        const p = await polRes.json();
        if (p.policy) setPolicy(p.policy);
      }
      setModeBoth("live");
      setLostAt(null);
    } catch {
      const m = modeRef.current;
      if (m === "live" || m === "lost") {
        if (m === "live") setLostAt(new Date().toISOString());
        setModeBoth("lost");
      } else {
        setModeBoth("demo");
      }
    }
  }, []);

  useEffect(() => {
    sync();
    const poll = setInterval(() => {
      if (modeRef.current === "live" || modeRef.current === "lost") sync();
    }, POLL_MS);
    const clock = setInterval(() => setNow(new Date()), 30_000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [sync]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
    document.body.style.background = dark ? "#000000" : "#eae7df";
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  }, [dark]);

  async function confirmDecision(reviewerId: string, reason: string) {
    if (!dialog) return;
    const a = approvals.find((x) => x.id === dialog.approvalId);
    if (!a) return;
    const status = dialog.kind === "approve" ? "approved" : "rejected";
    const verb = dialog.kind === "approve" ? "approved" : "rejected";

    if (mode === "live") {
      try {
        const res = await fetch(`/api/approvals/${a.id}/${dialog.kind}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ reviewerId, reason: reason || undefined })
        });
        if (!res.ok) {
          await sync();
          const body = await res.json().catch(() => ({}));
          toast({ kind: "error", title: "The proxy refused this sign-off", sub: body.error ?? "Nothing ran." });
          return;
        }
        await sync();
        setDialog(null);
        toast({ kind: "ok", title: `${a.tool} ${verb}`, sub: `Signed by ${reviewerId} · ${new Date().toISOString().slice(11, 19)} UTC` });
      } catch {
        toast({ kind: "error", title: "Could not reach the proxy", sub: "Your sign-off was not sent. Nothing ran." });
      }
      return;
    }

    const decidedAt = new Date().toISOString();
    setApprovals((prev) => prev.map((x) => (x.id === a.id ? { ...x, status, reviewerId, decidedAt } : x)));
    setDialog(null);
    toast({ kind: "ok", title: `${a.tool} ${verb} (sample data)`, sub: `Signed by ${reviewerId}. Preview only, nothing ran.` });
  }

  const dialogApproval = dialog ? approvals.find((x) => x.id === dialog.approvalId) : undefined;
  const openDialog = (a: ApprovalRecord, kind: "approve" | "reject") => setDialog({ approvalId: a.id, kind });

  return (
    <div className={`bw bw-stage ${dark ? "dark" : ""} ${glActive ? "gl-active" : ""} ${mode === "demo" ? "demo-frame" : ""}`}>
      <div className="bw-bg" style={{ backgroundImage: 'url("./bg.jpg")' }} aria-hidden="true" />
      <div className="bw-bg-scrim" aria-hidden="true" />
      <LiquidGlassCanvas imageUrl="./bg.jpg" dark={dark} onReady={setGlActive} />
      <AppHeader
        tab={tab}
        onTab={setTab}
        mode={mode}
        lostAt={lostAt}
        onRetry={sync}
        policyVersion={policy.version}
        decisions={decisions}
        approvals={approvals}
        evalP95Ms={EVAL_REPORT_V1.p95LatencyMs}
        corpusVersion={EVAL_REPORT_V1.corpusVersion}
        dark={dark}
        onToggleTheme={() => setDark((v) => !v)}
        now={now}
      />

      {tab === "ledger" && (
        <Ledger
          decisions={decisions}
          approvals={approvals}
          policy={policy}
          mode={mode}
          now={now}
          newIds={newIds}
          onClearNew={() => setNewIds(new Set())}
          onDecide={openDialog}
          onOpenLab={() => setTab("lab")}
        />
      )}
      {tab === "approvals" && (
        <Approvals approvals={approvals} policy={policy} mode={mode} now={now} onDecide={openDialog} onOpenLedger={() => setTab("ledger")} />
      )}
      {tab === "policy" && <PolicyView policy={policy} onOpenLab={() => setTab("lab")} />}
      {tab === "lab" && <Lab policy={policy} proxyLive={mode === "live"} onNewDecision={sync} />}
      {tab === "eval" && <EvalReport />}

      <Limits />

      {dialog && dialogApproval && (
        <ConfirmDialog
          approval={dialogApproval}
          kind={dialog.kind}
          mode={mode}
          now={now}
          onCancel={() => setDialog(null)}
          onConfirm={confirmDecision}
          onViewInLedger={() => {
            setDialog(null);
            setTab("ledger");
          }}
        />
      )}
      <Toasts items={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((x) => x.id !== id))} />
    </div>
  );
}
