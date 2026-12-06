/* Theme toggle, search, and analytics.
   Plain JavaScript, no dependencies, no build step. */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     ANALYTICS

     Off until you paste your own counter URL below. To switch it on:

       1. Sign up (free) at https://www.goatcounter.com — pick a code,
          for example "nivedhgovil".
       2. Put your counter URL here:
            var ANALYTICS = 'https://nivedhgovil.goatcounter.com/count';
       3. Commit and push.

     GoatCounter sets no cookies and collects no personal data, so the
     site needs no cookie banner. Leave the string empty to keep it off —
     nothing is loaded and no request is made.
     ------------------------------------------------------------------ */
  var ANALYTICS = '';

  var script = document.currentScript;
  var base = (script && script.getAttribute('data-base')) || '';

  /* ---------------- Theme ---------------- */
  var root = document.documentElement;

  function apply(theme) {
    if (theme) root.setAttribute('data-theme', theme);
    else root.removeAttribute('data-theme');
    var dark = theme === 'dark' ||
      (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.querySelectorAll('.theme-toggle').forEach(function (b) {
      b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      b.setAttribute('aria-pressed', String(dark));
    });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0b0b0a' : '#ffffff');
  }

  var stored = null;
  try { stored = localStorage.getItem('theme'); } catch (e) {}
  if (stored) apply(stored); else apply(null);

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.theme-toggle');
    if (!btn) return;
    var isDark = root.getAttribute('data-theme') === 'dark' ||
      (!root.getAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var next = isDark ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
    apply(next);
  });

  var CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';

  /* ---------------- Search ---------------- */
  var overlay, input, results, index = null, active = -1;

  function build() {
    overlay = document.createElement('div');
    overlay.className = 'search-overlay';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="search-box" role="dialog" aria-modal="true" aria-label="Search">' +
        '<div class="search-field">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
               'stroke-linecap="round" aria-hidden="true">' +
            '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
          '<input type="search" placeholder="Search writing, builds and books…" ' +
                 'aria-label="Search the site" autocomplete="off">' +
          '<button type="button" class="search-close" aria-label="Close search">Esc</button>' +
        '</div>' +
        '<div class="search-results" role="listbox"></div>' +
      '</div>';
    document.body.appendChild(overlay);
    input = overlay.querySelector('input');
    results = overlay.querySelector('.search-results');

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay || e.target.closest('.search-close')) close();
    });
    input.addEventListener('input', run);
    input.addEventListener('keydown', function (e) {
      var items = results.querySelectorAll('a');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!items.length) return;
        active += e.key === 'ArrowDown' ? 1 : -1;
        if (active < 0) active = items.length - 1;
        if (active >= items.length) active = 0;
        items.forEach(function (a, i) { a.classList.toggle('on', i === active); });
        items[active].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && active > -1 && items[active]) {
        items[active].click();
      }
    });
  }

  function open() {
    if (!overlay) build();
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    input.focus();
    if (index === null) {
      if (window.SEARCH_INDEX) {
        index = window.SEARCH_INDEX;
      } else {
        /* Fallback for anyone loading the page without the index script. */
        index = [];
        fetch(base + 'assets/search-index.json')
          .then(function (r) { return r.json(); })
          .then(function (d) { index = d; run(); })
          .catch(function () {
            results.innerHTML = '<p class="search-empty">Search is unavailable.</p>';
          });
      }
    }
  }

  function close() {
    if (!overlay) return;
    overlay.hidden = true;
    document.body.style.overflow = '';
    input.value = '';
    results.innerHTML = '';
    active = -1;
  }

  function run() {
    var q = input.value.trim().toLowerCase();
    active = -1;
    if (!q) { results.innerHTML = '<p class="search-empty">Type to search.</p>'; return; }
    var words = q.split(/\s+/);
    var hits = index.map(function (r) {
      var hay = (r.title + ' ' + r.kind + ' ' + r.section + ' ' + r.meta + ' ' + r.text).toLowerCase();
      var score = 0;
      for (var i = 0; i < words.length; i++) {
        if (hay.indexOf(words[i]) === -1) return null;
        if (r.title.toLowerCase().indexOf(words[i]) > -1) score += 3;
        score += 1;
      }
      return { r: r, score: score };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).slice(0, 12);

    if (!hits.length) {
      results.innerHTML = '<p class="search-empty">Nothing found for &ldquo;' +
        input.value.replace(/[<>&]/g, '') + '&rdquo;.</p>';
      return;
    }
    results.innerHTML = hits.map(function (h) {
      var r = h.r;
      /* Index URLs are relative to the site root; base lifts us out of pieces/. */
      return '<a href="' + base + r.url + '" role="option">' +
               '<span class="s-kind">' + r.kind + '</span>' +
               '<span class="s-title">' + r.title + '</span>' +
               '<span class="s-text">' + r.text + '</span>' +
             '</a>';
    }).join('');
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest('.search-open')) { e.preventDefault(); open(); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && overlay && !overlay.hidden) close();
    if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) &&
        !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) {
      e.preventDefault(); open();
    }
  });

  /* ---------------- Contact form ----------------
     There is no server behind a static site, so the form opens a pre-filled
     email addressed to the owner. To use a real form service instead, give the
     form an action and a method — see the README — and this handler stands
     aside automatically. */
  var form = document.querySelector('.contact-form[data-mailto]');
  if (form && !form.getAttribute('action')) {
    var note = form.querySelector('.form-note');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = form.name.value.trim();
      var email = form.email.value.trim();
      var phone = form.phone.value.trim();
      var message = form.message.value.trim();

      [form.name, form.email, form.message].forEach(function (f) { f.classList.remove('invalid'); });
      var missing = [];
      if (!name) { missing.push(form.name); }
      if (!email || email.indexOf('@') < 1) { missing.push(form.email); }
      if (!message) { missing.push(form.message); }
      if (missing.length) {
        missing.forEach(function (f) { f.classList.add('invalid'); });
        note.textContent = 'Please fill in your name, a valid email, and a message.';
        note.className = 'form-note error';
        missing[0].focus();
        return;
      }

      var body = message + '\n\n---\nFrom: ' + name + '\nEmail: ' + email +
                 (phone ? '\nPhone: ' + phone : '');
      var href = 'mailto:' + form.getAttribute('data-mailto') +
                 '?subject=' + encodeURIComponent('Message from ' + name + ' via your website') +
                 '&body=' + encodeURIComponent(body);

      note.className = 'form-note ok';
      note.textContent = 'Opening your email app with the message ready to send…';
      window.location.href = href;
    });

    form.addEventListener('input', function (e) { e.target.classList.remove('invalid'); });
  }

  /* ---------------- Reading progress ----------------
     On a piece it tracks the article, so it reads 100% exactly when the
     last line clears rather than at the foot of the page. Everywhere else
     it tracks the document, and only when there is enough of it that "how
     much is left" is a real question. */
  (function () {
    var piece = document.querySelector('article.prose');
    var tall = document.documentElement.scrollHeight > window.innerHeight * 2.2;
    if (!piece && !tall) return;
    if (piece && piece.offsetHeight <= window.innerHeight * 1.6 && !tall) return;

    var bar = document.createElement('div');
    bar.className = 'read-progress';
    document.body.appendChild(bar);

    var tick = false;
    function drawBar() {
      var done;
      if (piece && piece.offsetHeight > 0) {
        var seen = window.scrollY + window.innerHeight - piece.offsetTop;
        done = seen / piece.offsetHeight;
      } else {
        var room = document.documentElement.scrollHeight - window.innerHeight;
        done = room > 0 ? window.scrollY / room : 1;
      }
      bar.style.transform = 'scaleX(' + Math.min(1, Math.max(0, done)) + ')';
      tick = false;
    }
    addEventListener('scroll', function () {
      if (!tick) { tick = true; requestAnimationFrame(drawBar); }
    }, { passive: true });
    addEventListener('resize', drawBar);
    drawBar();
  })();

  /* ---------------- The menu on small screens ----------------
     Above the breakpoint the nav is a row and this does nothing. Below it
     the row becomes a panel behind a button: the button owns aria-expanded,
     Escape and a click outside close it, and focus is kept inside while it
     is open so a keyboard cannot wander behind it. */
  (function () {
    var header = document.querySelector('.site-header');
    var nav = header && header.querySelector('nav.main-nav');
    var tools = header && header.querySelector('.header-tools');
    if (!nav || !tools) return;

    var navId = nav.id || (nav.id = 'site-menu');

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'icon-btn nav-toggle';
    btn.setAttribute('aria-label', 'Menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', navId);
    btn.innerHTML = '<span class="nav-bars" aria-hidden="true"></span>';
    tools.appendChild(btn);

    var wide = window.matchMedia('(min-width: 861px)');

    function setOpen(on) {
      header.classList.toggle('nav-open', on);
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      btn.setAttribute('aria-label', on ? 'Close menu' : 'Menu');
    }

    btn.addEventListener('click', function () {
      var on = !header.classList.contains('nav-open');
      setOpen(on);
      if (on) {
        var first = nav.querySelector('a');
        if (first) first.focus();
      }
    });

    // Following a link navigates, so the panel should not be left open
    // behind the new page in the back/forward cache.
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !header.classList.contains('nav-open')) return;
      setOpen(false);
      btn.focus();
    });

    document.addEventListener('click', function (e) {
      if (!header.classList.contains('nav-open')) return;
      if (header.contains(e.target)) return;
      setOpen(false);
    });

    // Tab must not reach the page behind an open panel.
    header.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab' || !header.classList.contains('nav-open')) return;
      var stops = [btn].concat([].slice.call(nav.querySelectorAll('a')));
      var i = stops.indexOf(document.activeElement);
      if (i === -1) return;
      var next = e.shiftKey ? i - 1 : i + 1;
      if (next < 0) next = stops.length - 1;
      if (next >= stops.length) next = 0;
      e.preventDefault();
      stops[next].focus();
    });

    // Growing past the breakpoint turns the panel back into a row, and an
    // open panel would otherwise leave the page scroll-locked.
    wide.addEventListener('change', function (e) { if (e.matches) setOpen(false); });
  })();

  /* ---------------- Copy to clipboard ----------------
     Saves selecting something long and exact by hand: an address, an
     install command. The tick is the only confirmation, so it holds
     long enough to be read. One button, used wherever a bit of text is
     there to be taken rather than read. */
  function addCopyButton(target, what) {
    if (!target || !navigator.clipboard) return;

    var copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'copy-btn';
    copy.setAttribute('aria-label', 'Copy the ' + what);
    copy.innerHTML =
      '<svg class="clip" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="9" y="9" width="11" height="11" rx="2"/>' +
        '<path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>' +
      '<svg class="tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" ' +
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M4 12.5 9 17.5 20 6.5"/></svg>';

    var done = what.charAt(0).toUpperCase() + what.slice(1) + ' copied';
    target.after(copy);
    copy.addEventListener('click', function () {
      navigator.clipboard.writeText(target.textContent.trim()).then(function () {
        copy.classList.add('done');
        copy.setAttribute('aria-label', done);
        setTimeout(function () {
          copy.classList.remove('done');
          copy.setAttribute('aria-label', 'Copy the ' + what);
        }, 1800);
      }).catch(function () {});
    });
  }

  addCopyButton(document.querySelector('.detail a[href^="mailto:"], .d-value a[href^="mailto:"]'),
                'email address');
  document.querySelectorAll('[data-copy]').forEach(function (el) {
    addCopyButton(el, el.getAttribute('data-copy') || 'text');
  });

  /* ---------------- The embedded project, and its controls ----------
     SW-Crawl runs its crawl on a 220s loop and lives on its own origin,
     which settles what this page can and cannot do to it. Measured, not
     assumed: contentDocument is null, reading its styleSheets throws a
     SecurityError, and postMessage is the one door left open -- and that
     door only opens if the page on the other side is listening.

     So the control asks first. On load it pings the frame; if SW-Crawl
     answers, the button is a real Pause that freezes the crawl where it
     is. SW-Crawl now carries that listener, so it answers and the button
     is a Pause. The Stop path below is still here and still right: if
     that deploy ever lags, is rolled back, or the frame fails to load,
     nothing answers the ping and the button says Stop instead and does
     what it says -- unloads the frame, ending the motion and the work,
     and loads it again on the next press. The label always matches the
     behaviour, whichever of the two is true at the time.

     Separately: the project has no reduced-motion handling of its own,
     so where the reader has asked for less movement the frame's src is
     taken away before it loads and the whole frame becomes a button. */
  (function () {
    var wrap = document.querySelector('[data-embed]');
    if (!wrap) return;

    var frame = wrap.querySelector('[data-embed-frame]');
    var play = wrap.querySelector('[data-embed-play]');
    var controls = wrap.querySelector('[data-crawl-controls]');
    var toggle = wrap.querySelector('[data-crawl-toggle]');
    var label = wrap.querySelector('[data-crawl-label]');
    var shell = wrap.querySelector('.live-frame');
    if (!frame) return;

    var SRC = frame.getAttribute('src');
    var ORIGIN = (function () {
      try { return new URL(SRC, location.href).origin; } catch (e) { return null; }
    })();

    var canPause = false;   /* does the other side listen? */
    var paused = false;
    var stopped = false;

    function calm() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }

    function setLabel() {
      if (!label) return;
      label.textContent = canPause
        ? (paused ? 'Resume the crawl' : 'Pause the crawl')
        : (stopped ? 'Run the crawl again' : 'Stop the crawl');
      if (toggle) toggle.setAttribute('aria-pressed', (canPause ? paused : stopped) ? 'true' : 'false');
    }

    function showControls() {
      if (controls) controls.hidden = false;
      setLabel();
    }

    /* ---- the reduced-motion facade ---- */
    if (play && calm()) {
      frame.removeAttribute('src');
      frame.hidden = true;
      play.hidden = false;
      play.addEventListener('click', function () {
        frame.setAttribute('src', SRC);
        frame.hidden = false;
        play.hidden = true;
        frame.focus();
        showControls();
        probe();
      });
    } else {
      showControls();
    }

    /* ---- is anyone listening on the other side? ---- */
    function probe() {
      if (!ORIGIN || !frame.contentWindow) return;
      try {
        frame.contentWindow.postMessage({ app: 'sw-crawl', action: 'ping' }, ORIGIN);
      } catch (e) { /* a frame that will not take a message cannot be paused */ }
    }

    window.addEventListener('message', function (e) {
      if (e.origin !== ORIGIN) return;
      var d = e.data;
      if (!d || d.app !== 'sw-crawl') return;
      if (d.action === 'pong' || d.ok === true) {
        canPause = true;
        setLabel();
      }
    });

    frame.addEventListener('load', probe);
    if (frame.getAttribute('src')) probe();

    /* ---- the button ---- */
    if (toggle) {
      toggle.addEventListener('click', function () {
        if (canPause) {
          paused = !paused;
          try {
            frame.contentWindow.postMessage(
              { app: 'sw-crawl', action: paused ? 'pause' : 'play' }, ORIGIN);
          } catch (e) { /* ignore: the label is corrected below either way */ }
          setLabel();
          return;
        }

        /* No listener, so the honest thing is to stop it rather than to
           claim a pause the page cannot perform. */
        stopped = !stopped;
        if (stopped) {
          frame.removeAttribute('src');
          if (shell) shell.setAttribute('data-state', 'stopped');
        } else {
          frame.setAttribute('src', SRC);
          if (shell) shell.removeAttribute('data-state');
        }
        setLabel();
      });
    }
  })();
  /* ---------------- The contribution calendar ----------------
     Drawn from assets/contributions.json, which a scheduled workflow in
     this repository rewrites once a day from GitHub's GraphQL API. The
     calendar is not available without a token and a static site cannot
     hold one, so the fetching happens there and this only draws what it
     finds. If the file is missing or malformed nothing is drawn and the
     panel says so, rather than showing an empty year that would read as
     a quiet one. */
  (function () {
    var panel = document.querySelector('[data-gh]');
    if (!panel) return;

    var cal = panel.querySelector('[data-gh-cal]');
    var grid = panel.querySelector('[data-gh-grid]');
    var months = panel.querySelector('[data-gh-months]');
    var totalEl = panel.querySelector('[data-gh-total]');
    var asOf = panel.querySelector('[data-gh-asof]');
    var none = panel.querySelector('[data-gh-none]');
    /* `base` is the one the rest of the file already works out from the
       script tag, so a page in pieces/ asks for the right path. */

    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
                  'August', 'September', 'October', 'November', 'December'];

    function fail(message) {
      none.textContent = message;
      none.hidden = false;
      cal.hidden = true;
    }

    fetch(base + 'assets/contributions.json', { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        var weeks = data && data.weeks;
        /* The file ships empty so the first visit makes a request that
           succeeds rather than a 404; the workflow fills it. */
        if (!weeks || !weeks.length) {
          fail('The calendar has not been fetched yet. A scheduled job in ' +
               'this site\u2019s repository writes it once a day, and it will ' +
               'appear here after its first run.');
          return;
        }

        /* One column per week, one square per day, in the order GitHub
           sends them: a week runs Sunday to Saturday and a short first or
           last week leaves its missing days out. */
        var frag = document.createDocumentFragment();
        var seen = {}, mFrag = document.createDocumentFragment();

        weeks.forEach(function (week, wi) {
          var col = document.createElement('div');
          col.className = 'gh-week';

          /* A month gets its name over the column where it starts, but
             not if that leaves it crowding the one before. */
          var first = week[0] && week[0].d;
          if (first) {
            var m = Number(first.slice(5, 7)) - 1;
            if (!seen[m] && wi > 0 && wi < weeks.length - 1) {
              seen[m] = true;
              var label = document.createElement('span');
              label.style.gridColumn = (wi + 1) + ' / span 4';
              label.textContent = MONTHS[m].slice(0, 3);
              mFrag.appendChild(label);
            }
          }

          week.forEach(function (day) {
            var cell = document.createElement('i');
            cell.className = 'l' + (day.l || 0);
            /* The native tooltip is the one thing here that needs no
               script of its own and works on a keyboard-less phone by
               long press. */
            cell.title = day.c + (day.c === 1 ? ' contribution' : ' contributions') +
                         ' on ' + readable(day.d);
            col.appendChild(cell);
          });

          /* A short week at either end would otherwise sit at the top of
             its column instead of on the right weekday. */
          if (week.length < 7 && wi === 0) col.style.alignContent = 'end';
          frag.appendChild(col);
        });

        grid.appendChild(frag);
        months.appendChild(mFrag);

        if (typeof data.total === 'number') {
          totalEl.querySelector('b').textContent = data.total.toLocaleString();
          totalEl.hidden = false;
        }

        /* The grid is a picture to a screen reader, so it needs one
           sentence that says what the picture says. */
        var days = 0;
        weeks.forEach(function (w) { days += w.length; });
        grid.setAttribute('aria-label',
          (data.total || 0) + ' contributions over the ' + days +
          ' days ending ' + readable(lastDay(weeks)) +
          ', one square per day, darker for more.');

        if (data.generated) {
          asOf.textContent = 'Last checked ' + readable(data.generated.slice(0, 10)) + '.';
          asOf.hidden = false;
        }

        none.hidden = true;
        cal.hidden = false;
      })
      .catch(function () {
        fail('The calendar could not be loaded just now. The profile link below still works.');
      });

    function lastDay(weeks) {
      var w = weeks[weeks.length - 1];
      return w[w.length - 1].d;
    }

    function readable(iso) {
      var p = String(iso).split('-');
      if (p.length < 3) return iso;
      return Number(p[2]) + ' ' + MONTHS[Number(p[1]) - 1] + ' ' + p[0];
    }
  })();

  /* ---------------- Ask about me ----------------
     A retrieval chatbot, and only the retrieval half of one. There is no
     language model here and nothing is generated: a static site cannot
     hold an API key, and a key in a page is a key anyone can take. So
     this scores the question against assets/knowledge.json -- every
     entry of which is lifted off a page of this site -- and answers with
     the closest passage, attributed and linked.

     That is the whole point of the design rather than a shortcut: it
     cannot invent an answer, because the only sentences it can say are
     ones already written. Below its confidence threshold it says it does
     not know and hands the question to the contact form, which is a real
     mailto, not a pretend send. */
  (function () {
    var panel = document.querySelector('[data-ask]');
    if (!panel) return;

    var log = panel.querySelector('[data-ask-log]');
    var form = panel.querySelector('[data-ask-form]');
    var input = panel.querySelector('[data-ask-input]');
    var chips = panel.querySelector('[data-ask-chips]');
    var entries = null;
    var ready = false;

    /* Words carried by almost every question, which would otherwise
       decide the match on their own. */
    var STOP = {};
    ('a an and are as at be but by can could did do does for from has have he her his how i if in is it its me my of on or our she that the their them then there these they this to was what when where which who whom why will with you your your nivedh his him about tell say know').split(' ')
      .forEach(function (w) { STOP[w] = true; });

    function words(s) {
      return String(s).toLowerCase()
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter(function (w) { return w.length > 1 && !STOP[w]; });
    }

    /* A light stem, so "builds" finds "build" and "studies" finds
       "study". Not a real stemmer, and it does not need to be. */
    function stem(w) {
      return w.replace(/(ies)$/, 'y').replace(/(sses|shes|ches)$/, '').replace(/([^s])s$/, '$1');
    }

    /* One word is a near-prefix of the other, and they are close enough
       in length that the shorter is a form of the longer rather than a
       different word that happens to start the same way. */
    function near(a, b) {
      if (Math.abs(a.length - b.length) > 2) return false;
      return a.indexOf(b) === 0 || b.indexOf(a) === 0;
    }

    function score(queryWords, entry) {
      var hits = 0, matched = 0;
      queryWords.forEach(function (raw) {
        var w = stem(raw), best = 0;
        entry._keys.forEach(function (k) {
          /* A keyword is what the entry was written to be found by, so
             it counts for more than the same word appearing in prose. */
          if (k === w) { best = Math.max(best, 3); return; }
          /* A prefix only counts when the two words are nearly the same
             length. Without that guard "math" matched "mathcanvas" and
             "art" matched "articles", and both sent the question to
             entirely the wrong entry. */
          if (near(k, w)) best = Math.max(best, 2);
        });
        entry._words.forEach(function (t) {
          if (t === w) best = Math.max(best, 1);
          else if (w.length > 3 && near(t, w)) best = Math.max(best, 0.6);
        });
        if (best > 0) matched++;
        hits += best;
      });
      if (!queryWords.length) return 0;
      /* Divided by the question's length, so a long question does not
         beat a short one just by having more words in it, and weighted
         by how much of the question was recognised at all. */
      return (hits / queryWords.length) * (matched / queryWords.length);
    }

    function el(tag, cls, text) {
      var n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text) n.textContent = text;
      return n;
    }

    function add(who, build) {
      var row = el('div', 'ask-msg ask-' + who);
      build(row);
      log.appendChild(row);
      row.scrollIntoView({ block: 'nearest' });
      return row;
    }

    function say(text) {
      return add('bot', function (row) { row.appendChild(el('p', null, text)); });
    }

    /* When it does not know, it does the one useful thing it can: carry
       the question down to the contact form and leave it there, ready to
       send. Nothing is sent by this page and nothing pretends to be. */
    function dontKnow(question) {
      add('bot', function (row) {
        row.appendChild(el('p', null,
          'I do not have an answer to that one in my notes, and I would rather ' +
          'say so than guess. I can pass it to Nivedh instead.'));
        var btn = el('button', 'ask-handoff', 'Put this question in the form below');
        btn.type = 'button';
        btn.addEventListener('click', function () { handOff(question, btn); });
        row.appendChild(btn);
      });
    }

    function handOff(question, btn) {
      var message = document.getElementById('cf-message');
      var contact = document.querySelector('.contact-form');
      if (!message || !contact) return;

      var existing = message.value.trim();
      message.value = (existing ? existing + '\n\n' : '') + question;
      contact.scrollIntoView({ behavior: prefersCalm() ? 'auto' : 'smooth', block: 'center' });
      /* Focus goes to the next thing they have to fill in, not to the
         field we just filled. */
      var name = document.getElementById('cf-name');
      (name && !name.value ? name : message).focus();

      btn.disabled = true;
      btn.textContent = 'Added to the form below';
      say('Put your name and email in with it and press Send, and it will ' +
          'open in your mail app addressed to Nivedh.');
    }

    function prefersCalm() {
      return matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    function answer(question) {
      if (!ready) { say('Still loading the notes. Try that again in a moment.'); return; }

      var q = words(question).map(stem);
      if (!q.length) { dontKnow(question); return; }

      var best = null, bestScore = 0, second = 0;
      entries.forEach(function (entry) {
        var s = score(q, entry);
        if (s > bestScore) { second = bestScore; bestScore = s; best = entry; }
        else if (s > second) { second = s; }
      });

      /* The threshold is deliberately not low. A wrong confident answer
         about a real person is worse than no answer. */
      if (!best || bestScore < 0.55) { dontKnow(question); return; }

      add('bot', function (row) {
        row.appendChild(el('p', null, best.text));
        var src = el('p', 'ask-src');
        src.appendChild(document.createTextNode('From '));
        var a = document.createElement('a');
        a.href = best.source.url;
        a.textContent = best.source.label;
        src.appendChild(a);
        src.appendChild(document.createTextNode(' on this site.'));
        row.appendChild(src);
      });
    }

    function ask(question) {
      question = String(question || '').trim();
      if (!question) return;
      add('you', function (row) { row.appendChild(el('p', null, question)); });
      input.value = '';
      /* A beat before the reply, so the two messages do not land as one
         block and the live region announces them separately. */
      setTimeout(function () { answer(question); }, prefersCalm() ? 0 : 260);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      ask(input.value);
    });

    chips.addEventListener('click', function (e) {
      var chip = e.target.closest('[data-ask-chip]');
      if (chip) ask(chip.textContent);
    });

    fetch(base + 'assets/knowledge.json', { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        entries = (data && data.entries) || [];
        if (!entries.length) throw new Error('empty');
        entries.forEach(function (entry) {
          entry._keys = (entry.keywords || []).map(function (k) { return stem(k.toLowerCase()); });
          entry._words = words(entry.text + ' ' + (entry.topic || '')).map(stem);
        });
        ready = true;
        say('Ask me something about Nivedh — his writing, his builds, his ' +
            'code or his marks. I answer from what this site says, and if I ' +
            'do not know I will pass the question on.');
      })
      .catch(function () {
        say('I could not load my notes just now. The contact form below still works.');
      });
  })();

  /* ---------------- Artwork lightbox ----------------
     A gallery you cannot look at closely is not much of a gallery. */
  /* Anything with a picture worth looking at closely: artwork, CAD models,
     schematics and photographs all behave the same way here. */
  var art = document.querySelectorAll(
    '.art-gallery .art-piece:has(img), figure.design:has(img), .achievement:has(.shot)');
  /* A placeholder tile is not worth opening. */
  art = [].filter.call(art, function (f) {
    var img = f.querySelector('img');
    return img && img.getAttribute('src') && !/placeholder/.test(img.getAttribute('src'));
  });
  if (art.length) {
    var box = null, at = 0;

    function buildBox() {
      box = document.createElement('div');
      box.className = 'lightbox';
      box.hidden = true;
      box.innerHTML =
        '<button type="button" class="lb-close" aria-label="Close">&times;</button>' +
        '<button type="button" class="lb-nav lb-prev" aria-label="Previous image">' + CHEV + '</button>' +
        '<button type="button" class="lb-nav lb-next" aria-label="Next image">' + CHEV + '</button>' +
        '<figure><img alt=""><figcaption><span class="lb-title"></span>' +
        '<span class="lb-count"></span></figcaption></figure>';
      document.body.appendChild(box);
      box.addEventListener('click', function (e) {
        if (e.target === box || e.target.closest('.lb-close')) closeBox();
        else if (e.target.closest('.lb-prev')) show(at - 1);
        else if (e.target.closest('.lb-next')) show(at + 1);
      });
    }

    function show(i) {
      at = (i + art.length) % art.length;
      var fig = art[at], img = fig.querySelector('img');
      var t = fig.querySelector('.art-title, .design-title, h3');
      var shot = box.querySelector('img');
      shot.src = img.currentSrc || img.src;
      shot.alt = img.alt || '';
      /* restart the enter animation on each change */
      shot.style.animation = 'none'; void shot.offsetWidth; shot.style.animation = '';
      box.querySelector('.lb-title').textContent = t ? t.textContent.trim() : '';
      box.querySelector('.lb-count').textContent = (at + 1) + ' of ' + art.length;
      box.querySelectorAll('.lb-nav').forEach(function (b) { b.hidden = art.length < 2; });
    }

    var lastFocus = null;
    function openBox(i) {
      if (!box) buildBox();
      lastFocus = document.activeElement;
      box.hidden = false;
      document.body.style.overflow = 'hidden';
      show(i);
      box.querySelector('.lb-close').focus();
    }
    function closeBox() {
      if (!box || box.hidden) return;
      box.hidden = true;
      document.body.style.overflow = '';
      if (lastFocus) lastFocus.focus();
    }

    art.forEach(function (fig, i) {
      fig.tabIndex = 0;
      fig.setAttribute('role', 'button');
      fig.setAttribute('aria-label', 'Open image ' + (i + 1) + ' of ' + art.length);
      fig.addEventListener('click', function (e) {
        if (e.target.closest('a, button')) return;   /* follow the link instead */
        openBox(i);
      });
      fig.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openBox(i); }
      });
    });

    document.addEventListener('keydown', function (e) {
      if (!box || box.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); closeBox(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1); }
    }, true);
  }

  /* ---------------- Back to top ----------------
     Appears only once there is a page worth climbing back up. */
  var top = document.createElement('button');
  top.type = 'button';
  top.className = 'to-top';
  top.setAttribute('aria-label', 'Back to top');
  top.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  document.body.appendChild(top);
  top.addEventListener('click', function () {
    var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  });
  var topTick = false;
  addEventListener('scroll', function () {
    if (topTick) return;
    topTick = true;
    requestAnimationFrame(function () {
      top.classList.toggle('show', window.scrollY > window.innerHeight);
      topTick = false;
    });
  }, { passive: true });

  /* ---------------- Drawn lines, and arrival ----------------
     The two hero paths are measured rather than guessed, so the dash
     length matches whatever width the SVG ends up at. */
  var dual = document.querySelector('.duality');
  if (dual) {
    var setLen = function () {
      dual.querySelectorAll('path').forEach(function (path) {
        path.style.setProperty('--len', Math.ceil(path.getTotalLength()));
      });
    };
    setLen();
    addEventListener('resize', setLen);

    /* The signal runs once the two lines have finished drawing, and again
       whenever the reader points at the band. Restarting means taking the
       class off and letting the browser notice before putting it back. */
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var fire = function () {
        dual.classList.remove('pulse');
        void dual.offsetWidth;
        dual.classList.add('pulse');
      };
      setTimeout(fire, 1700);
      dual.addEventListener('pointerenter', fire);
    }
  }

  /* Cards and listings arrive as they come into view. The observer only
     adds a class; the animation itself runs on a fixed duration, so a
     slow scroll does not drag it out. Each item fires once. */
  var toReveal = document.querySelectorAll(
    'main.wrap > .cards > .card, main.wrap > .section .card, ' +
    '.featured-list > .piece, .art-gallery > .art-piece, ' +
    '.sw-grid > .sw-project, .achievements > .achievement, .qa-list > .qa, ' +
    '.ach-grid > .ach-item');
  if (toReveal.length && 'IntersectionObserver' in window) {
    toReveal.forEach(function (el, i) {
      el.classList.add('reveal');
      el.style.setProperty('--i', i % 4);
    });
    /* A figure that counts up to itself as its card arrives. The number
       in the markup is the real one and is what is left on screen; this
       only animates the way it gets there, and not at all for somebody
       who asked for less motion. */
    var calmCount = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function countUp(root) {
      if (calmCount) return;
      root.querySelectorAll('[data-count]').forEach(function (el) {
        var target = parseInt(el.getAttribute('data-count'), 10);
        if (!isFinite(target)) return;
        var started = null, span = 760;
        el.textContent = '0';
        (function step(now) {
          if (started === null) started = now;
          var t = Math.min(1, (now - started) / span);
          /* Decelerating, so the last few numbers are readable. The
             thousands separator comes back at every step, so 3815 ends
             as "3,815" rather than losing the comma it started with. */
          el.textContent = Math.round(target * (1 - Math.pow(1 - t, 3))).toLocaleString();
          if (t < 1) requestAnimationFrame(step);
          else el.textContent = target.toLocaleString();
        })(performance.now());
      });
    }

    var watcher = new IntersectionObserver(function (rows) {
      rows.forEach(function (row) {
        if (!row.isIntersecting) return;
        row.target.classList.add('seen');
        countUp(row.target);
        watcher.unobserve(row.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
    toReveal.forEach(function (el) { watcher.observe(el); });
  }

  /* ---------------- Terminal ----------------
     The site described as a filesystem, so it can be walked with cd and
     ls. Every node maps to a real page; nothing here is invented. */
  var TREE = {
    name: '~', type: 'dir', kids: [
      { name: 'home',        type: 'page', url: 'index.html',  desc: 'The front page.' },
      { name: 'literary',    type: 'dir',  url: 'literary.html',
        desc: 'Everything written: articles, poems, essays, short stories and books.',
        kids: [
          { name: 'articles.txt',      type: 'page', url: 'articles.html',      desc: 'Pieces thought all the way through.' },
          { name: 'essays.txt',        type: 'page', url: 'essays.html',        desc: 'Longer arguments, researched and cited.' },
          { name: 'research.txt',      type: 'page', url: 'research.html',      desc: 'Papers and the questions behind them.' },
          { name: 'poems.txt',         type: 'page', url: 'poems.html',         desc: 'Verse, written for sound as much as meaning.' },
          { name: 'short-stories.txt', type: 'page', url: 'short-stories.html', desc: 'Stories with somebody living in them.' },
          { name: 'books.txt',         type: 'page', url: 'books.html',         desc: 'Books worth handing to someone else.' },
          { name: 'highlights.txt',    type: 'page', url: 'literary.html#highlights',
            desc: 'Where the writing has been published, and the Greader\u2019s Club session on blogging.' }
        ] },
      { name: 'engineering', type: 'dir',  url: 'engineering.html',
        desc: 'Things built: Arduino, electronics and CAD.',
        kids: [
          { name: 'builds', type: 'dir', url: 'engineering.html',
            desc: 'Arduino builds, with the video from each bench.',
            kids: [
              { name: 'radar.txt',          type: 'page', url: 'engineering.html#radar',
                desc: 'Arduino Radar: an ultrasonic sensor on a servo, detecting objects at different angles.' },
              { name: 'radar-tutorial.txt', type: 'page', url: 'engineering.html#radar-tutorial',
                desc: 'A step-by-step demonstration of building the radar: components, wiring and setup.' },
              { name: 'crane-tutorial.txt', type: 'page', url: 'engineering.html#crane-tutorial',
                desc: 'Building an Arduino-controlled mini crane, assembly and connections.' },
              { name: 'tiranga.txt',        type: 'page', url: 'engineering.html#tiranga',
                desc: 'An RGB LED showing the flag\u2019s saffron, white and green.' }
            ] },
          { name: 'designs.txt',    type: 'page', url: 'designs.html',     desc: 'CAD models drawn before anything is built.' },
          { name: 'electrical.txt', type: 'page', url: 'electrical.html',  desc: 'Schematics, PCB layouts and circuit diagrams.' }
        ] },
      { name: 'art',      type: 'page', url: 'art.html',      desc: 'Drawings and paintings.' },
      { name: 'software', type: 'page', url: 'software.html', desc: 'Web pages, Python tools and small games, with code and demos.' },
      /* Each file opens the card it names, so `open checkpoint.txt`
         lands on that card rather than the top of the page. */
      { name: 'achievements', type: 'dir', url: 'achievements.html',
        desc: 'Marks, a rank, a certificate and a belt.',
        kids: [
          { name: 'checkpoint.txt', type: 'page', url: 'achievements.html#checkpoint',
            desc: 'Cambridge Lower Secondary Checkpoint, out of 50 each: 50 in Maths, 50 in Science, 41 in English.' },
          { name: 'finance-olympiad.txt', type: 'page', url: 'achievements.html#finance',
            desc: 'National Finance Olympiad: All-India Rank 112.' },
          { name: 'homi-bhabha.txt', type: 'page', url: 'achievements.html#bhabha',
            desc: 'Homi Bhabha merit certificate, 2023.' },
          { name: 'taekwondo.txt', type: 'page', url: 'achievements.html#belt',
            desc: 'Green belt in Taekwondo.' }
        ] },
      { name: 'blog',     type: 'page', url: 'about.html',    desc: 'What went wrong on the builds, what came of it, and how to get in touch.' }
    ]
  };

  var tEl, tBody, tInput, tWhere, cwd = [], hist = [], histAt = -1;

  function node(path) {
    var n = TREE;
    for (var i = 0; i < path.length; i++) {
      if (!n.kids) return null;
      n = n.kids.filter(function (k) { return k.name === path[i]; })[0];
      if (!n) return null;
    }
    return n;
  }
  function prompt() { return cwd.length ? '~/' + cwd.join('/') : '~'; }

  function say(text, cls) {
    var line = document.createElement('p');
    if (cls) line.className = cls;
    line.textContent = text;
    tBody.appendChild(line);
    tBody.scrollTop = tBody.scrollHeight;
    return line;
  }
  function sayHTML(html) {
    var line = document.createElement('p');
    line.innerHTML = html;
    tBody.appendChild(line);
    tBody.scrollTop = tBody.scrollHeight;
  }

  function here() { return node(cwd) || TREE; }
  function kidsHere() { return here().kids || []; }

  function go(url) {
    say('opening ' + url + ' ...', 'ok');
    setTimeout(function () { location.href = base + url; }, 220);
  }

  var HELP = [
    ['help',        'show this message'],
    ['ls',          'list what is here'],
    ['cd <name>',   'go into a section (.. to go up, ~ for the top)'],
    ['cat <name>',  'read what a section holds'],
    ['open <name>', 'open that page'],
    ['pwd',         'print the current path'],
    ['tree',        'show the whole site at once'],
    ['whoami',      'who this is'],
    ['clear',       'clear the screen'],
    ['exit',        'close the terminal (Esc)']
  ];

  /* The help used to be padded with spaces to a fixed column, which was
     doubling the gap it meant to leave and left the descriptions in a
     ragged stack. A two-column grid lines them up by measurement
     instead, and folds to one column when the terminal is narrow. */
  function sayHelp() {
    var dl = document.createElement('dl');
    dl.className = 'term-help';
    HELP.forEach(function (h) {
      var dt = document.createElement('dt');
      dt.textContent = h[0];
      var dd = document.createElement('dd');
      dd.textContent = h[1];
      dl.appendChild(dt);
      dl.appendChild(dd);
    });
    tBody.appendChild(dl);
    tBody.scrollTop = tBody.scrollHeight;
  }

  function exec(raw) {
    var bits = raw.trim().split(/\s+/);
    var cmd = (bits.shift() || '').toLowerCase();
    var arg = bits.join(' ');
    if (!cmd) return;

    if (cmd === 'help') {
      say('Available commands:', 'head');
      sayHelp();
      say('Tab completes a name. Up and down walk your history.', 'dim');

    } else if (cmd === 'ls') {
      var ks = kidsHere();
      if (!ks.length) return say('nothing here', 'dim');
      ks.forEach(function (k) {
        sayHTML(k.type === 'dir'
          ? '<span class="dir">' + k.name + '/</span>'
          : '<span class="file">' + k.name + '</span>');
      });

    } else if (cmd === 'cd') {
      if (!arg || arg === '~' || arg === '/') { cwd = []; return paint(); }
      if (arg === '..') { cwd.pop(); return paint(); }
      var k = kidsHere().filter(function (x) { return x.name === arg || x.name === arg.replace(/\/$/, ''); })[0];
      if (!k) return say('cd: ' + arg + ': no such section', 'err');
      if (k.type === 'dir') { cwd = cwd.concat(k.name); paint(); }
      else go(k.url);

    } else if (cmd === 'cat') {
      var f = kidsHere().filter(function (x) { return x.name === arg; })[0];
      if (!f) return say('cat: ' + arg + ': no such file', 'err');
      say(f.name.replace(/\.txt$/, ''), 'head');
      say(f.desc, 'dim');
      say('open ' + f.name + '  to go there', 'dim');

    } else if (cmd === 'open') {
      var o = kidsHere().filter(function (x) { return x.name === arg; })[0];
      if (!o) return say('open: ' + arg + ': not here. try ls', 'err');
      go(o.url);

    } else if (cmd === 'pwd') {
      say(prompt());

    } else if (cmd === 'tree') {
      (function walk(n, pad) {
        (n.kids || []).forEach(function (k, i, all) {
          var edge = (i === all.length - 1 ? '└─ ' : '├─ ');
          sayHTML('<span class="dim">' + pad + edge + '</span>' +
            (k.type === 'dir' ? '<span class="dir">' + k.name + '/</span>'
                              : '<span class="file">' + k.name + '</span>'));
          if (k.kids) walk(k, pad + (i === all.length - 1 ? '   ' : '│  '));
        });
      })(TREE, '');

    } else if (cmd === 'whoami') {
      say('Nivedh Govil', 'head');
      say('Words on one side, circuits on the other.', 'dim');

    } else if (cmd === 'clear') {
      tBody.innerHTML = '';

    } else if (cmd === 'exit' || cmd === 'q') {
      closeTerm();

    } else {
      say('command not found: ' + cmd + '   (try help)', 'err');
    }
  }

  function paint() { tWhere.textContent = prompt(); }

  function complete() {
    var val = tInput.value;
    var bits = val.split(/\s+/);
    var part = bits[bits.length - 1] || '';
    var hits = kidsHere().filter(function (k) { return k.name.indexOf(part) === 0; });
    if (hits.length === 1) {
      bits[bits.length - 1] = hits[0].name;
      tInput.value = bits.join(' ');
    } else if (hits.length > 1) {
      say(prompt() + ' $ ' + val, 'cmd');
      hits.forEach(function (k) { say('  ' + k.name + (k.type === 'dir' ? '/' : ''), 'dim'); });
    }
  }

  function buildTerm() {
    tEl = document.createElement('div');
    tEl.className = 'term';
    tEl.hidden = true;
    tEl.innerHTML =
      '<div class="term-box" role="dialog" aria-modal="true" aria-label="Site terminal">' +
        '<div class="term-bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span>' +
          '<span class="where">~</span>' +
          '<button type="button" class="term-close" aria-label="Close terminal">esc</button></div>' +
        '<div class="term-body" aria-live="polite"></div>' +
        '<form class="term-line"><span class="ps1"><b class="where">~</b> $</span>' +
          '<input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" ' +
            'aria-label="Type a command"></form>' +
      '</div>';
    document.body.appendChild(tEl);
    tBody = tEl.querySelector('.term-body');
    tInput = tEl.querySelector('input');
    tWhere = tEl.querySelector('.term-line .where');

    say('Nivedh Govil', 'head');
    say('Words on one side, circuits on the other.', 'dim');
    say('');
    say('This site, as a filesystem. Type help, or ls to look around.', 'dim');

    tEl.addEventListener('click', function (e) {
      if (e.target === tEl || e.target.closest('.term-close')) return closeTerm();
      tInput.focus();
    });
    tEl.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var val = tInput.value;
      say(prompt() + ' $ ' + val, 'cmd');
      if (val.trim()) { hist.push(val); histAt = hist.length; }
      tInput.value = '';
      exec(val);
    });
    tInput.addEventListener('keydown', function (e) {
      /* Handled here because this listener stops the event going further,
         so the document-level Escape would otherwise never see it. */
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return closeTerm(); }
      if (e.key === 'Tab') { e.preventDefault(); complete(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (histAt > 0) tInput.value = hist[--histAt]; }
      else if (e.key === 'ArrowDown') { e.preventDefault();
        if (histAt < hist.length - 1) tInput.value = hist[++histAt];
        else { histAt = hist.length; tInput.value = ''; } }
      e.stopPropagation();
    });
  }

  function openTerm() {
    if (!tEl) buildTerm();
    tEl.hidden = false;
    document.body.style.overflow = 'hidden';
    paint();
    tInput.focus();
  }
  function closeTerm() {
    if (!tEl || tEl.hidden) return;
    tEl.hidden = true;
    document.body.style.overflow = '';
  }

  /* A button beside search and the theme toggle, and a key from anywhere. */
  document.querySelectorAll('.header-tools').forEach(function (tools) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'icon-btn term-open';
    btn.setAttribute('aria-label', 'Open the terminal');
    btn.title = 'Terminal  (press ` )';
    btn.textContent = '>_';
    tools.insertBefore(btn, tools.firstChild);
    btn.addEventListener('click', openTerm);
  });

  document.addEventListener('keydown', function (e) {
    if (tEl && !tEl.hidden && e.key === 'Escape') { e.preventDefault(); return closeTerm(); }
    if (e.key !== '`' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    e.preventDefault();
    openTerm();
  });

  /* ---------------- Pointer light on the section cards ----------------
     The cover art carries a soft highlight that follows the cursor. It is
     two custom properties and a CSS gradient; the work per frame is a
     style write, and it is skipped entirely on touch, where :hover sticks
     after a tap, and when the reader has asked for less motion. */
  (function () {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var cards = document.querySelectorAll('.card, .ach-item');
    if (!cards.length) return;

    cards.forEach(function (card) {
      var queued = false, mx = 50, my = 50;

      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        mx = ((e.clientX - r.left) / r.width) * 100;
        my = ((e.clientY - r.top) / r.height) * 100;
        if (queued) return;
        queued = true;
        requestAnimationFrame(function () {
          queued = false;
          card.style.setProperty('--mx', mx.toFixed(1) + '%');
          card.style.setProperty('--my', my.toFixed(1) + '%');
        });
      });

      card.addEventListener('pointerleave', function () {
        card.style.removeProperty('--mx');
        card.style.removeProperty('--my');
      });
    });
  })();

  /* ---------------- Carrying the cover between pages ----------------
     A section page names its masthead art "cover" in the stylesheet, so
     the browser morphs it across a navigation. The home page cannot do
     that in CSS, because a view-transition name may appear only once per
     document and there are several cards. So the name is handed to
     whichever card is being opened, a moment before the page leaves, and
     taken back if the reader comes back to this page from history. */
  (function () {
    if (!document.startViewTransition) return;

    document.addEventListener('click', function (e) {
      var card = e.target.closest ? e.target.closest('.card') : null;
      if (!card) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;

      var img = card.querySelector('.card-media');
      if (img) img.style.viewTransitionName = 'cover';
    });

    // Restored from the back/forward cache with the name still applied.
    window.addEventListener('pageshow', function () {
      document.querySelectorAll('.card-media').forEach(function (img) {
        img.style.removeProperty('view-transition-name');
      });
    });
  })();

  /* ---------------- The nav indicator ----------------
     A pill that rests behind the current section and follows the pointer
     across the other links. Built only where there is a real pointer: on
     a touch screen there is nothing to follow, and the plain .active
     background in the stylesheet already says where you are. */
  (function () {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    var nav = document.querySelector('nav.main-nav');
    var list = nav && nav.querySelector('ul');
    if (!list) return;

    var links = [].slice.call(list.querySelectorAll('a'));
    var here = list.querySelector('a.active');
    if (links.length < 2) return;

    var glide = document.createElement('span');
    glide.className = 'nav-glide';
    list.appendChild(glide);
    nav.classList.add('has-glide');

    function moveTo(a, animate) {
      if (!a) { glide.classList.remove('on'); return; }
      if (!animate) {
        var keep = glide.style.transition;
        glide.style.transition = 'none';
        place(a);
        glide.offsetHeight;          // settle before transitions resume
        glide.style.transition = keep;
        return;
      }
      place(a);
    }

    function place(a) {
      glide.style.width = a.offsetWidth + 'px';
      glide.style.height = a.offsetHeight + 'px';
      glide.style.transform = 'translate(' + a.offsetLeft + 'px,' + a.offsetTop + 'px)';
      glide.classList.add('on');
    }

    // Rest on the current section, without animating in from the corner.
    moveTo(here, false);

    links.forEach(function (a) {
      a.addEventListener('pointerenter', function () { moveTo(a, true); });
      a.addEventListener('focus', function () { moveTo(a, true); });
    });

    nav.addEventListener('pointerleave', function () { moveTo(here, true); });
    nav.addEventListener('focusout', function (e) {
      if (!nav.contains(e.relatedTarget)) moveTo(here, true);
    });

    // The nav wraps to a second line on narrow screens, so the resting
    // place moves with the layout.
    var t;
    addEventListener('resize', function () {
      clearTimeout(t);
      t = setTimeout(function () { moveTo(here, false); }, 120);
    });

    // Web fonts land after first paint and change every link's width.
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { moveTo(here, false); });
    }
  })();

  /* ---------------- Analytics ---------------- */
  if (ANALYTICS) {
    var a = document.createElement('script');
    a.async = true;
    a.src = 'https://gc.zgo.at/count.js';
    a.setAttribute('data-goatcounter', ANALYTICS);
    document.head.appendChild(a);
  }
})();
