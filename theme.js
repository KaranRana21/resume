// Local appearance preference; no cookies, external calls or tracking.
(() => {
  const root = document.documentElement;
  const color = document.querySelector('meta[name="theme-color"]');
  const key = 'kr-portfolio-design-v2';
  const themes = { atlas:'#11161b', editorial:'#f4f0e6', dark:'#111411' };
  let theme = 'atlas';
  try {
    const saved = localStorage.getItem(key);
    if (Object.hasOwn(themes, saved)) theme = saved;
  } catch (_) {
    // Storage unavailable: default and session-only selection still work.
  }
  function setTheme(value) {
    theme = Object.hasOwn(themes, value) ? value : 'atlas';
    root.dataset.theme = theme;
    if (color) color.content = themes[theme];
    const selector = document.querySelector('.theme-select');
    if (selector) selector.value = theme;
    document.dispatchEvent(new Event('portfolio-theme-change'));
  }
  setTheme(theme);
  document.addEventListener('DOMContentLoaded', () => {
    const selector = document.querySelector('.theme-select');
    if (!selector) return;
    setTheme(theme);
    selector.hidden = false;
    selector.addEventListener('change', () => {
      setTheme(selector.value);
      try { localStorage.setItem(key, theme); } catch (_) {}
    });
  }, { once: true });
})();
