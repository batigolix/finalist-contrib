// AI generated
// Pick the Tabler theme before first paint (no flash of the wrong theme).
// Order: explicit choice in localStorage, otherwise the OS preference.
(function () {
  const stored = localStorage.getItem('tabler-theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = stored || (prefersDark ? 'dark' : 'light');
  document.documentElement.setAttribute('data-bs-theme', theme);
})();
