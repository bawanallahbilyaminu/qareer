// Reports from a real phone on 25 Dec 2026, on a copy of Canonical's form: the help button on a long question, a warning where the
// employer forbids AI, no referee's details in the wrong box, and a page that stops in the middle of the form.
const { start, check, ME } = require('./harness'), fs = require('fs'), path = require('path'), SPEC = JSON.parse(fs.readFileSync(path.join(__dirname, 'pages/real/canonical.json'), 'utf8'));
const js = require('esbuild').buildSync({ entryPoints: [path.join(__dirname, 'pages/greenhouse.jsx')], bundle: true, write: false, target: 'chrome74', define: { 'process.env.NODE_ENV': '"production"' }, nodePaths: [process.env.NODE_PATH] }).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const page = spec => '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><style>.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}.field-wrapper,.select{margin:14px}</style><div id=r></div><script>window.SPEC=' + JSON.stringify(spec).replace(/</g, '\\u003c') + '</script><script>' + js + '</script>';
const OWN = 'https://own.example.com/apply', FREE = 'https://free.example.com/apply', REFS = [{ name: 'Musa Bello', role: 'Manager', org: 'Unguwa', phone: '08035550000', email: 'musa@example.org' }];
const say = o => ({ status: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] }) });
(async () => {
  const app = (id, url) => ({ id, tag: id, state: 'ready', made: '2026-12-24', letter: 'Dear', cv: 'cv.pdf', letterFile: 'l.pdf', job: { id, src: 'jobicy', title: 'Accountant', org: 'Example', where: '', url, apply: { type: 'form', url, email: '' } } });
  let asked = 0;
  const S = await start({ key: 'AIzaTEST', shots: process.argv[2], pages: { [OWN]: page(SPEC), [FREE]: page(Object.assign({}, SPEC, { questions: SPEC.questions.filter(q => !/own words/.test(q.label)) })) },
    store: { v: 1, lang: 'en', aiOk: true, ais: ['google'], models: ['gemini-3.5-flash-lite'], me: Object.assign({}, ME, { refs: REFS }), answers: {}, links: [], practiceDone: true, apps: [app('own', OWN), app('free', FREE)], jobs: { at: 0, list: [], src: {} } },
    aiReply: a => { asked++; return say(/ready to paste/.test(a.body) ? { kind: 'about_me', answer: 'I won competitions and hold certificates for them.', note_has_fact: true } : { answers: [] }); } });
  S.files = { 'cv.pdf': Buffer.from('%PDF'), 'l.pdf': Buffer.from('%PDF') };
  const open = async id => { S.bar = null; S.ui.evaluate(id => { const a = Store.d.apps.find(a => a.id === id); Form.open({ app: a, job: a.job, url: a.job.url, auto: true }); }, id); await S.until(() => S.bar && / answers filled/.test(S.bar.title), id, 40000); };
  const J = (f, ...a) => S.jobPage().evaluate(f, ...a), val = w => J(w => { const k = Object.keys(STATE).find(k => k.includes(w)); return STATE[k]; }, w), box = w => J(w => { const e = [...document.querySelectorAll('textarea,input')].find(e => (e.getAttribute('aria-label') || '').includes(w)); e.focus(); return e.id; }, w);
  // the employer wants no AI: it still helps, with a clear warning, and the promise itself is left to the person
  await open('own'); await S.until(() => /does not want AI answers/.test(S.bar.sub), 'the heads-up', 5000); check('a heads-up where the employer forbids AI', asked > 0 && /draft/.test(S.bar.sub) && /own words/.test(S.bar.sub), S.bar);
  check('the promise about own words is left to the person', !await val('own words') && !S.ai.some(a => /agree to use only my own words[^"]*"[^}]*"options"/.test(a.body)), await val('own words'));
  await box('rationale'); await S.jobPage().keyboard.type('I won prizes at my school'); await S.until(() => S.bar.helpOn, 'help is on', 5000); check('the button works there too', /Make my answer better/.test(S.bar.help), S.bar);
  await S.event('jobHelp'); await S.until(() => S.ui.$('#ha'), 'draft'); check('the writing screen gives the heads-up', /AI answers can lose you the job.*draft.*own words/s.test(await S.text()), await S.text()); await S.shot('81-own-help', true);
  await S.tap('Use this answer'); await S.until(() => S.peek === false, 'back'); await S.event('jobClosed'); await S.sleep(400); await S.ui.evaluate(() => { Store.d.answers = {}; }); asked = 0;
  // any other employer
  await open('free'); check('no heads-up for other employers', !/does not want AI/.test(S.bar.sub), S.bar); check('"make reference to" does not bring in a referee', !await val('rationale'), await val('rationale')); check('closing asks first once there are answers', S.bar.ask === true);
  await box('rationale'); await S.jobPage().keyboard.type('I won competetions and have certificates on them'); await S.until(() => S.bar.helpOn, 'help on the long question', 5000); check('the typed answer gets its own orange button', /Make my answer better/.test(S.bar.help));
  await box('First Name'); await S.until(() => !S.bar.helpOn, 'off'); check('on a name there is no button that jumps away', S.bar.help === '', S.bar);
  await box('rationale'); await S.until(() => S.bar.helpOn, 'on again'); await S.event('jobHelp'); await S.until(() => S.ui.$('#ha'), 'draft'); check('nor on the writing screen', !/lose you the job/.test(await S.text()));
  // Android stops the page while the person reads the draft
  const reload = async () => { await S.event('jobDied'); await S.event('jobStarted'); await S.jobPage().reload(); };
  await reload(); await S.tap('Use this answer'); await S.until(() => S.peek === false, 'back'); await S.until(async () => / answers filled/.test(S.bar.title) && await val('rationale'), 'filled again', 40000);
  check('an answer accepted while the page was gone still arrives', /^I won competitions/.test(await val('rationale')), await val('rationale'));
  await box('bachelor'); await S.jobPage().keyboard.down('Control'); await S.jobPage().keyboard.press('a'); await S.jobPage().keyboard.up('Control'); await S.jobPage().keyboard.type('Upper second class, 4.1 of 5'); await S.sleep(2300);
  await reload(); check('the bar says the form is opened again', /again/.test(S.bar.title), S.bar); await S.until(() => / answers filled/.test(S.bar.title), 'filled a third time', 40000);
  check('typed answers are put back', await val('bachelor') === 'Upper second class, 4.1 of 5' && /^I won competitions/.test(await val('rationale')), [await val('bachelor'), await val('rationale')]);
  check('nothing was submitted', !await J(() => window.SUBMITTED)); check('no referee went to the AI', !/Musa Bello|0803555|musa@/.test(S.ai.map(a => a.body).join())); check('no errors', !S.errors.length, S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
