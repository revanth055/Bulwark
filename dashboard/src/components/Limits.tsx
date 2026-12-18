const REPO = "https://github.com/revanth055/Bulwark";

export function Limits() {
  return (
    <section id="limits" className="limits" aria-labelledby="limits-h">
      <div className="row wrap" style={{ justifyContent: "space-between", marginBottom: 10 }}>
        <h2 id="limits-h" style={{ marginBottom: 0 }}>Limitations</h2>
        <a className="muted" style={{ fontSize: 12 }} href={`${REPO}/blob/main/docs/THREAT_MODEL.md`} target="_blank" rel="noreferrer">
          docs/THREAT_MODEL.md
        </a>
      </div>
      <ul>
        <li><strong>Novel injections.</strong> Rule-based only; pair with a classifier plugin.</li>
        <li><strong>Eval scope.</strong> 220 synthetic samples test known patterns only.</li>
        <li><strong>Compromised prompts.</strong> Assumes user/system spans are trusted.</li>
        <li><strong>Non-tool leaks.</strong> Untrusted Markdown still needs CSP/sanitizing.</li>
        <li><strong>Read-only drips.</strong> Calls checked individually; add rate limits.</li>
      </ul>
    </section>
  );
}
