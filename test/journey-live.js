// One made-up person from the advert to a filled form, with real Gemini: CV and letter, a forgotten job added in their own words,
// the letter changed, then an imitation application form (nothing goes to an employer). Read what comes out.
// Usage: node test/journey-live.js <picked.json> <out folder> <person>
const { start } = require('./harness'), G = require('./gemini'), P = require('./people'), fs = require('fs'), who = process.argv[4], out = process.argv[3], job = JSON.parse(fs.readFileSync(process.argv[2]))[who];
const F = 'https://journey.example.com/apply', NOTE = {
  graduate: 'i also did siwes at Kaduna State Ministry of Finance as intern from 2023 to 2024 i was entering data in excel and filing documents',
  driver: 'i forget to put that i drive for Dangote cement as truck driver 2015 to 2018 moving cement from Obajana to Kano',
  nurse: 'I worked at Aminu Kano Teaching Hospital as a staff nurse from 2019 to 2021, i was in the theatre assisting in surgery and sterilising instruments',
  ngo: "Na yi aiki a Red Cross Kano a matsayin mai sa kai daga 2018 zuwa 2019, ina wayar da kan jama'a kan tsafta",
  engineer: 'remove Microsoft Word from my skills and add AutoCAD. Also in experience I worked at Julius Berger as site engineer intern from 2016 to 2017 supervising concrete works' };
const FORM = `<html><body><h1>Application form</h1><form onsubmit="return false">
<label for=n>Full name *</label><input id=n required><label for=e>Email address *</label><input id=e type=email required><label for=p>Phone number *</label><input id=p required>
<label for=s>State of residence *</label><select id=s required><option value="">Select</option>${['Abuja (FCT)', 'Bauchi', 'Borno', 'Kaduna', 'Kano', 'Katsina', 'Lagos', 'Niger', 'Plateau', 'Rivers', 'Sokoto', 'Yobe'].map(x => '<option>' + x + '</option>').join('')}</select>
<label for=y>Years of relevant experience *</label><input id=y type=number required>
<fieldset><legend>Do you have a valid driver's licence? *</legend><label><input type=radio name=dl value=Yes> Yes</label><label><input type=radio name=dl value=No> No</label></fieldset>
<label for=w>Why do you want this job? *</label><textarea id=w required></textarea>
<label for=d>Describe a time you solved a difficult problem at work. What was the result? *</label><textarea id=d required></textarea>
<label for=m>Expected monthly salary (NGN) *</label><input id=m required>
<label for=r>Phone number of your referee *</label><input id=r required>
<h2>Documents</h2><label for=k>Document type *</label><select id=k><option value="">-- Select --</option><option>Curriculum Vitae</option><option>Cover Letter</option><option>Certificate</option></select><label for=u>File</label><input type=file id=u><button type=button id=up>Upload</button><ul id=list></ul>
<label><input type=checkbox id=c required> I confirm that the information is true *</label><button>Submit application</button></form><script>
up.onclick = function () { if (!k.value || !u.files.length) return; var li = document.createElement('li'); li.textContent = k.value + ': ' + u.files[0].name; list.appendChild(li); k.value = ''; u.value = ''; };</script></body></html>`;
(async () => {
  job.apply = { type: 'page', url: F, email: '' };
  const S = await start({ real: G, key: G.KEY, pages: { [F]: FORM }, store: { v: 1, lang: 'en', aiOk: true, ais: ['google'], me: P[who], apps: [], links: [], answers: {}, practiceDone: true, goalAsked: true, picksFor: 'x', jobs: { at: Date.now(), list: [job], src: {} } } }); await S.sleep(400);
  const R = { who, job: job.title, times: {} }, save = () => fs.writeFileSync(out + '/' + who + '.json', JSON.stringify(R, null, 1)), lap = (k, t) => { R.times[k] = Math.round((Date.now() - t) / 1000); };
  let t = Date.now(); await S.tap(job.title); await S.tap('Prepare my application'); await S.until(async () => /are ready|Make a simple one/.test(await S.text()), 'ready', 110000); lap('prepare', t);
  R.app = await S.ui.evaluate(() => { const a = Store.d.apps[0]; return a && { letter: a.letter, gaps: a.gaps, w: a.w, cvText: Docs.cvText(Store.d.me, a.w || {}) }; }); save();
  // A forgotten job, in their own words
  t = Date.now(); R.note = NOTE[who];
  R.change = await S.ui.evaluate(async note => { const a = Store.d.apps[0]; try { const c = await AI.change(note, Store.d.me, Docs.cvText(Store.d.me, a.w || {}), a.job); const lines = Change.lines ? Change.lines(c, Store.d) : null; Change.apply(c, Store.d, a); return { c, lines, work: Store.d.me.work.map(w => [w.from, w.to || 'now', w.title, w.org, w.tasks]), skills: Store.d.me.skills, cvText: Docs.cvText(Store.d.me, a.w || {}) }; } catch (e) { return { err: (e.code || '') + ' ' + (e.detail || e.message) }; } }, NOTE[who]); lap('change', t); save();
  t = Date.now(); R.reletter = await S.ui.evaluate(async () => { const a = Store.d.apps[0]; try { return await AI.reletter('make it shorter and say i can start immediately', a.letter, Store.d.me, a.job); } catch (e) { return { err: (e.code || '') + ' ' + (e.detail || e.message) }; } }); lap('reletter', t); save();
  // The form
  S.bar = null; await S.tap('Open the job page');
  t = Date.now(); await S.until(() => S.bar && S.bar.button === 'Fill it', 'form', 20000); await S.event('jobButton'); await S.until(() => S.bar && /answers filled/.test(S.bar.title), 'filled', 120000); await S.sleep(1500); lap('fill', t);
  const J = f => S.jobPage().evaluate(f), snap = () => J(() => ({ fields: __nemi.fields().map(f => ({ q: f.label, a: f.value, mark: f.mark })), tips: [...document.querySelectorAll('[data-qareer-tip]')].map(d => [(d.previousElementSibling.id || d.previousElementSibling.tagName), d.getAttribute('data-qareer-tip')]), docs: [...document.querySelectorAll('#list li')].map(x => x.textContent), box: [k.value, u.files.length ? u.files[0].name : ''], ticked: c.checked }));
  R.form1 = { bar: S.bar, ...(await snap()) }; save();
  await J(() => up.click()); await S.until(async () => (await J(() => u.files.length ? u.files[0].name : '')).length > 0 && (await J(() => list.children.length)) === 1, 'letter', 60000).catch(e => { R.docErr = e.message.slice(0, 200); }); await S.sleep(1500);
  R.form2 = { bar: S.bar, ...(await snap()) }; await J(() => up.click()); await S.sleep(6000); R.form3 = { bar: S.bar, ...(await snap()) };
  R.sent = await J(() => window.SENT || 0); R.errors = S.errors; R.calls = G.log.map(x => [x.model, x.status, x.s]); save();
  fs.writeFileSync(out + '/' + who + '.raw.json', JSON.stringify(G.log, null, 1)); console.log(who, JSON.stringify(R.times), 'AI calls ' + G.log.length, S.errors); await S.stop(); process.exit();
})().catch(e => { console.log('FAIL ' + who + ' ' + e.message.slice(0, 700)); process.exit(1); });
