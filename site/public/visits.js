// Counts visits with Halal Numeriq's own Umami at stats.qonfirm.cloud. This page only,
// never the app. See docs/privacy.md.
// No cookies, no typed text. Only what "clean" returns below is sent: the page, its title, three campaign
// tags, the site the visitor came from and an event name from EVENTS.
// "?stats=off" stops the counting in this browser, "?stats=on" starts it again. If this file or the
// server is blocked, nothing else on the page changes.
(function () {
  const ON = true;
  const ID = 'e19f4b82-5d70-4a96-b3c8-27a6d1e0f854';
  const DOMAIN = 'qareer.halalnumeriq.com.ng';
  const ORIGIN = 'https://stats.qonfirm.cloud';
  // A click on a link that matches is counted under the name.
  const EVENTS = {
    download_click: /\/releases\/latest\/download\/Qareer\.apk$/,
    download_small_click: /\/releases\/latest\/download\/Qareer-arm64\.apk$/,
  };
  const KEYS = ['umami.disabled'];
  const w = window;
  const d = document;
  if (!ON || w.location.hostname !== DOMAIN) return;

  function whenLoaded(run) {
    if (d.readyState === 'complete') run();
    else w.addEventListener('load', run);
  }
  function say(text) {
    const line = d.createElement('p');
    line.setAttribute('role', 'status');
    line.style.cssText =
      'position:fixed;inset:0 0 auto 0;z-index:9999;margin:0;padding:12px 16px;text-align:center;background:#0F2942;color:#fff';
    line.textContent = text;
    d.body.append(line);
  }

  // The visitor's own choice, kept in this browser only when they make it.
  const choice = new URLSearchParams(w.location.search).get('stats');
  if (choice === 'off' || choice === 'on') {
    let text =
      choice === 'off'
        ? 'Your visits from this browser are no longer counted on this site.'
        : 'Your visits from this browser are counted again on this site.';
    try {
      KEYS.forEach(function (key) {
        if (choice === 'off') w.localStorage.setItem(key, '1');
        else w.localStorage.removeItem(key);
      });
    } catch {
      text = 'Your browser did not let this site keep your choice. Do Not Track works too.';
    }
    whenLoaded(function () {
      say(text);
    });
    if (choice === 'off') return;
  }
  function refused() {
    try {
      if (KEYS.some((key) => w.localStorage.getItem(key))) return true;
    } catch {
      // No storage: no choice was kept.
    }
    const dnt = navigator.doNotTrack || w.doNotTrack;
    return dnt === '1' || dnt === 'yes' || Boolean(navigator.globalPrivacyControl);
  }
  if (refused()) return;

  // Everything that is sent goes through here; what is not named is dropped.
  w.visitsClean = function (type, p) {
    if (type !== 'event' || refused() || (p.name && !(p.name in EVENTS))) return null;
    const url = new URL(p.url, w.location.href);
    const tags = new URLSearchParams();
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (tag) {
      const value = url.searchParams.get(tag) || '';
      if (/^[A-Za-z0-9][A-Za-z0-9_.-]{0,59}$/.test(value)) tags.set(tag, value);
    });
    const query = tags.toString();
    let from = '';
    try {
      const page = new URL(p.referrer, w.location.href);
      if (p.referrer) from = page.origin === w.location.origin ? page.pathname : page.origin + '/';
    } catch {
      // Not an address: sent as empty.
    }
    const sent = { website: ID, hostname: DOMAIN, url: url.pathname + (query ? '?' + query : ''), referrer: from, title: d.title };
    if (p.name) sent.name = p.name;
    return sent;
  };

  const waiting = [];
  function flush() {
    while (w.umami && waiting.length) w.umami.track(waiting.shift());
  }
  function count(name) {
    waiting.push(name);
    flush();
  }
  d.addEventListener('click', function (event) {
    const link = event.target instanceof Element && event.target.closest('a[href]');
    if (!link) return;
    const name = Object.keys(EVENTS).find((key) => EVENTS[key].test(link.href));
    if (name) count(name);
  });

  whenLoaded(function () {
    const s = d.createElement('script');
    s.async = true;
    s.src = ORIGIN + '/script.js';
    s.setAttribute('data-website-id', ID);
    s.setAttribute('data-domains', DOMAIN);
    s.setAttribute('data-do-not-track', 'true');
    s.setAttribute('data-before-send', 'visitsClean');
    s.onload = flush;
    d.head.appendChild(s);
  });
})();
