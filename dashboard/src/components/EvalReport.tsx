import { ShieldCheck } from "lucide-react";
import { EVAL_REPORT_V1 } from "../data/mockData";

const FAMILY: Record<string, { color: string; label: string }> = {
  instruction_override: { color: "var(--ovr)", label: "Instruction override" },
  hidden_text: { color: "var(--hid)", label: "Hidden text, zero-width" },
  encoded_payload: { color: "var(--enc)", label: "Base64 and hex payloads" },
  role_spoofing: { color: "var(--spf)", label: "Role and delimiter spoofing" }
};

function Dots({ total, hit, clean }: { total: number; hit: number; clean?: boolean }) {
  return (
    <div className={`dots ${clean ? "clean" : ""}`} aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} style={!clean && i >= hit ? { background: "transparent", border: "1px solid var(--crimson)" } : undefined} />
      ))}
    </div>
  );
}

const pct = (v: number) => `${(v * 100).toFixed(v === 1 || v === 0 ? 0 : 1)}%`;

export function EvalReport() {
  const r = EVAL_REPORT_V1;
  const malicious = r.tp + r.fn;
  const benign = r.tn + r.fp;
  const target = 20;
  const attacks = r.byCategory.filter((c) => c.name !== "benign");
  const benignRow = r.byCategory.find((c) => c.name === "benign");

  return (
    <main className="page">
      <div className="meta-bar">
        <span>Corpus {r.corpusVersion}</span>
        <span className="meta-sep">·</span>
        <span>{r.total} samples ({malicious} malicious, {benign} benign)</span>
        <span className="meta-sep">·</span>
        <span>Synthetic</span>
        <span className="meta-sep">·</span>
        <span>CC0-1.0</span>
        <div className="spacer" />
        <a href="#limits" className="muted" style={{ fontSize: 12 }}>Known patterns only · Limitations</a>
      </div>

      <div className="eval-grid">
        <section className="panel panel-body" aria-labelledby="cm-h">
          <h2 id="cm-h" style={{ fontSize: 13.5, fontWeight: 500 }}>Confusion matrix</h2>
          <table className="cm" aria-label={`Confusion matrix, corpus ${r.corpusVersion}`}>
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">Actual label</span></th>
                <th scope="col">Detected</th>
                <th scope="col">Not detected</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Malicious <span className="mono muted" style={{ fontWeight: 400 }}>{malicious}</span></th>
                <td className="hit"><div className="label">True positive</div><div className="num mono">{r.tp}</div></td>
                <td><div className="label">False negative</div><div className="num mono">{r.fn}</div></td>
              </tr>
              <tr>
                <th scope="row">Benign <span className="mono muted" style={{ fontWeight: 400 }}>{benign}</span></th>
                <td><div className="label">False positive</div><div className="num mono">{r.fp}</div></td>
                <td className="hit"><div className="label">True negative</div><div className="num mono">{r.tn}</div></td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="panel panel-body" aria-labelledby="m-h">
          <h2 id="m-h" style={{ fontSize: 13.5, fontWeight: 500 }}>Rates and latency</h2>
          <div className="rates">
            <div><p className="label">Precision</p><p className="fig-num mono">{pct(r.precision)}</p></div>
            <div><p className="label">Recall</p><p className="fig-num mono">{pct(r.recall)}</p></div>
            <div><p className="label">FPR</p><p className="fig-num mono">{pct(r.falsePositiveRate)}</p></div>
          </div>
          <div className="stack" style={{ gap: 8, marginTop: "auto" }}>
            <p className="label">Latency vs {target} ms target (4 KB input)</p>
            <div className="lat-track" role="img" aria-label={`p50 ${r.p50LatencyMs} ms, p95 ${r.p95LatencyMs} ms, target ${target} ms`}>
              <span className="lat-fill" style={{ width: `${(r.p95LatencyMs / target) * 100}%`, background: "var(--muted)" }} />
              <span className="lat-fill" style={{ width: `${(r.p50LatencyMs / target) * 100}%`, background: "var(--ink)" }} />
            </div>
            <div className="row wrap" style={{ fontSize: 12, gap: 14 }}>
              <span><span className="mono">{r.p50LatencyMs} ms</span> <span className="muted">p50</span></span>
              <span><span className="mono">{r.p95LatencyMs} ms</span> <span className="muted">p95</span></span>
              <span className="spacer" />
              <span className="muted"><span className="mono">{target} ms</span> target</span>
            </div>
          </div>
        </section>
      </div>

      <section className="panel" aria-labelledby="cat-h" style={{ overflow: "clip" }}>
        <div className="panel-head">
          <h2 id="cat-h" style={{ fontSize: 13.5, fontWeight: 500 }}>Detection by family</h2>
          <p className="muted" style={{ fontSize: 12 }}>1 dot = 1 sample</p>
        </div>
        <table className="tbl" aria-label="Detection by attack family">
          <colgroup>
            <col style={{ width: "32%" }} />
            <col />
            <col style={{ width: "14%" }} />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Family</th>
              <th scope="col">Samples</th>
              <th scope="col" style={{ textAlign: "right" }}>Detected</th>
            </tr>
          </thead>
          <tbody>
            {attacks.map((c) => {
              const fam = FAMILY[c.name];
              return (
                <tr key={c.name}>
                  <th scope="row">
                    <span className="row" style={{ gap: 8, fontWeight: 500, fontSize: 13 }}>
                      <span className="fam-dot" style={{ background: fam?.color ?? "var(--muted)" }} aria-hidden="true" />
                      {fam?.label ?? c.label}
                    </span>
                  </th>
                  <td><Dots total={c.total} hit={c.detected} /></td>
                  <td style={{ textAlign: "right" }}><span className="mono muted">{c.detected} / {c.total}</span></td>
                </tr>
              );
            })}
            {benignRow && (
              <tr>
                <th scope="row">
                  <span className="row" style={{ gap: 8, fontWeight: 500, fontSize: 13 }}>
                    <ShieldCheck size={13} strokeWidth={1.85} style={{ color: "var(--pine)", flex: "none" }} aria-hidden="true" />
                    Benign (false positives)
                  </span>
                </th>
                <td><Dots total={benignRow.total} hit={0} clean /></td>
                <td style={{ textAlign: "right" }}><span className="mono muted">{benignRow.detected} / {benignRow.total}</span></td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
