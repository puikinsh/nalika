// Demo fields deliberately have no name and submit stays disabled until this handler is ready.
for (const form of document.querySelectorAll('form[data-demo-form]')) {
  const status = form.querySelector('[data-result]');
  form.addEventListener('submit', event => {
    event.preventDefault();
    form.reset();
    status.textContent = status.dataset.result;
  });
  form.addEventListener('input', () => { status.textContent = ''; });
  form.querySelector('[type="submit"]').disabled = false;
}
