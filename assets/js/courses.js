// Live behavior of the course pages and of the course cards on the home page.
//
// This lives in its own file on purpose. The site's HTML goes through _layouts/compress.html,
// which joins each page into one line, so a `//` comment in an inline script swallows
// everything after it. That silently disabled these scripts for the whole of Fall 2026.
(function () {
  'use strict';

  var DAY = 86400000;
  var SHOW_BEFORE = 7; // days before the first class that a card appears on the home page

  // Local midnight, so "today" means the reader's today.
  var now = new Date();
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  function parse(iso) {
    var p = iso.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  // Whole days from today; rounding absorbs the hour that daylight saving adds or drops.
  function daysUntil(date) {
    return Math.round((date - today) / DAY);
  }

  function longDate(date) {
    return date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  }

  // The number of the week we are in, given [date, week] pairs in order. Weeks run Monday to
  // Sunday, so a Friday discussion still belongs to the week of that Tuesday's class.
  function currentWeek(pairs) {
    var week = null;
    pairs.forEach(function (p) {
      var d = p[0];
      var monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7);
      if (monday <= today) week = p[1];
    });
    return week;
  }

  function plural(n, word) {
    return n + ' ' + word + (n === 1 ? '' : 's');
  }

  function isClass(kind) {
    return kind === 'lecture' || kind === 'review';
  }

  // ------------------------------------------------------------------ home-page cards

  function initCard(card) {
    var rows = JSON.parse(card.querySelector('[data-course-rows]').textContent);
    if (!rows.length) return;

    var first = parse(rows[0].d);
    var last = parse(rows[rows.length - 1].d);
    card.hidden = daysUntil(first) > SHOW_BEFORE || today > last;
    if (card.hidden) return;

    var classes = rows.filter(function (r) { return isClass(r.k); });
    var done = classes.filter(function (r) { return parse(r.d) < today; }).length;
    var next = rows.filter(function (r) { return parse(r.d) >= today && r.k !== 'holiday'; })[0];
    var weeks = rows.reduce(function (max, r) { return Math.max(max, r.w); }, 0);

    var line = today < first
      ? 'Classes start in ' + plural(daysUntil(first), 'day')
      : 'Week ' + currentWeek(rows.map(function (r) { return [parse(r.d), r.w]; })) + ' of ' + weeks;

    if (next) {
      var date = parse(next.d);
      var days = daysUntil(date);
      line += ' · next class ' + (days === 0 ? 'today' : days === 1 ? 'tomorrow' : longDate(date));
      // A course that posts its topics as it teaches them has no title for a class still
      // to come; the lecture number is all there is to say.
      if (next.n) line += ': Lecture\u00a0' + next.n + (next.t ? ', ' + next.t : '');
      else if (next.t) line += ': ' + next.t;
    }

    card.querySelector('[data-course-line]').textContent = line;
    card.querySelector('[data-course-fill]').style.width =
      Math.round(done / classes.length * 100) + '%';
  }

  // ---------------------------------------------------------------------- course page

  function initCourse(root) {
    var rows = Array.prototype.slice.call(root.querySelectorAll('.course-row'));
    if (!rows.length) return;

    var classes = rows.filter(function (r) { return isClass(r.dataset.kind); });
    var done = 0, next = null;

    rows.forEach(function (row) {
      var days = daysUntil(parse(row.dataset.date));
      if (days < 0) {
        row.classList.add('is-past');
        if (isClass(row.dataset.kind)) done++;
        return;
      }
      if (days === 0) {
        row.classList.add('is-today');
        row.querySelector('.course-today-chip').hidden = false;
      }
      if (!next && row.dataset.kind !== 'holiday') next = row; // a break is not the next class
    });

    var first = parse(rows[0].dataset.date);
    var last = parse(rows[rows.length - 1].dataset.date);

    var thisWeek = today > last ? null : currentWeek(rows.map(function (r) {
      return [parse(r.dataset.date), r.dataset.week];
    }));
    rows.forEach(function (row) {
      if (row.dataset.week === thisWeek) row.classList.add('is-current-week');
    });

    // Homework: flag anything due in the next week, gray out what is past due.
    root.querySelectorAll('[data-hw-due]').forEach(function (cell) {
      var days = daysUntil(parse(cell.dataset.hwDue));
      var flag = cell.querySelector('.course-hw__flag');
      if (days < 0) {
        cell.classList.add('is-past');
      } else if (days <= 7) {
        flag.textContent = days === 0 ? 'due today' : days === 1 ? 'due tomorrow' : 'due in ' + days + ' days';
        flag.hidden = false;
      }
    });

    var panel = root.querySelector('[data-progress]');
    if (!panel) return;

    var week, count = done + ' of ' + classes.length + ' lectures';
    if (today < first) {
      week = 'Classes start in ' + plural(daysUntil(first), 'day');
      count = classes.length + ' lectures scheduled';
    } else if (today > last) {
      week = 'Semester complete';
    } else {
      week = 'Week ' + thisWeek + ' of ' + rows[rows.length - 1].dataset.week;
    }
    // A placeholder calendar has no exams in it yet, so its lecture count means nothing.
    if ('placeholder' in root.dataset) count = '';

    panel.querySelector('[data-progress-week]').textContent = week;
    panel.querySelector('[data-progress-count]').textContent = count;
    panel.querySelector('[data-progress-fill]').style.width =
      Math.round(done / classes.length * 100) + '%';

    if (next) {
      var date = parse(next.dataset.date);
      var days = daysUntil(date);
      var number = next.querySelector('.course-lec__n');
      var title = next.querySelector('.course-lec__title');
      panel.querySelector('[data-progress-next]').textContent = 'Next: ' +
        (days === 0 ? 'today · ' : days === 1 ? 'tomorrow · ' : '') + longDate(date) +
        (number ? ' · Lecture ' + number.textContent : '') +
        (title ? ' · ' + title.textContent : '');
    }
    panel.hidden = false;
  }

  document.querySelectorAll('[data-course-card]').forEach(initCard);
  document.querySelectorAll('[data-course]').forEach(initCourse);
})();
