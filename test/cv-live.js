// Reads a real CV through the app's own screens with real Gemini and saves what the app then knows. Usage: node test/cv-live.js <cv file> <private folder>
const gem = require('./gemini'), { start } = require('./harness'), fs = require('fs'), path = require('path');
(async () => {
  const S = await start({ real: gem, key: gem.KEY, store: { v: 1, lang: 'en', aiOk: true, ais: ['google'], me: {}, answers: {}, links: [], apps: [], jobs: { at: Date.now(), list: [], src: {} } } });
  S.pick = { name: path.basename(process.argv[2]), type: 'application/pdf', data: fs.readFileSync(process.argv[2]).toString('base64') };
  await S.tap('Add your CV'); await S.sleep(500); await S.tap('Yes').catch(() => {});
  await S.until(async () => /1 \/ \d/.test(await S.text()), 'questions after reading', 200000); await S.sleep(500);
  const d = await S.ui.evaluate(() => ({ me: Store.d.me, cv: Store.d.cv, guess: Cv.guess(Store.d.cv.text) }));
  fs.writeFileSync(process.argv[3] + '/person.json', JSON.stringify({ me: d.me, cv: d.cv }, null, 1)); fs.writeFileSync(process.argv[3] + '/guess.json', JSON.stringify(d.guess, null, 1)); fs.writeFileSync(process.argv[3] + '/cv-ai.json', JSON.stringify(gem.log, null, 1));
  console.log(JSON.stringify(d.me, null, 1).slice(0, 9000)); console.log(S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message.slice(0, 800)); process.exit(1); });
