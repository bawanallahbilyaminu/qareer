// Employers who want the CV and the cover letter together: pasted into one box, or as one file.
const { start, check, ME } = require('./harness'), today = new Date().toISOString().slice(0, 10);
const U = n => 'https://careers.example.com/both/' + n, page = b => `<html><head><title>Apply</title></head><body><main><h1>Apply for this job</h1><form>${b}<button type=button onclick="window.SENT=1">Submit</button></form></main></body></html>`;
const row = (id, l, i) => `<div class=field><label for=${id}>${l}</label>${i}</div>`, file = (id, l, a) => row(id, l, `<input type=file id=${id} ${a || ''}>`), name = row('n', 'Full name', '<input id=n type=text>');
const PAGES = {
  // built like a Google Form
  [U(1)]: page(`<div role=list><div role=listitem><div role=heading id=q1><span>Full Name</span><span> *</span></div><input type=text aria-labelledby=q1 required></div><div role=listitem><div role=heading id=q2><span>Please paste the applicant's CV and Cover Letter</span><span> *</span></div><div id=h2>Please copy and paste the full content of the applicant's CV and Cover Letter into the fields below. Ensure all text is included. Do not share links or file attachments.</div><textarea id=box aria-labelledby=q2 aria-describedby=h2 required></textarea></div><div role=listitem><div role=heading id=q3><span>Other towns an applicant can reside and work: Please provide other towns where you can reside and work apart from the one you mentioned above that you are currently residing. See an example below: 1. Illela 2. Tambuwal 3. Shagari</span><span> *</span></div><textarea id=towns aria-labelledby=q3 required></textarea></div></div>`),
  [U(2)]: page(name + file('f', 'Upload your CV and Cover Letter as one PDF *', 'accept=".pdf"')),
  [U(3)]: page(name + file('f', 'Resume/CV *')),
  [U(4)]: page(name + file('f', 'Resume/CV *') + file('g', 'Cover letter')),
  [U(5)]: page(name + file('f', 'Resume/CV *')),
  [U(6)]: page(name + row('box', 'CV and cover letter', '<textarea id=box maxlength=600></textarea>') + row('c', 'Paste your CV', '<textarea id=c></textarea>'))
};
const ONE = 'We need a field officer. How to apply: send your CV and cover letter as a single PDF document before Friday.';
const J = (n, text, apply) => ({ id: 'j' + n, src: 'link', title: 'Field Officer ' + n, org: 'Example ' + n, where: 'Kano', states: ['Kano'], date: today, url: U(n), text, opened: true, apply: apply || { type: 'form', url: U(n), email: '' } });
const JOBS = [1, 2, 3, 4, 5, 6].map(n => J(n, n === 3 || n === 4 ? ONE : 'We need a field officer. Send your CV.')).concat([J(7, ONE, { type: 'email', email: 'jobs@example.com', url: '' })]);
const inForm = (S, code) => S.ui.evaluate(code => NB.call('jobEval', { code }), code); // Firefox keeps the filler apart from the page
(async () => {
  const S = await start({ store: { v: 1, lang: 'en', aiOk: false, me: ME, apps: [], links: JOBS, answers: {}, practiceDone: true, goalAsked: true, jobs: { at: Date.now(), list: [], src: {} } }, pages: PAGES, shots: process.argv[2] });
  const r = await S.ui.evaluate(() => {
    const K = (label, kind, type) => Match.keyOf({ label, kind: kind || 'text', type: type || 'textarea', section: '' });
    return {
      both: ["Please paste the applicant's CV and Cover Letter", "Please paste the applicant's CV and Cover Letter. Please copy and paste the full content into the fields below. Do not share links or file attachments.", 'Please paste your full CV and cover letter here', 'CV & Cover Letter', 'Cover letter and full CV', 'Resume/Cover letter', 'Copy and paste your cover letter, followed by CV', 'Curriculum Vitae with a one page cover letter'].map(x => K(x)),
      not: ['Cover letter', 'Cover letter: tell us what is not in your CV', 'Paste your CV', 'Résumé', 'Link to your CV and cover letter', 'Does your CV show work with children?'].map(x => K(x)),
      files: ['CV and cover letter', 'Resume/CV', 'Cover Letter', 'CV (do not add a cover letter)', 'Upload Résumé & Cover letter'].map(x => K(x, 'file', '')),
      echo: [['Other towns. See an example below: 1. Illela 2. Tambuwal 3. Shagari', 'Shagari'], ['Other towns. See an example below: 1. Illela 2. Tambuwal 3. Shagari', '1. Illela\n2. Tambuwal'], ['Other towns. See an example: Illela', 'Wurno'], ['Which town? (e.g. Bodinga)', 'Bodinga'], ['What town do you live in?', 'Shagari']].map(x => Match.echo({ label: x[0] }, x[1])),
      yes: ['Send your CV and cover letter as one document to a@b.example', 'Applicants should send a cover letter and résumé in a single PDF file.', 'Send CV and a one-page cover letter. Both must be in one MS Word document.', 'Merge your cover letter and CV into one file', 'a single document containing your CV and cover letter', 'CV and application letter should be combined in one (1) PDF'].map(Match.oneFile),
      no: ['Send your CV and cover letter to a@b.example', 'Send a CV and one page cover letter', 'CV and cover letter as separate documents, not one file', 'Send your CV as one PDF', 'CV and cover letter. Applicants need a combined experience of five years'].map(Match.oneFile)
    };
  });
  check('boxes that want both', r.both.every(x => x === 'both'), r.both); check('boxes that want one of them', r.not.join() === 'letter,letter,cvText,cvText,,' || r.not.slice(0, 4).join() === 'letter,letter,cvText,cvText' && !r.not.slice(4).includes('both'), r.not);
  check('file boxes', r.files.join() === 'fileBoth,fileCv,fileLetter,fileCv,fileBoth', r.files); check('adverts that want one file', r.yes.every(Boolean), r.yes); check('adverts that do not', !r.no.some(Boolean), r.no);

  check('the form\'s own example is not an answer', r.echo.join() === 'true,true,false,true,false', r.echo);
  const show = n => S.ui.evaluate(n => { window.pdfText = async name => { const d = await pdfjsLib.getDocument({ data: Cv.bytes(await NB.call('fileRead', { name })), isEvalSupported: false }).promise, o = []; for (let i = 1; i <= d.numPages; i++) o.push((await (await d.getPage(i)).getTextContent()).items.map(x => x.str).join(' ')); return o; }; }, n);
  await show();
  const make = async n => { await S.ui.evaluate(n => { while (document.querySelector('.back') && !document.querySelector('nav')) document.querySelector('.back').click(); }, n); await S.event('shared', { text: U(n) }); await S.until(async () => new RegExp('Field Officer ' + n).test(await S.text()), 'job ' + n); await S.sleep(200); await S.tap('Prepare my application'); await S.sleep(200); await S.tap('without AI'); await S.until(async () => /are ready/.test(await S.text()), 'ready ' + n, 20000); };
  let sent = false; const foot = () => S.ui.evaluate(() => { document.querySelector('.foot .btn').click(); }), J2 = f => S.jobPage().evaluate(f), picked = id => S.jobPage().evaluate(id => [...document.getElementById(id).files].map(f => f.name).join(), id);
  const open = async n => { S.bar = null; await foot(); await S.sleep(400); await S.ui.evaluate(() => { const b = [...document.querySelectorAll('#sheet:not([hidden]) button')].filter(b => /plain boxes/i.test(b.textContent))[0]; if (b) b.click(); }); await S.until(() => S.bar && /answers filled/.test(S.bar.title), 'filled ' + n, 15000); };
  const close = async () => { sent = sent || await J2(() => !!window.SENT); await S.event('jobClosed', { url: '' }); await S.sleep(300); await S.ui.evaluate(() => { const b = [...document.querySelectorAll('#sheet:not([hidden]) button')].pop(); if (b) b.click(); }); await S.sleep(200); };
  const app = n => S.ui.evaluate(n => Store.d.apps.filter(a => a.job.id === 'j' + n)[0], n);

  await make(1); await open(1); let t = await J2(() => document.getElementById('box').value);
  check('one box: the letter, then the whole CV', /^Dear Hiring Manager/.test(t) && /My CV is below/.test(t) && t.indexOf('Yours faithfully') < t.indexOf('CURRICULUM VITAE') && /WORK EXPERIENCE\nField Assistant \(Feb 2023/.test(t) && /- Visited 40 homes each week/.test(t) && /EDUCATION/.test(t) && t.includes(ME.email) && !/undefined|null|NaN/.test(t), t);
  check('other towns are left for the person', !await J2(() => document.getElementById('towns').value) && /answers filled/.test(S.bar.title), S.bar); check('the page can offer the one file too', S.jobFiles && /-CV-and-Letter-/.test(S.jobFiles[0].name) && S.files[S.jobFiles[0].name], S.jobFiles); await S.sleep(1500); check('the CV is not kept as an answer for other forms', !JSON.stringify(S.store.answers).includes('CURRICULUM'), S.store.answers); await close();

  await make(2); await open(2); let a = await app(2); check('a file box for both gets the one file', await picked('f') === a.both && !!a.both, [await picked('f'), a.both]);
  let p = await S.ui.evaluate(n => pdfText(n), a.both); check('the one file: letter first, then the CV, as real text', p.length >= 2 && /Dear Hiring Manager/.test(p[0]) && /Work experience/.test(p.slice(1).join()), p.map(x => x.slice(0, 80))); await close();

  await make(3); t = await S.text(); check('the app says that the advert wants one file', /This advert asks for one file/.test(t) && /Read the one file/.test(t), t); await S.shot('60-one-file', true); await S.tap('Read the one file'); await S.until(() => S.ui.evaluate(() => document.querySelectorAll('#pp canvas').length >= 2), 'pages shown'); await S.shot('61-one-file-read', true); check('it can be read before sending', true); await S.event('back'); await S.sleep(300);
  await S.tap('Read letter'); await S.ui.evaluate(() => { document.getElementById('lt').value += '\n\nPS: changed by hand.'; }); await S.tap('Save', true); await S.sleep(600); await open(3); a = await app(3);
  check('one CV box and an advert that wants one file', await picked('f') === a.both, await picked('f')); p = await S.ui.evaluate(n => pdfText(n), a.both); check('a changed letter is in the one file', /changed by hand/.test(p.join()), p[0]); await close();

  await make(4); await open(4); a = await app(4); check('two boxes still get two files', await picked('f') === a.cv && await picked('g') === a.letterFile, [await picked('f'), await picked('g')]); await close();
  await make(5); await open(5); a = await app(5); check('nobody asked: the CV goes alone', await picked('f') === a.cv, await picked('f')); await close();
  await S.tap('as one file'); await S.sleep(300); await open(5); check('the person can turn it on', await picked('f') === (await app(5)).both, await picked('f')); await close();

  await make(6); await open(6); const v = await J2(() => [document.getElementById('box').value, document.getElementById('c').value]); check('a small box: cut and said', v[0].length <= 600 && v[0].length > 400 && /^Dear/.test(v[0]), v[0].length); check('a box for the CV alone', /^Amina Sani/.test(v[1]) && !/Dear Hiring/.test(v[1]), v[1].slice(0, 80));
  const c = []; for (let i = 0; i < 4; i++) { const n = await inForm(S, '__nemi.next()'); if (n) c.push(n.note); } check('the note is on the question', c.some(x => /too small/.test(x)), c); await close();

  // their own CV file: a PDF is joined, a locked or Word one is not
  await make(7); const own = Buffer.from(await S.ui.evaluate(() => { const d = new jspdf.jsPDF(); d.text('MY OWN CV PAPER', 20, 20); return d.output('datauristring').split(',')[1]; }), 'base64'); S.files['mine.pdf'] = own; S.files['mine.docx'] = Buffer.from('PK'); S.files['bad.pdf'] = Buffer.from('%PDF-1.4 broken');
  for (const [f, want] of [['mine.pdf', /MY OWN CV PAPER/], ['mine.docx', /Work experience/], ['bad.pdf', /Work experience/]]) {
    await S.ui.evaluate(f => { Store.d.cv = { name: f, file: f }; Store.d.apps[0].useOwn = true; }, f); S.mail = null; await foot(); await S.until(() => S.mail, 'mail ' + f); p = await S.ui.evaluate(n => pdfText(n), S.mail.files[0]); check('email: one file with ' + f, S.mail.files.length === 1 && /Dear Hiring/.test(p[0]) && want.test(p.slice(1).join()), [S.mail.files, p.map(x => x.slice(0, 60))]); await S.ui.evaluate(() => { [...document.querySelectorAll('#sheet:not([hidden]) button')].pop().click(); }); await S.sleep(300);
  }
  // the AI copies the form's example back, as it did on a real form
  const say = o => ({ status: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] }) }); let asked = '';
  const A = await start({ key: 'x'.repeat(30), store: { v: 1, lang: 'en', aiOk: true, me: ME, apps: [{ id: 'a1', tag: 'E', job: JOBS[0], state: 'ready', made: today, ai: true, letter: 'Dear Hiring Manager,\n\nHello.\n\nYours faithfully,\nAmina Sani', cv: 'cv.pdf', letterFile: 'Amina-Sani-Letter-E.pdf' }], links: [], answers: {}, practiceDone: true, goalAsked: true, jobs: { at: Date.now(), list: [], src: {} } }, pages: PAGES,
    aiReply: a => { const x = JSON.parse(a.body).contents[0].parts[0].text; if (!/QUESTIONS:/.test(x)) return say({}); const q = JSON.parse(x.split('QUESTIONS:\n')[1].split('\n\nThese questions')[0]); asked += JSON.stringify(q); return say({ answers: q.map(f => ({ id: f.id, kind: 'about_me', detail: '', answer: /towns/.test(f.question) ? 'Shagari' : 'Yes', pick: [], missing: '' })) }); } });
  A.files['cv.pdf'] = own; A.files['Amina-Sani-Letter-E.pdf'] = own; await A.ui.evaluate(() => { go('ready', { id: 'a1' }); }).catch(() => {});
  if (!/are ready/.test(await A.text())) { await A.tap('Applied', true); await A.ui.evaluate(() => document.querySelector('.card button').click()); await A.sleep(300); }
  await A.ui.evaluate(() => { const b = document.querySelector('.foot .btn'); if (b) b.click(); }); await A.until(() => A.bar && /answers filled/.test(A.bar.title), 'AI fill', 20000);
  const w = await A.jobPage().evaluate(() => [document.getElementById('towns').value, document.getElementById('box').value]); w.push((await inForm(A, '__nemi.next()')).note); check('AI: a copied example is not written on the form', w[0] === '' && /towns/.test(asked), w); check('AI: the box for both is filled without it, also for a job prepared before this version', /CURRICULUM VITAE/.test(w[1]) && !/paste the applicant/.test(asked), w[1].slice(0, 200)); check('AI: the person is told to write it', /own answer/.test(w[2]), w[2]); await A.stop();
  check('nothing was sent', !sent); check('no errors', !S.errors.length, S.errors); await S.stop();
})().catch(e => { console.log('FAIL ' + e.message + '\n' + (e.stack || '').split('\n').slice(-3).join('\n')); process.exit(1); });
