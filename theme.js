// Local appearance preference; no cookies, external calls or tracking.
(() => {
  const root = document.documentElement;
  const color = document.querySelector('meta[name="theme-color"]');
  const key = 'kr-portfolio-theme';
  let theme = 'editorial';
  try {
    if (localStorage.getItem(key) === 'dark') theme = 'dark';
  } catch (_) {
    // Storage unavailable: the default and session-only toggle still work.
  }
  function setTheme(value) {
    theme = value === 'dark' ? 'dark' : 'editorial';
    root.dataset.theme = theme;
    if (color) color.content = theme === 'dark' ? '#111411' : '#f4f0e6';
    const toggle = document.querySelector('.theme-toggle');
    if (toggle) toggle.setAttribute('aria-pressed', String(theme === 'dark'));
  }
  setTheme(theme);
  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('.theme-toggle');
    if (!toggle) return;
    setTheme(theme);
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      setTheme(theme === 'dark' ? 'editorial' : 'dark');
      try { localStorage.setItem(key, theme); } catch (_) {}
    });
  }, { once: true });
})();
