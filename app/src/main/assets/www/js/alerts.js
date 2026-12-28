// The daily look, run by Alerts.java while the app is closed (alerts.html has no screen). It reads a few pages of the job sites,
// says which new jobs fit, and what is about to close. It never writes the person's data, only found.json, and never asks an AI.
(function () {
  var HOUR = 3600000;
  window.Look = {
    run: async function (now) {
      now = now || new Date();
      await Store.load();
      var d = Store.d, me = d.me, f = (await NB.call('found')) || {}; f.said = f.said || {}; f.at = f.at || 0;
      if (!d.alerts || !d.alerts.on || now.getHours() < 7 || now.getHours() >= 21) return [];
      for (var k in f.said) if (now - f.said[k] > 60 * 24 * HOUR) delete f.said[k];
      var out = [], due = After.due(d, f.said);
      Store.save = function () {}; // the app owns its data
      Store.flush = function () { return Promise.resolve(); };
      if (f.jobs && f.jobs.at > (d.jobs.at || 0)) d.jobs = f.jobs;
      due.forEach(function (x) { f.said[x.key] = +now; });
      if (due.length === 1) out.push({ id: 2, title: t('nt_' + due[0].kind + (due[0].kind === 'late' ? '' : due[0].n), due[0].n), text: due[0].title, go: due[0].go });
      else if (due.length) out.push({ id: 2, title: t('nt_many', due.length), text: due.map(function (x) { return t('nl_' + x.kind) + ': ' + x.title; }).join('\n'), go: due.every(function (x) { return /^job/.test(x.go); }) ? 'saved' : 'applied' });
      // Nobody has opened the app for a month: stop asking the job sites.
      if (me.first && now - f.at > 20 * HOUR && now - (d.openAt || now) < 30 * 24 * HOUR) {
        var had = {}, old = Jobs.iso(new Date(+now - 5 * 24 * HOUR)); d.jobs.list.concat(d.links || []).forEach(function (j) { had[j.id] = 1; });
        var first = !d.jobs.list.length; Jobs.most = 6;
        var r = await Jobs.refresh(false);
        if (!r.asked || r.failed < r.asked) {
          f.at = +now; f.jobs = d.jobs;
          var l = first ? [] : d.jobs.list.filter(function (j) { return !had[j.id] && !f.said['new:' + j.id] && !(d.apps || []).some(function (a) { return a.job.id === j.id; }) && !(j.date && j.date < old) && Fit.score(j, me, Fit.check) >= 55; })
            .sort(function (a, b) { return Fit.score(b, me, Fit.check) - Fit.score(a, me, Fit.check); });
          l.slice(0, 20).forEach(function (j) { f.said['new:' + j.id] = +now; });
          if (l.length) out.unshift({ id: 1, title: t(l.length === 1 ? 'nt_new1' : 'nt_new', l.length), text: l.slice(0, 5).map(function (j) { return [j.title, j.org].filter(Boolean).join(', '); }).join('\n'), go: l.length === 1 ? 'job:' + l[0].id : 'jobs' });
        }
      }
      await NB.call('foundSet', { data: JSON.stringify(f) });
      return out;
    }
  };
  if (/alerts\.html$/.test(location.pathname)) window.addEventListener('load', async function () {
    var l = []; try { l = await Look.run(); } catch (e) { console.warn('look: ' + e.message); }
    try { for (var i = 0; i < l.length; i++) await NB.call('notify', l[i]); } finally { NB.call('finished'); }
  });
})();
