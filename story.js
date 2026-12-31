// Native scrolling and accessible chapter anchors remain the primary experience.
const root=document.documentElement;
const indicator=document.querySelector('.reading-progress span');
const nav=[...document.querySelectorAll('.story-nav a[href^="#"]')];
const chapters=[...document.querySelectorAll('.journey-index a[href^="#"]')];
function bindIndex(items){
  const targets=items.map(link=>({link,target:document.querySelector(link.getAttribute('href'))})).filter(x=>x.target);
  return ()=> {
    let active=null;
    const threshold=innerHeight*.35;
    for(const item of targets)if(item.target.getBoundingClientRect().top<=threshold)active=item;
    for(const item of targets){if(active===item)item.link.setAttribute('aria-current','location');else item.link.removeAttribute('aria-current');}
  };
}
const navState=bindIndex(nav);
const chapterState=bindIndex(chapters);
let frame=0;
function update(){
  frame=0;
  const extent=Math.max(1,root.scrollHeight-innerHeight);
  indicator?.style.setProperty('--read-progress',String(Math.min(1,Math.max(0,scrollY/extent))));
  navState();chapterState();
}
function request(){if(!frame)frame=requestAnimationFrame(update);}
addEventListener('scroll',request,{passive:true});
addEventListener('resize',request,{passive:true});
addEventListener('pageshow',request);
request();
const motion=matchMedia('(prefers-reduced-motion: no-preference)');
// Decorative chapter motion only. Text, proofs and actions are never hidden.
function enhance(){
  if(!motion.matches||navigator.connection?.saveData||document.hidden)return;
  const script=document.createElement('script');script.src=new URL('./vendor/gsap-3.15.1.min.js',import.meta.url).href;
  script.addEventListener('load',()=>{
    const gsap=window.gsap;if(!gsap)return;
    const media=gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)',(context)=>{
      const seen=new WeakSet();
      const elements=[...document.querySelectorAll('.chapter-year,.system-visual')];
      const onEnter=context.add('onEnter',entries=>{
        for(const entry of entries){
          if(!entry.isIntersecting||seen.has(entry.target)||document.hidden)continue;
          seen.add(entry.target);observer.unobserve(entry.target);
          gsap.from(entry.target,{y:13,opacity:.78,duration:.72,ease:'power3.out',clearProps:'transform,opacity'});
        }
      });
      const observer=new IntersectionObserver(onEnter,{threshold:.22});
      elements.forEach(el=>observer.observe(el));
      return ()=>observer.disconnect();
    });
  },{once:true});
  document.head.append(script);
}
requestAnimationFrame(()=>requestAnimationFrame(enhance));
