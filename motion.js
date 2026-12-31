const preference = matchMedia('(prefers-reduced-motion: no-preference)');

if (preference.matches && !navigator.connection?.saveData && !document.hidden) {
  const script = document.createElement('script');
  script.src = new URL('./vendor/gsap-3.15.1.min.js', import.meta.url).href;
  script.addEventListener('load', () => {
    if (!window.gsap) return;
    const media = window.gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      if (scrollY > 50 || location.hash || document.hidden) return;
      // Only the decorative diagram moves. Copy and controls are always visible.
      window.gsap.from('.stage', { y: 6, opacity: .78, duration: .55,
        stagger: .065, ease: 'power2.out', clearProps: 'transform,opacity' });
    });
  }, { once: true });
  document.head.append(script);
}
