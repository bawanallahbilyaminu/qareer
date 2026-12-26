// Counts phones once a day, only after the notice, and never when the person said no.
const { start, check, ME } = require('./harness');
const DAY = 86400000, store = o => Object.assign({ v: 1, lang: 'en', me: ME, apps: [], links: [], answers: {}, practiceDone: true, goalAsked: true, jobs: { at: Date.now(), list: [], src: {} } }, o);
const lagos = ms => new Date(ms + 3600000).toISOString().slice(0, 10), again = async S => { await S.ui.evaluate(() => Store.flush()); await S.ui.reload(); await S.sleep(900); };
const clock = (S, iso) => S.ui.evaluateOnNewDocument(t => { const go = Date.parse(t) - Date.now(), now = Date.now.bind(Date), R = Date; window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(now() + go); } static now() { return now() + go; } }; }, iso);
(async () => {
  let S = await start({ store: store(), shots: process.argv[2] }); await S.until(async () => /now counts how many phones/.test(await S.text()), 'notice'); await S.sleep(600);
  check('nothing is sent while the notice is new', S.opens.length === 0, S.opens); await S.shot('count-notice');
  await S.ui.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await S.sleep(200); check('coming back to the app is not an answer', S.opens.length === 0);
  await S.tap('OK', true); await S.sleep(300);
  check('OK sends one message with nothing about the person', S.opens.length === 1 && Object.keys(S.opens[0]).sort().join() === 'first,id,month,week' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(S.opens[0].id), S.opens);
  check('the first time ever is also the first this week and month', S.opens[0].first && S.opens[0].week && S.opens[0].month); check('the notice goes away', !/now counts/.test(await S.text()));
  await again(S); check('once a day only', S.opens.length === 1, S.opens);
  await S.ui.evaluate(() => { Store.d.count.day = '2026-01-01'; }); await again(S); check('another day in the same week and month', S.opens.length === 2 && !S.opens[1].first && !S.opens[1].week && !S.opens[1].month && S.opens[1].id !== S.opens[0].id, S.opens);
  await S.tap('My details'); await S.tap('About Qareer'); await S.shot('count-switch', true); await S.tap('Count this phone'); await S.ui.evaluate(() => { Store.d.count.day = '2026-01-01'; }); await again(S); check('switched off: nothing is sent and the notice stays away', S.opens.length === 2 && !/now counts/.test(await S.text()), S.opens);
  await S.tap('My details'); await S.tap('Delete everything'); await S.tap('Delete everything'); await S.sleep(500); await again(S); check('still off after deleting everything', S.opens.length === 2 && !/now counts/.test(await S.text()), S.opens);
  check('no errors', !S.errors.length, S.errors); await S.stop();

  S = await start({ store: store() }); await S.until(async () => /now counts/.test(await S.text()), 'notice'); await again(S); check('a notice left unanswered counts from the next opening', S.opens.length === 1 && /now counts/.test(await S.text()), S.opens); await S.stop();
  S = await start({ store: store() }); await S.tap('Turn it off'); await again(S); check('Turn it off sends nothing', S.opens.length === 0 && !/now counts/.test(await S.text()), S.opens); await S.stop();

  let up = false; S = await start({ store: store({ count: { told: true, ok: true, day: '2026-01-01', week: 'x', month: 'x' } }), opened: () => up ? { status: 204 } : { status: 503 } }); await S.sleep(700); up = true; await again(S);
  check('tried again with the same number, so it counts once', S.opens.length === 2 && S.opens[0].id === S.opens[1].id, S.opens); await again(S); check('and then stops', S.opens.length === 2); await S.stop();

  S = await start({ store: store({ count: { told: true, ok: true, day: '2099-01-01' } }), lang: 'en' }); await S.sleep(500); S.opens.length = 0;
  await clock(S, '2027-01-03T22:30:00Z'); await S.ui.evaluate(() => { Store.d.count = { told: true, ok: true, day: '2027-01-01', week: '2026-12-28', month: '2027-01' }; }); await again(S); check('Sunday night in Lagos is still the same week', S.opens.length === 1 && !S.opens[0].week && !S.opens[0].month, S.opens);
  await S.ui.evaluate(() => { Store.d.count.day = '2027-01-02'; }); await clock(S, '2027-01-03T23:30:00Z'); await S.stop();
  S = await start({ store: store({ count: { told: true, ok: true, day: '2099-01-01' } }) }); await clock(S, '2027-01-03T23:30:00Z'); await S.ui.evaluate(() => { Store.d.count = { told: true, ok: true, day: '2027-01-03', week: '2026-12-28', month: '2027-01' }; }); S.opens.length = 0; await again(S); check('half past midnight on Monday in Lagos is a new week', S.opens.length === 1 && S.opens[0].week && !S.opens[0].month && !S.opens[0].first, S.opens);
  await S.ui.evaluate(() => { window.__b = null; const c = NB.call; NB.call = (m, a) => { if (m === 'fileSave') window.__b = atob(a.data); return c(m, a); }; }); await S.tap('My details'); await S.tap('Save a backup').catch(() => {}); await S.sleep(500); const b = await S.ui.evaluate(() => window.__b); check('the backup does not hold it', b && !JSON.parse(b).data.count, b && Object.keys(JSON.parse(b).data)); await S.stop();
  S = await start({ store: store({ lang: 'ha' }), shots: process.argv[2] }); await S.until(async () => /tana ƙirga wayoyin/.test(await S.text()), 'Hausa'); await S.shot('count-notice-ha'); check('the notice is in Hausa too', true); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
