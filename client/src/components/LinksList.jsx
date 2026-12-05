function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function LinkRow({ link, copied, onCopy }) {
  return (
    <article className="link-row">
      <div className="link-primary">
        <div className="short-link-line">
          <a className="short-link" href={link.shortUrl} target="_blank" rel="noreferrer" title={link.shortUrl}>
            {link.shortUrl.replace(/^https?:\/\//, '')}
            <span className="external-icon" aria-label="opens in a new tab">↗</span>
          </a>
          {link.isCustom && <span className="custom-code-badge">CUSTOM</span>}
        </div>
        <a className="original-link" href={link.originalUrl} target="_blank" rel="noreferrer" title={link.originalUrl}>
          {link.originalUrl}
        </a>
      </div>
      <div className="link-meta">
        <span className="clicks"><strong>{link.clickCount}</strong> {link.clickCount === 1 ? 'click' : 'clicks'}</span>
        <time dateTime={link.createdAt}>{formatDate(link.createdAt)}</time>
      </div>
      <button
        className="icon-button"
        type="button"
        aria-label={`Copy short link ${link.shortUrl}`}
        onClick={() => onCopy(link.shortUrl, link.shortCode)}
      >
        {copied ? '✓' : '▢'}
      </button>
    </article>
  );
}

export default function LinksList({ links, loading, error, copiedCode, onCopy, onRefresh }) {
  return (
    <section className="links-section" id="your-links" aria-labelledby="links-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow">YOUR DASHBOARD</p>
          <h2 id="links-heading">Your links <span className="count-badge">{links.length}</span></h2>
        </div>
        <button className="refresh-button" type="button" onClick={onRefresh} disabled={loading}>
          <span aria-hidden="true">↻</span> Refresh
        </button>
      </div>

      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {loading && links.length === 0 ? (
        <div className="empty-state" aria-live="polite">
          <span className="loading-mark" aria-hidden="true" />
          <p>Loading your links…</p>
        </div>
      ) : links.length === 0 && !error ? (
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">↗</span>
          <h3>No links yet</h3>
          <p>Your shortened links will show up here.</p>
        </div>
      ) : links.length > 0 ? (
        <div className="links-list">
          {links.map((link) => (
            <LinkRow
              key={link.shortCode}
              link={link}
              copied={copiedCode === link.shortCode}
              onCopy={onCopy}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
