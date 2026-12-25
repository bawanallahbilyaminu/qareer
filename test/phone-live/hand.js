// A hand on the simulated phone. node hand.js tap "words" | type <id> <text> | text | wait "regex" [seconds] | job tap "regex" | job text | job js <code> | js <code> | shot <file>
const { execFileSync } = require('child_process'), fs = require('fs'), PKG = 'ng.com.halalnumeriq.qareer', ADB = process.env.ADB || 'adb';
const adb = (...a) => execFileSync(ADB, a, { encoding: 'utf8', maxBuffer: 5e7 }).trim(), sleep = ms => new Promise(r => setTimeout(r, ms));
async function page(isJob) {
  const all = await (await fetch('http://127.0.0.1:9333/json')).json(), t = all.find(x => x.url && x.type === 'page' && x.url.includes('app.qareer.invalid') !== isJob && x.url !== 'about:blank');
  // Pages in the browser inside the app are not listed here: reach them the way the app does.
  if (!t && isJob) { const ui = await page(false); return code => ui("NB.call('jobEval',{code:" + JSON.stringify(code) + "})"); }
  if (!t) throw new Error('no page: ' + all.map(x => x.url));
  const w = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, n) => { w.onopen = r; w.onerror = n; }); let id = 0; const wait = {}; w.onmessage = m => { const d = JSON.parse(m.data); if (wait[d.id]) wait[d.id](d); };
  return code => new Promise((ok, no) => { const n = ++id; wait[n] = d => d.result && !d.result.exceptionDetails ? ok(d.result.result.value) : no(new Error(JSON.stringify(d.error || d.result.exceptionDetails).slice(0, 500))); w.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: code, awaitPromise: true, returnByValue: true } })); });
}
const press = (re, root) => `(function(){var r=${root},l=[].slice.call(r.querySelectorAll('button,a,label')).filter(function(b){return new RegExp(${JSON.stringify(re)},'i').test(b.innerText.trim())&&b.getBoundingClientRect().height>5});var b=l[0];if(b)b.click();return b?'pressed '+b.innerText.trim().slice(0,60):''})()`;
(async () => {
  let a = process.argv.slice(2);
  if (a[0] === 'start') { const pid = adb('shell', 'pidof', PKG); console.log(adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid)); process.exit(); }
  if (a[0] === 'shot') { fs.writeFileSync(a[1], execFileSync(ADB, ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7 })); process.exit(); }
  const isJob = a[0] === 'job'; if (isJob) a.shift(); const js = await page(isJob), top = isJob ? "([].slice.call(document.querySelectorAll('[aria-modal=true]')).pop()||document)" : "(document.querySelector('#sheet').hidden?document.querySelector('#app'):document.querySelector('#sheet'))";
  if (a[0] === 'js') console.log(await js(a[1]));
  if (a[0] === 'text') console.log(await js(top + (isJob ? "===document?document.body.innerText:" + top + ".innerText" : '.innerText')));
  if (a[0] === 'tap') { let r; for (let i = 0; i < 30 && !r; i++) { r = await js(press(a[1], top)); if (!r) await sleep(500); } console.log(r || 'NOT FOUND ' + a[1]); }
  if (a[0] === 'type') console.log(await js(`(function(){var e=document.getElementById(${JSON.stringify(a[1])});e.value=${JSON.stringify(a[2])};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return 'typed'})()`));
  if (a[0] === 'wait') { const t = Date.now(), end = t + 1000 * (a[2] || 60); let ok; while (!ok && Date.now() < end) { ok = await js(`new RegExp(${JSON.stringify(a[1])},'i').test(document.body.innerText)`).catch(() => 0); if (!ok) await sleep(400); } console.log((ok ? 'seen ' : 'NOT SEEN ') + a[1] + ' after ' + Math.round((Date.now() - t) / 1000) + ' s'); }
  process.exit();
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
