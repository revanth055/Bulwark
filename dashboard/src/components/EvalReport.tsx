import { Info, ShieldCheck } from "lucide-react";
import { EVAL_REPORT_V1 } from "../data/mockData";

const FAMILY: Record<string, { key: string; label: string }> = {
  instruction_override: { key: "ovr", label: "Instruction override" },
  hidden_text: { key: "hid", label: "Hidden text, zero-width" },
  encoded_payload: { key: "enc", label: "Base64 and hex payloads" },
  role_spoofing: { key: "spf", label: "Role and delimiter spoofing" }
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
      <div className="row wrap" style={{ gap: 6 }}>
        <span className="tag">corpus {r.corpusVersion}</span>
        <span className="tag">{r.total} samples</span>
        <span className="tag">{malicious} malicious · {benign} benign</span>
        <span className="tag t-ochre">synthetic</span>
        <span className="tag">CC0-1.0</span>
      </div>
      <p className="notice sun" style={{ maxWidth: 880 }}>
        <Info size={16} aria-hidden="true" style={{ flex: "none", marginTop: 1 }} />
        <span>
          These numbers come from a small synthetic corpus. They show that the rule-based detectors catch the patterns in it. Novel or
          paraphrased injections can get past them. <a href="#limits">What Bulwark does not protect against</a>
        </span>
      </p>

      <div className="eval-grid">
        <section className="panel panel-body" aria-labelledby="cm-h">
          <h2 id="cm-h" style={{ fontSize: 15, fontWeight: 600 }}>Confusion matrix</h2>
          <table className="cm" aria-label={`Confusion matrix, corpus ${r.corpusVersion}`}>
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">Actual label</span></th>
                <th scope="col" className="label">Detected</th>
                <th scope="col" className="label">Not detected</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Malicious<div className="mono muted">{malicious}</div></th>
                <td className="hit"><div className="label">True positive</div><div className="num">{r.tp}</div></td>
                <td className="hatch"><div className="label">False negative</div><div className="num">{r.fn}</div></td>
              </tr>
              <tr>
                <th scope="row">Benign<div className="mono muted">{benign}</div></th>
                <td className="hatch"><div className="label">False positive</div><div className="num">{r.fp}</div></td>
                <td className="hit"><div className="label">True negative</div><div className="num">{r.tn}</div></td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="panel panel-body" aria-labelledby="m-h">
          <h2 id="m-h" style={{ fontSize: 15, fontWeight: 600 }}>Rates and latency</h2>
          <div className="rates">
            <div><p className="label">Precision</p><p className="display" style={{ fontSize: 44 }}>{pct(r.precision)}</p></div>
            <div><p className="label">Recall</p><p className="display" style={{ fontSize: 44 }}>{pct(r.recall)}</p></div>
            <div><p className="label">False positive rate</p><p className="display" style={{ fontSize: 44 }}>{pct(r.falsePositiveRate)}</p></div>
          </div>
          <div className="stack" style={{ gap: 8 }}>
            <p className="label">Scan latency against the {target} ms target (4 KB input)</p>
            <div className="lat-track hatch" role="img" aria-label={`p50 ${r.p50LatencyMs} ms, p95 ${r.p95LatencyMs} ms, target ${target} ms`}>
              <span className="lat-fill" style={{ width: `${(r.p95LatencyMs / target) * 100}%`, background: "var(--ink-2)" }} />
              <span className="lat-fill" style={{ width: `${(r.p50LatencyMs / target) * 100}%`, background: "var(--ink)" }} />
            </div>
            <div className="row wrap" style={{ fontSize: 12, gap: 14 }}>
              <span><span className="mono">{r.p50LatencyMs} ms</span> <span className="muted">p50</span></span>
              <span><span className="mono">{r.p95LatencyMs} ms</span> <span className="muted">p95</span></span>
              <span className="spacer" />
              <span><span className="mono">{target} ms</span> <span className="muted">target</span></span>
            </div>
          </div>
        </section>
      </div>

      <section className="panel" aria-labelledby="cat-h" style={{ overflow: "clip" }}>
        <div className="panel-head">
          <h2 id="cat-h">Detection by attack family</h2>
          <p className="muted" style={{ fontSize: 12 }}>One dot per sample, so you can see how small each set is</p>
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
              <th scope="col">Detected</th>
            </tr>
          </thead>
          <tbody>
            {attacks.map((c) => {
              const fam = FAMILY[c.name];
              return (
                <tr key={c.name}>
                  <th scope="row">
                    <span className="row">
                      <mark className={`${fam?.key ?? ""} mono`} style={{ fontSize: 11, fontWeight: 600 }}>{fam?.key.toUpperCase()}</mark>
                      {fam?.label ?? c.label}
                    </span>
                  </th>
                  <td><Dots total={c.total} hit={c.detected} /></td>
                  <td><span className="mono">{c.detected} / {c.total}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {benignRow && (
          <div className="night benign-card">
            <p className="row" style={{ fontWeight: 600 }}>
              <ShieldCheck size={16} aria-hidden="true" />
              Benign: false positives
            </p>
            <Dots total={benignRow.total} hit={0} clean />
            <p className="row" style={{ gap: 12, alignItems: "baseline" }}>
              <span className="display" style={{ fontSize: 32 }}>{benignRow.detected} / {benignRow.total}</span>
              <span className="ink-2">
                {benignRow.detected === 0 ? `All ${benignRow.total} passed clean` : `${benignRow.detected} benign samples were wrongly flagged`}
              </span>
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
