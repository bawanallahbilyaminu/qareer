// A new person on a small, slow phone with a bad connection, and the AI's free allowance used up. Uses the pages kept by alerts-live.js. Usage: node test/slow-live.js <pages> <shots> [ha]
const { start, check } = require('./harness'), fs = require('fs'), dir = process.argv[2], lang = process.argv[4] || 'en';
const T0 = Date.now(), at = () => ((Date.now() - T0) / 1000).toFixed(1) + ' s'; let n = 0, lost = 0;
const net = async u => { n++; await new Promise(r => setTimeout(r, 1500 + (n % 5) * 900)); if (n % 4 === 3) { lost++; throw new Error('timeout'); } const f = dir + '/' + encodeURIComponent(u).slice(0, 180); if (!fs.existsSync(f)) throw new Error('timeout'); return fs.readFileSync(f, 'utf8'); };
(async () => {
  const S = await start({ shots: process.argv[3], jobs: net, aiReply: () => ({ status: 429, body: '{"error":{"details":[{"retryDelay":"7200s"}]}}' }) });
  await S.ui.setViewport({ width: 320, height: 568, deviceScaleFactor: 1, isMobile: true, hasTouch: true }); const c = await S.ui.target().createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const T = (en, ha) => lang === 'ha' ? ha : en, wide = async what => { const x = await S.ui.evaluate(() => { const w = innerWidth; return [document.documentElement.scrollWidth - w].concat([...document.querySelectorAll('#app *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 2 && !e.closest('.chips,.scroll'); }).slice(0, 3).map(e => e.className + ':' + e.textContent.slice(0, 40))); }); if (x[0] > 0) check('fits the small screen: ' + what, false, x); };
  let k = 0; const shot = async w => { await wide(w); await S.shot(lang + '-' + String(++k).padStart(2, '0') + '-' + w); console.log(at(), w); };
  await S.sleep(500); if (lang === 'ha') await S.tap('Hausa', true); await shot('first');
  await S.until(() => S.ui.evaluate(() => Store.d.jobs.list.length > 20), 'some jobs', 60000); console.log(at(), 'first jobs', await S.ui.evaluate(() => Store.d.jobs.list.length)); await shot('jobs-coming');
  await S.until(async () => S.ui.evaluate(() => !document.querySelector('#list [role=status]')), 'all jobs', 25000).catch(e => console.log('still loading')); console.log(at(), 'all', await S.ui.evaluate(() => [Store.d.jobs.list.length, JSON.stringify(Store.d.jobs.src).length]), n + ' asked', lost + ' lost'); await shot('jobs');
  // details typed, then Android closes the app
  await S.tap(T('Add your CV', 'Saka CV ɗinka')); await shot('ai-first'); await S.tap(T('Skip for now', 'Tsallake')); await shot('cv'); await S.tap(T('No, ask', 'yi mini tambayoyi')).catch(() => {}); await S.sleep(500); await shot('details');
  const next = () => S.tap(T('Next', 'Gaba')), reopen = async () => { await S.sleep(1500); await S.ui.reload(); await S.ui.waitForSelector('#app h1'); await S.sleep(800); };
  await S.set('f_first', 'Zainab'); await S.set('f_last', 'Example'); await S.set('f_phone', '08031234567'); await reopen(); await shot('closed-while-typing');
  check('what was typed is still there after Android closed the app', await S.ui.evaluate(() => (document.getElementById('f_first') || {}).value === 'Zainab')); await S.event('back');
  await S.ui.evaluate(p => { Object.assign(Store.d.me, p); Store.save(); }, require('./people').graduate); await reopen(); await shot('jobs-for-me');
  const top = await S.ui.evaluate(() => [...document.querySelectorAll('#list .card')].map(c => c.innerText.split('\n')[0]).slice(0, 8)); console.log(top);
  await S.ui.evaluate(() => { Store.d.aiOk = true; Store.d.ais = ['google']; Store.d.goalAsked = true; Store.d.models = ['gemini-3.8-flash', 'gemini-3.5-flash-lite']; }); await S.ui.evaluate(() => { [...document.querySelectorAll('#list .card')].filter(c => /Admin|Recep/.test(c.innerText))[0].click(); }); let t = Date.now(); await S.sleep(400); await shot('job-opening'); await S.sleep(6000); await shot('job');
  t = Date.now(); await S.tap(T('Prepare my application', 'Shirya')); await S.sleep(200); await shot('making'); await S.until(async () => /starts again|ci gaba/.test(await S.text()), 'used up', 60000); console.log('told after', Date.now() - t); await shot('used-up'); await S.tap(T('Make a simple one', 'Yi mai sau')); await S.until(() => S.ui.evaluate(() => Store.d.apps.length > 0), 'simple', 60000); await S.sleep(1500); await shot('ready'); await reopen(); check('the application is kept', await S.ui.evaluate(() => Store.d.apps.length === 1));
  check('no errors', !S.errors.length, S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
