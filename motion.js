const preference = matchMedia('(prefers-reduced-motion: no-preference)');

function startMotionEnhancement() {
  if (!preference.matches || navigator.connection?.saveData || document.hidden) return;
  const script = document.createElement('script');
  script.src = new URL('./vendor/gsap-3.15.1.min.js', import.meta.url).href;
  script.addEventListener('load', () => {
    if (!window.gsap) return;
    const gsap = window.gsap;
    const media = gsap.matchMedia();
    const hero = document.querySelector('.hero-visual');
    const object = document.querySelector('.atlas-object');
    const isAtlas = () => document.documentElement.dataset.theme === 'atlas';

    media.add('(prefers-reduced-motion: no-preference)', () => {
      if (scrollY > 50 || location.hash || document.hidden) return;
      // Meaningful information is never hidden; only the decorative assembly moves.
      if (isAtlas()) {
        const timeline = gsap.timeline({ defaults:{ease:'power3.out'} });
        timeline.from('.atlas-svg', { y:9, opacity:.74, duration:.85,
          clearProps:'transform,opacity' },0);
        timeline.from('.stage', { y:6, opacity:.82, duration:.55, stagger:.065,
          clearProps:'transform,opacity' }, .1);
      } else {
        gsap.from('.stage', { y:6, opacity:.78, duration:.55, stagger:.065,
          ease:'power2.out', clearProps:'transform,opacity' });
      }
    });

    if (hero && object) media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      let bounds = null;
      const x = gsap.quickTo(object,'x',{duration:.45,ease:'power3.out'});
      const y = gsap.quickTo(object,'y',{duration:.45,ease:'power3.out'});
      const rotation = gsap.quickTo(object,'rotation',{duration:.45,ease:'power3.out'});
      const enter = () => { if (isAtlas()) bounds = hero.getBoundingClientRect(); };
      const reset = () => { bounds = null; x(0); y(0); rotation(0); };
      const move = (event) => {
        if (!isAtlas() || document.hidden || !bounds) return;
        const px = Math.max(-1,Math.min(1,(event.clientX-bounds.left)/bounds.width*2-1));
        const py = Math.max(-1,Math.min(1,(event.clientY-bounds.top)/bounds.height*2-1));
        x(px*5); y(py*5); rotation(px*1.35);
      };
      hero.addEventListener('pointerenter',enter);
      hero.addEventListener('pointermove',move,{passive:true});
      hero.addEventListener('pointerleave',reset);
      window.addEventListener('resize',reset,{passive:true});
      document.addEventListener('visibilitychange',reset);
      document.addEventListener('portfolio-theme-change',reset);
      return () => {
        hero.removeEventListener('pointerenter',enter);
        hero.removeEventListener('pointermove',move);
        hero.removeEventListener('pointerleave',reset);
        window.removeEventListener('resize',reset);
        document.removeEventListener('visibilitychange',reset);
        document.removeEventListener('portfolio-theme-change',reset);
        gsap.killTweensOf(object);
        gsap.set(object,{clearProps:'transform'});
      };
    });
  }, { once: true });
  document.head.append(script);
}

// Do not compete with the critical CSS, font or first paint.
requestAnimationFrame(() => requestAnimationFrame(startMotionEnhancement));
