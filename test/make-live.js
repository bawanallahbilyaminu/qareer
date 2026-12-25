// Makes a real CV and cover letter with real Gemini, and the simple ones without AI. Usage: node test/make-live.js <person.json> <job.json> <private folder>
const gem = require('./gemini'), { start } = require('./harness'), fs = require('fs'), out = process.argv[4];
(async () => {
  const P = JSON.parse(fs.readFileSync(process.argv[2])), job = JSON.parse(fs.readFileSync(process.argv[3]));
  for (const ai of [true, false]) {
    const S = await start({ real: gem, key: ai ? gem.KEY : null, store: Object.assign({ v: 1, lang: 'en', aiOk: ai, answers: {}, links: [], practiceDone: true, goalAsked: true, apps: [], jobs: { at: Date.now(), list: [job], src: {} } }, P) }); await S.sleep(400);
    await S.tap(job.title); const t = Date.now(); await S.tap('Prepare my application'); if (!ai) await S.tap('Make a simple one');
    await S.until(async () => /are ready/.test(await S.text()), 'ready', 150000); console.log((ai ? 'AI' : 'simple') + ': ready after ' + Math.round((Date.now() - t) / 1000) + ' s');
    for (const f in S.files) fs.writeFileSync(out + '/' + (ai ? 'ai-' : 'simple-') + (/Letter/.test(f) ? 'letter' : 'cv') + '.pdf', S.files[f]);
    console.log(await S.ui.evaluate(() => { const a = Store.d.apps[0]; return JSON.stringify({ subject: a.subject, letter: a.letter, gaps: a.gaps, pitch: a.pitch, cv: a.cv }, null, 1).replace(/\\n/g, '\n'); }));
    console.log(S.errors); await S.stop();
  }
  fs.writeFileSync(out + '/make-ai.json', JSON.stringify(gem.log, null, 1));
})().catch(e => { console.log('FAIL ' + e.message.slice(0, 900)); process.exit(1); });
