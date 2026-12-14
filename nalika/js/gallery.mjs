import { examples, examplePrefix } from './workspace/examples.mjs?v=4.0.0-alpha.23';

const $ = (selector) => document.querySelector(selector);
const { t, number, rtl } = window.NalikaLocale;
const viewer = $('#g-viewer');
const cards = examples.map(({ key }) => document.getElementById(key));
let index = 0;

// The gallery shares the theme and language controls with the dashboard.
document.addEventListener('DOMContentLoaded', () => {
  for (const el of document.querySelectorAll('.nk-theme-standalone,.nk-language-alone')) {
    el.classList.remove('nk-theme-standalone', 'nk-language-alone');
    $('.g-pickers').append(el);
  }
});
function progress() {
  let count = 0;
  $('.g-meter').replaceChildren();
  try {
    for (const card of cards) {
      const done = sessionStorage.getItem(examplePrefix(card.id) + 'complete') === 'true';
      if (done) count++;
      card.querySelector('.g-done').hidden = !done;
      const segment = document.createElement('span');
      segment.classList.toggle('is-done', done);
      $('.g-meter').append(segment);
    }
    $('#g-count').textContent = t('{0} of {1} completed')
      .replace('{0}', number(count))
      .replace('{1}', number(cards.length));
  } catch {
    $('.g-progress').hidden = true;
    $('.g-note span').textContent = t('Storage unavailable. Progress lasts until you leave this page.');
  }
}
function select(position) {
  index = (position + cards.length) % cards.length;
  const card = cards[index],
    item = examples[index];
  $('#g-title').textContent = t(item.title);
  $('#g-position').textContent = number(index + 1) + ' / ' + number(cards.length);
  $('#g-description').textContent = t(item.hint);
  const image = card.querySelector('.g-shot').cloneNode(true);
  for (const img of image.querySelectorAll('img')) {
    img.alt = t(item.title);
    const picture = document.createElement('picture');
    const phone = document.createElement('source');
    phone.media = '(max-width:760px)';
    phone.srcset = img.src.replace('-' + img.className + '.png', '-phone-' + img.className + '.png');
    img.replaceWith(picture);
    picture.append(phone, img);
  }
  $('.g-image').replaceChildren(image);
  viewer.scrollTop = 0;
  $('#g-source').href =
    'https://github.com/puikinsh/nalika/blob/showcase-alpha-23/nalika/js/workspace/' + item.source;
  $('#g-viewer .g-primary').href = card.querySelector('.g-launch').href;
}
for (const [i, card] of cards.entries()) {
  card.querySelector('button').addEventListener('click', () => {
    select(i);
    viewer.showModal();
  });
}
viewer.querySelector('header button').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', (event) => {
  const button = event.target.closest('[data-step]');
  if (button) select(index + Number(button.dataset.step));
  if (event.target === viewer) {
    const r = viewer.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      viewer.close();
  }
});
viewer.addEventListener('keydown', (event) => {
  if (event.target.closest('.g-image') || event.altKey || event.metaKey || event.ctrlKey) return;
  if (['ArrowRight', 'ArrowLeft'].includes(event.key)) {
    event.preventDefault();
    select(index + ((event.key === 'ArrowRight') !== rtl ? 1 : -1));
  }
});
progress();
addEventListener('pageshow', progress);
