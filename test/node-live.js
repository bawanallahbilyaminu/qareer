// The app's own AI code run in plain Node (no browser), against a real AI service, for five made-up people:
// CV and letter for a job, a forgotten job added in their own words, the letter changed, and the questions of a form answered.
// Nothing goes to an employer. The key is read from a file and handed to curl on its standard input: it is never printed or written anywhere.
// Usage: node test/node-live.js <google|anthropic> <key file, or - for a stand-in> <out.json> <adverts.json, or - for the made-up ones> [model] [people...]
const fs = require('fs'), vm = require('vm'), path = require('path'), { spawn } = require('child_process');
const [who, keyFile, out, picked, model, ...only] = process.argv.slice(2), P = require('./people'), jobs = picked === '-' ? require('./adverts') : JSON.parse(fs.readFileSync(picked)), W = path.join(__dirname, '../app/src/main/assets/www/js/');
const key = keyFile === '-' ? 'AIza' + 'Dummy'.repeat(7) : fs.readFileSync(keyFile, 'utf8').trim(), log = [];
const URL_ = { google: m => 'https://generativelanguage.googleapis.com/v1beta/models' + (m ? '/' + m + ':generateContent' : '?pageSize=200'), anthropic: m => 'https://api.anthropic.com/v1/' + (m ? 'messages' : 'models?limit=1000') };
function curl(url, body) {
  return new Promise(done => {
    const c = spawn('curl', ['-sS', '-m', '180', '-w', '\n%{http_code}', '-K', '-', url]), o = []; c.stdout.on('data', d => o.push(d)); c.stderr.on('data', () => {});
    c.on('close', () => { const s = Buffer.concat(o).toString(), i = s.lastIndexOf('\n'); done({ status: +s.slice(i + 1) || 503, body: s.slice(0, i) }); });
    let cfg = who === 'google' ? 'header = "x-goog-api-key: ' + key + '"\n' : 'header = "x-api-key: ' + key + '"\nheader = "anthropic-version: 2026-10-21"\n';
    if (body) { const f = path.join(require('os').tmpdir(), 'nl-' + process.pid + '-' + Math.random().toString(36).slice(2)); fs.writeFileSync(f, body); cfg += 'header = "content-type: application/json"\ndata-binary = "@' + f + '"\n'; c.on('close', () => fs.unlinkSync(f)); }
    c.stdin.end(cfg);
  });
}
const store = {}, NB = { on() {}, event() {}, call: async (n, a) => {
  if (n === 'aiModels') return curl(URL_[who]());
  if (n === 'ai') { const t = Date.now(), r = await curl(URL_[who](a.model), a.body); let u = {}; try { u = JSON.parse(r.body).usage || JSON.parse(r.body).usageMetadata || {}; } catch (e) {} log.push({ model: a.model, status: r.status, s: Math.round((Date.now() - t) / 100) / 10, usage: u, err: r.status === 200 ? undefined : r.body.slice(0, 300) }); console.log('  ' + a.model + ' ' + r.status + ' ' + log[log.length - 1].s + ' s'); return r; }
  if (n === 'keyHas' || n === 'aiHas') return true; if (n === 'storeSave' || n === 'save') return true; return null; } };
const win = { NB, console, setTimeout, clearTimeout, Promise, JSON, Math, Date, navigator: { onLine: true, userAgent: 'node' }, location: { href: 'https://app.qareer.invalid/' }, addEventListener() {}, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }, document: { addEventListener() {}, createElement: () => ({ style: {}, appendChild() {} }), querySelector: () => null, documentElement: { lang: 'en' } }, TextEncoder, TextDecoder, atob: s => Buffer.from(s, 'base64').toString('binary'), btoa: s => Buffer.from(s, 'binary').toString('base64') };
win.window = win; win.self = win; win.globalThis = win; vm.createContext(win);
for (const f of ['store', 'places', 'places2', 'words', 'jobs', 'match', 'fit', 'duties', 'open', 'memory', 'ai', 'cv', 'docs', 'change']) vm.runInContext(fs.readFileSync(W + f + '.js', 'utf8'), win, { filename: f + '.js' });
const NOTE = { graduate: 'i also did siwes at Kaduna State Ministry of Finance as intern from 2023 to 2024 i was entering data in excel and filing documents', driver: 'i forget to put that i drive for Dangote cement as truck driver 2015 to 2018 moving cement from Obajana to Kano',
  nurse: 'I worked at Aminu Kano Teaching Hospital as a staff nurse from 2019 to 2021, i was in the theatre assisting in surgery and sterilising instruments', ngo: "Na yi aiki a Red Cross Kano a matsayin mai sa kai daga 2018 zuwa 2019, ina wayar da kan jama'a kan tsafta",
  engineer: 'remove Microsoft Word from my skills and add AutoCAD. Also in experience I worked at Julius Berger as site engineer intern from 2016 to 2017 supervising concrete works' };
const Q = [['Years of relevant experience', 'text', 'number'], ["Do you have a valid driver's licence?", 'one', '', ['Yes', 'No']], ['Why do you want this job?', 'text', 'textarea'], ['Describe a time you solved a difficult problem at work. What was the result?', 'text', 'textarea'], ['How would you handle two urgent tasks given to you at the same time?', 'text', 'textarea'], ['Are you legally allowed to work in Nigeria?', 'one', '', ['Yes', 'No']], ['Phone number of your referee', 'text', 'text'], ['Highest qualification', 'select', '', ['Select', 'SSCE', 'OND / NCE', 'HND', 'B.Sc. / B.A.', 'M.Sc.', 'PhD']]]
  .map((q, i) => ({ id: i + 1, label: q[0], kind: q[1], type: q[2], options: q[3], blank: q[3] && q[3].map(o => o === 'Select'), section: '', required: true, value: '' }));
(async () => {
  const R = { who, model: model || 'default', people: {} }, go = async (k, f) => { const t = Date.now(); try { const v = await f(); return { s: Math.round((Date.now() - t) / 1000), v }; } catch (e) { return { s: Math.round((Date.now() - t) / 1000), err: (e.code || '') + ' ' + (e.detail || e.message) }; } };
  for (const p of only.length ? only : Object.keys(P)) {
    console.log(p); const job = jobs[p], r = R.people[p] = { job: job.title };
    r.out = await vm.runInContext(`(async (me, job, note, Q, who, model) => {
      Store.d = Object.assign(Store.d || {}, { v: 1, lang: 'en', aiOk: true, ais: [who], me: me, apps: [], answers: {}, told: [] }); if (model && who === 'anthropic') Store.d.claude = Object.assign(Store.d.claude || {}, { model: model }); else if (model) Store.d.models = [model];
      const o = {}, t = async (k, f) => { const t0 = Date.now(); try { o[k] = await f(); } catch (e) { o[k] = { err: (e.code || '') + ' ' + (e.detail || e.message) }; } o[k + '_s'] = Math.round((Date.now() - t0) / 1000); };
      await t('tailor', () => AI.tailor(job, me));
      const w = o.tailor && !o.tailor.err ? o.tailor : {}; o.cvText = Docs.cvText(me, w); const app = { id: 'a', job: job, w: w, letter: Array.isArray(w.letter) ? w.letter.join('\\n\\n') : w.letter || '' }; Store.d.apps = [app];
      await t('change', () => AI.change(note, me, w, job)); if (o.change && !o.change.err) { o.lines = Change.lines(o.change, Store.d); Change.apply(o.change, Store.d, app); o.work = Store.d.me.work.map(x => [x.from, x.to || 'now', x.title, x.org, x.tasks]); o.skills = Store.d.me.skills; o.cvAfter = Docs.cvText(Store.d.me, app.w); }
      if (app.letter) await t('reletter', () => AI.reletter('make it shorter and say i can start immediately', app.letter, Store.d.me, job));
      await t('answer', () => AI.answer(Q, job, Store.d.me, { job: job }));
      o.spent = AI.spent ? AI.spent() : null; return o; })`, win)(JSON.parse(JSON.stringify(P[p])), job, NOTE[p], Q, who, model || '');
    R.calls = log; fs.writeFileSync(out, JSON.stringify(R, null, 1));
    if ((r.out.spent || 0) > +(process.env.MAXUSD || 4)) { console.log('stopped: the money limit for this run is reached'); break; }
  }
  const sum = {}; log.forEach(l => { const m = sum[l.model] = sum[l.model] || { calls: 0, in: 0, out: 0, bad: 0 }; m.calls++; if (l.status !== 200) m.bad++; m.in += l.usage.input_tokens || l.usage.promptTokenCount || 0; m.out += l.usage.output_tokens || (l.usage.candidatesTokenCount || 0) + (l.usage.thoughtsTokenCount || 0); });
  R.sum = sum; fs.writeFileSync(out, JSON.stringify(R, null, 1)); console.log(JSON.stringify(sum));
})().catch(e => { console.log('FAIL ' + (e.stack || e.message).slice(0, 900)); process.exit(1); });
