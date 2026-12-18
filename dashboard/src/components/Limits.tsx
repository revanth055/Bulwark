import { FlaskConical, Gauge, ImageOff, KeyRound, ShieldAlert } from "lucide-react";

const REPO = "https://github.com/revanth055/Bulwark";

const ITEMS = [
  {
    Icon: ShieldAlert,
    title: "Novel injections",
    body: "Rule-based only. Pair with a classifier plugin for paraphrased attacks."
  },
  {
    Icon: FlaskConical,
    title: "Eval scope",
    body: "220 synthetic samples validate known rule patterns only."
  },
  {
    Icon: KeyRound,
    title: "Compromised prompts",
    body: "Assumes user and system spans originate from trusted principals."
  },
  {
    Icon: ImageOff,
    title: "Non-tool leaks",
    body: "Untrusted Markdown images still require CSP and sanitizing."
  },
  {
    Icon: Gauge,
    title: "Read-only drips",
    body: "Calls are evaluated individually. Add rate limits and egress rules."
  }
];

export function Limits() {
  return (
    <section id="limits" className="limits" aria-labelledby="limits-h">
      <div className="limits-head">
        <h2 id="limits-h">Limitations</h2>
        <a className="muted" style={{ fontSize: 12 }} href={`${REPO}/blob/main/docs/THREAT_MODEL.md`} target="_blank" rel="noreferrer">
          docs/THREAT_MODEL.md
        </a>
      </div>
      <div className="limits-grid">
        {ITEMS.map(({ Icon, title, body }) => (
          <article key={title} className="limit-card">
            <span className="limit-ico" aria-hidden="true">
              <Icon size={15} strokeWidth={1.75} />
            </span>
            <h3>{title}</h3>
            <p>{body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
