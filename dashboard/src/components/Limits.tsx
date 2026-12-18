const REPO = "https://github.com/revanth055/Bulwark";

export function Limits() {
  return (
    <section id="limits" className="panel limits" aria-labelledby="limits-h">
      <h2 id="limits-h">What Bulwark does not protect against</h2>
      <ul>
        <li>
          <span>
            <strong>Novel or paraphrased injections.</strong> Detection is rule-based, so wording it has not seen can get through. Use the
            classifier plugin hook for a second layer.
          </span>
        </li>
        <li>
          <span>
            <strong>Results beyond the eval corpus.</strong> 220 synthetic samples show the rules match their patterns, nothing more.
          </span>
        </li>
        <li>
          <span>
            <strong>Compromised user or system prompts.</strong> Trust labels assume user and system spans come from authorized people. If an
            attacker controls the session, label separation will not stop them.
          </span>
        </li>
        <li>
          <span>
            <strong>Leaks through non-tool channels.</strong> If a chat UI renders untrusted Markdown images, you still need CSP and Markdown
            sanitizing.
          </span>
        </li>
        <li>
          <span>
            <strong>Slow leaks across allowed read-only tools.</strong> Policy rules judge one call at a time. Rate limits and egress controls
            are still needed.
          </span>
        </li>
      </ul>
      <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>
        Full threat model: <a href={`${REPO}/blob/main/docs/THREAT_MODEL.md`} target="_blank" rel="noreferrer">docs/THREAT_MODEL.md</a>
      </p>
    </section>
  );
}
