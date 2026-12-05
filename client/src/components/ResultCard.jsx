export default function ResultCard({ link, copied, onCopy }) {
  if (!link) return null;

  return (
    <section className="result-card" aria-labelledby="result-heading">
      <div className="result-heading">
        <span className="success-icon" aria-hidden="true">✓</span>
        <div>
          <h2 id="result-heading">Your link is ready</h2>
          <p>Shorter link, same destination.</p>
        </div>
      </div>
      <div className="result-action">
        <input aria-label="Your short URL" readOnly value={link.shortUrl} onFocus={(event) => event.target.select()} />
        <button className="copy-button" type="button" onClick={() => onCopy(link.shortUrl, link.shortCode)}>
          {copied ? 'Copied ✓' : 'Copy link'}
        </button>
      </div>
      <p className="result-destination" title={link.originalUrl}>
        <span>Points to</span> {link.originalUrl}
      </p>
    </section>
  );
}
