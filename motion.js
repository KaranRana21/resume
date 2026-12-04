const motionPreference = window.matchMedia('(prefers-reduced-motion: no-preference)');

if (motionPreference.matches && !navigator.connection?.saveData) {
  const runtime = document.createElement('script');
  runtime.src = new URL('./vendor/gsap-3.15.1.min.js', import.meta.url).href;
  runtime.addEventListener('load', startMotion, { once: true });
  document.head.append(runtime);
}

function startMotion() {
  const gsap = window.gsap;
  const media = gsap.matchMedia();

  media.add('(prefers-reduced-motion: no-preference)', (context) => {
    if (window.scrollY < 100 && !location.hash) {
      gsap.timeline({ defaults: { ease: 'power3.out' } })
        .from('#hero-title > *', { y: 15, opacity: 0.75, stagger: 0.08, duration: 0.75, clearProps: 'transform,opacity' })
        .from('.hero-picture', { scale: 1.055, duration: 1.25, clearProps: 'transform' }, 0);
    }

    const observer = new IntersectionObserver(context.add('enterProjects', (entries) => {
      const arriving = entries.filter((entry) => entry.isIntersecting);
      if (!arriving.length) return;
      for (const { target } of arriving) observer.unobserve(target);
      gsap.fromTo(arriving.map(({ target }) => target), { y: 13, opacity: 0.8 }, {
        y: 0, opacity: 1, duration: 0.65, stagger: 0.07, ease: 'power3.out', clearProps: 'transform,opacity',
      });
    }), { threshold: 0.2 });

    for (const item of document.querySelectorAll('.metrics dd, .project-body, .timeline li, .skills > div, .contact h2')) observer.observe(item);
    return () => observer.disconnect();
  });

}
