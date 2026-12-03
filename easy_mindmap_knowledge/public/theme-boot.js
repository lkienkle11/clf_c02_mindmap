try {
  (function () {
    var setting;
    try {
      setting = localStorage.getItem('theme');
    } catch (_) {
      setting = 'system';
    }
    if (setting !== 'light' && setting !== 'dark') {
      var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      setting = prefersDark ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', setting);
  })();
} catch (_) {
  // Startup will load the theme from the settings repository.
}
