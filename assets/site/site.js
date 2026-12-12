'use strict';

function enableCommandCopy(button) {
  const code = document.getElementById(button.dataset.copy);
  const status = document.getElementById('copy-status');
  const label = button.textContent;
  let reset;
  button.hidden = false;
  button.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = 'Copied';
      status.textContent = 'Commands copied to clipboard.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = 'Use your copy shortcut';
      status.textContent = 'Commands selected. Use your browser’s copy command.';
    }
    reset = setTimeout(() => {
      button.textContent = label;
      status.textContent = '';
    }, 3000);
  });
}

function enableCatalog(controls) {
  const search = controls.querySelector('input');
  const category = controls.querySelector('select');
  const count = controls.querySelector('output');
  const empty = document.querySelector('.no-results');
  const normalize = value => value.toLowerCase().replace(/[-_]/g, ' ');
  const groups = [...document.querySelectorAll('.directory-group')].map(group => ({
    group,
    items: [...group.querySelectorAll('li')].map(item => {
      const link = item.querySelector('a');
      const widgets = item.dataset.widgets || '';
      const terms = widgets.replace(/([a-z])([A-Z])/g, '$1 $2');
      const text = normalize([link.textContent, link.getAttribute('href'), widgets, terms].join(' '));
      return { item, text };
    }),
  }));

  function filter() {
    const words = normalize(search.value).trim().split(/\s+/);
    let total = 0;
    for (const { group, items } of groups) {
      let matches = 0;
      const inCategory = !category.value || category.value === group.id;
      for (const { item, text } of items) {
        const match = inCategory && words.every(word => text.includes(word));
        if (item.hidden === match) item.hidden = !match;
        if (match) matches++;
      }
      group.hidden = matches === 0;
      total += matches;
    }
    count.textContent = total + (total === 1 ? ' showcase' : ' showcases');
    empty.hidden = total !== 0;
  }

  search.addEventListener('input', filter);
  category.addEventListener('change', filter);
  empty.querySelector('button').addEventListener('click', () => {
    search.value = '';
    category.value = '';
    filter();
    search.focus();
  });
  window.addEventListener('pageshow', filter);
  controls.hidden = false;
  filter();
}

const copyButton = document.querySelector('[data-copy]');
if (copyButton) enableCommandCopy(copyButton);
const catalog = document.querySelector('.catalog-tools');
if (catalog) enableCatalog(catalog);

// A manual gallery keeps the scene still until the visitor turns the page.
function enableGameGallery(gallery) {
  const scenes = [...gallery.querySelectorAll('.scene')];
  const controls = gallery.querySelector('.gallery-controls');
  const [previous, next] = controls.querySelectorAll('button');
  const status = controls.querySelector('output');
  let index = 0;
  function show(n) {
    index = (n + scenes.length) % scenes.length;
    scenes.forEach((scene, i) => { scene.hidden = i !== index; });
    const name = scenes[index].querySelector('h3').textContent;
    status.textContent = String(index + 1).padStart(2, '0') + ' / ' + String(scenes.length).padStart(2, '0');
    status.setAttribute('aria-label', name + ', ' + (index + 1) + ' of ' + scenes.length);
  }
  previous.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  show(0);
  controls.hidden = false;
}
const gallery = document.querySelector('.game-gallery');
if (gallery) enableGameGallery(gallery);
