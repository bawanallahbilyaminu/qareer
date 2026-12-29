// CV, letter, comparison and practice from real Gemini, for the made-up people. Read what comes out. Usage: node test/people-live.js <picked.json> <out folder> <person>
const { start } = require('./harness'), G = require('./gemini'), P = require('./people'), fs = require('fs'), who = process.argv[4], out = process.argv[3], job = JSON.parse(fs.readFileSync(process.argv[2]))[who];
(async () => {
  const S = await start({ real: G, key: G.KEY, store: { v: 1, lang: 'en', aiOk: true, ais: ['google'], me: P[who], apps: [], links: [], answers: {}, practiceDone: true, goalAsked: true, picksFor: 'x', jobs: { at: Date.now(), list: [job], src: {} } } }); await S.sleep(400);
  const t = Date.now(); await S.tap(job.title); await S.tap('Prepare my application'); await S.until(async () => /are ready|Make a simple one/.test(await S.text()), 'ready', 100000);
  const a = await S.ui.evaluate(() => { const a = Store.d.apps[0]; return a && { subject: a.subject, letter: a.letter, gaps: a.gaps, pitch: a.pitch, cv: a.cv }; }), s = Math.round((Date.now() - t) / 1000);
  for (const f in S.files) fs.writeFileSync(out + '/' + who + '-' + (/Letter/.test(f) ? 'letter' : 'cv') + '.pdf', S.files[f]);
  const run = (f, ...a) => S.ui.evaluate((f, a) => AI[f](...a, Store.d.me).catch(e => ({ err: e.code + ' ' + (e.detail || e.message) })), f, a), [n, q] = await Promise.all([run('needs', job), run('questions', job)]);
  fs.writeFileSync(out + '/' + who + '.raw.json', JSON.stringify(G.log, null, 1)); fs.writeFileSync(out + '/' + who + '.json', JSON.stringify({ s, a, n, q }, null, 1)); console.log(who, s + ' s', S.errors); await S.stop(); process.exit();
})().catch(e => { console.log('FAIL ' + who + ' ' + e.message.slice(0, 600)); process.exit(1); });
