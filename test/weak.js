// Bad network and an AI that does not answer, for what is new in 1.6.0: changing the CV in your own words, and yellow reasons on a form.
const { start, check, ME } = require('./harness'), today = new Date().toISOString().slice(0, 10);
const say = o => ({ status: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] }, finishReason: 'STOP' }] }) });
const F = 'https://weak.example.com/apply', FORM = '<html><body><h1>Application form</h1><form onsubmit="return false"><label for=n>Full name *</label><input id=n required><label for=e>Email *</label><input id=e required><label for=w>Why do you want this job? *</label><textarea id=w required></textarea><label for=h>How would you settle a quarrel between two members of your team? *</label><textarea id=h required></textarea></form></body></html>';
const JOB = { id: 'link:9', src: 'link', title: 'IT Officer', org: 'Example Aid', where: 'Kano', states: ['Kano'], date: today, url: F, text: 'We need an IT officer in Kano with helpdesk experience.', opened: true, apply: { type: 'page', url: F, email: '' } };
const LETTER = 'Dear Hiring Manager,\n\nApplication for IT Officer\n\nI am a field assistant who writes weekly reports in Excel.\n\nI am ready for an interview.\n\nYours faithfully,\nAmina Sani';
const APP = { id: 'a1', tag: 'x1', job: JOB, state: 'ready', made: today, ai: true, letter: LETTER, cv: 'c1.pdf', letterFile: 'l1.pdf', w: { headline: 'Field worker', summary: 'Field assistant in Kano.', work: {}, skills: [] }, pitch: {} };
let mode = 'off';
const aiReply = a => {
  if (mode === 'off') throw new Error('offline'); if (mode === 'busy') return { status: 503, body: '{"error":{"code":503,"status":"UNAVAILABLE","message":"busy"}}' };
  const x = JSON.parse(a.body).contents[0].parts[0].text; if (/QUESTIONS:/.test(x)) return say({ answers: JSON.parse(x.split('QUESTIONS:\n')[1].split('\n\nThese questions')[0]).map(f => ({ id: f.id, kind: /quarrel/.test(f.question) ? 'knowledge' : 'about_me', detail: '', answer: /quarrel/.test(f.question) ? 'I would listen to each person alone, then bring them together and agree what each will do.' : 'I want to use my field experience in Kano to support your team.', pick: [], missing: '' })) });
  return say({});
};
(async () => {
  const S = await start({ key: 'AIzaDummy', aiReply, shots: process.argv[2], pages: { [F]: FORM }, store: { v: 1, lang: 'en', aiOk: true, ais: ['google'], models: ['gemini-3.5-flash-lite'], me: JSON.parse(JSON.stringify(ME)), apps: [APP], links: [], answers: {}, practiceDone: true, goalAsked: true, count: { ok: true, told: today, off: true }, jobs: { at: Date.now(), list: [], src: {} } } });
  await S.ui.evaluate(async () => { await window.LIBS; for (const a of Store.d.apps) { await NB.call('fileSave', { name: a.cv, data: await Docs.cv(Store.d.me, a.w) }); await NB.call('fileSave', { name: a.letterFile, data: await Docs.letter(Store.d.me, a.job, a.letter) }); } });
  const jobsBefore = (await S.ui.evaluate(() => Store.d.me.work.length));
  await S.tap('Applied', true); await S.sleep(150); await S.tap('Open', true); await S.sleep(300);
  // ---------- no internet: a job said in plain words is still understood ----------
  await S.tap('Add or change something in my CV'); await S.until(() => S.ui.$('#cq'), 'box'); await S.sleep(500);
  await S.set('cq', 'I worked at Sharia Court as IT support specialist from 2020 to 2022'); await S.tap('Change it with AI'); await S.until(async () => /This is what will change/.test(await S.text()), 'sheet without internet', 15000);
  let t = await S.ui.evaluate(() => document.getElementById('sheet').innerText); check('without internet a plainly said job is still understood', /Sharia Court/.test(t) && /2020 \u2013 2022/.test(t), t);
  await S.tap('Cancel'); await S.sleep(300); check('Cancel changes nothing', (await S.ui.evaluate(() => Store.d.me.work.length)) === jobsBefore);
  // ---------- no internet: what cannot be understood without AI ----------
  await S.set('cq', 'make my profile sound more serious please'); await S.tap('Change it with AI'); await S.sleep(2500); t = await S.text();
  check('it says plainly that the AI could not be reached', /internet|connection|reach|network/i.test(t), t.slice(-400)); check('what they typed is still in the box', (await S.ui.evaluate(() => document.getElementById('cq').value)) === 'make my profile sound more serious please');
  check('the button works again', !(await S.ui.evaluate(() => [...document.querySelectorAll('button')].some(b => b.disabled))));
  await S.ui.evaluate(() => NB.event('back')); await S.sleep(300);
  // ---------- the letter ----------
  await S.tap('Read letter'); await S.until(() => S.ui.$('#lt'), 'letter'); await S.set('cq', 'make it shorter'); await S.tap('Change it with AI'); await S.sleep(2500);
  check('the letter is untouched when the AI cannot be reached', (await S.ui.evaluate(() => document.getElementById('lt').value)) === LETTER); check('and the request is kept', (await S.ui.evaluate(() => document.getElementById('cq').value)) === 'make it shorter');
  await S.ui.evaluate(() => NB.event('back')); await S.sleep(300);
  // ---------- a form while the AI is too busy ----------
  mode = 'busy'; S.bar = null; S.calls.length = 0; await S.tap('Open the job page'); await S.until(() => S.bar && S.bar.button === 'Fill it', 'form'); await S.event('jobButton'); await S.until(() => S.bar && /answers filled/.test(S.bar.title), 'filled', 40000); await S.sleep(1500);
  const J = f => S.jobPage().evaluate(f); let tips = await J(() => [...document.querySelectorAll('[data-qareer-tip]')].map(d => d.getAttribute('data-qareer-tip')));
  check('their own details are filled without the AI', (await J(() => n.value)) === 'Amina Sani' && /@/.test(await J(() => e.value)));
  check('the bar says the AI did not answer and offers to try again', /did not answer/.test(S.bar.sub) && S.bar.button === 'Try again', S.bar);
  check('a question only the AI could write is yellow and says so', tips.some(x => /AI did not answer this one/.test(x)), tips);
  mode = 'on'; await S.event('jobButton'); await S.until(async () => /listen to each person/.test(await J(() => h.value)), 'answer after Try again', 40000);
  check('Try again fills it once the AI is back', /listen to each person/.test(await J(() => h.value)) && (await J(() => w.value)).length > 20, await J(() => w.value));
  await S.sleep(2500); tips = await J(() => [...document.querySelectorAll('[data-qareer-tip]')].map(d => d.getAttribute('data-qareer-tip'))); check('and the yellow reasons are gone', tips.length === 0, tips);
  check('no errors', !S.errors.length, S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
