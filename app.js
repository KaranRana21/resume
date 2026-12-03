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

document.querySelector('.hero-actions .primary').addEventListener('click', () => filterProjects('all'));

const disciplines = document.querySelector('.hero-disciplines');
disciplines.hidden = false;
disciplines.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-project-category]');
  if (link) filterProjects(link.dataset.projectCategory);
});
