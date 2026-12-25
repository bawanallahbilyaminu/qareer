// Runs beside each employer's page in the built-in browser and answers the app (GeckoPage.java).
// It lives in its own world: the page's scripts cannot see it or call it.
(function () {
  var port = null;
  function answer(m) {
    var v = null;
    try { v = JSON.stringify((0, eval)(m.code)); } catch (e) { console.warn('Qareer: ' + e); }
    port.postMessage({ id: m.id, value: v === undefined ? null : v });
  }
  function connect() {
    port = browser.runtime.connectNative('qareer');
    port.onMessage.addListener(answer);
  }
  connect();
  // Going back can bring a page out of the browser's memory; its old line to the app is closed by then.
  window.addEventListener('pageshow', function (e) { if (e.persisted) connect(); });
  // The keyboard covers the lower half of the page: bring the question being answered back into view.
  var seen = window.visualViewport, was = seen ? seen.height : 0;
  if (seen) seen.addEventListener('resize', function () {
    var less = seen.height < was - 60, e = document.activeElement; was = seen.height;
    if (!less || !e || !(/^(INPUT|TEXTAREA)$/.test(e.tagName) || e.isContentEditable)) return;
    var r = e.getBoundingClientRect(), top = r.top - seen.offsetTop;
    if (top < 0 || top + Math.min(r.height, 60) > seen.height) e.scrollIntoView({ block: 'center' });
  });
})();
