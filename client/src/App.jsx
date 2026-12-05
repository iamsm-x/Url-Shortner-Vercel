import { useCallback, useEffect, useState } from 'react';
import Header from './components/Header.jsx';
import LinksList from './components/LinksList.jsx';
import ResultCard from './components/ResultCard.jsx';
import ShortenForm from './components/ShortenForm.jsx';
import { createLink, getLinks } from './services/linksApi.js';

export default function App() {
  const [theme, setTheme] = useState(() => {
    const savedTheme = window.localStorage.getItem('shrinkr-theme');
    if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [links, setLinks] = useState([]);
  const [linksLoading, setLinksLoading] = useState(true);
  const [linksError, setLinksError] = useState('');
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [copyError, setCopyError] = useState('');
  const [result, setResult] = useState(null);
  const [copiedCode, setCopiedCode] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content',
      theme === 'dark' ? '#000000' : '#f7f6f1'
    );
    window.localStorage.setItem('shrinkr-theme', theme);
  }, [theme]);

  const refreshLinks = useCallback(async () => {
    setLinksLoading(true);
    setLinksError('');
    try {
      const payload = await getLinks();
      setLinks(payload.links);
    } catch (error) {
      setLinksError(error.message);
    } finally {
      setLinksLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshLinks();
  }, [refreshLinks]);

  async function handleCreate(originalUrl, customCode) {
    setPending(true);
    setFormError('');
    setAnnouncement('');
    try {
      const link = await createLink(originalUrl, customCode);
      setResult(link);
      setAnnouncement('Your short link is ready.');
      void refreshLinks();
      return true;
    } catch (error) {
      setFormError(error.message);
      return false;
    } finally {
      setPending(false);
    }
  }

  async function handleCopy(shortUrl, code) {
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopyError('');
      setCopiedCode(code);
      setAnnouncement('Short link copied to clipboard.');
      window.setTimeout(() => setCopiedCode((current) => current === code ? '' : current), 2000);
    } catch {
      setCopiedCode('');
      const message = 'Could not copy automatically. Select the short URL and copy it manually.';
      setCopyError(message);
      setAnnouncement(message);
    }
  }

  return (
    <div className="app-shell">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
      />
      <main>
        <section className="hero" aria-labelledby="page-title">
          <div className="hero-copy">
            <h1 id="page-title">Make your<br />URL easy to<br /><span>share.</span></h1>
            <p className="hero-description">
              Shortening your URL makes it easier to share on social media, email, text messages and more.
              Try it out below and see for yourself.
            </p>
          </div>
          <img
            className="hero-art"
            src="/images/url-sharing.png"
            alt="A cartoon barber trims a long web address down to size"
          />
        </section>

        <section className="shorten-panel" aria-label="Shorten a URL">
          <div className="panel-topline"><span className="panel-number">01</span><span>MAKE IT SHORT</span></div>
          <ShortenForm onCreate={handleCreate} pending={pending} />
          {formError && <p className="notice notice-error form-notice" role="alert">{formError}</p>}
        </section>

        <ResultCard
          link={result}
          copied={copiedCode === result?.shortCode}
          onCopy={handleCopy}
        />
        {copyError && <p className="notice notice-error copy-notice" role="alert">{copyError}</p>}

        <LinksList
          links={links}
          loading={linksLoading}
          error={linksError}
          copiedCode={copiedCode}
          onCopy={handleCopy}
          onRefresh={refreshLinks}
        />
      </main>
      <footer className="site-footer">
        <p>Made By Soham with ❤️</p>
      </footer>
      <p className="visually-hidden" role="status" aria-live="polite">{announcement}</p>
    </div>
  );
}
