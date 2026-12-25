// Finds Nigerian states in free text such as "Ikeja, Lagos State" or "FCT, Nigeria".
(function () {
  var CITY = {
    'FCT Abuja': 'abuja|fct|gwagwalada|kubwa|wuse|garki|maitama', 'Lagos': 'ikeja|lekki|ikoyi|yaba|surulere|ikorodu|epe|badagry|apapa|ajah|oshodi|festac',
    'Oyo': 'ibadan|ogbomosho|ogbomoso', 'Rivers': 'port[ -]?harcourt|phc|bonny', 'Kaduna': 'zaria|kafanchan', 'Plateau': 'jos', 'Niger': 'minna|suleja|bida|kontagora',
    'Kwara': 'ilorin|offa', 'Ogun': 'abeokuta|sagamu|ijebu[ -]ode|sango ota|agbara', 'Ondo': 'akure', 'Osun': 'osogbo|ile[ -]ife|ilesa', 'Ekiti': 'ado[ -]ekiti',
    'Edo': 'benin city|auchi', 'Delta': 'asaba|warri|ughelli|sapele', 'Bayelsa': 'yenagoa', 'Akwa Ibom': 'uyo|eket', 'Cross River': 'calabar|ogoja',
    'Abia': 'umuahia|aba', 'Imo': 'owerri|orlu', 'Anambra': 'awka|onitsha|nnewi', 'Enugu': 'nsukka', 'Ebonyi': 'abakaliki', 'Benue': 'makurdi|gboko|otukpo',
    'Kogi': 'lokoja|okene', 'Nasarawa': 'lafia|keffi|karu|nassarawa', 'Taraba': 'jalingo', 'Adamawa': 'yola|mubi', 'Borno': 'maiduguri', 'Yobe': 'damaturu|potiskum',
    'Jigawa': 'dutse|hadejia', 'Katsina': 'daura|funtua', 'Kebbi': 'birnin kebbi', 'Zamfara': 'gusau', 'Bauchi': 'azare', 'Kano': 'nassarawa gra|wudil'
  };
  var RE = {};
  Object.keys(window.PLACES).forEach(function (s) {
    var name = s === 'FCT Abuja' ? 'federal capital territory' : s === 'Niger' ? 'niger(?=\\s*(state|,|;|/|\\)|$))' : s.toLowerCase();
    RE[s] = new RegExp('(^|[^a-z])(' + name + (CITY[s] ? '|' + CITY[s] : '') + ')(?![a-z])', 'i');
  });
  window.Places = {
    states: Object.keys(window.PLACES),
    inText: function (text) {
      text = String(text || '');
      return Places.states.filter(function (s) { return RE[s].test(text); });
    },
    lgas: function (state) { return window.PLACES[state] || []; }
  };
})();
