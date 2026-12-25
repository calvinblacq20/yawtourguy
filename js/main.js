/* Yaw Tour Guy: motion and behaviour. Plain JavaScript, no libraries. */
(function () {
  'use strict';
  if (window.YTG) { return; } /* every page also carries a copy of this file, for viewers that do not load separate scripts */

  /* The number every form and booking button writes to (country code first, no plus sign). */
  var WHATSAPP = '233500846001';

  var doc = document, root = doc.documentElement, win = window;
  var calm = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  win.YTG = true; /* tells the safety timer in <head> that this file has loaded */

  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, t) { return a + (b - a) * t; }

  /* ------------------------------------------------------------- springs
     A spring with mass 1 that starts at rest. at(t) runs from 0 to 1. */
  function spring(k, c, rest) {
    var w = Math.sqrt(k), z = c / (2 * w), l = Math.log(rest || 500), at, end;
    if (z > 1.001) {
      var s = Math.sqrt(z * z - 1), a = -w * (z - s), b = -w * (z + s);
      at = function (t) { return 1 - (b * Math.exp(a * t) - a * Math.exp(b * t)) / (b - a); };
      end = l / -a;
    } else if (z > .999) {
      at = function (t) { return 1 - (1 + w * t) * Math.exp(-w * t); };
      end = (l + 3) / w;
    } else {
      var d = w * Math.sqrt(1 - z * z);
      at = function (t) { return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t)); };
      end = l / (z * w);
    }
    return { at: at, end: end };
  }

  function frames(sp, make) {
    var n = Math.max(16, Math.ceil(sp.end * 45)), out = [], i;
    for (i = 0; i < n; i++) { out.push(make(sp.at(sp.end * i / n))); }
    out.push(make(1));
    return out;
  }

  /* hand the same curves to the stylesheet for hover states */
  if (win.CSS && CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 1)')) {
    var curve = function (name, sp) {
      var p = [], i;
      for (i = 0; i <= 28; i++) { p.push(i === 28 ? 1 : +sp.at(sp.end * i / 28).toFixed(4)); }
      root.style.setProperty(name, 'linear(' + p.join(',') + ')');
      root.style.setProperty(name + '-t', sp.end.toFixed(2) + 's');
    };
    var w4 = 2 * Math.PI / .4;
    curve('--spring', spring(w4 * w4, 1.6 * w4));
    curve('--glide', spring(200, 40));
  }

  /* ------------------------------------------- one shared animation loop */
  var jobs = [], ticking = 0, last = 0;
  function loop(now) {
    var dt = clamp((now - last) / 1000, .001, .05), busy = false, i;
    last = now;
    for (i = 0; i < jobs.length; i++) { if (jobs[i](dt)) { busy = true; } }
    ticking = busy ? win.requestAnimationFrame(loop) : 0;
  }
  function wake() {
    if (!ticking) { last = win.performance.now(); ticking = win.requestAnimationFrame(loop); }
  }
  win.addEventListener('scroll', wake, { passive: true });
  win.addEventListener('resize', wake);
  win.addEventListener('load', wake);

  /* -------------------------------------------------------------- header */
  var head = $('[data-head]');
  if (head) {
    jobs.push(function () { head.classList.toggle('is-solid', win.scrollY > 80); return false; });
    if (!calm && win.innerWidth >= 810 && head.animate) {
      var hs = spring(200, 50);
      head.animate(frames(hs, function (v) {
        return { opacity: v, transform: 'translate3d(0,' + (-50 * (1 - v)) + 'px,0)' };
      }), { duration: hs.end * 1000, fill: 'backwards' });
    }
  }

  /* ---------------------------------------------------------------- menu */
  var menu = $('#menu'), opener = $('[data-open]');
  if (menu && opener) {
    var panel = $('.menu__panel', menu), closer = $('.menu__x', menu);
    var setMenu = function (on) {
      menu.classList.toggle('is-open', on);
      opener.setAttribute('aria-expanded', String(on));
      $$('main, footer').forEach(function (e) { e.inert = on; });
      if (on) { closer.focus({ preventScroll: true }); } else { opener.focus({ preventScroll: true }); }
    };
    opener.addEventListener('click', function () { setMenu(true); });
    closer.addEventListener('click', function () { setMenu(false); });
    $('.menu__shade', menu).addEventListener('click', function () { setMenu(false); });
    $$('.menu__nav a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    doc.addEventListener('keydown', function (e) {
      if (!menu.classList.contains('is-open')) { return; }
      if (e.key === 'Escape') { setMenu(false); }
      if (e.key === 'Tab') { trap(e, menu); }
    });
    ['wheel', 'touchmove'].forEach(function (t) {
      menu.addEventListener(t, function (e) {
        if (panel.scrollHeight <= panel.clientHeight + 1) { e.preventDefault(); }
      }, { passive: false });
    });
  }
  function trap(e, box) {
    var f = $$('a[href], button', box).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) { return; }
    var a = f[0], z = f[f.length - 1];
    if (e.shiftKey && doc.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && doc.activeElement === z) { e.preventDefault(); a.focus(); }
  }

  /* ------------------------------------------------------ hero slideshow */
  $$('[data-slides]').forEach(function (track) {
    var n = track.children.length, i = 0, sp = spring(200, 40, 5000);
    if (n < 2 || calm || !track.animate) { return; }
    var copy = track.children[0].cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    track.appendChild(copy);
    win.setInterval(function () {
      if (doc.hidden) { return; }
      var a = -100 * i;
      var run = track.animate(frames(sp, function (v) {
        return { transform: 'translate3d(' + (a - 100 * v) + '%,0,0)' };
      }), { duration: sp.end * 1000, fill: 'forwards' });
      run.onfinish = function () {
        i = (i + 1) % n;
        track.style.transform = 'translate3d(' + (-100 * i) + '%,0,0)';
        run.cancel();
      };
    }, 3000);
  });

  /* ------------------------------------------------------------- reveals
     data-in="y100 180 40 .2" = axis and distance, stiffness, damping, delay */
  var waiting = $$('[data-in]');
  function reveal(el) {
    if (el.classList.contains('is-in')) { return; }
    el.classList.add('is-in');
    if (calm || win.innerWidth < 810 || !el.animate) { return; } /* no entrance motion on phones */
    var v = el.getAttribute('data-in').split(' ');
    var axis = v[0].charAt(0), far = parseFloat(v[0].slice(1)) || 0;
    var sp = spring(+v[1] || 180, +v[2] || 40);
    el.animate(frames(sp, function (t) {
      var d = far * (1 - t), k = { opacity: clamp(t, 0, 1) };
      if (far) { k.transform = axis === 'x' ? 'translate3d(' + d + 'px,0,0)' : 'translate3d(0,' + d + 'px,0)'; }
      return k;
    }), { duration: sp.end * 1000, delay: (+v[3] || 0) * 1000, fill: 'backwards' });
  }
  if (win.IntersectionObserver) {
    var sets = {};
    waiting.forEach(function (el) {
      var v = el.getAttribute('data-in'), m = v.charAt(0) === 'y' ? Math.max(0, parseFloat(v.slice(1)) || 0) : 0;
      if (!sets[m]) {
        sets[m] = new IntersectionObserver(function (list, io) {
          list.forEach(function (x) { if (x.isIntersecting) { io.unobserve(x.target); reveal(x.target); } });
        }, { rootMargin: '0px 0px -' + m + 'px 0px' });
      }
      sets[m].observe(el);
    });
    /* nothing may stay hidden once the very end of the page is reached */
    jobs.push(function () {
      if (win.scrollY + win.innerHeight > root.scrollHeight - 6) {
        waiting.forEach(function (el) { if (el.getBoundingClientRect().top < win.innerHeight) { reveal(el); } });
      }
      return false;
    });
  } else { waiting.forEach(reveal); }

  /* ------------------------------------------------------------ parallax
     data-px="frame .17"      photo drifts inside its frame
     data-px="mid 70 0 .17"   block drifts while its section crosses the middle of the screen */
  if (!calm) {
    $$('[data-px]').forEach(function (el) {
      var v = el.getAttribute('data-px').split(' '), frame = v[0] === 'frame';
      var sec = el.closest('[data-px-box]') || el.parentElement, lag = parseFloat(v[frame ? 1 : 3]) || 0, cur = null;
      jobs.push(function (dt) {
        if (win.innerWidth < 810) { if (cur !== null) { el.style.transform = ''; cur = null; } return false; }
        var r = sec.getBoundingClientRect(), p, to;
        if (r.bottom < -300 || r.top > win.innerHeight + 300) { cur = null; }
        if (frame) {
          p = clamp(-r.top / r.height, 0, 1);
          to = el.parentElement.clientHeight * .146 * (1 - 2 * p);
        } else {
          p = clamp((win.innerHeight / 2 - r.top) / r.height, 0, 1);
          to = mix(+v[1], +v[2], p) * (win.innerWidth < 1200 ? .4 : 1);
        }
        cur = cur === null || !lag ? to : cur + (to - cur) * (1 - Math.exp(-dt / (lag * .6)));
        if (Math.abs(to - cur) < .05) { cur = to; }
        el.style.transform = 'translate3d(0,' + cur.toFixed(2) + 'px,0)';
        return cur !== to;
      });
    });
  }

  /* ------------------------------------------------- the film that grows */
  $$('[data-reel]').forEach(function (reel) {
    var stage = $('.reel__stage', reel), cell = $('.reel__cell', reel), film = $('.reel__film', reel);
    var video = $('video', film), still = video.poster, cur = null, loaded = false;

    function source() {
      if (win.innerWidth < 810) { return video.getAttribute('data-phone'); }
      return win.innerWidth * (win.devicePixelRatio || 1) > 2000 ? video.getAttribute('data-uhd') : video.getAttribute('data-hd');
    }
    function play() { var q = video.play(); if (q && q.catch) { q.catch(function () { /* poster stays */ }); } }
    if (win.IntersectionObserver) {
      new IntersectionObserver(function (l) {
        var on = l[l.length - 1].isIntersecting;
        if (on && !loaded) {
          loaded = true;
          video.poster = win.innerWidth < 810 ? video.getAttribute('data-poster-phone') : video.getAttribute('data-poster');
          video.src = source();
          video.addEventListener('error', function () {
            var hd = video.getAttribute('data-hd');
            if (video.src.indexOf(hd) < 0) { video.src = hd; if (!calm) { play(); } } else { video.poster = still; }
          });
        }
        if (on && !calm) { play(); } else { video.pause(); }
      }, { rootMargin: '500px 0px' }).observe(reel);
    }

    function draw(e) {
      var s = stage.getBoundingClientRect(), c = cell.getBoundingClientRect();
      film.style.width = mix(c.width, s.width, e) + 'px';
      film.style.height = mix(c.height, s.height, e) + 'px';
      film.style.transform = 'translate3d(' + mix(c.left - s.left, 0, e) + 'px,' + mix(c.top - s.top, 0, e) + 'px,0)';
      stage.style.setProperty('--on', clamp((e - .74) / .26, 0, 1).toFixed(3));
    }
    jobs.push(function (dt) {
      var r = reel.getBoundingClientRect(), vh = win.innerHeight;
      if (calm) { draw(0); return false; }
      if (r.top > vh * 1.5 || r.bottom < -vh * .5) { cur = null; if (r.top > 0) { draw(0); } return false; }
      var early = vh * .12, to = clamp((early - r.top) / ((r.height - vh) * .74 + early), 0, 1);
      cur = cur === null ? to : cur + (to - cur) * (1 - Math.exp(-dt / .09));
      if (Math.abs(to - cur) < .0006) { cur = to; }
      draw(cur < .5 ? 2 * cur * cur : 1 - Math.pow(-2 * cur + 2, 2) / 2);
      return cur !== to;
    });
  });

  /* ------------------------------------------------------------ counters */
  $$('[data-odo]').forEach(function (box) {
    var text = box.getAttribute('data-odo'), sup = $('sup', box), cols = [], one = $('.odo__n', box);
    if (calm || !win.IntersectionObserver || !box.animate) { return; }
    one.textContent = '';
    one.style.display = 'contents';
    text.split('').forEach(function (ch) {
      var d = +ch, run = [], i, wrap = doc.createElement('span'), col = doc.createElement('span');
      if (d) { for (i = 0; i <= d; i++) { run.push(i); } } else { run = [0, 1, 0]; }
      wrap.className = 'odo__d'; col.className = 'odo__c';
      run.forEach(function (x) { var s = doc.createElement('span'); s.textContent = x; col.appendChild(s); });
      wrap.appendChild(col); one.appendChild(wrap);
      cols.push({ el: col, n: run.length - 1 });
    });
    if (sup) { sup.setAttribute('aria-hidden', 'true'); }
    one.setAttribute('aria-hidden', 'true');
    new IntersectionObserver(function (l, io) {
      if (!l[l.length - 1].isIntersecting) { return; }
      io.disconnect();
      cols.forEach(function (c) {
        c.el.animate([{ transform: 'none' }, { transform: 'translateY(calc((var(--h2l) + 30px) * -' + c.n + '))' }],
          { duration: 1000, easing: 'cubic-bezier(.44,0,.56,1)', fill: 'forwards' });
      });
    }, { threshold: .5 }).observe(box);
  });

  /* ------------------------------------------------------- place marquee */
  $$('[data-rail]').forEach(function (track) {
    var copy = track.children[0].cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    if (!calm) { track.appendChild(copy); }
  });

  /* ----------------------------------------------- most watched carousel */
  $$('[data-watch]').forEach(function (sec) {
    var stage = $('.watch__stage', sec), cards = $$('.clip', stage), n = cards.length;
    var pos = 0, goal = 0, vel = 0, held = null, moved = 0, step = 1, seen = false, rest = false;

    function measure() { step = cards[0].offsetWidth * .92 + Math.min(34, win.innerWidth * .02); }
    function draw() {
      cards.forEach(function (c, i) {
        var o = ((i - pos) % n + n) % n;
        if (o > n / 2) { o -= n; }
        var a = Math.abs(o), near = Math.min(a, 1);
        c.style.transform = 'translate3d(' + (o * step).toFixed(1) + 'px,' + (near * 6).toFixed(1) + 'px,0) scale(' + (1 - .15 * near).toFixed(4) + ')';
        c.style.opacity = a > n / 2 - .5 ? 0 : (1 - .45 * near).toFixed(3);
        c.style.zIndex = String(10 - Math.round(a * 2));
        c.style.visibility = a > n / 2 - .4 ? 'hidden' : 'visible';
        var mid = a < .5;
        c.tabIndex = mid ? 0 : -1;
        if (mid) { c.removeAttribute('aria-hidden'); } else { c.setAttribute('aria-hidden', 'true'); }
      });
    }
    function go(t) { goal = t; if (calm) { pos = goal; draw(); } else { wake(); } }
    measure(); draw();
    win.addEventListener('resize', function () { measure(); draw(); });

    jobs.push(function (dt) {
      if (held || (pos === goal && !vel)) { return false; }
      var s = Math.max(1, Math.ceil(dt / .008)), h = dt / s, i;
      for (i = 0; i < s; i++) { vel += (200 * (goal - pos) - 30 * vel) * h; pos += vel * h; }
      if (Math.abs(goal - pos) < .0008 && Math.abs(vel) < .004) { pos = goal; vel = 0; }
      draw();
      return pos !== goal || vel !== 0;
    });

    stage.addEventListener('pointerdown', function (e) {
      if (e.button) { return; }
      held = { x: e.clientX, pos: pos, lx: e.clientX, lt: e.timeStamp, v: 0 }; moved = 0;
    });
    win.addEventListener('pointermove', function (e) {
      if (!held) { return; }
      var dx = e.clientX - held.x, t = Math.max(1, e.timeStamp - held.lt);
      moved = Math.max(moved, Math.abs(dx));
      if (moved > 5) { stage.classList.add('is-held'); }
      held.v = mix(held.v, (e.clientX - held.lx) / t, .5);
      held.lx = e.clientX; held.lt = e.timeStamp;
      pos = held.pos - dx / step; draw();
    });
    function drop() {
      if (!held) { return; }
      var v = held.v; held = null; stage.classList.remove('is-held');
      vel = -v * 1000 / step;
      go(Math.round(pos - v * 180 / step));
    }
    win.addEventListener('pointerup', drop);
    win.addEventListener('pointercancel', drop);
    stage.addEventListener('dragstart', function (e) { e.preventDefault(); });
    cards.forEach(function (c, i) {
      c.addEventListener('click', function (e) {
        var o = ((i - Math.round(pos)) % n + n) % n;
        if (o > n / 2) { o -= n; }
        if (moved > 5) { e.preventDefault(); } else if (o !== 0) { e.preventDefault(); go(Math.round(pos) + o); }
      });
    });
    $('[data-prev]', sec).addEventListener('click', function () { go(Math.round(goal) - 1); });
    $('[data-next]', sec).addEventListener('click', function () { go(Math.round(goal) + 1); });
    sec.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { go(Math.round(goal) - 1); }
      if (e.key === 'ArrowRight') { go(Math.round(goal) + 1); }
    });

    ['pointerenter', 'focusin'].forEach(function (t) { sec.addEventListener(t, function () { rest = true; }); });
    ['pointerleave', 'focusout'].forEach(function (t) { sec.addEventListener(t, function () { rest = false; }); });
    if (win.IntersectionObserver) {
      new IntersectionObserver(function (l) { seen = l[l.length - 1].isIntersecting; }, { threshold: .4 }).observe(stage);
    }
    if (!calm) { win.setInterval(function () { if (seen && !rest && !held && !doc.hidden) { go(Math.round(goal) + 1); } }, 4000); }
  });

  /* ------------------------------------------------- ring follows scroll */
  $$('[data-ring]').forEach(function (el) {
    var sec = el.parentElement, cur = null;
    if (calm) { return; }
    jobs.push(function (dt) {
      var r = sec.getBoundingClientRect(), vh = win.innerHeight;
      if (r.top > vh || r.bottom < 0) { cur = null; return false; }
      var to = (vh - r.top) / (vh + r.height) * -70;
      cur = cur === null ? to : cur + (to - cur) * (1 - Math.exp(-dt / .14));
      if (Math.abs(to - cur) < .01) { cur = to; }
      el.style.transform = 'rotate(' + cur.toFixed(3) + 'deg)';
      return cur !== to;
    });
  });

  /* ---------------------------------------------------- meet your guide */
  $$('[data-guide]').forEach(function (sec) {
    var pics = $$('.guide__pic img', sec), words = $$('.guide__words > div', sec), track = $('.guide__track', sec);
    var thumbs = $$('button', track), n = pics.length, i = 0, shift = 0;
    thumbs.concat(thumbs).slice(0, n + 2).forEach(function (b) {
      var c = b.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; track.appendChild(c);
    });
    var all = $$('button', track);
    function slide(now) {
      var w = thumbs[0].offsetWidth + (parseFloat(win.getComputedStyle(track).columnGap) || 0);
      if (now) { track.style.transition = 'none'; }
      track.style.transform = 'translate3d(' + (-w * shift) + 'px,0,0)';
      if (now) { track.getBoundingClientRect(); track.style.transition = ''; }
    }
    function show(k) {
      var to = (k + n) % n, fwd = k > i;
      pics.forEach(function (p, x) { p.classList.toggle('is-on', x === to); });
      words.forEach(function (p, x) { p.classList.toggle('is-on', x === to); p.setAttribute('aria-hidden', String(x !== to)); });
      if (fwd) { shift += k - i; slide(); if (shift > n) { win.setTimeout(function () { if (shift > n) { shift -= n; slide(true); } }, 1100); } }
      else { if (shift - (i - k) < 0) { shift += n; slide(true); } shift -= i - k; slide(); }
      i = to;
    }
    function level() { /* the texts differ in length; the arrows below them should stay put */
      var h = 0; words.forEach(function (p) { h = Math.max(h, p.offsetHeight); });
      words[0].parentElement.style.minHeight = h + 'px';
    }
    shift = 1; slide(true); level();
    if (doc.fonts && doc.fonts.ready) { doc.fonts.ready.then(level); }
    words.forEach(function (p, x) { p.setAttribute('aria-hidden', String(x !== 0)); });
    all.forEach(function (b, x) {
      b.addEventListener('click', function () { var d = (x % n - i + n) % n; if (d) { show(i + d); } });
    });
    $('[data-prev]', sec).addEventListener('click', function () { show(i - 1); });
    $('[data-next]', sec).addEventListener('click', function () { show(i + 1); });
    win.addEventListener('resize', function () { slide(true); level(); });
  });

  /* ----------------------------------------------------------- questions */
  $$('.faq__q').forEach(function (q) {
    q.addEventListener('click', function () {
      q.setAttribute('aria-expanded', String(q.closest('.faq__item').classList.toggle('is-open')));
    });
  });

  /* ---------------------------------------- things that depend on a date */
  $$('[data-until]').forEach(function (el) {
    var live = Date.now() < Date.parse(el.getAttribute('data-until'));
    el.hidden = !live;
    var other = $('[data-otherwise="' + el.id + '"]');
    if (other) { other.hidden = live; }
  });
  $$('[data-year]').forEach(function (el) { el.textContent = String(Math.max(2026, new Date().getFullYear())); });

  /* ------------------------------------------------- forms open WhatsApp */
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function nice(v) {
    var p = v.split('-');
    return +p[2] + ' ' + MONTHS[+p[1] - 1] + ' ' + p[0];
  }
  $$('form[data-wa]').forEach(function (form) {
    var from = $('input[name="from"]', form), to = $('input[name="to"]', form);
    if (from && to) {
      from.min = to.min = iso(new Date());
      from.addEventListener('change', function () {
        to.min = from.value || iso(new Date());
        if (to.value && to.value < from.value) { to.value = ''; } /* that leaving day no longer fits */
      });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var lines = [form.getAttribute('data-wa')], picks = {};
      $$('[data-l]', form).forEach(function (f) {
        var l = f.getAttribute('data-l'), v = f.value.trim();
        if (f.type === 'checkbox') { if (f.checked) { (picks[l] = picks[l] || []).push(v); } return; }
        if (!v) { return; }
        lines.push(l + ': ' + (f.type === 'date' ? nice(v) : v));
      });
      Object.keys(picks).forEach(function (l) { lines.push(l + ': ' + picks[l].join(', ')); });
      var a = doc.createElement('a');
      a.href = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(lines.join('\n'));
      a.target = '_blank'; a.rel = 'noopener';
      doc.body.appendChild(a); a.click(); a.remove();
    });
  });

  /* ------------------------------------------- drop-downs and calendars
     The plain select and date fields stay in the form and keep the answer.
     This draws them in the site's own style, for mouse, touch and keyboard. */
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var fields = [], shown = null, pop = spring(300, 30), stood = null, moved = 0;

  function glideTo(y) { win.scrollTo({ top: y, behavior: calm ? 'instant' : 'smooth' }); }

  function make(tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) { e.className = cls; }
    if (text !== undefined) { e.textContent = text; }
    return e;
  }
  function icon(id, cls) {
    var ns = 'http://www.w3.org/2000/svg', g = doc.createElementNS(ns, 'svg'), u = doc.createElementNS(ns, 'use');
    if (cls) { g.setAttribute('class', cls); }
    g.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#' + id);
    g.appendChild(u);
    return g;
  }
  function add(to) { for (var i = 1; i < arguments.length; i++) { to.appendChild(arguments[i]); } return to; }
  function day(v) { var p = v.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }

  $$('.book__f, .f').forEach(function (label, k) {
    var input = $('select, input[type="date"]', label);
    if (!input) { return; }
    var isDate = input.type === 'date', strip = label.classList.contains('book__f');
    var box = make('div', label.className + ' pick'), name = $('span', label);
    var btn = make('button', 'pick__b'), val = make('span', 'pick__v'), panel = make('div', 'pick__x ' + (isDate ? 'cal' : 'opts'));
    var me = { box: box, btn: btn, val: val, panel: panel, input: input, name: name, at: 0 }, fade = null, width = 0;

    name.id = 'pick' + k; val.id = name.id + 'v'; panel.id = name.id + 'x';
    btn.type = 'button';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', panel.id);
    input.classList.add('pick__raw'); input.tabIndex = -1; input.setAttribute('aria-hidden', 'true');
    add(btn, val, icon(isDate ? 'cal' : 'caret', 'pick__i'));
    label.parentNode.replaceChild(box, label);
    add(box, name, btn, input, panel);

    /* the panel opens under its field, or above it when it only fits there. When it fits
       nowhere it opens below and the page moves up to make room: that distance is returned. */
    me.place = function () {
      var c = box.getBoundingClientRect(), b = strip ? c : btn.getBoundingClientRect(), gap = strip ? 0 : 6;
      var f = input.form.getBoundingClientRect(), top = head ? head.offsetHeight : 0;
      var w = win.innerWidth < 810 ? f.width : Math.min(f.width, isDate ? 378 : Math.max(b.width, 350));
      width = win.innerWidth;
      panel.style.width = w + 'px';
      panel.style.left = clamp(b.left, f.left, f.right - w) - c.left - box.clientLeft + 'px';
      panel.style.maxHeight = '';
      var h = panel.offsetHeight, under = win.innerHeight - b.bottom - gap - 12, over = b.top - top - gap - 12;
      var up = under < h && over >= h;
      var lift = up ? 0 : clamp(h - under, 0, Math.max(0, c.top - top - 12));
      if (!isDate) { panel.style.maxHeight = Math.max(190, up ? h : under + lift) + 'px'; h = panel.offsetHeight; }
      box.classList.toggle('is-up', up);
      panel.style.top = (up ? b.top - h - gap : b.bottom + gap) - c.top - box.clientTop + 'px';
      return lift;
    };
    me.open = function (keys) {
      if (shown === me) { return; }
      if (shown) { shown.close(); }
      if (fade) { fade.cancel(); }
      shown = me; me.at = Date.now(); panel.inert = false;
      box.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true');
      me.fill();
      var lift = me.place();
      if (lift) {
        if (stood === null) { stood = win.scrollY; }
        moved = win.scrollY + lift; glideTo(moved);
      }
      if (!calm && panel.animate) {
        var far = box.classList.contains('is-up') ? 12 : -12;
        panel.animate(frames(pop, function (v) {
          return { opacity: clamp(v * 1.6, 0, 1), transform: 'translate3d(0,' + far * (1 - v) + 'px,0)' };
        }), { duration: pop.end * 1000 });
      }
      me.enter(!!keys);
    };
    me.close = function (back) {
      if (shown !== me) { return; }
      shown = null; panel.inert = true; /* nothing in it can take the focus while it fades */
      box.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false');
      btn.removeAttribute('aria-activedescendant');
      if (back) {
        btn.focus({ preventScroll: true });
        win.setTimeout(function () { /* answered: the page goes back to where it stood */
          if (shown || stood === null) { return; }
          if (Math.abs(win.scrollY - moved) < 4) { glideTo(stood); }
          stood = null;
        }, 0);
      } else { stood = null; }
      if (!calm && panel.animate) {
        box.classList.add('is-closing');
        fade = panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out' });
        fade.onfinish = fade.oncancel = function () { box.classList.remove('is-closing'); fade = null; };
      }
    };
    me.set = function (v) {
      if (input.value !== v) { input.value = v; input.dispatchEvent(new Event('change', { bubbles: true })); }
      fields.forEach(function (f) { f.show(); }); /* a later arrival can move the leaving day too */
    };
    me.fit = function () { if (win.innerWidth !== width) { me.place(); } };
    name.addEventListener('click', function () { btn.focus({ preventScroll: true }); me.open(); });
    btn.addEventListener('click', function (e) { if (shown === me) { me.close(); } else { me.open(e.detail === 0); } });
    (isDate ? calendar : answers)(me);
    me.show();
    fields.push(me);
  });

  /* a list of answers: focus stays on the field while the arrow keys move through the list */
  function answers(me) {
    var at = 0, typed = '', timer = 0, ate = false, list = me.panel, input = me.input;
    var items = $$('option', input).map(function (o, i) {
      var e = make('div', 'opt', o.textContent);
      e.id = list.id + i; e.setAttribute('role', 'option');
      e.addEventListener('click', function () { choose(i); });
      e.addEventListener('pointermove', function (p) { if (p.pointerType === 'mouse' && at !== i) { mark(i, true); } });
      return add(list, e) && e;
    });
    list.setAttribute('role', 'listbox'); list.setAttribute('aria-labelledby', me.name.id); list.tabIndex = -1;
    me.btn.setAttribute('role', 'combobox'); me.btn.setAttribute('aria-haspopup', 'listbox'); me.btn.setAttribute('aria-labelledby', me.name.id);
    list.addEventListener('mousedown', function (e) { e.preventDefault(); });

    function mark(i, still) {
      at = clamp(i, 0, items.length - 1);
      items.forEach(function (e, k) { e.classList.toggle('is-at', k === at); });
      me.btn.setAttribute('aria-activedescendant', items[at].id);
      if (still) { return; }
      var y = items[at].offsetTop, h = items[at].offsetHeight;
      if (y < list.scrollTop) { list.scrollTop = y - 8; }
      if (y + h > list.scrollTop + list.clientHeight) { list.scrollTop = y + h + 8 - list.clientHeight; }
    }
    function choose(i) { me.set(input.options[i].value); me.close(true); }
    me.show = function () { /* small boxes can show a shorter name than the list does */
      var o = input.options[input.selectedIndex];
      me.val.textContent = o.getAttribute('data-short') || o.textContent;
    };
    me.fill = function () { items.forEach(function (e, k) { e.setAttribute('aria-selected', String(k === input.selectedIndex)); }); };
    me.enter = function () { typed = ''; mark(input.selectedIndex); };

    me.btn.addEventListener('keydown', function (e) {
      var k = e.key, on = shown === me, n = items.length, i, x, same;
      var to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: n - 1, PageDown: at + 5, PageUp: at - 5 }[k];
      ate = false;
      if (e.ctrlKey || e.metaKey) { return; }
      if (to !== undefined) {
        if (on && e.altKey) { choose(at); } else if (on) { mark(to); } else { me.open(true); if (k === 'Home' || k === 'End') { mark(to); } }
      } else if (on && (k === 'Enter' || (k === ' ' && !typed))) { choose(at); }
      else if (on && k === 'Tab') { me.set(input.options[at].value); me.close(); return; }
      else if (k.length === 1 && (k !== ' ' || typed)) { /* typing jumps to the answer that starts that way */
        if (!on) { me.open(true); }
        win.clearTimeout(timer); timer = win.setTimeout(function () { typed = ''; }, 700);
        typed += k.toLowerCase();
        same = typed.split('').every(function (c) { return c === typed.charAt(0); });
        for (i = 0; i < n; i++) {
          x = (at + i + (same ? 1 : 0)) % n;
          if (items[x].textContent.toLowerCase().indexOf(same ? typed.charAt(0) : typed) === 0) { mark(x); break; }
        }
      } else { return; }
      e.preventDefault(); ate = true;
    });
    me.btn.addEventListener('keyup', function (e) { if (ate && e.key === ' ') { e.preventDefault(); } }); /* Firefox would click again */
  }

  /* one month at a time: past days cannot be picked, and arriving and leaving show as one band */
  function calendar(me) {
    var input = me.input, month, cur, last = input.name === 'to';
    var prev = make('button', 'cal__go cal__go--prev'), next = make('button', 'cal__go'), title = make('p', 'cal__t');
    var week = make('tr'), body = make('tbody'), clear = make('button', 'cal__clear small', 'Not sure yet');

    me.btn.setAttribute('aria-haspopup', 'dialog'); me.btn.setAttribute('aria-labelledby', me.name.id + ' ' + me.val.id);
    me.panel.setAttribute('role', 'dialog'); me.panel.setAttribute('aria-label', me.name.textContent + ', choose a day');
    title.setAttribute('aria-live', 'polite');
    prev.type = next.type = clear.type = 'button';
    prev.setAttribute('aria-label', 'Previous month'); next.setAttribute('aria-label', 'Next month');
    add(prev, icon('dart')); add(next, icon('dart'));
    [1, 2, 3, 4, 5, 6, 0].forEach(function (d) { /* the week starts on Monday */
      var th = make('th', 'small', DAYS[d].slice(0, 2)); th.scope = 'col'; th.setAttribute('aria-label', DAYS[d]); add(week, th);
    });
    add(me.panel, add(make('div', 'cal__bar'), prev, title, next), add(make('table', 'cal__g'), add(make('thead'), week), body), clear);

    function low() { return input.min || iso(new Date()); }
    function pair(n) { var x = $('input[name="' + n + '"]', input.form); return x ? x.value : ''; }
    function band(z) { /* the days between arriving and leaving */
      var a = pair('from');
      $$('.day', body).forEach(function (b) {
        var v = b.value, on = a && z && a < z && v >= a && v <= z;
        b.parentNode.classList.toggle('is-band', !!on);
        b.classList.toggle('is-end', v === a || v === pair('to'));
      });
    }
    function draw() {
      var y = month.getFullYear(), m = month.getMonth(), d = new Date(y, m, 1 - (month.getDay() + 6) % 7), r, i, tr, td, b, v;
      title.textContent = MONTHS[m] + ' ' + y;
      prev.disabled = iso(new Date(y, m, 0)) < low();
      body.textContent = '';
      for (r = 0; r < 6; r++) {
        tr = add(body, make('tr')).lastChild;
        for (i = 0; i < 7; i++, d.setDate(d.getDate() + 1)) {
          td = add(tr, make('td')).lastChild; v = iso(d);
          if (d.getMonth() !== m) { continue; }
          b = add(td, make('button', 'day', d.getDate())).lastChild;
          b.type = 'button'; b.value = v; b.tabIndex = v === cur ? 0 : -1; b.disabled = v < low();
          b.setAttribute('aria-label', DAYS[d.getDay()] + ' ' + nice(v));
          b.setAttribute('aria-pressed', String(v === input.value));
          if (v === iso(new Date())) { b.classList.add('is-now'); b.setAttribute('aria-current', 'date'); }
        }
      }
      band(pair('to'));
    }
    function goTo(v, focus) { /* v is the day the arrow keys stand on */
      cur = v < low() ? low() : v; v = day(cur); month = new Date(v.getFullYear(), v.getMonth(), 1);
      draw();
      if (focus) { $('.day[tabindex="0"]', body).focus({ preventScroll: true }); }
    }
    function step(y, m, d) { return iso(new Date(y, m, d)); }
    function turn(n, focus) {
      var y = month.getFullYear(), m = month.getMonth() + n;
      goTo(step(y, m, Math.min(day(cur).getDate(), new Date(y, m + 1, 0).getDate())), focus);
    }
    prev.addEventListener('click', function () { turn(-1); if (prev.disabled) { next.focus({ preventScroll: true }); } });
    next.addEventListener('click', function () { turn(1); });
    clear.addEventListener('click', function () { me.set(''); me.close(true); });
    body.addEventListener('click', function (e) {
      var b = e.target.closest('.day');
      if (!b || (e.detail && Date.now() - me.at < 350)) { return; } /* the second half of a double tap is not an answer */
      me.set(b.value); me.close(true);
      if (e.detail && !last) { /* arriving is set, so leaving comes next */
        fields.forEach(function (f) { if (f.input.form === input.form && f.input.name === 'to' && !f.input.value) { f.open(); } });
      }
    });
    if (last) {
      body.addEventListener('pointerover', function (e) {
        var b = e.pointerType === 'mouse' && !input.value && e.target.closest('.day');
        if (b && !b.disabled) { band(b.value); }
      });
      body.addEventListener('pointerleave', function () { band(input.value); });
    }
    body.addEventListener('keydown', function (e) {
      var d = day(cur), w = (d.getDay() + 6) % 7, by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -w, End: 6 - w }[e.key];
      if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); turn(e.key === 'PageUp' ? -1 : 1, true); }
      if (by !== undefined) { e.preventDefault(); goTo(step(d.getFullYear(), d.getMonth(), d.getDate() + by), true); }
    });
    me.btn.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); if (shown === me) { goTo(cur, true); } else { me.open(true); } } });
    me.show = function () {
      var v = input.value, d = v && day(v);
      me.val.textContent = v ? DAYS[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear() : 'Choose a day';
      me.btn.classList.toggle('is-empty', !v);
    };
    me.fill = function () { goTo(input.value || pair(last ? 'from' : 'to') || low()); };
    me.enter = function (keys) { if (keys) { goTo(cur, true); } };
  }

  if (fields.length) {
    ['pointerdown', 'focusin'].forEach(function (t) {
      doc.addEventListener(t, function (e) { if (shown && !shown.box.contains(e.target)) { shown.close(); } });
    });
    doc.addEventListener('keydown', function (e) { if (shown && e.key === 'Escape') { shown.close(true); } });
    win.addEventListener('resize', function () { if (shown) { shown.fit(); } });
    /* a browser may put earlier answers back when someone returns to the page */
    win.addEventListener('pageshow', function () { fields.forEach(function (f) { f.show(); }); });
  }
  /* ------------------------------------------------- "load more" buttons */
  $$('[data-more]').forEach(function (b) {
    var t = doc.getElementById(b.getAttribute('data-more'));
    b.addEventListener('click', function () {
      t.hidden = false; b.parentElement.hidden = true;
      $$('[data-in]', t).forEach(reveal);
      var f = $('a, button', t); if (f) { f.focus({ preventScroll: true }); }
      wake();
    });
  });

  /* ------------------------------------------ map loads only when asked */
  $$('[data-map]').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = doc.createElement('iframe');
      f.src = b.getAttribute('data-map'); f.title = 'Map of Ada Foah, Ghana';
      var m = b.closest('.map'), ask = b.closest('.map__ask'), out = $('a', ask);
      if (out) { out.className = 'tag label map__out'; m.appendChild(out); } /* the Google Maps link stays, in case the map cannot load */
      m.classList.add('is-open'); m.appendChild(f); ask.remove();
      f.focus({ preventScroll: true });
    });
  });

  /* ------------------------------------------------- full-screen gallery */
  var wall = $('[data-wall]'), box = $('#box');
  if (wall && box) {
    var shots = $$('a', wall), img = $('.box__pic img', box), cap = $('.box__cap', box), at = 0, back = null, px0 = null;
    var open = function (k) {
      at = (k + shots.length) % shots.length;
      var a = shots[at], t = $('img', a);
      img.src = t.currentSrc || t.src; /* the small one shows at once, the 4K file replaces it */
      img.width = a.getAttribute('data-w'); img.height = a.getAttribute('data-h');
      img.alt = t.alt;
      var big = new Image(), mine = at, sizes = (t.getAttribute('srcset') || '').split(',');
      big.onload = function () { if (mine === at && box.classList.contains('is-open')) { img.src = big.src; } };
      big.src = sizes[sizes.length - 1].trim().split(' ')[0] || a.href; /* the last one listed is the 4K file */
      cap.textContent = $('span', a).textContent;
      var c = doc.createElement('span'); c.textContent = (at + 1) + ' / ' + shots.length; cap.appendChild(c);
      if (!box.classList.contains('is-open')) {
        back = a; box.classList.add('is-open'); box.setAttribute('aria-hidden', 'false');
        $$('main, footer, header').forEach(function (e) { e.inert = true; });
        $('.menu__x', box).focus({ preventScroll: true });
        if (!calm && box.animate) { box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' }); }
      } else if (!calm && img.animate) { img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: 'ease-out' }); }
    };
    var shut = function () {
      box.classList.remove('is-open'); box.setAttribute('aria-hidden', 'true');
      $$('main, footer, header').forEach(function (e) { e.inert = false; });
      if (back) { back.focus({ preventScroll: true }); }
    };
    shots.forEach(function (a, k) { a.addEventListener('click', function (e) { e.preventDefault(); open(k); }); });
    $('.menu__x', box).addEventListener('click', shut);
    $('.box__prev', box).addEventListener('click', function () { open(at - 1); });
    $('.box__next', box).addEventListener('click', function () { open(at + 1); });
    box.addEventListener('click', function (e) { if (e.target === box || e.target.className === 'box__pic') { shut(); } });
    box.addEventListener('pointerdown', function (e) { px0 = e.clientX; });
    box.addEventListener('pointerup', function (e) {
      if (px0 !== null && Math.abs(e.clientX - px0) > 60) { open(at + (e.clientX < px0 ? 1 : -1)); }
      px0 = null;
    });
    box.addEventListener('wheel', function (e) { e.preventDefault(); }, { passive: false });
    box.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
    doc.addEventListener('keydown', function (e) {
      if (!box.classList.contains('is-open')) { return; }
      if (e.key === 'Escape') { shut(); }
      if (e.key === 'ArrowLeft') { open(at - 1); }
      if (e.key === 'ArrowRight') { open(at + 1); }
      if (e.key === 'Tab') { trap(e, box); }
    });
  }

  wake();
}());
