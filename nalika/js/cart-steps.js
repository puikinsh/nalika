import { Tab } from '../../vendor/bootstrap/6.0.0-alpha.2/js/bootstrap.bundle.min.js';

for (const button of document.querySelectorAll('[data-cart-target]')) {
  const tab = document.querySelector(button.dataset.cartTarget);
  button.addEventListener('click', () => {
    Tab.getOrCreateInstance(tab).show();
    tab.focus({ preventScroll: true });
    tab.scrollIntoView({ block: 'center', inline: 'nearest' });
  });
}

document.querySelector('#step4-tab').addEventListener('shown.bs.tab', () => {
  for (const field of document.querySelectorAll('#step2 input, #step2 select, #step3 input, #step3 select')) {
    field.value = '';
  }
});
