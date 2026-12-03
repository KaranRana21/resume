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

const assemblyControl = document.querySelector('.assembly-control');
assemblyControl.hidden = false;
assemblyControl.addEventListener('click', () => {
  const expanded = assemblyControl.getAttribute('aria-pressed') === 'true';
  assemblyControl.setAttribute('aria-pressed', String(!expanded));
});
