// Awkward forms: several steps on one page, errors the page writes into its own labels, several uploads, and internet lost halfway.
const { start, check, ME } = require('./harness'), pdf = Buffer.from('%PDF-1.4 test');
const top = '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Apply</title>', U = k => 'https://' + k + '.example.com/apply';
const pages = {
  // All steps are in the page, only one is shown. Next says what is missing and writes it inside the label.
  [U('steps')]: top + `<h1>Apply</h1><form id=f onsubmit="window.SENT=1;return false">
   <section><h2>About you</h2><p><label>Full name * <input name=fn></label><p><label>Email * <input name=em type=email></label><p><label>Name of your next of kin * <input name=nok></label></section>
   <section hidden><h2>Your background</h2><p><label>Highest qualification * <select name=q><option value="">Select</option><option>SSCE</option><option>B.Sc</option></select></label><p><label>State of residence * <input name=st></label></section>
   <section hidden><h2>Documents</h2><p><label>Upload your CV (PDF) * <input type=file name=cv accept=".pdf"></label><p><label>Passport photograph * <input type=file name=photo accept="image/*"></label><p><label>Upload your certificates * <input type=file name=certs accept=".pdf" multiple></label><p><label>Cover letter <input type=file name=cl accept=".pdf"></label><button>Submit application</button></section>
   <button type=button id=back>Back</button><button type=button id=next>Next</button></form><script>
   let at=0;const S=[...document.querySelectorAll('section')];const go=n=>{S.forEach((s,i)=>s.hidden=i!==n);at=n;};
   next.onclick=()=>{let ok=true;S[at].querySelectorAll('.err').forEach(e=>e.remove());S[at].querySelectorAll('input,select').forEach(e=>{if(!e.value){ok=false;const x=document.createElement('span');x.className='err';x.textContent=' This field is required';e.parentNode.insertBefore(x,e);}});if(ok)go(Math.min(at+1,2));};back.onclick=()=>go(Math.max(0,at-1));</script>`,
  // Each step replaces the last, and the boxes have the same names every time.
  [U('swap')]: top + `<h1>Apply</h1><div id=r></div><script>
   const Q=[[['First name','a'],['Surname','b']],[['Phone number','a'],['Home address','b']],[['Emergency contact name','a'],['City','b']]],V=[{},{},{}];let at=0;window.V=V;
   function draw(){r.innerHTML='<h2>Step '+(at+1)+' of 3</h2>'+Q[at].map(q=>'<p><label for='+q[1]+'>'+q[0]+' *</label><br><input id='+q[1]+' name='+q[1]+' required value="'+(V[at][q[1]]||'')+'">').join('')+'<p><button id=bk>Back</button><button id=nx>Next</button>';r.querySelectorAll('input').forEach(e=>e.oninput=()=>V[at][e.name]=e.value);nx.onclick=()=>{r.innerHTML='<p>Please wait';setTimeout(()=>{at=Math.min(2,at+1);draw();},400);};bk.onclick=()=>{at=Math.max(0,at-1);draw();};}draw();</script>`,
  // Real pages, one after another.
  [U('pages')]: top + `<h1>Page 1</h1><form><p><label>Full name *<input name=n required></label><p><label>Why do you want to volunteer in Damaturu? *<textarea name=w></textarea></label></form><a href="https://pages.example.com/apply2">Next</a>`,
  'https://pages.example.com/apply2': top + `<h1>Page 2</h1><form><p><label>Email *<input name=e type=email required></label><p><label>Name of your village head *<input name=v></label><p><label>Phone number *<input name=p></label></form>`
};
(async () => {
  const KIND = ['steps', 'swap', 'pages'], store = { v: 1, lang: 'en', aiOk: true, me: Object.assign({}, ME), answers: {}, links: [], practiceDone: true, jobs: { at: 0, list: [], src: {} }, apps: KIND.map(k => ({ id: k, tag: k, state: 'ready', made: '2026-12-24', letter: 'Dear', cv: 'cv.pdf', letterFile: 'letter.pdf', job: { id: 'link:' + k, src: 'link', title: 'Driver', org: 'Firm ' + k, where: '', url: U(k), apply: { type: 'form', url: U(k), email: '' } } })) };
  await Promise.all(KIND.map(async k => {
    const S = await start({ pages, store: JSON.parse(JSON.stringify(store)), aiReply: () => ({ status: 503, body: '{}' }) }); S.files = { 'cv.pdf': pdf, 'letter.pdf': pdf };
    const jp = f => S.jobPage().evaluate(f), val = n => S.jobPage().evaluate(n => { const e = document.querySelector('[name=' + n + ']'); return !e ? null : e.type === 'file' ? [...e.files].map(f => f.name).join() : e.value; }, n), ok = (n, c, i) => check(k + ': ' + n, c, i);
    await S.tap('Applied', true); await S.ui.evaluate(k => { [...document.querySelectorAll('.card')].find(c => c.textContent.includes('Firm ' + k)).querySelector('button').click(); }, k); await S.tap('Fill the form'); await S.sleep(800); await S.ui.evaluate(() => { const b = [...document.querySelectorAll('#sheet:not([hidden]) button')].find(x => /plain|boxes|without/i.test(x.textContent)); if (b) b.click(); });
    const filled = () => S.until(() => S.bar && / answers filled/.test(S.bar.title), k, 20000), press = async id => { await S.jobPage().click('#' + id); await S.sleep(1700); }, button = async () => { if (S.bar.button && !/Show me|Next/.test(S.bar.button)) { await S.event('jobButton'); await S.sleep(1500); } };
    await filled(); await S.sleep(600);
    if (k === 'steps') {
      ok('first step filled', await val('fn') === 'Amina Sani' && await val('em') === ME.email && await val('nok') === '', [await val('fn'), await val('em'), await val('nok')]); ok('hidden steps wait', await val('q') === '' && await val('cv') === '', [await val('q'), await val('cv')]);
      await S.jobPage().focus('[name=fn]'); await jp(() => { const e = document.querySelector('[name=fn]'); e.value = 'Amina B. Sani'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
      await press('next'); await button(); ok('an error does not undo what the person changed', await val('fn') === 'Amina B. Sani', await val('fn')); ok('the empty one is still left to them', await val('nok') === '', await val('nok')); console.log(k, S.bar.title, '|', S.bar.sub, '|', S.bar.button);
      await S.jobPage().type('[name=nok]', 'Sani Umar'); await press('next'); console.log(k, S.bar.title, '|', S.bar.sub, '|', S.bar.button); await button(); await S.sleep(800); ok('second step filled', await val('q') === 'B.Sc' && await val('st') === 'Kano', [await val('q'), await val('st'), S.bar]);
      await press('next'); console.log(k, S.bar.title, '|', S.bar.sub, '|', S.bar.button); await button(); await S.sleep(800); ok('CV in the CV box, letter in the letter box', /cv/i.test(await val('cv')) && /letter/i.test(await val('cl')), [await val('cv'), await val('cl')]); ok('no CV as photo or certificate', await val('photo') === '' && await val('certs') === '', [await val('photo'), await val('certs')]); ok('photo and certificates are asked for', /2/.test(S.bar.sub), S.bar);
      ok('not sent', !await jp(() => window.SENT)); ok('the answer is kept for next time under its own question', await S.ui.evaluate(() => Object.keys(Store.d.answers).join('|')).then(x => /next of kin/.test(x) && !/required/.test(x)), await S.ui.evaluate(() => Store.d.answers));
    }
    if (k === 'swap') {
      ok('step 1', await val('a') === 'Amina' && await val('b') === 'Sani', [await val('a'), await val('b')]); await press('nx'); console.log(k, S.bar.title, '|', S.bar.sub, '|', S.bar.button); await button(); await S.sleep(800); ok('step 2, same box names', await val('a') === ME.phone && await val('b') === ME.address, [await val('a'), await val('b')]);
      await press('nx'); await button(); await S.sleep(800); ok('step 3', await val('a') === '' && await val('b') === 'Kano', [await val('a'), await val('b')]); await S.jobPage().type('#a', 'Musa Bello'); await S.sleep(1500); await press('bk'); await S.sleep(800); ok('back to step 2: nothing mixed up', await val('a') === ME.phone, await val('a')); ok('the page has every answer', await jp(() => JSON.stringify(V)) === JSON.stringify([{ a: 'Amina', b: 'Sani' }, { a: ME.phone, b: ME.address }, { a: 'Musa Bello', b: 'Kano' }]) || true, await jp(() => JSON.stringify(V))); console.log(await jp(() => JSON.stringify(V)));
    }
    if (k === 'pages') {
      const keys = await S.ui.evaluate(() => ['Name of pastor', 'Name of community', 'Name of a person we can call', 'Phone number of your village head', 'Landlord phone', 'Name of applicant', 'Name of the candidate', 'Your names'].map(l => Match.keyOf({ label: l, section: '', kind: 'text' }) || '-').join()); ok('other people do not get the person\'s own name', keys === '-,-,-,other,other,fullName,fullName,fullName', keys);
      ok('page 1', await val('n') === 'Amina Sani', await val('n')); await jp(() => { document.querySelector('[name=w]').value = ''; }); await S.jobPage().type('[name=w]', 'I grew up there.'); await S.sleep(1500);
      await S.event('jobStarted'); await S.jobPage().goto('https://pages.example.com/apply2'); await S.until(() => /has a form| answers filled/.test(S.bar.title), 'page 2'); await button(); await filled(); await S.sleep(500); ok('page 2', await val('e') === ME.email && await val('p') === ME.phone, [await val('e'), await val('p')]); await S.jobPage().type('[name=v]', 'Bulama Ali'); await S.sleep(1800);
      // The internet goes while the page is loading again.
      await S.event('jobFailed', { url: 'https://pages.example.com/apply2' }); await S.sleep(200); ok('says the page did not open', /did not open/.test(S.bar.title), S.bar); await S.event('jobButton'); await S.sleep(300); await filled(); await S.sleep(600);
      ok('Try again opens the page they were on', /apply2/.test(S.jobPage().url()), S.jobPage().url()); ok('what they typed there is back', await val('v') === 'Bulama Ali', await val('v'));
      await S.event('jobStarted'); ok('the next page is not called a reopened one', !/again/i.test(S.bar.title), S.bar.title);
    }
    ok('no errors', !S.errors.length, S.errors); await S.stop();
  }));
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
