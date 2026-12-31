// Forms that ask what kind of document it is before they take the file (many NGO and government forms).
// These pages are imitations made from a description, not copies of a real employer's form.
const { start, check, ME } = require('./harness'), today = new Date().toISOString().slice(0, 10);
const say = o => ({ status: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] }, finishReason: 'STOP' }] }) });
const A = 'https://docs-a.example.com/apply', B = 'https://docs-b.example.com/apply', C = 'https://docs-c.example.com/apply', D = 'https://docs-d.example.com/apply';
const head = '<html><body><h1>Application form</h1><form id=f onsubmit="return false"><label for=n>Full name *</label><input id=n required><label for=e>Email *</label><input id=e required>';
// One page: choose, attach, press Upload, and it is listed. The choice and the box are emptied for the next one.
const SAME = head + `<h2>Documents</h2><label for=k>Document type *</label><select id=k><option value="">-- Select --</option><option>Curriculum Vitae</option><option>Cover Letter</option><option>Certificate</option><option>Other</option></select>
<label for=u>File</label><input type=file id=u><button type=button id=up>Upload</button><ul id=list></ul></form><script>
up.onclick = function () { if (!k.value || !u.files.length) { alert; return; } var li = document.createElement('li'); li.textContent = k.value + ': ' + u.files[0].name; list.appendChild(li); k.value = ''; u.value = ''; };
</script></body></html>`;
// An old kind of form: the page loads again when a type is chosen, and only then shows the file box. Add loads it again and lists the file.
const POST = head + `<h2>Attachments</h2><label for=k>Type of attachment *</label><select id=k><option value="">Please select</option><option>CV / Resume</option><option>Motivation letter</option><option>Diploma</option></select><span id=box></span><ul id=list></ul></form><script>
var S = JSON.parse(sessionStorage.getItem('s') || '{"v":{},"k":"","l":[]}'); n.value = S.v.n || ''; e.value = S.v.e || ''; k.value = S.k; window.loads = (S.loads = (S.loads || 0) + 1);
function keep() { S.v = { n: n.value, e: e.value }; sessionStorage.setItem('s', JSON.stringify(S)); }
keep(); S.l.forEach(function (x) { var li = document.createElement('li'); li.textContent = x; list.appendChild(li); });
if (S.k) { box.innerHTML = '<label for=u>Select file</label><input type=file id=u><input type=submit id=add value="Add">'; document.getElementById('add').onclick = function () { var u = document.getElementById('u'); if (!u.files.length) return false; S.l.push(S.k + ' - ' + u.files[0].name); S.k = ''; keep(); location.reload(); return false; }; }
k.onchange = function () { S.k = k.value; keep(); location.reload(); };
</script></body></html>`;
// The choice stays where it was after the upload; only the list shows that the file was taken.
const STAY = head + `<label for=k>Document type</label><select id=k><option>Resume</option><option>Cover letter</option></select><label for=u>Attach</label><input type=file id=u><button type=button id=up>Add document</button><div id=list></div></form><script>
up.onclick = function () { if (!u.files.length) return; var p = document.createElement('p'); p.textContent = u.files[0].name + ' (' + k.value + ')'; list.appendChild(p); u.value = ''; };
</script></body></html>`;
// Round buttons instead of a menu, one file only, no button to press.
const RADIO = head + `<fieldset><legend>What are you uploading? *</legend><label><input type=radio name=w value=cv> CV</label><label><input type=radio name=w value=id> Means of identification</label><label><input type=radio name=w value=o> Other document</label></fieldset><label for=u>Choose file</label><input type=file id=u></form></body></html>`;
(async () => {
  const job = (id, url) => ({ id: 'a' + id, tag: id, job: { id, src: 'link', title: 'Officer ' + id, org: 'Example Ltd', where: 'Kano', states: ['Kano'], date: today, url, text: 'We need an officer.', opened: true, apply: { type: 'page', url, email: '' } }, state: 'ready', made: today, ai: true, letter: 'Dear', cv: 'cv.pdf', letterFile: 'le.pdf', pitch: {} });
  const S = await start({ shots: process.argv[2], store: { v: 1, lang: 'en', aiOk: true, ais: ['google'], models: ['gemini-3.5-flash-lite'], me: ME, apps: [job('A', A), job('B', B), job('C', C), job('D', D)], links: [], answers: {}, practiceDone: true, goalAsked: true, jobs: { at: Date.now(), list: [], src: {} } }, key: 'AIzaTEST', pages: { [A]: SAME, [B]: POST, [C]: STAY, [D]: RADIO }, aiReply: () => say({ answers: [] }) });
  S.files['cv.pdf'] = Buffer.from('%PDF-1.4 cv'); S.files['le.pdf'] = Buffer.from('%PDF-1.4 letter');
  const open = async n => { await S.tap('Applied', true); await S.ui.evaluate(n => { document.querySelectorAll('.card')[n].querySelector('button').click(); }, n); await S.sleep(300); S.bar = null; S.calls.length = 0; await S.tap('Open the job page'); };
  const J = (f, a) => S.jobPage().evaluate(f, a), bars = () => S.calls.filter(c => /^bar /.test(c)), close = async () => { await S.event('jobClosed'); await S.tap('Not yet').catch(() => {}); await S.ui.evaluate(() => NB.event('back')); await S.sleep(200); };
  const first = async w => { await S.until(() => S.bar && S.bar.button === 'Fill it', 'form ' + w); await S.event('jobButton'); await S.until(() => S.bar && /answers filled/.test(S.bar.title), 'filled ' + w, 25000); await S.sleep(1200); };
  const box = () => J(() => ({ k: document.getElementById('k').value, f: document.getElementById('u') && document.getElementById('u').files.length ? document.getElementById('u').files[0].name : '', l: [...document.querySelectorAll('#list > *')].map(x => x.textContent) }));
  // ---------- one page ----------
  await open(0); await first('a'); let b = await box();
  check('the type is chosen first: Curriculum Vitae', b.k === 'Curriculum Vitae', b); check('and the CV is put in the box', b.f === 'cv.pdf', b);
  check('the bar says to press Upload, and what comes next', /My CV is in the box, as "Curriculum Vitae"/.test(S.bar.sub) && /Upload or Add button/.test(S.bar.sub) && /cover letter/.test(S.bar.sub), S.bar);
  check('nothing was pressed for them', b.l.length === 0, b);
  await J(() => up.click()); await S.until(async () => (await box()).f === 'le.pdf', 'letter goes in', 15000); b = await box();
  check('after they press Upload, the letter goes in as Cover Letter', b.k === 'Cover Letter' && b.f === 'le.pdf' && b.l.join() === 'Curriculum Vitae: cv.pdf', b);
  await S.until(() => /My cover letter is in the box/.test(S.bar.sub || ''), 'bar for the letter', 8000).catch(() => {}); check('the bar says so, with nothing more to come', /My cover letter is in the box, as "Cover Letter"/.test(S.bar.sub) && !/Then Qareer/.test(S.bar.sub), S.bar);
  await J(() => up.click()); await S.sleep(5000); b = await box();
  check('the emptied type menu is not counted as a question left for them', /2 of 2 answers filled/.test(S.bar.title), S.bar); check('both are listed and no third file is put in', b.l.length === 2 && b.l[1] === 'Cover Letter: le.pdf' && !b.f && !b.k, b); check('the form is not offered again', S.bar.button !== 'Fill it' && (await J(() => n.value)) === 'Amina Sani', S.bar);
  await close();
  // ---------- the page loads again ----------
  await open(1); await first('b'); await S.until(async () => (await J(() => !!document.getElementById('u') && document.getElementById('u').files.length)) === 1, 'cv after the page loaded again', 20000); b = await box();
  check('choosing the type loads the page again, and the CV still goes in', b.k === 'CV / Resume' && b.f === 'cv.pdf' && (await J(() => window.loads)) === 2, [b, await J(() => window.loads)]);
  check('their other answers are still there', (await J(() => n.value)) === 'Amina Sani' && /@/.test(await J(() => e.value)));
  await S.until(() => /My CV is in the box/.test(S.bar.sub || ''), 'bar b', 8000).catch(() => {}); check('the bar asks them to press Add', /My CV is in the box, as "CV \/ Resume"/.test(S.bar.sub), S.bar);
  await J(() => document.getElementById('add').click()); await S.until(async () => (await box()).f === 'le.pdf', 'letter after Add', 25000); b = await box();
  check('after Add, the letter goes in as Motivation letter', b.k === 'Motivation letter' && b.f === 'le.pdf' && b.l.join() === 'CV / Resume - cv.pdf', b);
  await J(() => document.getElementById('add').click()); await S.sleep(6000); b = await box(); const loads = await J(() => window.loads);
  check('both are listed, and it stops there', b.l.length === 2 && !b.k && !b.f, b); await S.sleep(2500); check('the page is not loaded again and again', (await J(() => window.loads)) === loads && loads <= 6, loads);
  check('no "Fill it" at the end', S.bar.button !== 'Fill it', S.bar);
  await close();
  // ---------- the choice stays after the upload ----------
  await open(2); await first('c'); b = await box(); check('a menu with no empty choice: Resume and the CV', b.k === 'Resume' && b.f === 'cv.pdf', b);
  await J(() => up.click()); await S.until(async () => (await box()).f === 'le.pdf', 'letter c', 15000); b = await box(); check('the list shows the CV was taken, so the letter is next', b.k === 'Cover letter' && b.l.length === 1, b);
  await J(() => up.click()); await S.sleep(4500); b = await box(); check('two files, each once', b.l.length === 2 && /le\.pdf \(Cover letter\)/.test(b.l[1]) && !b.f, b);
  await close();
  // ---------- round buttons, one file ----------
  await open(3); await first('d'); const r = await J(() => ({ w: (document.querySelector('[name=w]:checked') || {}).value, f: u.files.length ? u.files[0].name : '' }));
  check('round buttons: CV is chosen and attached', r.w === 'cv' && r.f === 'cv.pdf', r); check('the bar does not promise a letter', /My CV is in the box, as "CV"/.test(S.bar.sub) && !/Then Qareer/.test(S.bar.sub), S.bar);
  await S.sleep(3500); check('it is left alone after that', (await J(() => u.files.length)) === 1 && S.bar.button !== 'Fill it', S.bar);
  await close();
  check('no errors', !S.errors.length, S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
