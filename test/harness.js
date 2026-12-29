// Runs the app's real screens in Chrome with a stand-in for the phone (files, job page, AI answers).
const puppeteer = require(process.env.PUPPETEER || 'puppeteer-core'), fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '../app/src/main/assets');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
// Refuses what the real Google refuses. Version 0.1 sent a wrong word here and no test noticed.
function strict(body, old) {
  const c = (typeof body === 'string' ? JSON.parse(body) : body).generationConfig || {}, ok = ['temperature', 'responseFormat', 'responseMimeType', 'responseJsonSchema', 'thinkingConfig', 'maxOutputTokens'], k = Object.keys(c).find(x => !ok.includes(x) || old && x === 'responseFormat');
  if (k) return 'Unknown name "' + k + '" at generation_config';
  if (c.responseFormat && !['APPLICATION_JSON', 'TEXT_PLAIN'].includes(c.responseFormat.text.mimeType)) return "Invalid value at 'generation_config.response_format.text.mime_type'";
  if (c.responseMimeType && c.responseMimeType !== 'application/json') return 'Invalid mime type';
  if (old === 'none' && (c.responseMimeType || c.responseJsonSchema)) return 'JSON mode is not enabled for this model';
}
exports.start = async function (opt) {
  opt = opt || {};
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'].concat(opt.live ? ['--proxy-server=' + process.env.HTTPS_PROXY] : []) });
  // FIREFOX=<path>: employers' pages open in Firefox, the engine inside the app, and our code runs beside the page as in GeckoPage.java.
  const fox = process.env.FIREFOX ? await puppeteer.launch({ browser: 'firefox', executablePath: process.env.FIREFOX, headless: true, userDataDir: fs.mkdtempSync('/tmp/fox-') }) : null, jobs = fox || browser;
  const S = { blocked: [], store: null, keys: opt.keys || {}, chat: opt.chat, chatModels: opt.chatModels || (() => ({ status: 200, body: '{"data":[]}' })), files: {}, bar: null, mail: null, calls: [], ai: [], opens: [], notes: [], found: opt.found, errors: [], opened: [], jobs: opt.jobs || (() => { throw new Error('offline'); }), aiReply: opt.aiReply, pick: null, chooser: [] };
  const serve = async (page) => {
    await page.setRequestInterception(true);
    page.on('request', r => {
      const u = new URL(r.url()), map = { 'app.qareer.invalid': 'www', 'practice.qareer.invalid': 'practice' }[u.hostname];
      const extra = (opt.pages || {})[r.url().split('#')[0]];
      if (extra !== undefined) return r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: extra });
      // Real websites, for tests on live forms: they may be read, but nothing may be sent to them.
      if (opt.live && opt.live.test(u.hostname)) { if (/^(GET|HEAD|OPTIONS)$/.test(r.method())) return r.continue(); const pretend = (opt.pretend || {})[Object.keys(opt.pretend || {}).find(k => r.url().includes(k))]; if (pretend) { S.blocked.push('pretended ' + r.url().slice(0, 90)); return r.respond(pretend); } S.blocked.push(r.method() + ' ' + r.url().slice(0, 160)); return r.abort(); }
      if (!map) return u.protocol.startsWith('http') ? r.respond({ status: 404, body: '' }) : r.continue();
      const f = path.join(ASSETS, map, u.pathname);
      if (!fs.existsSync(f)) return r.respond({ status: 404, body: '' });
      r.respond({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    });
  };
  const ui = await browser.newPage(); await ui.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true }); await serve(ui);
  ui.on('pageerror', e => S.errors.push('PAGE ' + e.message)); ui.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) S.errors.push('CONSOLE ' + m.text()); else if (m.type() === 'warn') S.calls.push('warn ' + m.text()); });
  let job = null; S.jobPage = () => job;
  const ev = (n, d) => ui.evaluate((n, d) => NB.event(n, d), n, d || {}).catch(() => {}); S.event = ev;
  const M = {
    ready: () => ({ version: opt.version || '1.0.0', arm64: !!opt.arm64, light: !!opt.light, play: !!opt.play, shared: opt.shared || null, go: opt.go || null, hasKey: !!S.key, keys: Object.keys(S.keys).concat(S.key ? ['google'] : []), android: 30, browser: opt.browser === undefined ? !!fox : opt.browser }), storeGet: () => S.store, storeSet: a => { S.store = JSON.parse(a.data); return true; },
    opened: a => { S.opens.push(a); return opt.opened ? opt.opened(a) : { status: 204, body: '' }; },
    alerts: a => { S.calls.push('alerts ' + a.on + (a.quiet ? ' quiet' : '')); return { on: a.on && opt.allow !== false }; }, alertSettings: () => { S.calls.push('alertSettings'); return true; }, found: () => S.found || null, foundSet: a => { S.found = JSON.parse(a.data); return true; }, notify: a => { S.notes.push(a); return true; }, finished: () => { S.finished = true; return true; },
    newest: () => opt.newest ? opt.newest() : { status: 404, body: '{}' }, jobsHttp: async a => ({ status: 200, body: await S.jobs(a.url) }), keySave: a => { if (a.provider && a.provider !== 'google') S.keys[a.provider] = a.key; else S.key = a.key; return true; }, keyClear: a => { if (a.provider && a.provider !== 'google') delete S.keys[a.provider]; else S.key = null; return true; },
    aiModels: a => opt.real ? opt.real.models() : a.provider && a.provider !== 'google' ? S.chatModels(a) : S.key === 'BADKEY-BADKEY-BADKEY-BADKEY' ? { status: 400, body: '{"error":{"message":"API key not valid"}}' } : { status: 200, body: JSON.stringify({ models: ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-embedding-001'].map(n => ({ name: 'models/' + n, supportedGenerationMethods: [/embed/.test(n) ? 'embedContent' : 'generateContent'] })) }) },
    ai: a => { S.ai.push(a); if (opt.real) return opt.real.ask(a); if (a.provider && a.provider !== 'google') return S.chat(a, S); const no = strict(a.body, opt.oldGoogle); return no ? { status: 400, body: JSON.stringify({ error: { code: 400, status: 'INVALID_ARGUMENT', message: no } }) } : S.aiReply(a, S); }, fileSave: a => { S.files[a.name] = Buffer.from(a.data, 'base64'); return true; }, fileRead: a => { if (!S.files[a.name]) throw new Error('no file ' + a.name); return S.files[a.name].toString('base64'); },
    fileDelete: a => delete S.files[a.name], wipe: () => { S.files = {}; S.store = null; S.key = null; return true; }, pickFile: () => S.pick, fileExport: a => { S.exported = [a.name, S.files[a.name]]; return true; },
    email: a => { S.mail = a; return true; }, openUrl: a => { S.opened.push(a.url); return true; }, copy: a => { S.clip = a.text; return true; },
    jobOpen: async a => { S.bar = a; S.jobFiles = a.files; if (job) await job.close(); job = await jobs.newPage(); await job.setViewport(fox ? { width: 390, height: 700 } : { width: 390, height: 700, isMobile: true, hasTouch: true }); await serve(job); if (process.env.SLOW && !fox) await (await job.target().createCDPSession()).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW }); job.on('pageerror', e => S.errors.push('JOBPAGE ' + e.message)); job.on('load', () => ev('jobLoaded', { url: job.url() })); setTimeout(() => job.goto(a.url).catch(() => ev('jobFailed', { url: a.url })), 5); return true; },
    jobGo: a => { ev('jobStarted'); job.goto(a.url).catch(() => {}); return true; }, jobBar: a => { S.bar = a; S.calls.push('bar ' + [a.title, a.sub, a.button].join(' / ')); return true; },
    jobEval: async a => { if (!job) throw new Error('closed'); return fox ? job.mainFrame().isolatedRealm().evaluate(a.code) : job.evaluate(a.code); }, jobPeek: a => { S.peek = !a.show; return !!job; }, jobHide: () => { ev('jobClosed', { url: job ? job.url() : '' }); return true; }, jobClose: async () => { const j = job; job = null; if (j) await j.close(); return true; }
  };
  await ui.exposeFunction('__native', async (id, m, json) => {
    let ok = true, v; try { v = await M[m](JSON.parse(json)); } catch (e) { ok = false; v = e.message; }
    await ui.evaluate((id, ok, t) => NB.done(id, ok, t), id, ok, ok ? JSON.stringify(v === undefined ? null : v) : String(v)).catch(() => {});
  });
  await ui.evaluateOnNewDocument(() => { window.NemiNative = { call: (id, m, a) => { window.__native(id, m, a); } }; });
  if (opt.store) S.store = opt.store;
  if (opt.key) S.key = opt.key;
  await ui.goto('https://app.qareer.invalid/' + (opt.path || 'index.html'));
  if (!opt.path) await ui.waitForSelector('nav');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  S.until = async (fn, what, ms) => { const end = Date.now() + (ms || 15000); for (;;) { let v; try { v = await fn(); } catch (e) { v = null; } if (v) return v; if (Date.now() > end) throw new Error('timeout: ' + what + '\n bar=' + JSON.stringify(S.bar) + '\n errors=' + S.errors.join('\n')); await sleep(100); } };
  S.tap = async (text, exact) => { const got = await S.until(() => ui.evaluate((text, exact) => { const all = [...document.querySelectorAll('#sheet:not([hidden]) button, #app button')].filter(b => exact ? b.textContent.trim() === text : b.textContent.includes(text)); const s = document.querySelector('#sheet'); const l = s.hidden ? all : all.filter(b => s.contains(b)); if (!l.length) return false; l[0].scrollIntoView({ block: 'center' }); l[0].click(); return true; }, text, exact), 'button ' + text); await sleep(120); return got; };
  S.set = async (id, v) => { await ui.evaluate((id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, id, v); };
  S.text = () => ui.evaluate(() => document.body.innerText);
  S.shot = async (n, full) => { if (opt.shots) { await sleep(150); await ui.screenshot({ path: path.join(opt.shots, n + '.png'), fullPage: !!full }); } };
  S.ui = ui; S.browser = browser; S.sleep = sleep; S.stop = async () => { if (fox) await fox.close(); await browser.close(); };
  return S;
};
let bad = 0; exports.check = (name, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || info === undefined ? '' : '  -> ' + JSON.stringify(info))); if (!ok) { bad++; process.exitCode = 1; } };
exports.ME = { first: 'Amina', middle: '', last: 'Sani', phone: '08031234567', email: 'amina.sani@example.com', gender: 'female', dob: '1999-04-12', marital: 'single', nationality: 'Nigerian', stateHome: 'Kano', city: 'Kano', address: '12 Zoo Road, Kano', stateOrigin: 'Kano', lga: 'Nassarawa',
  edu: [{ qual: 'B.Sc.', course: 'Public Health', school: 'Bayero University Kano', grade: 'Second Class Upper', from: '2017', to: '2021' }], nysc: 'done', nyscYear: '2022',
  work: [{ title: 'Field Assistant', org: 'Unguwa Health Project', place: 'Kano', from: '2023-02', to: '', now: true, tasks: 'Visited 40 homes each week\nWrote weekly reports in Excel\nTalked with mothers about vaccines' }], skills: ['Microsoft Excel', 'Report writing', 'Community outreach'], certs: ['First aid, Red Cross'], languages: ['Hausa', 'English'], refs: [{ name: 'Musa Bello', role: 'Programme Manager', org: 'Unguwa Health Project', phone: '08035550000', email: 'musa@example.org' }] };
