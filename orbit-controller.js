// The static poster is the complete first frame. The renderer is an optional enhancement.
const stage=document.querySelector('.orbit-instrument');
if(stage){
  const root=document.documentElement;
  const enable=stage.querySelector('.orbit-enable');
  const controls=stage.querySelector('.orbit-controls');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const fine=matchMedia('(hover:hover) and (pointer:fine)');
  const constrained=()=>navigator.connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory < 4);
  let visible=false,manual=false,runtime=null,loading=false,failed=false,ready=false;
  const current=()=>root.dataset.theme==='orbit';
  async function activate(){
    if(runtime||loading||failed||!visible||!current()||document.hidden||reduce.matches)return;
    loading=true;enable.hidden=true;
    try{
      const module=await import('./orbit-renderer.js');
      if(!current()||document.hidden||reduce.matches||!visible){loading=false;update();return;}
      runtime=module.mountOrbit(stage);
    }catch(error){
      failed=true;stage.removeAttribute('data-live');
      // Poster remains a complete fallback; never obscure content.
      if(manual){enable.hidden=false;enable.textContent='3D unavailable';enable.disabled=true;}
    }finally{loading=false;update();}
  }
  function update(){
    const active=current()&&visible&&!document.hidden&&!reduce.matches;
    if(runtime){
      const usable=runtime.isAvailable();
      runtime.activate(active&&usable);
      if(active&&usable){stage.dataset.live='true';controls.hidden=false;}
      else{stage.removeAttribute('data-live');controls.hidden=true;}
      return;
    }
    if(!current()||failed||reduce.matches){if(!failed||!manual)enable.hidden=true;return;}
    if(!ready||loading)return;
    const auto=fine.matches&&!constrained();
    enable.hidden=auto;
    // On touch/low-resource devices, 3D is a deliberate opt-in.
    if(active&&(auto||manual))activate();
  }
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update();},{threshold:.05});
  observer.observe(stage);
  enable.addEventListener('click',()=>{manual=true;update();});
  document.addEventListener('portfolio-theme-change',update);
  document.addEventListener('visibilitychange',update);
  reduce.addEventListener('change',update);
  fine.addEventListener('change',update);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{ready=true;update();}));
}
