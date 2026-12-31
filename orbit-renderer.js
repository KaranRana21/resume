// Original native WebGL sculpture. No third-party runtime, textures or tracking.
const TAU = Math.PI * 2;
const unit = (v) => {
  const length = Math.hypot(...v) || 1;
  return v.map(x => x / length);
};
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const mid = (a,b)=>unit(a.map((v,i)=>(v+b[i])*.5));
const rgb = (hex) => {
  const n = Number.parseInt(hex.slice(1),16);
  return [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];
};
function rotate(p,a) {
  let [x,y,z]=p;
  let c=Math.cos(a[0]),s=Math.sin(a[0]); [y,z]=[y*c-z*s,y*s+z*c];
  c=Math.cos(a[1]);s=Math.sin(a[1]);[x,z]=[x*c+z*s,-x*s+z*c];
  c=Math.cos(a[2]);s=Math.sin(a[2]);[x,y]=[x*c-y*s,x*s+y*c];
  return [x,y,z];
}
function torus(R,r,start=0,arc=TAU,major=96,minor=14){
  const out=[];
  function v(a,b){
    const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
    return [(R+r*cb)*ca,(R+r*cb)*sa,r*sb,ca*cb,sa*cb,sb];
  }
  for(let i=0;i<major;i++){
    const a=start+arc*i/major,an=start+arc*(i+1)/major;
    for(let j=0;j<minor;j++){
      const b=TAU*j/minor,bn=TAU*(j+1)/minor;
      const q=[v(a,b),v(an,b),v(an,bn),v(a,bn)];
      out.push(...q[0],...q[1],...q[2],...q[0],...q[2],...q[3]);
    }
  }
  return out;
}
function segments(R,r,count,gap,phase=0){
  const out=[];
  const a=TAU/count;
  for(let i=0;i<count;i++) out.push(...torus(R,r,phase+i*a+gap/2,a-gap,Math.ceil(96/count),12));
  return out;
}
function ico(radius,depth=1){
  const t=(1+Math.sqrt(5))/2;
  const base=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(unit);
  const face=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  let faces=face.map(f=>f.map(i=>base[i]));
  for(let i=0;i<depth;i++) faces=faces.flatMap(([a,b,c])=>{
    const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
    return [[a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]];
  });
  const solid=[],wire=[];
  for(const tri of faces){
    const [a,b,c]=tri.map(p=>p.map(x=>x*radius));
    const n=unit(cross(sub(b,a),sub(c,a)));
    for(const p of [a,b,c])solid.push(...p,...n);
    for(const pair of [[a,b],[b,c],[c,a]])for(const p of pair)wire.push(...p.map(x=>x*1.003),...n);
  }
  return {solid,wire};
}
function compile(gl,type,source){
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(s);gl.deleteShader(s);throw new Error(error);}
  return s;
}
const vertex=`
attribute vec3 aPosition; attribute vec3 aNormal;
uniform vec3 uObjectAngles,uSceneAngles,uOffset;
uniform float uAspect;
varying vec3 vNormal,vPosition;
vec3 rot(vec3 p,vec3 a){
  float c=cos(a.x),s=sin(a.x);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);
  c=cos(a.y);s=sin(a.y);p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);
  c=cos(a.z);s=sin(a.z);return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z);
}
void main(){
  vec3 p=rot(rot(aPosition,uObjectAngles)+uOffset,uSceneAngles);
  vPosition=p;vNormal=rot(rot(aNormal,uObjectAngles),uSceneAngles);
  float z=5.7-p.z;
  gl_Position=vec4(p.x*2.60/uAspect,p.y*2.60,(20.1/19.9)*z-4.0/19.9,z);
}`;
const fragment=`
precision mediump float;
varying vec3 vNormal,vPosition;
uniform vec3 uBase,uEmission;uniform float uMetal,uAlpha,uShine;
void main(){
  vec3 N=normalize(vNormal),V=normalize(vec3(0.0,0.0,5.7)-vPosition);
  vec3 key=normalize(vec3(-0.62,0.78,0.95));
  vec3 fill=normalize(vec3(0.85,0.25,0.50));
  vec3 rim=normalize(vec3(0.35,-0.65,-0.85));
  float d=max(dot(N,key),0.0),d2=max(dot(N,fill),0.0);
  float fres=pow(1.0-max(dot(N,V),0.0),3.0);
  vec3 R=reflect(-V,N);
  float strip=pow(max(dot(R,normalize(vec3(-0.65,0.80,0.3))),0.0),30.0);
  float strip2=pow(max(dot(R,normalize(vec3(0.80,0.4,0.70))),0.0),20.0);
  float strip3=pow(max(dot(R,normalize(vec3(0.20,-0.65,0.25))),0.0),24.0);
  vec3 env=vec3(.006,.009,.018)+vec3(1.5,1.75,2.3)*strip+vec3(.95,.22,1.9)*strip2+vec3(.025,.9,2.1)*strip3;
  float sp=pow(max(dot(N,normalize(key+V)),0.0),uShine)+.7*pow(max(dot(N,normalize(fill+V)),0.0),uShine*.6);
  vec3 diffuse=uBase*(.035+d*.35+d2*.14)+uBase*max(dot(N,rim),0.0)*.12;
  vec3 col=mix(diffuse,env*(.28+uBase*.90)+diffuse*.12,uMetal);
  col+=vec3(1.6,1.7,2.1)*sp*1.15+fres*vec3(.035,.09,.38)+uEmission;
  col=pow(1.0-exp(-col*1.24),vec3(.4545));
  gl_FragColor=vec4(col,uAlpha);
}`;
export function createOrbitRenderer(canvas, options={}){
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:!!options.capture,powerPreference:'low-power'});
  if(!gl)throw new Error('WebGL unavailable');
  const program=gl.createProgram(),vs=compile(gl,gl.VERTEX_SHADER,vertex),fs=compile(gl,gl.FRAGMENT_SHADER,fragment);
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  const loc={};
  for(const n of ['uObjectAngles','uSceneAngles','uOffset','uAspect','uBase','uEmission','uMetal','uAlpha','uShine'])loc[n]=gl.getUniformLocation(program,n);
  const pos=gl.getAttribLocation(program,'aPosition'),normal=gl.getAttribLocation(program,'aNormal');
  const buffers=[];
  function mesh(data,mode=gl.TRIANGLES){
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);buffers.push(buffer);
    return {buffer,count:data.length/6,mode};
  }
  const body=ico(.76,1),packet=ico(.09,1);
  const core=mesh(body.solid),edges=mesh(body.wire,gl.LINES),node=mesh(packet.solid);
  const meshes={
    outer:mesh(torus(1.85,.026)),outerSeg:mesh(segments(1.85,.061,12,.075,.10)),
    ringA:mesh(torus(1.47,.044)),ringASeg:mesh(segments(1.47,.108,5,.18,.32)),
    ringARim:mesh(torus(1.51,.017)),
    ringB:mesh(torus(1.18,.035)),ringBSeg:mesh(segments(1.18,.068,7,.14,.05)),
    inner:mesh(torus(.91,.022)),ringBRim:mesh(torus(1.22,.014)),halo:mesh(torus(1.85,.075,0,TAU,96,10))
  };
  const materials={
    titanium:{base:rgb('#6276ac'),emit:[.001,.002,.009],metal:.94,shine:118},
    graphite:{base:rgb('#101b38'),emit:[.002,.003,.012],metal:.86,shine:78},
    violet:{base:rgb('#6754ff'),emit:[.24,.035,1.6],metal:.66,shine:80},
    blue:{base:rgb('#426dff'),emit:[.02,.34,1.8],metal:.55,shine:80},
    amber:{base:rgb('#8c4b72'),emit:[.035,.004,.022],metal:.88,shine:92},
    shell:{base:rgb('#182449'),emit:[.001,.006,.028],metal:.88,shine:76},
    edge:{base:rgb('#4b74ff'),emit:[.04,.22,1.20],metal:.1,shine:42}
  };
  const A=[.98,.32,.15],B=[.52,-1.02,-.30],C=[1.23,.72,.72],I=[.12,.6,.08];
  const zero=[0,0,0];
  gl.clearColor(0,0,0,0);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.useProgram(program);
  gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(normal);
  function draw(obj,angles,material,offset=zero,alpha=1){
    gl.bindBuffer(gl.ARRAY_BUFFER,obj.buffer);
    gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(normal,3,gl.FLOAT,false,24,12);
    gl.uniform3fv(loc.uObjectAngles,angles);gl.uniform3fv(loc.uOffset,offset);
    gl.uniform3fv(loc.uBase,material.base);gl.uniform3fv(loc.uEmission,material.emit);
    gl.uniform1f(loc.uMetal,material.metal);gl.uniform1f(loc.uShine,material.shine);gl.uniform1f(loc.uAlpha,alpha);
    gl.drawArrays(obj.mode,0,obj.count);
  }
  function render(yaw=.20,pitch=-.07,time=0){
    gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program);gl.uniform1f(loc.uAspect,Math.max(.7,canvas.width/canvas.height));gl.uniform3fv(loc.uSceneAngles,[pitch,yaw,.08]);
    const a=[A[0],A[1],A[2]+time*.06],b=[B[0],B[1],B[2]-time*.05],c=[C[0],C[1],C[2]+time*.035];
    draw(meshes.outer,c,materials.graphite);draw(meshes.outerSeg,c,materials.titanium);
    draw(meshes.ringA,a,materials.graphite);draw(meshes.ringASeg,a,materials.titanium);draw(meshes.ringARim,a,materials.blue);
    draw(meshes.ringB,b,materials.graphite);draw(meshes.ringBSeg,b,materials.amber);draw(meshes.ringBRim,b,materials.violet);
    draw(meshes.inner,I,materials.violet);draw(core,[.16+time*.045,.24+time*.07,.28],materials.shell);
    draw(edges,[.16+time*.045,.24+time*.07,.28],materials.edge);
    for(const [R,angles,phase,mat] of [[1.85,c,.65,materials.blue],[1.47,a,2.5,materials.violet],[1.18,b,4.3,materials.amber],[1.85,c,3.72,materials.blue]]){
      const angle=phase+time*.20;const position=rotate([R*Math.cos(angle),R*Math.sin(angle),0],angles);
      draw(node,[time*.2,angle,.2],mat,position);
    }
    // One controlled additive outer glow; the opaque geometry retains depth.
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);
    draw(meshes.halo,c,{...materials.blue,emit:[.07,.16,.5]},zero,.12);
    gl.depthMask(true);gl.disable(gl.BLEND);
  }
  function dispose(){for(const buffer of buffers)gl.deleteBuffer(buffer);gl.deleteProgram(program);}
  return {render,dispose};
}

export function mountOrbit(stage){
  const canvas=stage.querySelector('.orbit-canvas');
  const controls=stage.querySelector('.orbit-controls');
  const rotateButton=stage.querySelector('.orbit-rotate');
  const pauseButton=stage.querySelector('.orbit-pause');
  if(!canvas||!controls||!rotateButton||!pauseButton)throw new Error('Orbit markup missing');
  const renderer=createOrbitRenderer(canvas);
  const compact=matchMedia('(max-width:760px)').matches || matchMedia('(pointer:coarse)').matches;
  let yaw=.20,pitch=-.07,targetYaw=yaw,targetPitch=pitch,phase=0,frame=0,last=0;
  let active=true,visible=true,paused=false,lost=false,drag=null;
  function size(){
    const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,compact?1:1.4);
    const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  }
  function draw(){
    frame=0;if(!active||!visible||document.hidden||lost)return;
    const now=performance.now(),dt=Math.min(.05,(now-(last||now))/1000);last=now;
    if(!paused&&!drag){targetYaw+=dt*.14;phase+=dt;}
    yaw+=(targetYaw-yaw)*.13;pitch+=(targetPitch-pitch)*.16;
    renderer.render(yaw,pitch,phase);
    if(!paused||drag||Math.abs(targetYaw-yaw)>.002||Math.abs(targetPitch-pitch)>.002)schedule();
  }
  function schedule(){
    if(!frame&&active&&visible&&!document.hidden&&!lost)frame=requestAnimationFrame(draw);
  }
  function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;}
  function updatePause(value){paused=value;pauseButton.setAttribute('aria-pressed',String(value));pauseButton.textContent=value?'Resume motion':'Pause motion';schedule();}
  function activate(value){active=value;if(!active)stop();else{size();schedule();}}
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)schedule();else stop();},{threshold:.03});
  observer.observe(stage);
  const ro=new ResizeObserver(()=>{size();schedule();});ro.observe(canvas);
  const visibility=()=>{if(document.hidden)stop();else schedule();};document.addEventListener('visibilitychange',visibility);
  const begin=(e)=>{if(!e.isPrimary||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};try{canvas.setPointerCapture(e.pointerId);}catch(_){};schedule();};
  const move=(e)=>{if(!drag||drag.id!==e.pointerId)return;targetYaw+=(e.clientX-drag.x)*.008;targetPitch=Math.max(-.55,Math.min(.55,targetPitch+(e.clientY-drag.y)*.005));drag.x=e.clientX;drag.y=e.clientY;schedule();};
  const end=()=>{drag=null;schedule();};
  canvas.addEventListener('pointerdown',begin);canvas.addEventListener('pointermove',move);canvas.addEventListener('lostpointercapture',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('pointerup',end);
  const rotateClick=()=>{targetYaw+=Math.PI/3;schedule();}, pauseClick=()=>updatePause(!paused);
  rotateButton.addEventListener('click',rotateClick);pauseButton.addEventListener('click',pauseClick);
  const contextLost=(event)=>{event.preventDefault();lost=true;stop();stage.removeAttribute('data-live');controls.hidden=true;};
  canvas.addEventListener('webglcontextlost',contextLost);
  size();renderer.render(yaw,pitch,phase);
  stage.dataset.live='true';controls.hidden=false;schedule();
  return {activate,isAvailable:()=>!lost,dispose(){stop();observer.disconnect();ro.disconnect();document.removeEventListener('visibilitychange',visibility);
    canvas.removeEventListener('pointerdown',begin);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('lostpointercapture',end);canvas.removeEventListener('pointercancel',end);canvas.removeEventListener('pointerup',end);canvas.removeEventListener('webglcontextlost',contextLost);
    rotateButton.removeEventListener('click',rotateClick);pauseButton.removeEventListener('click',pauseClick);renderer.dispose();stage.removeAttribute('data-live');controls.hidden=true;}};
}
