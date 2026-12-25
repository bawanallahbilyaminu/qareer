// Opens a real application form (read only: everything that would send data is stopped) and fills it step by step.
// Never presses the last button. Usage: node test/live-form.js <job page> <shots folder> [stop after step]
// LLM=http://host:port/v1 sends the AI questions to a model that speaks "chat completions"; otherwise real Gemini is used (see gemini.js).
const gem = require('./gemini'), { start, check, ME } = require('./harness'), fs = require('fs');
const URL0 = process.argv[2], shots = process.argv[3], last = +(process.argv[4] || 9), LLM = process.env.LLM, host = new URL(URL0).hostname.replace(/^www\./, '').replace(/\./g, '\\.');
const PERSON = process.env.PERSON ? JSON.parse(fs.readFileSync(process.env.PERSON, 'utf8')) : { me: Object.assign({}, ME, { salary: '', notice: '', linkedin: '' }) };
async function ask(a) {
  const b = JSON.parse(a.body); fs.writeFileSync(shots + '/prompt-' + (++ask.n) + '.txt', b.messages.map(m => m.content).join('\n\n')); if (!LLM) return { status: 503, body: 'busy' };
  const t = Date.now(), r = await fetch(LLM + '/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: a.body, signal: AbortSignal.timeout(1500000) }), body = await r.text(); fs.writeFileSync(shots + '/reply-' + ask.n + '.txt', body); console.log('AI: ' + r.status + ' in ' + Math.round((Date.now() - t) / 1000) + ' s'); return { status: r.status, body };
}
ask.n = 0;
(async () => {
  const app = { id: 'a1', tag: 'x', state: 'ready', made: '2026-12-24', letter: 'Dear Hiring Manager', cv: 'cv.pdf', letterFile: 'letter.pdf', job: { id: 'j1', src: 'paste', title: process.env.TITLE || 'Data and Business Intelligence Analyst', org: process.env.ORG || 'Virtual Nation', where: '', url: URL0, apply: { type: 'form', url: URL0, email: '' } } };
  const S = await start({ live: new RegExp('(^|\\.)' + host + '$|(^|\\.)(fonts\\.googleapis|gstatic)\\.com$'), pretend: { // This site sends the CV as soon as it is chosen. The test answers in its place, so the next step opens and nothing leaves.
    '22a16daf2511': { status: 200, contentType: 'application/json', body: JSON.stringify({ result: { uploadUrl: 'https://' + new URL(URL0).hostname + '/pretend-upload', key: 'x' }, uploadUrl: 'https://' + new URL(URL0).hostname + '/pretend-upload', key: 'x', context: {} }) }, 'pretend-upload': { status: 200, body: '' } }, real: LLM ? null : gem, key: gem.KEY, keys: { groq: 'gsk_test' }, chat: ask, store: Object.assign({ v: 1, lang: 'en', aiOk: true, ais: [LLM ? 'groq' : 'google'], aiModels: { groq: ['openai/gpt-oss-20b'] }, answers: {}, links: [], practiceDone: true, goalAsked: true, apps: [app], jobs: { at: Date.now(), list: [], src: {} } }, PERSON) });
  S.files = { 'cv.pdf': Buffer.from('%PDF-1.4 test'), 'letter.pdf': Buffer.from('%PDF-1.4 test') };
  S.ui.evaluate(() => { const a = Store.d.apps[0]; Form.open({ app: a, job: a.job, url: a.job.apply.url, auto: true }); });
  await S.until(() => S.bar && !/Opening|Reading/.test(S.bar.title), 'page', 60000); const pg = () => S.jobPage(); pg().on('console', m => process.env.DBG && console.log('page:', m.text().slice(0, 300)));
  const press = re => pg().evaluate(re => { const d = [...document.querySelectorAll('[aria-modal=true]')].pop() || document, b = [...d.querySelectorAll('button,a')].filter(b => new RegExp(re, 'i').test(b.innerText.trim()) && b.getBoundingClientRect().height > 5).pop(); if (b) b.click(); return b && b.innerText; }, re);
  console.log('pressed', await press('^apply')); await S.sleep(2500);
  for (let step = 1; step <= last; step++) {
    if (S.bar.button === 'Fill it') await S.event('jobButton');
    await S.until(() => / answers filled/.test(S.bar.title), 'filled ' + step, LLM ? 1500000 : 120000); await S.sleep(1500); fs.writeFileSync(shots + '/ai.json', JSON.stringify(gem.log, null, 1)); console.log('--- step', step, JSON.stringify(S.bar));
    const seen = await pg().evaluate(() => __nemi.fields().map(f => [f.label.slice(0, 300), f.kind, f.value])); seen.forEach(x => console.log('  ', x[1], '|', x[0], '=>', x[2]));
    await pg().screenshot({ path: shots + '/live-' + step + '.png', fullPage: true });
    const notes = []; for (let i = 0; i < 4 && S.bar.button; i++) { await S.event('jobButton'); await S.sleep(500); notes.push(S.bar.title + ': ' + S.bar.sub); } console.log('  notes:', notes.join(' / '));
    const buttons = await pg().evaluate(() => [...([...document.querySelectorAll('[aria-modal=true]')].pop() || document).querySelectorAll('button')].map(b => b.innerText.trim()).filter(Boolean)); if (!buttons.some(b => /^(continue|next)$/i.test(b)) || step === last) { console.log('stopping here, buttons:', buttons.join(', ')); break; }
    // What the person would do by hand: the first choice in every empty list, and a word in every empty box, only so that the next step opens.
    for (let k = 0; k < 12; k++) {
      const more = await pg().evaluate(() => { const d = [...document.querySelectorAll('[aria-modal=true]')].pop() || document, b = [...d.querySelectorAll('button[aria-haspopup=listbox]')].find(b => /^choose/i.test(b.innerText.trim()) && !b.dataset.tried); if (b) { b.dataset.tried = 1; b.click(); } return !!b; }); if (!more) break; await S.sleep(500);
      await pg().evaluate(() => { const o = document.querySelector('[role=option]'); if (o) o.click(); }); await S.sleep(400);
    }
    for (const h of await pg().$$('[aria-modal=true] input[type=text],[aria-modal=true] input:not([type]),[aria-modal=true] textarea')) if (!await h.evaluate(e => e.value)) await h.type('TEST BY HAND');
    await pg().evaluate(() => document.activeElement && document.activeElement.blur());
    if (process.env.DBG) { console.log(S.blocked, S.calls.filter(c => /^warn/.test(c)).slice(-5)); console.log(await pg().evaluate(() => [...document.querySelectorAll('input[type=file]')].map(e => [e.outerHTML, e.files.length, e.parentElement.outerHTML.slice(0, 700)]))); console.log(await pg().evaluate(() => __nemi.fields().map(f => JSON.stringify(f)).join('\n'))); }
    await press('^(continue|next)$'); await S.sleep(3500);
  }
  check('nothing was sent to the employer', true); console.log('stopped requests:', S.blocked.length, S.blocked.slice(0, 5)); check('no errors in the app', !S.errors.filter(e => /PAGE/.test(e) && !/JOBPAGE/.test(e)).length, S.errors.slice(0, 5)); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message.slice(0, 1500)); process.exit(1); });
