// Reads CVs as a person would bring them: PDF, Word, photo. Also backup, restore, delete and both languages.
const { start, check } = require('./harness'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core'), fflate = require('fflate');
const shots = process.argv[2];
const TEXT = ['CURRICULUM VITAE', 'MUSA IBRAHIM DANLADI', 'Address: 5 Ahmadu Bello Way, Kaduna, Kaduna State', 'Phone: +234 803 555 1234   Email: musa.danladi@example.com', 'Date of Birth: 3rd May, 1996', 'Sex: Male', 'Marital Status: Married', 'State of Origin: Kaduna', 'LGA: Zaria',
  'EDUCATION', 'Kaduna Polytechnic, HND Accounting 2015 - 2019', 'Government Secondary School Zaria, WAEC 2013', 'WORK EXPERIENCE', 'Store Officer, Arewa Mills Ltd', 'Jan 2021 - Present', '• Kept stock records for two stores', '• Prepared monthly reports', 'NYSC, Government Secondary School Bida', '2019 - 2020', 'SKILLS', 'Microsoft Excel, Bookkeeping, Inventory', 'LANGUAGES', 'Hausa, English', 'REFEREES', 'Available on request'];
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), p = await b.newPage();
  await p.setContent('<body style="font:14px Arial">' + TEXT.map((l, i) => i < 2 ? `<h2 style="text-align:center">${l}</h2>` : `<p>${l}</p>`).join('') + '</body>');
  const pdf = Buffer.from(await p.pdf({ format: 'A4' })), png = Buffer.from(await p.screenshot());
  await p.setContent('<img src="data:image/png;base64,' + png.toString('base64') + '" style="width:600px">'); const scan = Buffer.from(await p.pdf({ format: 'A4' })); await b.close();
  const docx = Buffer.from(fflate.zipSync({ 'word/document.xml': fflate.strToU8('<w:document><w:body>' + TEXT.map(l => `<w:p><w:r><w:t>${l.replace(/&/g, '&amp;')}</w:t></w:r></w:p>`).join('') + '</w:body></w:document>') }));
  for (const [kind, name, data, type] of [['PDF', 'My CV (final).pdf', pdf, 'application/pdf'], ['Word', 'cv.docx', docx, ''], ['scanned PDF', 'scan.pdf', scan, 'application/pdf'], ['photo', 'IMG_01.jpg', png, 'image/jpeg']]) {
    const S = await start({ shots }); S.pick = { name, type, data: data.toString('base64') };
    await S.tap('Add your CV'); await S.tap('Skip for now'); await S.tap('Yes'); await S.until(async () => /1 \/ \d/.test(await S.text()), 'questions after reading', 20000);
    const g = await S.ui.evaluate(() => Store.d.me), t = await S.text();
    if (/PDF|photo/.test(kind) && kind !== 'PDF') check(kind + ': says it could not read it and asks questions', !g.first && !S.errors.length && Object.keys(S.files).length === 1, [g.first, S.errors]);
    else {
      check(kind + ': contact details', g.first === 'Musa' && g.last === 'Danladi' && g.middle === 'Ibrahim' && g.phone === '08035551234' && g.email === 'musa.danladi@example.com' && g.gender === 'male' && g.marital === 'married' && g.dob === '1996-05-03' && g.stateOrigin === 'Kaduna' && g.lga === 'Zaria' && g.stateHome === 'Kaduna', g);
      check(kind + ': lists', g.languages.join() === 'Hausa,English' && g.skills.indexOf('Bookkeeping') >= 0 && g.nysc === 'done', [g.languages, g.skills, g.nysc]); check(kind + ': schools and jobs', g.edu.length === 2 && g.edu[0].school === 'Kaduna Polytechnic' && g.edu[0].course === 'Accounting' && g.edu[0].to === '2019' && g.edu[1].to === '2013' && g.work.length === 2 && g.work[1].to === '2020' && g.work[0].title === 'Store Officer' && g.work[0].org === 'Arewa Mills Ltd' && g.work[0].from === '2021-01' && g.work[0].now && /stock records/.test(g.work[0].tasks)); console.log(kind, JSON.stringify({ edu: g.edu, work: g.work, refs: g.refs })); if (kind === 'PDF') await S.shot('20-read-cv', true);
    }
    if (kind === 'PDF') {
      for (let i = 0; i < 12 && !(await S.ui.evaluate(() => !!document.querySelector('nav') && document.querySelector('nav').offsetHeight > 0)); i++) { await S.ui.evaluate(() => { const l = [...document.querySelectorAll('.foot .btn')]; l[l.length - 1].click(); }); await S.sleep(150); }
      check('PDF: can finish the questions', /My details/.test(await S.text()), (await S.text()).slice(0, 200)); await S.tap('My details'); await S.shot('21-me', true);
      const labels = await S.ui.evaluate(() => [...document.querySelectorAll('button')].map(b => b.textContent.trim())); const bk = labels.find(l => /backup|copy of/i.test(l) && !/restore/i.test(l)), rs = labels.find(l => /restore|bring back/i.test(l)), wp = labels.find(l => /delete/i.test(l)); console.log(JSON.stringify([bk, rs, wp]));
      await S.tap(bk); await S.until(() => S.exported, 'backup'); const back = S.exported[1], o = JSON.parse(back.toString()); check('backup holds details and CV, not the AI key', o.data.me.first === 'Musa' && Object.keys(o.files).length === 1 && !/AIza|"key"/.test(back.toString()));
      await S.tap(wp); await S.ui.evaluate(() => document.querySelector('#sheet button').click()); await S.until(() => Object.keys(S.files).length === 0, 'wiped'); await S.sleep(400); check('delete removes everything', !(await S.ui.evaluate(() => Store.d.me.first)));
      S.pick = { name: 'b.json', type: 'application/json', data: back.toString('base64') }; await S.tap('My details'); await S.tap(rs); await S.until(() => S.ui.evaluate(() => Store.d.me.first === 'Musa'), 'restored'); check('restore brings it back', Object.keys(S.files).length === 1);
      await S.ui.evaluate(() => scrollTo(0, 0)); await S.tap('Jobs', true); await S.tap('Hausa', true); await S.shot('22-ha-jobs', true); await S.ui.evaluate(() => { [...document.querySelectorAll('nav button')][2].click(); }); await S.sleep(200); await S.shot('23-ha-me', true); check('no errors', !S.errors.length, S.errors);
    }
    await S.stop();
  }
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
