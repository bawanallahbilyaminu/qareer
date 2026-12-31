// What Qareer cannot fill is yellow and says why; the "Fill it" button does not come back again and again.
const { start, check, ME } = require('./harness'), today = new Date().toISOString().slice(0, 10);
const say = o => ({ status: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] }, finishReason: 'STOP' }] }) });
const A = 'https://redraw.example.com/apply', B = 'https://postback.example.com/apply', C = 'https://circle.example.com/apply';
// A page that draws every box again after each answer, the way many forms made with React do.
const REDRAW = `<html><body><h1>Apply</h1><form id=f></form><script>
var v = {}, n = 0;
function draw() { n++; document.getElementById('f').innerHTML = [['name','Full name'],['mail','Email'],['tel','Phone number'],['code','Your staff code from the agency'],['why','Describe the server room you built']].map(function (x) {
  return '<div class=q><label for="' + x[0] + n + '">' + x[1] + ' *</label>' + (x[0] === 'why' ? '<textarea required id="' + x[0] + n + '" data-k="' + x[0] + '">' + (v[x[0]] || '') + '</textarea>' : '<input required id="' + x[0] + n + '" data-k="' + x[0] + '" value="' + (v[x[0]] || '') + '">') + '</div>'; }).join('')
  + '<div class=q><label for="st' + n + '">State of residence *</label><select required id="st' + n + '" data-k="st"><option value="">Choose</option><option' + (v.st === 'Lagos' ? ' selected' : '') + '>Lagos</option><option' + (v.st === 'Rivers' ? ' selected' : '') + '>Rivers</option></select></div>'; }
document.addEventListener('change', function (e) { var k = e.target.getAttribute('data-k'); if (!k) return; v[k] = e.target.value; setTimeout(draw, 30); }, true);
draw();
</script></body></html>`;
// A page that loads itself again when a choice is made, and keeps the answers, the way old government and NGO forms do.
const POST = `<html><body><h1>Application form</h1><form id=f><label for=n>Full name *</label><input id=n required><label for=e>Email *</label><input id=e required><label for=p>Phone number *</label><input id=p required>
<label for=k>Type of contract *</label><select id=k required><option value="">Choose</option><option>National</option><option>Expatriate</option></select></form><script>
var S = JSON.parse(sessionStorage.getItem('v') || '{}'); ['n','e','p','k'].forEach(function (i) { if (S[i]) document.getElementById(i).value = S[i]; });
window.loads = +(sessionStorage.getItem('loads') || 0) + 1; sessionStorage.setItem('loads', window.loads);
document.getElementById('k').addEventListener('change', function () { ['n','e','p','k'].forEach(function (i) { S[i] = document.getElementById(i).value; }); sessionStorage.setItem('v', JSON.stringify(S)); location.reload(); });
</script></body></html>`;
// A page that loads itself again after every answer and forgets it: it must not be filled in a circle.
const CIRCLE = `<html><body><h1>Application form</h1><form><label for=n>Full name *</label><input id=n required><label for=e>Email *</label><input id=e required><label for=p>Phone number *</label><input id=p required></form><script>
window.loads = +(sessionStorage.getItem('loads') || 0) + 1; sessionStorage.setItem('loads', window.loads);
document.getElementById('p').addEventListener('change', function () { setTimeout(function () { location.reload(); }, 50); });
</script></body></html>`;
(async () => {
  const job = (id, url) => ({ id: 'a' + id, tag: id, job: { id, src: 'link', title: 'Officer ' + id, org: 'Example Ltd', where: 'Kano', states: ['Kano'], date: today, url, text: 'We need an officer.', opened: true, apply: { type: 'page', url, email: '' } }, state: 'ready', made: today, ai: true, letter: 'Dear', cv: 'cv.pdf', letterFile: 'le.pdf', pitch: {} });
  const S = await start({ shots: process.argv[2], store: { v: 1, lang: 'en', aiOk: true, ais: ['google'], models: ['gemini-3.5-flash-lite'], me: ME, apps: [job('A', A), job('B', B), job('C', C)], links: [], answers: {}, practiceDone: true, goalAsked: true, jobs: { at: Date.now(), list: [], src: {} } }, key: 'AIzaTEST', pages: { [A]: REDRAW, [B]: POST, [C]: CIRCLE },
    aiReply: a => { const x = JSON.parse(a.body).contents[0].parts[0].text; if (/QUESTIONS:/.test(x)) return say({ answers: JSON.parse(x.split('QUESTIONS:\n')[1].split('\n\nThese questions')[0]).map(f => ({ id: f.id, kind: 'only_me', detail: '', answer: '', pick: [], missing: /server room/.test(f.question) ? 'Your details do not say that you built a server room.' : '' })) }); return say({}); } });
  S.files['cv.pdf'] = Buffer.from('%PDF-1.4'); S.files['le.pdf'] = Buffer.from('%PDF-1.4');
  const open = async n => { await S.tap('Applied', true); await S.ui.evaluate(n => { document.querySelectorAll('.card')[n].querySelector('button').click(); }, n); await S.sleep(300); S.bar = null; S.calls.length = 0; await S.tap('Open the job page'); };
  const J = (f, a) => S.jobPage().evaluate(f, a), bars = () => S.calls.filter(c => /^bar /.test(c)), close = async () => { await S.event('jobClosed'); await S.tap('Not yet').catch(() => {}); await S.ui.evaluate(() => NB.event('back')); await S.sleep(200); };
  // ---------- a page that draws its boxes again ----------
  await open(0); await S.until(() => S.bar && S.bar.button === 'Fill it', 'form'); await S.event('jobButton'); await S.until(() => S.bar && /answers filled/.test(S.bar.title), 'filled', 25000); await S.sleep(2500);
  check('three are filled and three are left', /3 of 6 answers filled/.test(S.bar.title) && /3 need you, in yellow/.test(S.bar.sub), [S.bar, await J(() => __nemi.fields().map(f => [f.id, f.label.slice(0, 12), f.value.slice(0, 8), f.mark, f.done])), S.calls.filter(c => /^bar /.test(c)).slice(-6)]); check('the button shows them, it does not offer to fill again', S.bar.button === 'Show me', S.bar);
  let tips = await J(() => [...document.querySelectorAll('[data-qareer-tip]')].map(d => [d.previousElementSibling.id.replace(/\d+$/, ''), d.getAttribute('data-qareer-tip'), getComputedStyle(d, '::after').content]));
  check('every yellow box says why under it', tips.length === 3, tips);
  const tip = k => (tips.filter(x => x[0] === k)[0] || [])[1] || '';
  check('a choice that is not on the list', /not among these choices/.test(tip('st')), tips); check('a fact only they know', /fill this one yourself/i.test(tip('code')), tips); check('what the AI said is missing', /do not say that you built a server room/.test(tip('why')), tips);
  check('the page reads "Qareer:" before it', /Qareer: /.test(tips[0][2]), tips[0]); check('our words are not in the page text', !/Qareer/.test(await J(() => document.body.innerText)));
  if (process.argv[2]) await S.jobPage().screenshot({ path: process.argv[2] + '/95-yellow-page.png' }).catch(() => {});
  const before = bars().length; await S.jobPage().focus('[data-k=code]'); await S.jobPage().keyboard.type('KN-204'); await J(() => document.activeElement.blur()); await S.sleep(4500);
  check('after they answer one, the page drew every box again', (await J(() => n)) > 1, await J(() => n)); const later = bars().slice(before);
  check('and "Fill it" did not come back', !later.some(c => /Fill it|New questions/.test(c)) && S.bar.button === 'Show me', later); check('the count went down by one', /4 of 6 answers filled/.test(S.bar.title) && /2 need you/.test(S.bar.sub), S.bar);
  const st = await J(() => ({ vals: [...document.querySelectorAll('[data-k]')].map(e => e.value), yellow: [...document.querySelectorAll('[data-k]')].filter(e => /255, 178, 26|FFB21A/i.test(e.style.outline + e.style.outlineColor)).map(e => e.getAttribute('data-k')), tips: document.querySelectorAll('[data-qareer-tip]').length }));
  check('answers are still there', st.vals[0] === 'Amina Sani' && st.vals[3] === 'KN-204', st); check('the two that are left are still yellow, with their reasons', st.yellow.join() === 'why,st' && st.tips === 2, st);
  await S.event('jobButton'); await S.sleep(400); check('"Show me" goes to one and says why in the bar', /of 2 for you|4 of 6 answers filled/.test(S.bar.title) && /server room|not among these choices/.test(S.bar.sub), S.bar);
  await S.jobPage().focus('[data-k=st]'); await S.sleep(1600); check('tapping a yellow box says why', /not among these choices/.test(S.bar.sub), S.bar);
  await close();
  // ---------- a page that loads again after a choice ----------
  await open(1); await S.until(() => S.bar && S.bar.button === 'Fill it', 'form b'); await S.event('jobButton'); await S.until(() => S.bar && /answers filled/.test(S.bar.title), 'filled b', 25000);
  const b0 = bars().length; await S.jobPage().select('#k', 'National'); await S.until(async () => (await J(() => window.loads)) === 2, 'loaded again'); await S.until(() => S.bar && /4 of 4 answers filled/.test(S.bar.title), 'filled again', 20000); await S.sleep(1500);
  check('after the page loads again it is filled without asking', !bars().slice(b0).some(c => /Fill it/.test(c)), bars().slice(b0)); check('their choice is kept', (await J(() => k.value)) === 'National' && (await J(() => n.value)) === 'Amina Sani');
  await close();
  // ---------- a page that would go round in a circle ----------
  await open(2); await S.until(() => S.bar && S.bar.button === 'Fill it', 'form c'); await S.event('jobButton'); await S.sleep(9000); const loads = await J(() => window.loads); await S.sleep(2500);
  check('a page that forgets and loads again is not filled in a circle', loads <= 5 && (await J(() => window.loads)) === loads, loads); check('then the button waits for the person', S.bar.button === 'Fill it' || /answers filled/.test(S.bar.title), S.bar);
  await close();
  check('no errors', !S.errors.length, S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
