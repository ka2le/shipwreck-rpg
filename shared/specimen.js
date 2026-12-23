import {viewCreature} from './creature-viewer.js';
import markup from './specimen.html?raw';

// Each study imports only its own GLBs. Changing shells keeps the same camera
// and updates both the reference and the downloadable file.
export function study({section, models, animated = true, ...options}) {
  document.body.insertAdjacentHTML('beforeend', markup);
  document.querySelector('header a').hash = section;
  const choices = document.getElementById('models');
  if (Object.keys(models).length < 2) choices.remove();
  else for (const [id, model] of Object.entries(models)) {
    const button = document.createElement('button');
    button.textContent = model.label;
    button.dataset.model = id;
    choices.append(button);
  }
  if (!animated) {
    document.getElementById('motion').remove();
    document.getElementById('space').remove();
  }
  function showLinks(entry) {
    const download = document.getElementById('download');
    download.href = entry.url;
    download.download = entry.filename;
    const image = document.querySelector('#reference img');
    image.alt = entry.name + ' concept';
    image.src = entry.reference;
  }
  showLinks(Object.values(models)[0]);
  viewCreature({...options, models, inspect: true, onChoose: showLinks});
}
