// Counts visits for Halal Numeriq's own report at bgod.dev, on our own server. This page only, never the app.
// See docs/privacy.md. No cookies, no typed text. Everything that is sent is in "view" and "send" below.
// visits.js runs first: a choice made with "?stats=off" is kept under the same name and stops this too.
// If this file or the server is blocked, nothing else on the page changes.
(function () {
  const DOMAIN = 'qareer.halalnumeriq.com.ng';
  const TO = 'https://bgod.dev/api/analytics';
  const w = window;
  const d = document;
  if (w.location.hostname !== DOMAIN || !/^\/(index\.html)?$/.test(w.location.pathname)) return;

  function refused() {
    try {
      if (w.localStorage.getItem('umami.disabled')) return true;
    } catch {
      // No storage: no choice was kept.
    }
    const dnt = navigator.doNotTrack || w.doNotTrack;
    return dnt === '1' || dnt === 'yes' || Boolean(navigator.globalPrivacyControl);
  }
  if (refused()) return;

  // A random number for this one view, so that its later messages are added to it.
  function once() {
    const b = w.crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64;
    b[8] = (b[8] & 63) | 128;
    const hex = Array.from(b, (x) => (x + 256).toString(16).slice(1)).join('');
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
  }
  function words(value) {
    return (value || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  }
  // An address without what follows "?", and "#" only for the parts of this page.
  function address(raw) {
    try {
      const url = new URL(raw);
      if (url.protocol === 'mailto:') return 'mailto:' + url.pathname.slice(0, 120);
      if (!/^https?:$/.test(url.protocol)) return '';
      return (url.origin + url.pathname + (url.hostname === DOMAIN ? url.hash : '')).slice(0, 512);
    } catch {
      return '';
    }
  }
  function band(n) {
    return n < 480 ? '<480' : n < 768 ? '480–767' : n < 1024 ? '768–1023' : n < 1440 ? '1024–1439' : '1440+';
  }

  const tags = {};
  const params = new URLSearchParams(w.location.search);
  ['source', 'medium', 'campaign', 'term', 'content'].forEach(function (tag) {
    const value = words(params.get('utm_' + tag));
    if (value) tags[tag] = value;
  });
  const lang = navigator.language || '';
  let view = {
    id: once(),
    path: '/',
    referrer: address(d.referrer),
    utm: tags,
    depth: 0,
    articleEnd: false,
    language: /^[\w-]{1,35}$/.test(lang) ? lang : 'und',
    viewport: band(w.innerWidth),
    screen: band(w.screen.width),
  };
  let visible = false;
  let since = 0;
  let open = 0;
  let last = Date.now();
  let frame = 0;
  const day = (time) => Math.floor((time + 3600000) / 86400000); // Lagos

  function send(click) {
    if (refused()) return;
    const now = Date.now();
    if (now - last >= 30 * 60000 || day(now) !== day(last)) {
      // An old tab that is used again is a new view, without the old source.
      view = Object.assign({}, view, { id: once(), referrer: '', utm: {}, depth: 0 });
      open = 0;
      since = performance.now();
      look();
    }
    last = now;
    const ms = open + (visible ? performance.now() - since : 0);
    const body = Object.assign({ seconds: Math.min(86400, Math.round(ms / 1000)), click: click }, view);
    fetch(TO, {
      method: 'POST',
      keepalive: true,
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(body),
    }).catch(function () {});
  }
  function measure() {
    frame = 0;
    if (!visible) return;
    const bottom = w.scrollY + w.innerHeight;
    const height = d.documentElement.scrollHeight;
    const depth = [100, 75, 50, 25, 0].find((n) => bottom + 1 >= (height * n) / 100) || 0;
    if (depth > view.depth) {
      view.depth = depth;
      send();
    }
  }
  function look() {
    if (!frame) frame = w.requestAnimationFrame(measure);
  }
  function pressed(event) {
    if (!(event.target instanceof Element) || event.button > 1) return;
    const el = event.target.closest('a[href], button, summary');
    if (!el) return;
    const link = el.closest('a[href]');
    const href = link ? address(link.href) : '';
    if (link && !href) return;
    const part = el.closest('section[id], nav, footer, header, section, main');
    send({
      href: href,
      label: words(el.getAttribute('aria-label') || el.textContent),
      custom: '',
      section: part ? words(part.id || part.localName) : '',
      element: el.localName,
    });
  }
  function pause() {
    if (!visible) return;
    open += performance.now() - since;
    visible = false;
    send();
  }
  function resume() {
    if (d.visibilityState !== 'visible') return pause();
    if (visible) return;
    visible = true;
    since = performance.now();
    send();
    look();
  }

  resume();
  w.setInterval(function () {
    if (visible) send();
  }, 30000);
  d.addEventListener('visibilitychange', resume);
  w.addEventListener('pagehide', pause);
  w.addEventListener('pageshow', resume);
  w.addEventListener('scroll', look, { passive: true });
  d.addEventListener('click', pressed, true);
  d.addEventListener('auxclick', pressed, true);
})();
