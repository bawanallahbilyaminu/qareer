// Real Google answers for the tests. The key itself is not on this machine: the network adds it to each request on the way out,
// so what is written here is only a stand-in with the right shape.
const { execFile } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models', KEY = 'AIza' + 'Dummy'.repeat(7);
exports.KEY = KEY; exports.log = [];
function curl(url, body) {
  return new Promise(done => {
    const f = body && path.join(os.tmpdir(), 'gem-' + process.pid + '-' + Math.random().toString(36).slice(2)); if (f) fs.writeFileSync(f, body);
    execFile('curl', ['-sS', '-m', '100', '-w', '\n%{http_code}', '-H', 'x-goog-api-key: ' + KEY].concat(f ? ['-H', 'content-type: application/json', '--data-binary', '@' + f] : []).concat(url), { maxBuffer: 5e7 }, (e, out) => {
      if (f) fs.unlinkSync(f); const i = String(out).lastIndexOf('\n'); done({ status: +String(out).slice(i + 1) || 503, body: String(out).slice(0, i) });
    });
  });
}
exports.models = () => curl(BASE + '?pageSize=200');
exports.ask = async a => {
  const t = Date.now(), r = await curl(BASE + '/' + a.model + ':generateContent', a.body), e = { model: a.model, status: r.status, s: Math.round((Date.now() - t) / 100) / 10, prompt: JSON.parse(a.body), reply: r.body };
  exports.log.push(e); console.log('  Gemini: ' + a.model + ' ' + r.status + ' in ' + e.s + ' s' + (r.status === 200 ? '' : ' ' + r.body.replace(/\s+/g, ' ').slice(0, 300))); return r;
};
