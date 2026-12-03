const filters = document.querySelector('.filters');
const projects = [...document.querySelectorAll('.project')];
const status = document.querySelector('#filter-status');

filters.hidden = false;
filters.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-filter]');
  if (!button) return;

  const category = button.dataset.filter;
  for (const option of filters.querySelectorAll('button')) {
    option.setAttribute('aria-pressed', String(option === button));
  }

  let visibleCount = 0;
  for (const project of projects) {
    project.hidden = category !== 'all' && project.dataset.category !== category;
    visibleCount += Number(!project.hidden);
  }
  status.textContent = `${visibleCount} ${visibleCount === 1 ? 'project' : 'projects'} shown`;
});

const heroArt = document.querySelector('.hero-art');
const layerControls = heroArt.querySelector('.layer-controls');
const layerButtons = layerControls.querySelectorAll('button');
const layerNotes = heroArt.querySelectorAll('[data-note]');

layerControls.hidden = false;
layerControls.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-layer]');
  if (!button || button.getAttribute('aria-pressed') === 'true') return;

  heroArt.dataset.layer = button.dataset.layer;
  for (const option of layerButtons) {
    option.setAttribute('aria-pressed', String(option === button));
  }
  for (const note of layerNotes) {
    note.hidden = note.dataset.note !== button.dataset.layer;
  }
});
