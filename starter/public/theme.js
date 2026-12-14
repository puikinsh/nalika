try {
  if (localStorage.getItem('nalika.starter.theme') === 'light')
    document.documentElement.dataset.bsTheme = 'light';
} catch {
  /* The theme can also be changed without storage. */
}
