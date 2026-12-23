/**
 * Brackish Freediving – schedule & booking backend.
 * Lives inside the Google Sheet (Extensions > Apps Script).
 *
 *  - "Events" tab: one row per trip / session. You edit this.
 *  - "Bookings" tab: one row per request. The website adds rows here.
 *    Change Status to Confirmed or Cancelled; Cancelled frees the slots.
 *    "Request" rows have no Event ID: a diver asked for a course or training
 *    on dates of their choice. Set a date with them, then add it to Events.
 *
 * Slots left = Total slots − spots on bookings with Status "Held" or "Confirmed".
 *
 *  - "Reviews" tab: gear reviews from the website land here as "Pending".
 *    Change Status to "Approved" to show one on the gear page ("Hidden" to take it down).
 *    The tab is created automatically with the first review.
 *
 *  - "Comments" tab: comments on Journal articles, same idea. "Approved" shows one under its article.
 *    Type in "Your reply" to answer publicly. The tab is created with the first comment.
 */

var TZ = 'Asia/Manila';
var EVENTS = 'Events';
var BOOKINGS = 'Bookings';
var TYPES = ['Trip', 'Training', 'My training'];
var STATUSES = ['Request', 'Held', 'Confirmed', 'Waitlist', 'Cancelled'];
var EV_HEAD = ['ID (auto)', 'Type', 'Name', 'Location', 'Start date', 'End date', 'Price', 'Total slots', 'Details', 'Show on site', 'Slots left'];
var REVIEWS = 'Reviews';
var RV_STATUSES = ['Pending', 'Approved', 'Hidden'];
var RV_HEAD = ['Received', 'Item ID', 'Item', 'Stars', 'Name', 'Review', 'Email (private)', 'Status'];
var COMMENTS = 'Comments';
var CM_HEAD = ['Received', 'Article ID', 'Article', 'Name', 'Comment', 'Email (private)', 'Status', 'Your reply (public)'];
var BK_HEAD = ['Received', 'Event ID', 'Event', 'Event date', 'Name', 'Email', 'Mobile', 'Spots', 'Level', 'Notes', 'Status'];

/* ---------- Sheet menu & setup ---------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Brackish')
    .addItem('Set up sheet (first time only)', 'setup')
    .addItem('Set up Reviews tab', 'reviewsSheet_')
    .addItem('Send me a test email', 'testEmail')
    .addToUi();
}

function setup() {
  var ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(TZ);

  var ev = ss.getSheetByName(EVENTS) || ss.insertSheet(EVENTS, 0);
  if (ev.getLastRow() === 0) {
    ev.getRange(1, 1, 1, EV_HEAD.length).setValues([EV_HEAD]);
    var samples = [
      ['', 'Trip', 'Batangas Weekend Trip', 'Anilao, Batangas', d_(2026, 12, 12), d_(2026, 12, 13), '₱6,500', 8, '2 days of line diving, boat and weights included.', 'Yes'],
      ['', 'Training', 'Pool Session: Statics & Dynamics', 'Manila', d_(2026, 12, 17), '', '₱1,200', 6, 'Evening session, 7 to 9 PM. All levels.', 'Yes'],
      ['', 'My training', 'Depth training (buddies welcome)', 'Anilao, Batangas', d_(2026, 12, 27), d_(2026, 12, 28), 'Share boat cost', 3, 'Join as a buddy if you are Level 2+.', 'Yes'],
      ['', 'Trip', 'Apo Reef Expedition', 'Apo Reef, Occidental Mindoro', d_(2027, 2, 19), d_(2027, 2, 22), '₱28,000', 10, '4 days, 3 nights. Walls, turtles and very clear water.', 'Yes']
    ];
    ev.getRange(2, 1, samples.length, 10).setValues(samples);
    samples.forEach(function (_, i) { ev.getRange(i + 2, 1).setValue(newId_()); });
  }
  // Slots left: live formula for your own view (the website calculates the same thing).
  ev.getRange('K1').setFormula(
    '={"Slots left";ARRAYFORMULA(IF(C2:C="","",H2:H' +
    '-SUMIFS(Bookings!H:H,Bookings!B:B,A2:A,Bookings!K:K,"Held")' +
    '-SUMIFS(Bookings!H:H,Bookings!B:B,A2:A,Bookings!K:K,"Confirmed")))}');
  style_(ev, EV_HEAD.length, [90, 110, 260, 200, 110, 110, 120, 90, 320, 100, 90]);
  ev.getRange('E2:F').setNumberFormat('ddd d mmm yyyy');
  ev.getRange('B2:B').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(TYPES, true).build());
  ev.getRange('J2:J').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).build());
  ev.getRange('E2:F').setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).build());
  ev.getRange('H2:H').setDataValidation(SpreadsheetApp.newDataValidation().requireNumberGreaterThanOrEqualTo(0).build());
  ev.getRange('A:A').setFontColor('#999999');
  ev.getRange('K:K').setFontWeight('bold');

  var bk = ss.getSheetByName(BOOKINGS) || ss.insertSheet(BOOKINGS, 1);
  if (bk.getLastRow() === 0) bk.getRange(1, 1, 1, BK_HEAD.length).setValues([BK_HEAD]);
  style_(bk, BK_HEAD.length, [140, 80, 220, 110, 160, 200, 130, 60, 130, 240, 110]);
  bk.getRange('A2:A').setNumberFormat('d mmm yyyy h:mm am/pm');
  bk.getRange('K2:K').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build());
  var rules = [['Request', '#fde2d8'], ['Held', '#fef3c7'], ['Confirmed', '#dcfce7'], ['Waitlist', '#e0e7ff'], ['Cancelled', '#f3f4f6']].map(function (r) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(r[0]).setBackground(r[1])
      .setRanges([bk.getRange('K2:K')]).build();
  });
  bk.setConditionalFormatRules(rules);

  var junk = ss.getSheetByName('Sheet1');
  if (junk && ss.getSheets().length > 2 && junk.getLastRow() === 0) ss.deleteSheet(junk);
  SpreadsheetApp.getUi().alert('Done! Edit the sample events on the Events tab. Next: Deploy > New deployment (see the setup steps).');
}

function style_(sh, n, widths) {
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, n).setFontWeight('bold').setBackground('#0b2a33').setFontColor('#ffffff');
  widths.forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
}

function testEmail() {
  MailApp.sendEmail(ownerEmail_(), 'Brackish booking emails work', 'Booking requests will arrive at this address.');
  SpreadsheetApp.getUi().alert('Sent to ' + ownerEmail_());
}

/** Fills in an ID when you type a new event name. */
function onEdit(e) {
  var sh = e.range.getSheet();
  if (sh.getName() !== EVENTS || e.range.getRow() < 2) return;
  fillIds_(sh);
}

/* ---------- Website API ---------- */

function doGet(e) {
  if (e && e.parameter && e.parameter.reviews) return json_({ ok: true, reviews: listReviews_() });
  if (e && e.parameter && e.parameter.comments) return json_({ ok: true, comments: listComments_(e.parameter.comments) });
  return json_({ ok: true, events: listEvents_() });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var b = JSON.parse(e.postData.contents);
    if (b.review) return b.website ? json_({ ok: true, status: 'review' }) : review_(b, lock); // spam trap
    if (b.comment) return b.website ? json_({ ok: true, status: 'comment' }) : comment_(b, lock); // spam trap
    if (b.website) return json_({ ok: true, status: 'held' });            // spam trap
    var name = clean_(b.name, 80), email = clean_(b.email, 120), phone = clean_(b.phone, 40);
    var spots = Math.max(1, Math.min(10, parseInt(b.spots, 10) || 1));
    if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !phone) return json_({ ok: false, error: 'Please fill in your name, email and mobile.' });

    if (b.request) return request_(b, lock, { name: name, email: email, phone: phone, spots: spots });

    lock.waitLock(20000);
    var ev = listEvents_().filter(function (x) { return x.id === b.eventId; })[0];
    if (!ev) return json_({ ok: false, error: 'That event is no longer available.' });
    // No same-day or late bookings: closed once the first day has arrived (Manila time)
    if (ev.start <= Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd')) return json_({ ok: false, error: 'Bookings for this date have closed. Message us directly and we\'ll see what we can do.' });

    var status = b.waitlist ? 'Waitlist' : (ev.slotsLeft >= spots ? 'Held' : null);
    if (!status) return json_({ ok: false, error: ev.slotsLeft ? 'Only ' + ev.slotsLeft + ' spot(s) left.' : 'Sorry, this just filled up. Try the waitlist.', slotsLeft: ev.slotsLeft });

    SpreadsheetApp.getActive().getSheetByName(BOOKINGS).appendRow([
      new Date(), ev.id, ev.name, ev.dateText, safe_(name), safe_(email), "'" + phone, spots,
      safe_(clean_(b.level, 40)), safe_(clean_(b.notes, 500)), status
    ]);
    SpreadsheetApp.flush();
    lock.releaseLock();

    notify_(ev, status, { name: name, email: email, phone: phone, spots: spots, level: clean_(b.level, 40), notes: clean_(b.notes, 500) });
    return json_({ ok: true, status: status.toLowerCase(), slotsLeft: ev.slotsLeft - (status === 'Held' ? spots : 0) });
  } catch (err) {
    return json_({ ok: false, error: 'Something went wrong. Please message us directly.' });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

/** A course or training request with no scheduled date yet. Holds nothing; just logs and emails. */
function request_(b, lock, p) {
  p.what = clean_(b.course, 100);
  p.dates = clean_(b.dates, 160);
  p.level = clean_(b.level, 40);
  p.notes = clean_(b.notes, 500);
  if (!p.what) return json_({ ok: false, error: 'Please pick a course or training.' });
  if (!p.dates) return json_({ ok: false, error: 'Please tell us when suits you.' });
  lock.waitLock(20000);
  SpreadsheetApp.getActive().getSheetByName(BOOKINGS).appendRow([
    new Date(), '', safe_('Request: ' + p.what), safe_(p.dates), safe_(p.name), safe_(p.email), "'" + p.phone, p.spots,
    safe_(p.level), safe_(p.notes), 'Request'
  ]);
  SpreadsheetApp.flush();
  lock.releaseLock();
  var owner = ownerEmail_();
  MailApp.sendEmail({
    to: owner, replyTo: p.email,
    subject: 'New request: ' + p.what + ' (' + p.spots + ' ' + (p.spots > 1 ? 'people' : 'person') + ') – ' + p.name,
    body: [
      p.name + ' wants to book ' + p.what + '. No date is scheduled yet.',
      '', 'When: ' + p.dates, 'People: ' + p.spots, 'Level: ' + p.level,
      'Name: ' + p.name, 'Email: ' + p.email, 'Mobile: ' + p.phone, 'Notes: ' + (p.notes || '-'),
      '', 'Agree a date with them, then add it on the Events tab if others can join.',
      'Bookings sheet: ' + SpreadsheetApp.getActive().getUrl(), '', 'Reply to this email to reach ' + p.name + '.'
    ].join('\n')
  });
  MailApp.sendEmail({
    to: p.email, replyTo: owner, name: 'Brackish Freediving',
    subject: 'We got your request: ' + p.what,
    body: [
      'Hi ' + p.name.split(' ')[0] + ',', '',
      /^Gear:/.test(p.what)
        ? 'Thanks for your order request: ' + p.what.replace(/^Gear: /, '') + ' (' + p.dates + '). We will message you within 24 hours to confirm the price and arrange payment and pickup or delivery.'
        : 'Thanks for asking about ' + p.what + ' (' + p.dates + '). We will message you within 24 hours to lock in a date that works.',
      '', 'See you in the water,', 'Brackish Freediving'
    ].join('\n')
  });
  return json_({ ok: true, status: 'request' });
}

/** A gear review. Saved as Pending; only rows set to Approved appear on the website. */
function review_(b, lock) {
  var r = {
    itemId: clean_(b.itemId, 40), item: clean_(b.item, 80), name: clean_(b.name, 60),
    email: clean_(b.email, 120), text: clean_(b.text, 600), stars: parseInt(b.stars, 10)
  };
  if (!(r.stars >= 1 && r.stars <= 5)) return json_({ ok: false, error: 'Please pick a star rating.' });
  if (!r.name || !r.text) return json_({ ok: false, error: 'Please add your name and a short review.' });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email)) return json_({ ok: false, error: 'Please add a valid email (it stays private).' });
  if (!r.itemId || !r.item) return json_({ ok: false, error: 'Something went wrong. Please refresh and try again.' });
  lock.waitLock(20000);
  var sh = reviewsSheet_();
  sh.appendRow([new Date(), r.itemId, r.item, r.stars, safe_(r.name), safe_(r.text), safe_(r.email), 'Pending']);
  SpreadsheetApp.flush();
  lock.releaseLock();
  MailApp.sendEmail({
    to: ownerEmail_(), replyTo: r.email,
    subject: 'New review (' + r.stars + '★): ' + r.item + ' – ' + r.name,
    body: [
      r.name + ' reviewed ' + r.item + ': ' + r.stars + ' out of 5.', '', r.text, '',
      'To show it on the gear page, set Status to Approved on the Reviews tab:',
      SpreadsheetApp.getActive().getUrl() + '#gid=' + sh.getSheetId()
    ].join('\n')
  });
  return json_({ ok: true, status: 'review' });
}

/** Approved reviews only, newest first. Email is never sent to the website. */
function listReviews_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(REVIEWS);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, RV_HEAD.length).getValues()
    .filter(function (r) { return String(r[7]).trim().toLowerCase() === 'approved' && r[1] && Number(r[3]) >= 1; })
    .map(function (r) {
      return {
        item: String(r[1]), stars: Math.max(1, Math.min(5, Math.round(Number(r[3])))),
        name: String(r[4]).replace(/^'/, ''), text: String(r[5]).replace(/^'/, ''), date: ymd_(r[0])
      };
    }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
}

/** Creates the Reviews tab (headers, Status dropdown, colours) if it isn't there yet. */
function reviewsSheet_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(REVIEWS);
  if (sh) return sh;
  sh = ss.insertSheet(REVIEWS);
  sh.getRange(1, 1, 1, RV_HEAD.length).setValues([RV_HEAD]);
  style_(sh, RV_HEAD.length, [140, 90, 200, 60, 150, 380, 200, 100]);
  sh.getRange('A2:A').setNumberFormat('d mmm yyyy h:mm am/pm');
  sh.getRange('F2:F').setWrap(true);
  sh.getRange('H2:H').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(RV_STATUSES, true).build());
  sh.setConditionalFormatRules([['Pending', '#fef3c7'], ['Approved', '#dcfce7'], ['Hidden', '#f3f4f6']].map(function (r) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(r[0]).setBackground(r[1])
      .setRanges([sh.getRange('H2:H')]).build();
  }));
  return sh;
}

/** A comment on a Journal article. Saved as Pending; only rows set to Approved appear on the website. */
function comment_(b, lock) {
  var c = {
    post: String(b.post || ''), title: clean_(b.title, 120), name: clean_(b.name, 60),
    email: clean_(b.email, 120), text: cleanLines_(b.text, 1500)
  };
  if (!/^[a-z0-9-]{1,100}$/.test(c.post)) return json_({ ok: false, error: 'Something went wrong. Please refresh and try again.' });
  if (!c.name || !c.text) return json_({ ok: false, error: 'Please add your name and a comment.' });
  if (c.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) return json_({ ok: false, error: 'Please check your email address, or leave it blank.' });
  lock.waitLock(20000);
  var sh = commentsSheet_();
  sh.appendRow([new Date(), c.post, safe_(c.title), safe_(c.name), safe_(c.text), safe_(c.email), 'Pending', '']);
  SpreadsheetApp.flush();
  lock.releaseLock();
  // The comment is already saved, so an email problem must not look like a failed comment.
  // Keep some of the daily email allowance free for bookings.
  try {
    if (MailApp.getRemainingDailyQuota() > 30) {
      var mail = {
        to: ownerEmail_(),
        subject: 'New comment: ' + (c.title || c.post) + ' – ' + c.name,
        body: [
          c.name + ' commented on "' + (c.title || c.post) + '":', '', c.text, '',
          'To show it under the article, set Status to Approved on the Comments tab:',
          SpreadsheetApp.getActive().getUrl() + '#gid=' + sh.getSheetId(), '',
          c.email ? 'Reply to this email to reach ' + c.name + ' privately.' : 'They did not leave an email address.'
        ].join('\n')
      };
      if (c.email) mail.replyTo = c.email;
      MailApp.sendEmail(mail);
    }
  } catch (_) {}
  return json_({ ok: true, status: 'comment' });
}

/** Approved comments on one article, oldest first. Email is never sent to the website. */
function listComments_(post) {
  var sh = SpreadsheetApp.getActive().getSheetByName(COMMENTS);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, CM_HEAD.length).getValues()
    .filter(function (r) { return String(r[1]) === String(post) && String(r[6]).trim().toLowerCase() === 'approved'; })
    .map(function (r) {
      return {
        name: String(r[3]).replace(/^'/, ''), text: String(r[4]).replace(/^'/, ''),
        date: ymd_(r[0]), reply: String(r[7]).trim()
      };
    });
}

/** Creates the Comments tab (headers, Status dropdown, colours) if it isn't there yet. */
function commentsSheet_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(COMMENTS);
  if (sh) return sh;
  sh = ss.insertSheet(COMMENTS);
  sh.getRange(1, 1, 1, CM_HEAD.length).setValues([CM_HEAD]);
  style_(sh, CM_HEAD.length, [140, 120, 240, 150, 380, 200, 100, 320]);
  sh.getRange('A2:A').setNumberFormat('d mmm yyyy h:mm am/pm');
  sh.getRange('E2:E').setWrap(true);
  sh.getRange('H2:H').setWrap(true);
  sh.getRange('G2:G').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(RV_STATUSES, true).build());
  sh.setConditionalFormatRules([['Pending', '#fef3c7'], ['Approved', '#dcfce7'], ['Hidden', '#f3f4f6']].map(function (r) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(r[0]).setBackground(r[1])
      .setRanges([sh.getRange('G2:G')]).build();
  }));
  return sh;
}

/* ---------- Helpers ---------- */

function listEvents_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(EVENTS);
  fillIds_(sh);
  var rows = sh.getDataRange().getValues().slice(1);
  var taken = {};
  ss.getSheetByName(BOOKINGS).getDataRange().getValues().slice(1).forEach(function (r) {
    if (r[10] === 'Held' || r[10] === 'Confirmed') taken[r[1]] = (taken[r[1]] || 0) + (Number(r[7]) || 0);
  });
  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  return rows.map(function (r) {
    var start = ymd_(r[4]), end = ymd_(r[5]), total = Number(r[7]) || 0;
    return {
      id: String(r[0]), type: String(r[1]), name: String(r[2]), place: String(r[3]),
      start: start, end: end, price: String(r[6]), slots: total, details: String(r[8]),
      show: String(r[9]).toLowerCase() !== 'no',
      slotsLeft: Math.max(0, total - (taken[r[0]] || 0)),
      dateText: nice_(start) + (end && end !== start ? ' to ' + nice_(end) : '')
    };
  }).filter(function (x) {
    return x.id && x.name && x.start && x.show && (x.end || x.start) >= today;
  }).sort(function (a, b) { return a.start < b.start ? -1 : 1; })
    .map(function (x) { delete x.show; return x; });
}

function notify_(ev, status, p) {
  var owner = ownerEmail_();
  var sheetUrl = SpreadsheetApp.getActive().getUrl();
  var label = status === 'Held' ? 'Booking request' : 'Waitlist';
  MailApp.sendEmail({
    to: owner, replyTo: p.email,
    subject: label + ': ' + ev.name + ' (' + p.spots + ' spot' + (p.spots > 1 ? 's' : '') + ') – ' + p.name,
    body: [
      label + ' for ' + ev.name + ', ' + ev.dateText,
      '', 'Name: ' + p.name, 'Email: ' + p.email, 'Mobile: ' + p.phone,
      'Spots: ' + p.spots, 'Level: ' + p.level, 'Notes: ' + (p.notes || '-'),
      '', status === 'Held' ? 'Slots are held. Set Status to Confirmed once paid, or Cancelled to free them.' : 'Not holding a slot.',
      'Bookings sheet: ' + sheetUrl, '', 'Reply to this email to reach ' + p.name + '.'
    ].join('\n')
  });
  MailApp.sendEmail({
    to: p.email, replyTo: owner, name: 'Brackish Freediving',
    subject: (status === 'Held' ? 'We got your request: ' : "You're on the waitlist: ") + ev.name,
    body: [
      'Hi ' + p.name.split(' ')[0] + ',', '',
      status === 'Held'
        ? 'Thanks for your request for ' + ev.name + ' (' + ev.dateText + '). We are holding ' + p.spots + ' spot' + (p.spots > 1 ? 's' : '') + ' for you and will message you within 24 hours to confirm' + (/free/i.test(ev.price) ? ' the details.' : ' and arrange your deposit.')
        : 'You are on the waitlist for ' + ev.name + ' (' + ev.dateText + '). We will message you if a spot opens up.',
      '', 'See you in the water,', 'Brackish Freediving'
    ].join('\n')
  });
}

function fillIds_(sh) {
  var n = sh.getLastRow() - 1;
  if (n < 1) return;
  var r = sh.getRange(2, 1, n, 3).getValues();
  r.forEach(function (row, i) { if (!row[0] && row[2]) sh.getRange(i + 2, 1).setValue(newId_()); });
}

function ownerEmail_() { return Session.getEffectiveUser().getEmail(); }
function newId_() { return Utilities.getUuid().slice(0, 6); }
function d_(y, m, d) { return new Date(y, m - 1, d); }
function ymd_(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v).slice(0, 10);
}
function clean_(s, max) {
  var t = String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  return t;
}
/** Like clean_, but keeps line breaks (at most one blank line in a row). */
function cleanLines_(s, max) {
  return String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ')
    .replace(/\n\s*\n/g, '\n\n').trim().slice(0, max);
}
function safe_(t) { return /^[=+\-@]/.test(t) ? "'" + t : t; } // never let typed text become a sheet formula
function nice_(ymd) { return ymd ? Utilities.formatDate(new Date(ymd + 'T12:00:00+08:00'), TZ, 'EEE d MMM yyyy') : ''; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
