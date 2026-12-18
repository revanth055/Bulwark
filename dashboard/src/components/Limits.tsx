const REPO = "https://github.com/revanth055/Bulwark";

export function Limits() {
  return (
    <section id="limits" className="panel limits" aria-labelledby="limits-h">
      <h2 id="limits-h">What Bulwark does not protect against</h2>
      <ul>
        <li>
          <span><strong>Novel injections.</strong> Rule-based only; pair with a classifier plugin.</span>
        </li>
        <li>
          <span><strong>Eval scope.</strong> 220 synthetic samples test known patterns only.</span>
        </li>
        <li>
          <span><strong>Compromised prompts.</strong> Assumes user/system spans are trusted.</span>
        </li>
        <li>
          <span><strong>Non-tool leaks.</strong> Untrusted Markdown still needs CSP/sanitizing.</span>
        </li>
        <li>
          <span><strong>Read-only drips.</strong> Calls are checked individually; add rate limits.</span>
        </li>
      </ul>
      <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>
        Full threat model: <a href={`${REPO}/blob/main/docs/THREAT_MODEL.md`} target="_blank" rel="noreferrer">docs/THREAT_MODEL.md</a>
      </p>
    </section>
  );
}
