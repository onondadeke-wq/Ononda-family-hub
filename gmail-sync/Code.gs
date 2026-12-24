/**
 * Ononda Family Hub: Gmail to calendar sync (Google Apps Script)
 * Runs in the Google account that RECEIVES the appointment emails.
 * Reads recent appointment emails and adds them to the Family Hub calendar (Firestore, collection "events").
 * Read-only on Gmail: it never sends, deletes or labels anything.
 */
var PROJECT_ID = 'ononda-family-hub';
var SEARCH = 'newer_than:2d -category:promotions -category:social -from:linkedin.com ' +
  '(appointment OR booking OR confirmed OR reminder OR "scheduled for" OR consultation OR dentist OR clinic OR hospital OR "parents evening" OR vaccination)';

function syncAppointments() {
  var threads = GmailApp.search(SEARCH, 0, 30);
  var added = 0;
  threads.forEach(function (th) {
    th.getMessages().forEach(function (msg) {
      var id = 'em_' + msg.getId();
      if (docExists_(id)) return;
      var r = parseAppt(msg.getPlainBody().slice(0, 6000), msg.getSubject(), msg.getDate());
      if (!r.date) return; // no concrete date: skip
      var today = new Date(); today.setHours(0, 0, 0, 0);
      if (new Date(r.date + 'T00:00:00') < today) return; // only future events
      writeDoc_(id, {
        name: r.name, date: r.date, time: r.time, type: r.type, who: '',
        notes: (r.notes ? r.notes + ' | ' : '') + 'From email: ' + msg.getFrom().replace(/<.*>/, '').trim().slice(0, 60),
        src: 'email', by: 'email sync'
      });
      added++;
    });
  });
  Logger.log('Added ' + added + ' appointment(s).');
}

function setup() { // run once: creates the daily 7am trigger
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('syncAppointments').timeBased().everyDays(1).atHour(7).create();
  syncAppointments();
}

function api_(path, opt) {
  opt = opt || {};
  opt.headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Goog-User-Project': PROJECT_ID };
  opt.muteHttpExceptions = true;
  return UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT_ID + '/databases/(default)/documents/' + path, opt);
}
function docExists_(id) {
  var r = api_('events/' + id);
  if (r.getResponseCode() === 200) return true;
  if (r.getResponseCode() === 404) return false;
  throw new Error('Firestore read failed: ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
}
function writeDoc_(id, obj) {
  var f = {};
  Object.keys(obj).forEach(function (k) { f[k] = { stringValue: String(obj[k]) }; });
  var r = api_('events/' + id, { method: 'patch', contentType: 'application/json', payload: JSON.stringify({ fields: f }) });
  if (r.getResponseCode() !== 200) throw new Error('Firestore write failed: ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
}

/* ---- date and time reading (same rules as the paste box in the app) ---- */
function parseAppt(text, subject, now){
  now=now||new Date();
  var MO={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
  var mon='(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  var t=String(text||'').replace(/\u00a0/g,' ');
  var cands=[],m,re;
  re=new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?'+mon+'\\.?,?(?:\\s+(\\d{4}))?','gi');
  while((m=re.exec(t)))cands.push({i:m.index,d:+m[1],mo:MO[m[2].slice(0,3).toLowerCase()],y:m[3]?+m[3]:0});
  re=new RegExp('\\b'+mon+'\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b','gi');
  while((m=re.exec(t)))cands.push({i:m.index,d:+m[2],mo:MO[m[1].slice(0,3).toLowerCase()],y:m[3]?+m[3]:0});
  re=/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})\b/g;
  while((m=re.exec(t))){var y=+m[3];if(y<100)y+=2000;cands.push({i:m.index,d:+m[1],mo:+m[2]-1,y:y})}
  var today=new Date(now.getFullYear(),now.getMonth(),now.getDate()),best=null;
  cands.sort(function(a,b){return a.i-b.i});
  var list=[];
  cands.forEach(function(c){
    if(c.mo<0||c.mo>11||c.d<1||c.d>31)return;
    var y=c.y||today.getFullYear(),dt=new Date(y,c.mo,c.d);
    if(dt.getMonth()!==c.mo)return;
    if(!c.y&&dt<today)dt=new Date(y+1,c.mo,c.d);
    list.push({dt:dt,i:c.i});
  });
  for(var k=0;k<list.length;k++){if(list[k].dt>=today){best=list[k];break}}
  if(!best)best=list[0]||null;
  var date='',time='';
  function p2(n){return(n<10?'0':'')+n}
  if(best)date=best.dt.getFullYear()+'-'+p2(best.dt.getMonth()+1)+'-'+p2(best.dt.getDate());
  var from=best?best.i:0;
  var tm=null,tre=/\b(\d{1,2})[:.](\d{2})\s*(am|pm)?\b|\b(\d{1,2})\s*(am|pm)\b/gi,rest=t.slice(from);
  while((m=tre.exec(rest))){
    var h,mi;
    if(m[1]!==undefined){h=+m[1];mi=+m[2];var ap=(m[3]||'').toLowerCase()}else{h=+m[4];mi=0;ap=m[5].toLowerCase()}
    if(mi>59||h>23)continue;
    if(ap==='pm'&&h<12)h+=12;if(ap==='am'&&h===12)h=0;
    tm=p2(h)+':'+p2(mi);break}
  time=tm||'';
  var title=(subject||'').trim();
  if(!title){var lines=t.split(/\r?\n/).map(function(x){return x.trim()}).filter(Boolean);
    var sl=lines.filter(function(x){return /^subject:/i.test(x)})[0];title=sl?sl.replace(/^subject:\s*/i,''):(lines[0]||'')}
  title=title.replace(/^((re|fwd?|fw):\s*)+/i,'').slice(0,80);
  var type='Appointment';
  if(/dentist|doctor|\bgp\b|hospital|clinic|nhs|vaccin|optician|surgery|physio|health|dental|consultant/i.test(t+' '+title))type='Medical';
  else if(/school|parents'? evening|teacher|nursery|term\b/i.test(t+' '+title))type='School';
  var notes='',loc=t.match(/(?:location|address|venue|where|at the)\s*[:\-]?\s*([^\n\r]{5,100})/i);
  if(loc)notes=loc[1].trim();
  return{name:title,date:date,time:time,type:type,notes:notes};
}
