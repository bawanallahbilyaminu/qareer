// Things people do in common jobs, to tap instead of type. The person taps only what is true for them.
// The chip is shown in the language of the app; what goes on the CV is English. "Serve|Served" is now | before.
(function () {
  // [words in the job title, duties [English, Hausa], skills [English, Hausa]]
  var T = [
    [/\b(okada|keke|dispatch|rider|courier|delivery)\b/, [
      ['Deliver|Delivered parcels and food to customers', 'Kai kaya da abinci ga kwastomomi'], ['Collect|Collected payments and give|gave a correct account of them', 'Karɓar kuɗi da ba da lissafi daidai'], ['Find|Found addresses with a phone map', 'Nemo adireshi da taswirar waya'], ['Keep|Kept the motorcycle clean and in good order', 'Kula da babur, tsabta da gyara'], ['Call|Called customers before each delivery', 'Kiran kwastoma kafin kai kaya'], ['Follow|Followed traffic rules', 'Bin dokokin hanya']],
      [['Riding a motorcycle', 'Tuƙa babur'], ['Knowing the roads', 'Sanin hanyoyi'], ['Customer care', 'Kula da kwastoma'], ['Handling cash', 'Riƙe kuɗi']]],
    [/\b(driv\w*|chauffeur|haulage|trailer|truck|taxi|bolt|uber)\b/, [
      ['Drive|Drove passengers or staff safely', 'Tuƙa fasinjoji ko ma’aikata lafiya'], ['Carry|Carried goods to customers or branches', 'Ɗaukar kaya zuwa ga kwastomomi ko rassa'], ['Check|Checked oil, water and tyres every day', 'Duba mai, ruwa da taya kullum'], ['Keep|Kept a record of trips and fuel', 'Rubuta tafiye-tafiye da mai'], ['Report|Reported faults and take|took the vehicle for repair', 'Sanar da matsala da kai mota gyara'], ['Follow|Followed traffic rules', 'Bin dokokin hanya']],
      [['Safe driving', 'Tuƙi lafiya'], ['Vehicle checks', 'Duba mota'], ['Knowing the roads', 'Sanin hanyoyi'], ['Keeping time', 'Kiyaye lokaci']]],
    [/\b(teach\w*|tutor|lesson|instructor|lectur\w*|malam\w*|nursery)\b/, [
      ['Teach|Taught pupils and prepare|prepared lesson notes', 'Koya wa ɗalibai da shirya darasi'], ['Mark|Marked homework, tests and exams', 'Duba aikin gida da jarabawa'], ['Keep|Kept the class register and records', 'Riƙe rajistar aji da bayanai'], ['Meet|Met parents to talk about their children', 'Ganawa da iyaye kan ’ya’yansu'], ['Help|Helped slow learners after class', 'Taimaka wa masu koyo a hankali bayan aji'], ['Organise|Organised sports and school events', 'Shirya wasanni da taruka a makaranta']],
      [['Teaching', 'Koyarwa'], ['Lesson planning', 'Shirya darasi'], ['Classroom control', 'Kula da aji'], ['Public speaking', 'Magana a gaban jama’a']]],
    [/\b(clean\w*|janitor\w*|laundry|car ?wash\w*|washing|washer\w*|housekeep\w*|house ?help|maid|steward)\b/, [
      ['Clean|Cleaned rooms, offices and toilets', 'Tsabtace ɗakuna, ofisoshi da banɗaki'], ['Wash|Washed and iron|ironed clothes', 'Wanki da guga'], ['Look|Looked after cleaning materials', 'Kula da kayan tsabta'], ['Remove|Removed waste every day', 'Kwashe shara kullum'], ['Prepare|Prepared rooms for guests', 'Shirya ɗakuna don baƙi']],
      [['Cleaning', 'Tsabtacewa'], ['Hygiene', 'Tsabta'], ['Paying attention to detail', 'Lura da ƙananan abubuwa'], ['Honesty', 'Gaskiya']]],
    [/\b(nurs(e|es|ing)|midwi\w*|chew|jchew|health (worker|assistant|attendant|extension)|ward|caregiver|hospital)\b/, [
      ['Care|Cared for patients every day', 'Kula da marasa lafiya kullum'], ['Take|Took temperature and blood pressure', 'Auna zafin jiki da hawan jini'], ['Keep|Kept patient records', 'Riƙe bayanan marasa lafiya'], ['Teach|Taught families about health and hygiene', 'Wayar da kan iyalai kan lafiya da tsabta'], ['Help|Helped with vaccination days', 'Taimakawa a ranakun rigakafi'], ['Keep|Kept the ward and tools clean', 'Tsabtace ɗaki da kayan aiki']],
      [['Patient care', 'Kula da marasa lafiya'], ['First aid', 'Taimakon farko'], ['Record keeping', 'Riƙe bayanai'], ['Hygiene', 'Tsabta']]],
    [/\b(security|guard|gateman|watchman|cctv|vigilan\w*)\b/, [
      ['Watch|Watched the gate and check|checked visitors', 'Tsaron ƙofa da duba baƙi'], ['Write|Wrote the names of visitors and vehicles', 'Rubuta sunayen baƙi da motoci'], ['Walk|Walked round the building at night', 'Zagayen gini da dare'], ['Report|Reported problems to the supervisor at once', 'Sanar da shugaba matsala nan take'], ['Look|Looked after keys and property', 'Kula da makullai da kaya']],
      [['Alertness', 'Lura'], ['Report writing', 'Rubuta rahoto'], ['Keeping calm', 'Natsuwa'], ['Access control', 'Kula da shiga da fita']]],
    [/\b(cook|chef|cater\w*|kitchen|bak(er|ery|ing)|waiter|waitress|restaurant|food|snacks)\b/, [
      ['Cook|Cooked meals for customers', 'Dafa abinci ga kwastomomi'], ['Serve|Served food and drinks', 'Raba abinci da abin sha'], ['Buy|Bought foodstuff and keep|kept a record of it', 'Sayen kayan abinci da rubuta su'], ['Bake|Baked bread, cakes or snacks', 'Gasa burodi, kek ko kayan ciye-ciye'], ['Keep|Kept the kitchen clean', 'Tsabtace kicin'], ['Cook|Cooked for parties and events', 'Dafa abinci don biki da taro']],
      [['Cooking', 'Girki'], ['Food hygiene', 'Tsabtar abinci'], ['Customer care', 'Kula da kwastoma'], ['Catering for events', 'Girkin biki']]],
    [/\b(tailor\w*|fashion|sewing|seamstress|dress\w*|embroid\w*)\b/, [
      ['Sew|Sewed clothes to customers’ measurements', 'Ɗinka kaya bisa awon kwastoma'], ['Take|Took measurements and cut cloth', 'Ɗaukar awo da yanka yadi'], ['Repair|Repaired and adjust|adjusted clothes', 'Gyaran kaya'], ['Agree|Agreed prices and delivery dates with customers', 'Yarjejeniyar farashi da ranar bayarwa'], ['Train|Trained apprentices', 'Koya wa ’yan koyo']],
      [['Sewing', 'Ɗinki'], ['Pattern cutting', 'Yanka yadi'], ['Using a sewing machine', 'Amfani da keken ɗinki'], ['Customer care', 'Kula da kwastoma']]],
    [/\b(hair\w*|barb\w*|salon|make ?up|beaut\w*|spa)\b/, [
      ['Cut|Cut or style|styled hair for customers', 'Aski ko gyaran gashi'], ['Keep|Kept tools clean and safe', 'Tsabtace kayan aiki'], ['Book|Booked customers and keep|kept to time', 'Tsara lokacin kwastomomi'], ['Do|Did make-up for events', 'Kwalliya don biki'], ['Train|Trained apprentices', 'Koya wa ’yan koyo']],
      [['Hairdressing', 'Gyaran gashi'], ['Barbing', 'Aski'], ['Make-up', 'Kwalliya'], ['Customer care', 'Kula da kwastoma']]],
    [/\b(comput\w*|it|ict|software|web|developer|network\w*|cyber\w*|data entry|business cent(re|er)|graphic\w*|design\w*|phone)\b/, [
      ['Type|Typed, print|printed and scan|scanned documents', 'Rubuta, buga da sikanin takardu'], ['Repair|Repaired computers or phones', 'Gyaran kwamfuta ko waya'], ['Install|Installed programs and help|helped people use them', 'Saka manhajoji da taimakon mutane'], ['Enter|Entered data into Excel', 'Shigar da bayanai a Excel'], ['Design|Designed flyers and posts for social media', 'Zana fosta da hotunan soshiyal midiya'], ['Build|Built or update|updated websites', 'Gina ko sabunta shafin yanar gizo']],
      [['Microsoft Word', 'Microsoft Word'], ['Microsoft Excel', 'Microsoft Excel'], ['Typing', 'Rubutu a kwamfuta'], ['Canva', 'Canva'], ['Computer repair', 'Gyaran kwamfuta']]],
    [/\b(electric\w*|solar|wiring|generator|inverter)\b/, [
      ['Wire|Wired houses and fix|fixed faults', 'Haɗa wutar gida da gyaran matsala'], ['Install|Installed solar panels, inverters and batteries', 'Haɗa sola, inbata da batura'], ['Service|Serviced generators', 'Gyaran janareta'], ['Test|Tested connections to keep people safe', 'Gwada haɗi don kare mutane'], ['List|Listed materials and their costs for customers', 'Rubuta kayan aiki da farashinsu']],
      [['House wiring', 'Haɗa wutar gida'], ['Solar installation', 'Haɗa sola'], ['Finding faults', 'Gano matsala'], ['Working safely', 'Aiki lafiya']]],
    [/\b(mechanic\w*|vulcani\w*|panel beat\w*|auto(mobile|motive)?|weld\w*|fabricat\w*|plumb\w*|carpent\w*|furniture|technician|maintenance|fitter|repair\w*|artisan)\b/, [
      ['Find|Found faults and repair|repaired them', 'Gano matsala da gyara ta'], ['Service|Serviced machines or vehicles', 'Kula da injina ko motoci'], ['Install|Installed new parts or fittings', 'Saka sababbin kayan gyara'], ['Measure|Measured, cut and join|joined materials', 'Aunawa, yankawa da haɗa kaya'], ['Tell|Told customers the cost before starting', 'Gaya wa kwastoma farashi kafin farawa'], ['Train|Trained apprentices', 'Koya wa ’yan koyo']],
      [['Repairs', 'Gyare-gyare'], ['Using hand and power tools', 'Amfani da kayan aiki'], ['Finding faults', 'Gano matsala'], ['Working safely', 'Aiki lafiya']]],
    [/\b(build\w*|brick\w*|mason|construction|site|labourer|paint\w*|tiler|tiling|civil engineer\w*)\b/, [
      ['Mix|Mixed concrete and lay|laid blocks', 'Haɗa kankare da jera bulo'], ['Read|Read simple building drawings', 'Karanta zanen gini'], ['Paint|Painted walls and finish|finished surfaces', 'Fentin bango'], ['Supervise|Supervised workers on site', 'Kula da ma’aikata a wurin gini'], ['Record|Recorded materials used each day', 'Rubuta kayan da aka yi amfani da su'], ['Follow|Followed safety rules on site', 'Bin dokokin kariya a wurin aiki']],
      [['Block laying', 'Jera bulo'], ['Painting', 'Fenti'], ['Working safely', 'Aiki lafiya'], ['Working in a team', 'Aiki tare da mutane']]],
    [/\b(farm\w*|agric\w*|poultry|fish\w*|livestock|crop|animal|extension)\b/, [
      ['Plant|Planted, weed|weeded and harvest|harvested crops', 'Shuka, noma da girbi'], ['Feed|Fed animals and clean|cleaned their pens', 'Ciyar da dabbobi da tsabtace wurinsu'], ['Use|Used fertiliser and sprays safely', 'Amfani da taki da magani lafiya'], ['Sell|Sold farm produce and keep|kept records', 'Sayar da amfanin gona da rubuta lissafi'], ['Teach|Taught farmers better methods', 'Koya wa manoma sababbin dabaru']],
      [['Crop farming', 'Noman amfanin gona'], ['Animal care', 'Kiwon dabbobi'], ['Record keeping', 'Riƙe bayanai'], ['Selling', 'Sayarwa']]],
    [/\b(pos|cashier|teller|account\w*|bookkeep\w*|audit\w*|financ\w*|bank\w*|loan)\b/, [
      ['Receive|Received and pay|paid out cash correctly', 'Karɓa da biyan kuɗi daidai'], ['Record|Recorded sales and expenses every day', 'Rubuta ciniki da kashe-kashe kullum'], ['Balance|Balanced the cash at the end of each day', 'Daidaita kuɗi a ƙarshen kowace rana'], ['Prepare|Prepared receipts and invoices', 'Shirya rasiti da takardar kuɗi'], ['Help|Helped customers with transfers and withdrawals', 'Taimaka wa kwastomomi tura da cire kuɗi'], ['Use|Used Excel for accounts', 'Amfani da Excel wajen lissafi']],
      [['Handling cash', 'Riƙe kuɗi'], ['Bookkeeping', 'Rubuta lissafi'], ['Microsoft Excel', 'Microsoft Excel'], ['Honesty', 'Gaskiya']]],
    [/\b(store ?keep\w*|store ?(officer|manager|assistant)|warehouse|inventory|stock|procure\w*|loader)\b/, [
      ['Receive|Received goods and check|checked them against the list', 'Karɓar kaya da duba su da jeri'], ['Count|Counted stock and write|wrote reports', 'Ƙirga kaya da rubuta rahoto'], ['Give|Gave out goods with a signed record', 'Ba da kaya da sa hannu'], ['Arrange|Arranged the store to keep goods safe', 'Shirya sito don kare kaya'], ['Tell|Told the manager when stock is|was low', 'Sanar da manaja idan kaya ya kusa ƙarewa']],
      [['Stock records', 'Bayanan kaya'], ['Counting stock', 'Ƙirga kaya'], ['Honesty', 'Gaskiya'], ['Microsoft Excel', 'Microsoft Excel']]],
    [/\b(sales\w*|sell\w*|shop\w*|trad(er|ing)|market\w*|business ?(owner|man|woman)|(own|my) business|retail|merchandis\w*|boutique|supermarket|provision|entrepreneur|owner)\b/, [
      ['Serve|Served customers and answer|answered their questions', 'Kula da kwastomomi da amsa tambayoyinsu'], ['Sell|Sold goods and receive|received payment', 'Sayar da kaya da karɓar kuɗi'], ['Buy|Bought stock and agree|agreed prices with suppliers', 'Sayo kaya da cinikin farashi'], ['Record|Recorded sales and money every day', 'Rubuta ciniki da kuɗi kullum'], ['Arrange|Arranged goods and count|counted stock', 'Shirya kaya da ƙirga su'], ['Find|Found new customers', 'Nemo sababbin kwastomomi'], ['Sell|Sold goods on WhatsApp and Facebook', 'Sayar da kaya a WhatsApp da Facebook']],
      [['Selling', 'Sayarwa'], ['Customer care', 'Kula da kwastoma'], ['Handling cash', 'Riƙe kuɗi'], ['Agreeing prices', 'Cinikin farashi']]],
    [/\b(enumerator|field|ngo|volunteer\w*|community|mobili[sz]\w*|program(me)?|project|humanitarian|survey\w*|data collect\w*|protection|social work\w*)\b/, [
      ['Interview|Interviewed households and record|recorded their answers', 'Tattaunawa da gidaje da rubuta amsoshinsu'], ['Collect|Collected data with a phone or tablet', 'Tattara bayanai da waya ko kwamfutar hannu'], ['Talk|Talked to community leaders before activities', 'Magana da shugabannin al’umma kafin aiki'], ['Teach|Taught people about health, safety or their rights', 'Wayar da kan mutane kan lafiya, kariya ko haƙƙinsu'], ['Share|Shared out relief items with a list', 'Rabon kayan tallafi bisa jeri'], ['Write|Wrote field reports', 'Rubuta rahoton aikin fili']],
      [['Data collection', 'Tattara bayanai'], ['KoboToolbox', 'KoboToolbox'], ['Speaking with communities', 'Magana da al’umma'], ['Report writing', 'Rubuta rahoto']]],
    [/\b(admin\w*|secretar\w*|clerk|office|reception\w*|front desk|personal assistant|customer|call cent(re|er)|corper|corps member|intern\w*|siwes|industrial training|hr|human resources?)\b/, [
      ['Welcome|Welcomed visitors and answer|answered calls', 'Tarbar baƙi da amsa waya'], ['Keep|Kept files and records in order', 'Tsara fayiloli da bayanai'], ['Type|Typed letters and reports', 'Rubuta wasiƙu da rahotanni'], ['Plan|Planned meetings and take|took notes', 'Shirya taro da ɗaukar bayani'], ['Answer|Answered customers’ questions and complaints', 'Amsa tambayoyi da koken kwastomomi'], ['Enter|Entered data into the computer', 'Shigar da bayanai a kwamfuta']],
      [['Microsoft Word', 'Microsoft Word'], ['Microsoft Excel', 'Microsoft Excel'], ['Filing', 'Tsara fayiloli'], ['Customer care', 'Kula da kwastoma']]],
    [/\b(factory|production|machine|operator|packag\w*|packer|manufactur\w*|quality)\b/, [
      ['Run|Ran a machine on the production line', 'Aiki da inji a layin samarwa'], ['Pack|Packed goods and check|checked their quality', 'Shirya kaya da duba ingancinsu'], ['Record|Recorded what is|was made each day', 'Rubuta abin da aka yi kowace rana'], ['Clean|Cleaned machines after work', 'Tsabtace injina bayan aiki'], ['Follow|Followed safety rules', 'Bin dokokin kariya']],
      [['Operating machines', 'Aiki da inji'], ['Checking quality', 'Duba inganci'], ['Working safely', 'Aiki lafiya'], ['Working in a team', 'Aiki tare da mutane']]]
  ];
  var ANY = [[['Serve|Served customers or visitors', 'Kula da kwastomomi ko baƙi'], ['Keep|Kept records of the work', 'Rubuta bayanan aiki'], ['Handle|Handled money and give|gave a correct account of it', 'Riƙe kuɗi da ba da lissafi daidai'], ['Work|Worked with a team', 'Aiki tare da mutane'], ['Train|Trained new workers', 'Koya wa sababbin ma’aikata'], ['Report|Reported to the supervisor every day', 'Ba shugaba rahoto kullum']],
    [['Working in a team', 'Aiki tare da mutane'], ['Speaking with people', 'Magana da mutane'], ['Microsoft Word', 'Microsoft Word'], ['Microsoft Excel', 'Microsoft Excel'], ['Learning quickly', 'Koyo da sauri'], ['Keeping time', 'Kiyaye lokaci']]];

  function find(text) { var x = Match.norm(text); return x ? T.filter(function (r) { return r[0].test(x); })[0] : null; }
  function tense(s, now) { return s.replace(/([\w\-]+)\|([\w\-]+)/g, function (a, b, c) { return now ? b : c; }); }
  function label(x, now) { return Store.d.lang === 'ha' ? x[1] : tense(x[0], now); }
  function chips(l, have, now) {
    var h = have.map(function (y) { return Match.norm(y); });
    return l.map(function (x) { return { text: tense(x[0], now), label: label(x, now), old: [Match.norm(tense(x[0], true)), Match.norm(tense(x[0], false))] }; }).filter(function (c) { return !c.old.some(function (o) { return h.indexOf(o) >= 0; }); });
  }
  window.Duties = {
    TRADES: T, ANY: ANY,
    // Duties to tap for one job. Nothing until the job has a title.
    tasks: function (w) { return w.title ? chips((find(w.title) || [0, ANY[0]])[1], String(w.tasks || '').split('\n'), !!w.now) : []; },
    languages: function (have) { return chips([['English', 'Turanci'], ['Hausa', 'Hausa'], ['Yoruba', 'Yarbanci'], ['Igbo', 'Igbo'], ['Pidgin', 'Pidgin'], ['Fulfulde', 'Fulatanci'], ['Kanuri', 'Kanuri'], ['Arabic', 'Larabci']], have, true); },
    // The same sentence after "I still work here" was changed. Only sentences that were tapped are touched.
    retell: function (w) {
      var all = []; T.forEach(function (r) { all = all.concat(r[1]); }); all = all.concat(ANY[0]);
      return String(w.tasks || '').split('\n').map(function (l) { var x = all.filter(function (y) { return tense(y[0], !w.now) === l.trim(); })[0]; return x ? tense(x[0], !!w.now) : l; }).join('\n');
    },
    // Skills to tap, from the person's work, then what they studied.
    skills: function (me, have) {
      var l = [], seen = {}; (me.work || []).map(function (w) { return w.title; }).concat((me.edu || []).map(function (e) { return e.course; })).forEach(function (x) { var r = find(x); if (r) l = l.concat(r[2]); });
      return chips(l.concat(ANY[1]), have, true).filter(function (c) { return seen[c.text] ? false : (seen[c.text] = true); }).slice(0, 9);
    }
  };
})();
