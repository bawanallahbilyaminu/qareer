// The practice form behaves like a real one (the local government list follows the state) but sends nothing.
(function () {
  var L = { Kano: ['Dala', 'Fagge', 'Gwale', 'Kano Municipal', 'Nassarawa', 'Tarauni', 'Ungogo'], Kaduna: ['Chikun', 'Igabi', 'Kaduna North', 'Kaduna South', 'Zaria'], Lagos: ['Alimosho', 'Eti Osa', 'Ikeja', 'Surulere'] };
  var S = ['Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'];
  var st = document.getElementById('a5'), lg = document.getElementById('a6');
  function put(sel, list) { list.forEach(function (x) { var o = document.createElement('option'); o.value = o.textContent = x; sel.appendChild(o); }); }
  put(st, S);
  st.addEventListener('change', function () { while (lg.options.length > 1) lg.remove(1); setTimeout(function () { put(lg, L[st.value] || ['Other']); }, 200); });
  document.getElementById('f').addEventListener('submit', function (e) {
    e.preventDefault();
    document.querySelector('main').innerHTML = '<h1>Thank you for submitting</h1><div class="p">Well done. This was practice, so nothing was sent to anyone.</div>';
    window.scrollTo(0, 0);
  });
})();
