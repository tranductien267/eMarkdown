// Runs synchronously before first paint to avoid a white flash in dark mode.
(function () {
  try {
    var m = /[?&]theme=(dark|light)/.exec(location.search);
    document.documentElement.dataset.theme = m ? m[1] : 'light';
  } catch (e) { /* ignore */ }
})();
