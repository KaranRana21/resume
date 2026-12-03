const filters = document.querySelector('.filters');
const projects = [...document.querySelectorAll('.project')];
const status = document.querySelector('#filter-status');

filters.hidden = false;
filters.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-filter]');
  if (button) filterProjects(button.dataset.filter);
});

function filterProjects(category) {
  for (const option of filters.querySelectorAll('button')) {
    option.setAttribute('aria-pressed', String(option.dataset.filter === category));
  }

  let visibleCount = 0;
  for (const project of projects) {
    project.hidden = category !== 'all' && project.dataset.category !== category;
    visibleCount += Number(!project.hidden);
  }
  status.textContent = `${visibleCount} ${visibleCount === 1 ? 'project' : 'projects'} shown`;
}

const heroArt = document.querySelector('.hero-art');
const layerControls = heroArt.querySelector('.layer-controls');
const layerButtons = layerControls.querySelectorAll('button');
const layerNotes = heroArt.querySelectorAll('[data-note]');
const layerWork = heroArt.querySelector('.layer-work');
const workLabels = {
  frontend: 'View frontend projects',
  wordpress: 'View WordPress projects',
  hosting: 'View hosting projects',
};

layerControls.hidden = false;
layerWork.hidden = false;
layerControls.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-layer]');
  if (!button || button.getAttribute('aria-pressed') === 'true') return;

  heroArt.dataset.layer = button.dataset.layer;
  layerWork.textContent = workLabels[button.dataset.layer];
  for (const option of layerButtons) {
    option.setAttribute('aria-pressed', String(option === button));
  }
  for (const note of layerNotes) {
    note.hidden = note.dataset.note !== button.dataset.layer;
  }
});
layerWork.addEventListener('click', () => filterProjects(heroArt.dataset.layer));

const scene = heroArt.querySelector('.scene');
const orbit = scene.querySelector('.orbit');
const orbitControls = heroArt.querySelector('.orbit-controls');
const reset = orbitControls.querySelector('[data-turn="0"]');
let yaw = 0;
let pitch = 0;
let drag;

orbitControls.hidden = false;
scene.classList.add('can-orbit');
setOrbit(0, 0);

function setOrbit(nextYaw, nextPitch) {
  yaw = Math.max(-70, Math.min(70, nextYaw));
  pitch = Math.max(-24, Math.min(24, nextPitch));
  orbit.style.setProperty('--yaw', `${yaw}deg`);
  orbit.style.setProperty('--pitch', `${pitch}deg`);
  reset.setAttribute('aria-disabled', String(yaw === 0 && pitch === 0));
}

orbitControls.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-turn]');
  if (!button || button.getAttribute('aria-disabled') === 'true') return;
  const turn = Number(button.dataset.turn);
  setOrbit(turn ? yaw + turn * 35 : 0, turn ? pitch : 0);
});

scene.addEventListener('pointerdown', (event) => {
  if (drag || !event.isPrimary || event.button !== 0) return;
  drag = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    yaw,
    pitch,
  };
  scene.setPointerCapture(event.pointerId);
  scene.classList.add('is-dragging');
});

scene.addEventListener('pointermove', (event) => {
  if (!drag || event.pointerId !== drag.id) return;
  setOrbit(drag.yaw + (event.clientX - drag.x) * 0.45, drag.pitch - (event.clientY - drag.y) * 0.22);
});

scene.addEventListener('lostpointercapture', (event) => {
  if (!drag || event.pointerId !== drag.id) return;
  drag = undefined;
  scene.classList.remove('is-dragging');
});
