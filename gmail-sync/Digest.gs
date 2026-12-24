/**
 * Ononda Family Hub: morning email digest (Google Apps Script)
 * Emails overdue items, items due today and the coming days to both parents.
 * Run it in the Google account that owns the Firebase project (onondadeke@gmail.com).
 */
var DIGEST_TO = ['onondadeke@gmail.com', 'gigiononda@gmail.com'];
var DIGEST_PROJECT = 'ononda-family-hub';

function setupDigest() { // run once: creates the daily trigger (around 8am) and sends a test
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'sendDigest') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sendDigest').timeBased().everyDays(1).atHour(8).create();
  testDigest();
}

function testDigest() { sendDigest_(true); }
function sendDigest() { sendDigest_(false); }

function sendDigest_(always) {
  var data = {};
  ['bills', 'credit', 'fines', 'renewals', 'events', 'documents', 'chores'].forEach(function (c) { data[c] = listDocs_(c); });
  var settings = listDocs_('settings');
  var hh = settings.filter(function (d) { return d._id === 'household'; })[0] || {};
  var lead = Math.max(1, Number(hh.lead) || 7), sym = hh.sym || '£';
  var tz = Session.getScriptTimeZone();
  var today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  var res = buildDigest_(data, today, lead, sym);
  if (!res.count && !always) return;
  var body = res.count ? res.text : 'Nothing overdue or due in the next ' + lead + ' days.\n';
  MailApp.sendEmail({
    to: DIGEST_TO.join(','),
    subject: 'Ononda Family Hub: morning digest ' + today,
    body: body + '\nSent automatically from your Ononda Family Hub.'
  });
}

function listDocs_(col) {
  var out = [], token = '';
  do {
    var url = 'https://firestore.googleapis.com/v1/projects/' + DIGEST_PROJECT + '/databases/(default)/documents/' + col + '?pageSize=300' + (token ? '&pageToken=' + token : '');
    var r = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Goog-User-Project': DIGEST_PROJECT }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('Firestore read failed (' + col + '): ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
    var j = JSON.parse(r.getContentText());
    (j.documents || []).forEach(function (d) {
      var o = { _id: d.name.split('/').pop() };
      Object.keys(d.fields || {}).forEach(function (k) { var v = d.fields[k]; o[k] = v.stringValue !== undefined ? v.stringValue : v.doubleValue !== undefined ? v.doubleValue : v.integerValue !== undefined ? Number(v.integerValue) : v.booleanValue !== undefined ? v.booleanValue : null; });
      out.push(o);
    });
    token = j.nextPageToken || '';
  } while (token);
  return out;
}

function addDays_(s, n) { var d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function next_(s, rec) {
  var d = new Date(s + 'T12:00:00Z');
  if (rec === 'daily') d.setUTCDate(d.getUTCDate() + 1);
  else if (rec === 'weekly') d.setUTCDate(d.getUTCDate() + 7);
  else if (rec === 'fortnightly') d.setUTCDate(d.getUTCDate() + 14);
  else { var step = rec === 'quarterly' ? 3 : rec === 'yearly' ? 12 : 1, day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + step); var dim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(day, dim)); }
  return d.toISOString().slice(0, 10);
}

function buildDigest_(data, today, lead, sym) {
  var to = addDays_(today, lead), o = [];
  (data.bills || []).forEach(function (b) {
    if (b.paid || !b.dueDate) return; var d = b.dueDate, n = 0;
    while (d <= to && n++ < 400) { o.push({ date: d, title: b.name, amt: Number(b.amount) || 0, kind: 'Bill' }); if (!b.rec || b.rec === 'once') break; d = next_(d, b.rec); }
  });
  (data.credit || []).forEach(function (c) {
    var bal = Number(c.balance) || 0; if (!(bal > 0) || !c.dueDate) return;
    var mp = Number(c.monthly) || 0, cnt = mp > 0 ? Math.ceil(bal / mp) : 1, d = c.dueDate;
    for (var i = 0; i < cnt && d <= to && i < 400; i++) { o.push({ date: d, title: c.name + ' payment', amt: mp > 0 ? Math.min(mp, bal - mp * i) : bal, kind: 'Credit' }); d = next_(d, 'monthly'); }
  });
  (data.fines || []).forEach(function (f) {
    if (f.status === 'Paid') return; var nm = (f.kind || 'Fine') + (f.ref ? ' ' + f.ref : '');
    if (f.dueDate && f.dueDate <= to) o.push({ date: f.dueDate, title: nm, amt: Number(f.amount) || 0, kind: 'Fine' });
    if (f.reducedUntil && Number(f.reducedAmount) > 0 && f.reducedUntil >= today && f.reducedUntil <= to) o.push({ date: f.reducedUntil, title: nm + ' reduced rate ends', amt: Number(f.reducedAmount), kind: 'Fine' });
  });
  (data.renewals || []).forEach(function (r) { if (r.dueDate && r.dueDate <= to) o.push({ date: r.dueDate, title: r.name, amt: Number(r.cost) || 0, kind: 'Renewal' }); });
  (data.documents || []).forEach(function (d) { if (d.expiry && d.expiry <= to) o.push({ date: d.expiry, title: d.name + ' expires or renews', amt: 0, kind: 'Document' }); });
  (data.events || []).forEach(function (e) { if (e.date && e.date >= today && e.date <= to) o.push({ date: e.date, title: e.name + (e.time ? ' at ' + e.time : ''), amt: 0, kind: 'Event' }); });
  (data.chores || []).forEach(function (c) { if (!c.done && c.dueDate && c.dueDate <= to) o.push({ date: c.dueDate, title: c.name + (c.who ? ' (' + c.who + ')' : ''), amt: 0, kind: 'Chore' }); });
  o.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  function line(x) { return '- ' + x.date + '  ' + x.kind + ': ' + x.title + (x.amt ? '  ' + sym + x.amt.toFixed(2) : ''); }
  var over = o.filter(function (x) { return x.date < today; }), tod = o.filter(function (x) { return x.date === today; }), up = o.filter(function (x) { return x.date > today; });
  var t = 'Ononda Family Hub: ' + today + '\n';
  if (over.length) t += '\nOVERDUE\n' + over.map(line).join('\n') + '\n';
  if (tod.length) t += '\nTODAY\n' + tod.map(line).join('\n') + '\n';
  if (up.length) t += '\nCOMING UP (next ' + lead + ' days)\n' + up.map(line).join('\n') + '\n';
  return { text: t, count: o.length };
}
