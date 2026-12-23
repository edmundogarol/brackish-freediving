/**
 * Brackish Freediving – "Article views" tab.
 * A second script file next to Code.gs in the Google Sheet. It only reads Google Analytics and
 * writes its own tab, so bookings, reviews and comments are not affected.
 *
 * First time only:
 *  1. Services (+) > Google Analytics Data API > Add.
 *  2. Run setUpArticleViews once and allow access.
 * After that the tab updates itself every hour and whenever the sheet is opened on a computer.
 */

function setUpArticleViews() {
  refreshArticleViews();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'refreshArticleViews') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('refreshArticleViews').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('refreshArticleViews').forSpreadsheet(SpreadsheetApp.getActive()).onOpen().create();
}

function refreshArticleViews() {
  var lock = LockService.getDocumentLock(); // not the script lock: that one belongs to bookings
  if (!lock.tryLock(1000)) return;          // another refresh is already running
  try {
    var sh = viewsSheet_();
    try {
      var rows = articleRows_();
    } catch (err) {
      sh.getRange('A2').setValue('Could not reach Google Analytics on ' + viewsNow_() + '. Any numbers below are from the last update.');
      throw err;
    }
    var old = sh.getLastRow() - 4;
    if (old > 0) sh.getRange(5, 1, old, 4).clearContent();
    if (rows.length) {
      sh.getRange(5, 1, rows.length, 1).setRichTextValues(rows.map(function (r) {
        return [SpreadsheetApp.newRichTextValue().setText(r.title).setLinkUrl('https://brackishfreediving.com/journal/' + r.post + '.html').build()];
      }));
      sh.getRange(5, 2, rows.length, 3).setValues(rows.map(function (r) { return [r.views, r.week, r.reads]; }));
    }
    sh.getRange('A2').setValue('Updated ' + viewsNow_() + '. Counts since 12 Dec 2026, when the first article went live.');
  } finally {
    lock.releaseLock();
  }
}

/** One row per article, most viewed first. The main Journal page is left out. */
function articleRows_() {
  var START = '2026-12-01', posts = {};
  function each(start, metric, event, add) {
    gaReport_(start, metric, event).forEach(function (r) {
      var m = /^\/journal\/([a-z0-9-]+?)(?:\.html)?\/?$/i.exec(r.path);
      if (!m || m[1].toLowerCase() === 'index') return;
      var id = m[1].toLowerCase();
      var p = posts[id] || (posts[id] = { post: id, title: '', views: 0, week: 0, reads: 0 });
      // Rows come most viewed first, so the first title seen wins if a post was ever renamed
      if (!p.title) p.title = r.title.replace(/\s*·\s*Brackish Freediving\s*$/, '').trim() || id;
      add(p, r.count);
    });
  }
  each('6daysAgo', 'screenPageViews', '', function (p, n) { p.week += n; });
  each(START, 'screenPageViews', '', function (p, n) { p.views += n; });
  each(START, 'eventCount', 'journal_read', function (p, n) { p.reads += n; });
  return Object.keys(posts).map(function (k) { return posts[k]; }).sort(function (a, b) { return b.views - a.views; });
}

function gaReport_(start, metric, event) {
  var filters = [{ filter: { fieldName: 'pagePath', stringFilter: { matchType: 'BEGINS_WITH', value: '/journal/' } } }];
  if (event) filters.push({ filter: { fieldName: 'eventName', stringFilter: { matchType: 'EXACT', value: event } } });
  var res = AnalyticsData.Properties.runReport({
    dateRanges: [{ startDate: start, endDate: 'today' }],
    dimensions: [{ name: 'pagePath' }, { name: 'pageTitle' }],
    metrics: [{ name: metric }],
    dimensionFilter: { andGroup: { expressions: filters } },
    orderBys: [{ metric: { metricName: metric }, desc: true }],
    limit: 10000
  }, 'properties/568172754');
  return (res.rows || []).map(function (r) {
    return { path: r.dimensionValues[0].value, title: r.dimensionValues[1].value, count: Number(r.metricValues[0].value) };
  });
}

/** Creates the tab (total on top, one row per article below) if it isn't there yet. */
function viewsSheet_() {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName('Article views');
  if (sh) return sh;
  sh = ss.insertSheet('Article views', ss.getNumSheets());
  sh.getRange('A1:D1').setValues([['Total article views', '=SUM(B5:B)', '', '']]).setFontWeight('bold').setFontSize(18);
  sh.getRange('A2').setFontColor('#666666');
  sh.getRange('A4:D4').setValues([['Article', 'Views', 'Last 7 days', 'Read to the end']])
    .setFontWeight('bold').setBackground('#0b2a33').setFontColor('#ffffff');
  sh.getRange('B1:D').setHorizontalAlignment('right').setNumberFormat('#,##0');
  sh.getRange('A5:A').setWrap(true);
  sh.setFrozenRows(4);
  [420, 100, 110, 130].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  return sh;
}

function viewsNow_() { return Utilities.formatDate(new Date(), 'Asia/Manila', 'd MMM yyyy, h:mm a'); }
