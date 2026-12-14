// A single live region keeps repeated previews from stacking over the controls.
const region = document.createElement('div');
region.className = 'nk-notices';
region.setAttribute('role', 'status');
document.body.append(region);
let timer;
document.addEventListener('click', (event) => {
  const trigger = event.target.closest('.notification-bt button');
  if (!trigger) return;
  clearTimeout(timer);
  const id = trigger.id;
  const notice = document.createElement('button');
  notice.className = 'nk-notice';
  notice.type = 'button';
  region.toggleAttribute('data-alternate', id.endsWith('Position'));
  notice.classList.toggle('nk-wide', id.endsWith('Width'));
  notice.classList.toggle('nk-big', id.startsWith('large'));
  notice.classList.toggle('nk-small', id.startsWith('mini'));
  notice.classList.toggle('nk-animated', id.endsWith('Animation'));
  const icon = document.createElement('i');
  const tone = id.match(/Info|Warning|Success|Error/)?.[0] || 'Default';
  icon.className =
    'bi bi-' +
    {
      Info: 'info-circle',
      Warning: 'exclamation-triangle',
      Success: 'check-circle',
      Error: 'x-circle',
      Default: 'bell',
    }[tone];
  icon.setAttribute('aria-hidden', 'true');
  if (id.endsWith('Image')) {
    const image = new Image(32, 32);
    image.src = 'img/notification/4.svg';
    image.alt = '';
    notice.append(image);
  } else if (!id.endsWith('NoIcon')) notice.append(icon);
  const label = document.createElement('span');
  label.textContent = id.endsWith('CustomTitle')
    ? NalikaLocale.t('Workspace settings') + ' · ' + trigger.textContent
    : trigger.textContent;
  const close = document.createElement('i');
  close.className = 'bi bi-x-lg';
  close.setAttribute('aria-hidden', 'true');
  notice.setAttribute('aria-label', label.textContent + ' · ' + NalikaLocale.t('Close'));
  notice.dataset.tone = tone;
  notice.append(label, close);
  region.replaceChildren(notice);
  const dismiss = () => {
    if (document.activeElement === notice) trigger.focus();
    notice.remove();
  };
  notice.addEventListener('click', dismiss);
  notice.addEventListener('focus', () => clearTimeout(timer));
  notice.addEventListener('mouseenter', () => clearTimeout(timer));
  if (!id.endsWith('NoDelay')) timer = setTimeout(dismiss, id.endsWith('CustomDelay') ? 9000 : 4200);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') region.firstElementChild?.click();
});
