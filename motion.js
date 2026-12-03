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
        .from('.stage', { scale: 0.92, opacity: 0.55, duration: 1.05, clearProps: 'transform,opacity' }, 0.12);
    }

    const observer = new IntersectionObserver(context.add('enterProjects', (entries) => {
      const arriving = entries.filter((entry) => entry.isIntersecting);
      if (!arriving.length) return;
      for (const { target } of arriving) observer.unobserve(target);
      gsap.fromTo(arriving.map(({ target }) => target), { y: 13, opacity: 0.8 }, {
        y: 0, opacity: 1, duration: 0.65, stagger: 0.07, ease: 'power3.out', clearProps: 'transform,opacity',
      });
    }), { threshold: 0.2 });

    for (const art of document.querySelectorAll('.project-art, .timeline li, .skills > div')) observer.observe(art);
    return () => observer.disconnect();
  });

  media.add('(min-width: 900px) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
    const scene = document.querySelector('.scene');
    const camera = scene.querySelector('.camera');
    const x = gsap.quickTo(camera, 'rotationY', { duration: 0.65, ease: 'power3.out' });
    const y = gsap.quickTo(camera, 'rotationX', { duration: 0.65, ease: 'power3.out' });
    const center = () => { x(0); y(0); };
    const move = (event) => {
      if (scene.classList.contains('is-dragging')) return center();
      const bounds = scene.getBoundingClientRect();
      x(22 * ((event.clientX - bounds.left) / bounds.width - 0.5));
      y(-16 * ((event.clientY - bounds.top) / bounds.height - 0.5));
    };

    scene.addEventListener('pointermove', move);
    scene.addEventListener('pointerleave', center);
    return () => {
      scene.removeEventListener('pointermove', move);
      scene.removeEventListener('pointerleave', center);
    };
  });
}
