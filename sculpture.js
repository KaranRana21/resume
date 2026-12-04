let canvas = document.querySelector('.sculpture');
const stage = canvas.closest('.hero-stage');
const controls = stage.querySelector('.sculpture-tools');
const rotate = controls.querySelector('.sculpture-turn');
const meshToggle = controls.querySelector('.sculpture-mesh');
const reset = controls.querySelector('.sculpture-reset');
const preference = matchMedia('(prefers-reduced-motion: reduce)');

try {
  if (!navigator.connection?.saveData) startSculpture();
} catch (error) {
  console.warn('Using the still sculpture.', error);
}

function startSculpture() {
  let renderer;
  try {
    renderer = createWebGLRenderer();
  } catch (error) {
    console.warn('WebGL unavailable. Using projected mesh.', error);
    const replacement = canvas.cloneNode();
    canvas.replaceWith(replacement);
    canvas = replacement;
  }
  const projected = !renderer;
  renderer ??= createProjectedRenderer();
  if (!renderer) return;
  let xray = projected;
  meshToggle.hidden = projected;
  const chapters = [...document.querySelectorAll('[data-scene]')];
  const poses = [[0.35,0.18,0.10], [1.08,-0.42,0.27], [2.28,0.74,0.52],
                 [3.3,-0.55,0.71], [4.08,0.65,0.84], [5.2,-0.25,1.06]];
  let pitch = -0.35, yaw = poses[0][0], aimPitch = pitch, aimYaw = yaw;
  let material = poses[0][2], form = poses[0][1], targetMaterial = material, targetForm = form;
  let chapter = -1, dragYaw = 0, dragPitch = 0, pointer, raf, scrollFrame, onscreen = true, lost = false;
  let boundaries = [];

  function measure() {
    boundaries = chapters.map((element) => element.getBoundingClientRect().top + scrollY);
    syncChapter();
  }

  function syncChapter() {
    scrollFrame = 0;
    const readingLine = scrollY + innerHeight * 0.38;
    const last = poses.length - 1;
    let index = 0;
    while (index < last && readingLine >= boundaries[index + 1]) index++;
    const next = Math.min(last, index + 1);
    const span = boundaries[next] - boundaries[index];
    const progress = preference.matches || span <= 0 ? 0 :
      Math.max(0, Math.min(1, (readingLine - boundaries[index]) / span));
    const blend = progress * progress * (3 - 2 * progress);
    const [turn, distortion, color] = poses[index].map((value, axis) =>
      value + (poses[next][axis] - value) * blend);
    aimYaw = (preference.matches ? poses[0][0] : turn) + dragYaw;
    aimPitch = -0.35 + (preference.matches ? 0 : distortion * 0.5) + dragPitch;
    targetForm = distortion;
    targetMaterial = color;
    if (chapter !== index) {
      chapter = index;
      stage.dataset.chapter = chapters[index].dataset.scene;
    }
    schedule();
  }

  function requestChapter() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(syncChapter);
  }

  let pulseStart = -Infinity;
  let pulseTone = 0;

  function draw() {
    raf = 0;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (!width || !height || lost) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const mobile = width / ratio < 650;
    const scale = mobile ? 2.05 : 3.1;
    const ease = preference.matches ? 1 : 0.16;
    pitch += (aimPitch - pitch) * ease;
    yaw += (aimYaw - yaw) * ease;
    material += (targetMaterial - material) * ease;
    form += (targetForm - form) * ease;
    const elapsed = (performance.now() - pulseStart) / 1000;
    const pulse = preference.matches || elapsed >= 1.25 ? 0 :
      Math.min(1, elapsed * 24) * Math.exp(-elapsed * 3.6);
    renderer({
      width, height, mobile, scale: scale * (1 + pulse * 0.09), pitch, yaw,
      material: material + pulse * (0.1 + pulseTone * 0.075),
      form: form + pulse * 0.32, xray,
    });
    if ((!preference.matches && elapsed < 1.25) || Math.abs(pitch-aimPitch) + Math.abs(yaw-aimYaw) + Math.abs(material-targetMaterial) + Math.abs(form-targetForm) > 0.001) schedule();
  }

  function schedule() {
    if (!raf && onscreen && !lost && !document.hidden) raf = requestAnimationFrame(draw);
  }

  draw();
  stage.dataset.live = projected ? 'projected' : 'webgl';
  controls.hidden = false;
  installInstrument((note) => {
    if (lost) return;
    pulseTone = note;
    pulseStart = performance.now();
    schedule();
  });
  measure();
  document.addEventListener('scroll', requestChapter, { passive: true });
  const resize = new ResizeObserver(measure);
  resize.observe(document.body);
  resize.observe(stage);
  new IntersectionObserver(([entry]) => {
    onscreen = entry.isIntersecting;
    schedule();
  }).observe(stage);
  document.addEventListener('visibilitychange', schedule);
  preference.addEventListener('change', syncChapter);

  rotate.addEventListener('click', () => {
    dragYaw += Math.PI / 3;
    syncChapter();
  });
  meshToggle.addEventListener('click', () => {
    xray = !xray;
    meshToggle.setAttribute('aria-pressed', String(xray));
    schedule();
  });
  reset.addEventListener('click', () => {
    dragPitch = 0;
    dragYaw = 0;
    syncChapter();
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, pitch: dragPitch, yaw: dragYaw };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    dragYaw = pointer.yaw + (event.clientX - pointer.x) * 0.013;
    dragPitch = Math.max(-1.3, Math.min(1.3, pointer.pitch + (event.clientY - pointer.y) * 0.013));
    syncChapter();
  });
  canvas.addEventListener('lostpointercapture', () => { pointer = undefined; });
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    delete stage.dataset.live;
    controls.hidden = true;
  });

}

function installInstrument(onNote) {
  const instrument = controls.querySelector('.sculpture-instrument');
  const status = instrument.querySelector('.instrument-status');
  const AudioPlayer = window.AudioContext || window.webkitAudioContext;
  const notes = [146.83, 174.61, 220, 261.63];
  let audio, voice, request = 0;

  instrument.hidden = false;
  instrument.addEventListener('click', async (event) => {
    const key = event.target.closest('button[data-note]');
    if (!key) return;

    const note = Number(key.dataset.note);
    onNote(note);
    if (!AudioPlayer) {
      status.textContent = 'Audio unavailable. Playing a visual pulse.';
      return;
    }

    const currentRequest = ++request;
    try {
      audio ??= new AudioPlayer();
      if (audio.state !== 'running') await audio.resume();
      if (currentRequest !== request || !instrument.open) return;
      stopNote();

      const now = audio.currentTime;
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.14, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.18);
      gain.connect(audio.destination);

      const base = audio.createOscillator();
      base.type = 'sine';
      base.frequency.value = notes[note];
      base.connect(gain);
      const overtone = audio.createOscillator();
      const overtoneGain = audio.createGain();
      overtone.type = 'sine';
      overtone.frequency.value = notes[note] * 2.01;
      overtoneGain.gain.value = 0.22;
      overtone.connect(overtoneGain).connect(gain);

      const current = { gain, base, overtone, overtoneGain };
      voice = current;
      base.addEventListener('ended', () => {
        base.disconnect();
        overtone.disconnect();
        overtoneGain.disconnect();
        gain.disconnect();
        if (voice === current) voice = undefined;
      }, { once: true });
      for (const oscillator of [base, overtone]) {
        oscillator.start(now);
        oscillator.stop(now + 1.2);
      }
      status.textContent = '';
    } catch {
      status.textContent = 'Audio unavailable. Playing a visual pulse.';
    }
  });

  instrument.addEventListener('toggle', () => {
    if (instrument.open) return;
    request++;
    stopNote();
  });

  function stopNote() {
    if (!voice) return;
    const { gain, base, overtone } = voice;
    voice = undefined;
    const now = audio.currentTime;
    gain.gain.setTargetAtTime(0, now, 0.018);
    base.stop(now + 0.07);
    overtone.stop(now + 0.07);
  }
}

function createWebGLRenderer() {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) return null;

  const program = gl.createProgram();
  attach(gl.VERTEX_SHADER, `
    attribute vec3 position, normal;
    attribute float ridge;
    uniform vec2 angle;
    uniform vec2 frame;
    uniform vec2 offset;
    uniform float shape;
    varying vec3 n, v;
    varying float grain;

    vec3 turn(vec3 p) {
      float cx = cos(angle.x), sx = sin(angle.x);
      float cy = cos(angle.y), sy = sin(angle.y);
      p = vec3(cy*p.x + sy*p.z, p.y, cy*p.z - sy*p.x);
      return vec3(p.x, cx*p.y - sx*p.z, sx*p.y + cx*p.z);
    }

    void main() {
      float twist = position.y * shape * 1.65;
      float ct = cos(twist), st = sin(twist);
      vec3 warped = vec3(ct * position.x - st * position.z, position.y,
                        st * position.x + ct * position.z);
      warped.x *= 1.0 + shape * 0.17;
      warped.y *= 1.0 - shape * 0.12;
      vec3 p = turn(warped);
      float w = 5.5 - p.z;
      gl_Position = vec4(p.xy * frame + offset * w, w - 1.0, w);
      vec3 surfaceNormal = vec3(ct * normal.x - st * normal.z, normal.y,
                               st * normal.x + ct * normal.z);
      surfaceNormal.y -= shape * 1.65 *
                         (surfaceNormal.z * warped.x - surfaceNormal.x * warped.z);
      n = turn(surfaceNormal);
      v = vec3(0.0, 0.0, 5.5) - p;
      grain = ridge;
    }
  `);
  attach(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec3 n, v;
    varying float grain;
    uniform float tint;
    uniform bool xray;

    void main() {
      vec3 N = normalize(n), V = normalize(v), R = reflect(-V, N);
      float facing = max(dot(N,V),0.0);
      float rim = pow(1.0-facing, 2.5);
      float light = max(dot(N,normalize(vec3(-0.6,1.0,0.8))),0.0);
      float key = pow(max(dot(R,normalize(vec3(-0.3,0.7,0.65))),0.0), 9.0);
      float strip = pow(max(0.0,1.0-abs(R.y-R.x*0.48)), 14.0);
      float ridges = 0.84 + 0.16*cos(grain*6.2831853);
      vec3 hue = mix(vec3(0.31,0.12,0.92),vec3(0.38,0.91,1.0),smoothstep(-0.65,0.85,R.x));
      vec3 spectral = 0.54 + 0.46 * cos(6.283185 *
                      (vec3(0.0,0.34,0.67) + tint + R.y * 0.22 + facing * 0.17));
      hue = mix(hue, spectral, 0.7);
      vec3 color = (vec3(0.095,0.075,0.17) + hue*(light*0.46+rim*0.65))*ridges;
      color += vec3(0.9,0.82,1.0)*key*0.92 + hue*strip*0.45;
      gl_FragColor = xray
        ? vec4(mix(hue,vec3(0.85,0.9,1.0),0.45),0.13 + rim * 0.26)
        : vec4(color,1.0);
    }
  `);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);

  const { vertices, indices, wires } = makeKnot();
  const mesh = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  for (const [name, size, offset] of [['position',3,0], ['normal',3,12], ['ridge',1,24]]) {
    const index = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, size, gl.FLOAT, false, 28, offset);
  }
  const solidElements = gl.createBuffer();
  const wireElements = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, solidElements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wireElements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, wires, gl.STATIC_DRAW);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  const angle = gl.getUniformLocation(program, 'angle');
  const frame = gl.getUniformLocation(program, 'frame');
  const offset = gl.getUniformLocation(program, 'offset');
  const shape = gl.getUniformLocation(program, 'shape');
  const tint = gl.getUniformLocation(program, 'tint');
  const renderMode = gl.getUniformLocation(program, 'xray');
  return ({ width, height, mobile, scale, pitch, yaw, material, form, xray }) => {
    gl.viewport(0, 0, width, height);
    gl.uniform1f(tint, material);
    gl.uniform1f(shape, form);
    gl.uniform2f(angle, pitch, yaw);
    gl.uniform2f(frame, scale * height / width, scale);
    gl.uniform2f(offset, 0, mobile ? 0.18 : 0.03);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (xray) {
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
    } else {
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
    }
    gl.uniform1i(renderMode, Number(xray));
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, xray ? wireElements : solidElements);
    gl.drawElements(xray ? gl.LINES : gl.TRIANGLES, xray ? wires.length : indices.length, gl.UNSIGNED_SHORT, 0);
  };

  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
}

function createProjectedRenderer() {
  const context = canvas.getContext('2d');
  if (!context) return null;
  const { vertices, wires } = makeKnot();
  const points = new Float32Array(vertices.length / 7 * 2);

  return ({ width, height, mobile, scale, pitch, yaw, material, form }) => {
    const cx = Math.cos(pitch), sx = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (let i = 0; i < vertices.length / 7; i++) {
      const x = vertices[i * 7], y = vertices[i * 7 + 1], z = vertices[i * 7 + 2];
      const twist = y * form * 1.65;
      const tx = (Math.cos(twist) * x - Math.sin(twist) * z) * (1 + form * 0.17);
      const ty = y * (1 - form * 0.12);
      const tz = Math.sin(twist) * x + Math.cos(twist) * z;
      const rx = cy * tx + sy * tz;
      const rz = cy * tz - sy * tx;
      const depth = 5.5 - (sx * ty + cx * rz);
      const focal = scale * height / (2 * depth);
      points[i * 2] = width / 2 + rx * focal;
      points[i * 2 + 1] = height * (mobile ? 0.41 : 0.485) - (cx * ty - sx * rz) * focal;
    }
    context.clearRect(0, 0, width, height);
    const shimmer = context.createLinearGradient(0, height * 0.2, width, height * 0.75);
    shimmer.addColorStop(0, `hsla(${270 + material * 115}, 100%, 72%, .34)`);
    shimmer.addColorStop(0.55, 'rgba(231,218,255,.64)');
    shimmer.addColorStop(1, `hsla(${183 + material * 130}, 100%, 68%, .32)`);
    context.strokeStyle = shimmer;
    context.lineWidth = Math.max(0.7, Math.min(1.1, width / 750));
    context.beginPath();
    for (let i = 0; i < wires.length; i += 2) {
      const a = wires[i] * 2, b = wires[i + 1] * 2;
      context.moveTo(points[a], points[a + 1]);
      context.lineTo(points[b], points[b + 1]);
    }
    context.stroke();
  };
}

function makeKnot() {
  const rings = 256, sides = 36, tau = Math.PI * 2;
  const vertices = [], indices = [], wires = [];
  const center = (t) => {
    const radius = 1.02 + 0.47 * Math.cos(3*t);
    return [radius * Math.cos(2*t), radius * Math.sin(2*t), 0.58 * Math.sin(3*t)];
  };
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = (v) => {
    const length = Math.hypot(...v);
    return v.map((x) => x / length);
  };

  for (let i = 0; i <= rings; i++) {
    const t = tau * i / rings;
    const p = center(t), before = center(t - 0.001), after = center(t + 0.001);
    const tangent = unit(after.map((x,j) => x-before[j]));
    const a = unit(cross(tangent,[0,0,1])), b = cross(tangent,a);

    for (let j = 0; j <= sides; j++) {
      const theta = tau * j / sides;
      const c = Math.cos(theta), s = Math.sin(theta);
      const twist = 0.9 + 0.1 * Math.sin(6*theta + 3*t);
      const normal = unit(a.map((x,k) => x*c/0.29 + b[k]*s/0.23));
      const position = p.map((x,k) => x + twist*(a[k]*0.29*c + b[k]*0.23*s));
      vertices.push(...position,...normal,18*j/sides);
      if (i === rings || j === sides) continue;
      const start = i*(sides+1)+j, next = start+sides+1;
      indices.push(start,next,start+1,start+1,next,next+1);
      if (j % 2 === 0) wires.push(start,next);
      if (i % 4 === 0) wires.push(start,start+1);
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices), wires: new Uint16Array(wires) };
}
