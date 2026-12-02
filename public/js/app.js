/* EternalHouse client — CSP-safe (no inline handlers, no HTML string injection). Fast, GPU-composited, optimistic. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  document.documentElement.classList.add('js');
  var csrf = ($('meta[name="csrf"]') || {}).content || '';

  function api(url, body) {
    return fetch(url, {
      method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
      body: body === undefined ? undefined : JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) {
          var e = new Error(j.error || j.reason || 'Request failed');
          e.status = r.status; e.data = j;
          throw e;
        }
        return j;
      });
    });
  }

  /* header: hide on scroll down */
  var hdr = $('.hdr'), lastY = 0, ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking || !hdr) return; ticking = true;
    requestAnimationFrame(function () {
      var y = window.scrollY;
      hdr.classList.toggle('hide', y > lastY && y > 400 && !document.body.classList.contains('menu-open'));
      lastY = y; ticking = false;
    });
  }, { passive: true });

  var burger = $('.burger');
  if (burger) burger.addEventListener('click', function () {
    var o = document.body.classList.toggle('menu-open'); burger.setAttribute('aria-expanded', o);
  });

  /* 1. Front page Halvard overlapping drop carousel */
  var heroStage = $('[data-hero-stage]');
  if (heroStage) {
    var hSlides = $$('[data-hero-slide]', heroStage), hCur = 0;
    var hBrand = $('[data-hero-brand]', heroStage), hLink = $('[data-hero-link]', heroStage);
    var setHero = function (idx) {
      if (!hSlides.length) return;
      hCur = (idx + hSlides.length) % hSlides.length;
      var prev = (hCur - 1 + hSlides.length) % hSlides.length;
      var next = (hCur + 1) % hSlides.length;
      hSlides.forEach(function (el, i) {
        el.classList.toggle('is-cur', i === hCur);
        el.classList.toggle('is-prev', i === prev && hSlides.length > 1);
        el.classList.toggle('is-next', (i === next && hSlides.length > 2) || (hSlides.length === 2 && i === next));
        el.classList.toggle('is-hid', i !== hCur && i !== prev && i !== next);
      });
      var act = hSlides[hCur];
      if (act && hBrand) hBrand.textContent = act.dataset.brand || '';
      if (act && hLink) {
        hLink.textContent = (act.dataset.name || '') + ' — ' + (act.dataset.price || '');
        hLink.href = act.getAttribute('href') || '/shop';
      }
    };
    $$('[data-hero-nav]', heroStage).forEach(function (b) {
      b.addEventListener('click', function () { setHero(hCur + (+b.dataset.heroNav || 1)); });
    });
    hSlides.forEach(function (el, i) {
      el.addEventListener('click', function (e) {
        if (i !== hCur) { e.preventDefault(); setHero(i); }
      });
    });
    var heroDeck = $('.hal-stage', heroStage);
    if (heroDeck && hSlides.length > 1) {
      var hsx = 0, hDragging = false;
      heroDeck.addEventListener('pointerdown', function (e) {
        hsx = e.clientX; hDragging = true;
      });
      heroDeck.addEventListener('pointerup', function (e) {
        if (!hDragging) return;
        hDragging = false;
        var dx = e.clientX - hsx;
        if (Math.abs(dx) > 42) setHero(hCur + (dx < 0 ? 1 : -1));
      });
    }
  }

  /* 2. Shoe & category floating stage (SSENSE style) */
  var ssRoot = $('[data-ss-root]');
  if (ssRoot) {
    var ssTabs = $$('[data-ss-cat]', ssRoot);
    var ssPanels = $$('[data-ss-panel]', ssRoot);
    var syncPanel = function (panel, idx) {
      var items = $$('[data-ss-item]', panel);
      if (!items.length) return;
      var cur = (idx + items.length) % items.length;
      panel.dataset.cur = cur;
      var prev = (cur - 1 + items.length) % items.length;
      var next = (cur + 1) % items.length;
      items.forEach(function (el, i) {
        el.classList.toggle('is-cur', i === cur);
        el.classList.toggle('is-prev', i === prev && items.length > 1);
        el.classList.toggle('is-next', (i === next && items.length > 2) || (items.length === 2 && i === next));
        el.classList.toggle('is-hid', i !== cur && i !== prev && i !== next);
      });
      var act = items[cur];
      var bEl = $('[data-ss-brand]', panel), sEl = $('[data-ss-sub]', panel), lEl = $('[data-ss-link]', panel);
      if (act && bEl) bEl.textContent = act.dataset.brand || '';
      if (act && sEl) sEl.textContent = (act.dataset.name || '') + ' | ' + (act.dataset.price || '');
      if (act && lEl) lEl.href = act.getAttribute('href') || '/shop';
    };
    ssTabs.forEach(function (t) {
      t.addEventListener('click', function () {
        var cat = t.dataset.ssCat;
        ssTabs.forEach(function (x) {
          var on = x === t;
          x.classList.toggle('on', on);
          x.setAttribute('aria-selected', on);
        });
        ssPanels.forEach(function (p) {
          var on = p.dataset.ssPanel === cat;
          p.hidden = !on;
          p.classList.toggle('on', on);
        });
      });
    });
    ssPanels.forEach(function (panel) {
      panel.dataset.cur = '0';
      $$('[data-ss-step]', panel).forEach(function (btn) {
        btn.addEventListener('click', function () {
          syncPanel(panel, (+panel.dataset.cur || 0) + (+btn.dataset.ssStep || 1));
        });
      });
      $$('[data-ss-item]', panel).forEach(function (el, i) {
        el.addEventListener('click', function (e) {
          if ((+panel.dataset.cur || 0) !== i) { e.preventDefault(); syncPanel(panel, i); }
        });
      });
    });
  }

  /* scroll reveal */
  var rv = $$('[data-reveal]');
  rv.forEach(function (el) { var i = el.getAttribute('data-i'); if (i) el.style.setProperty('--i', i); });
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -4% 0px', threshold: 0.04 });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('in'); });

  /* count-up */
  var counters = $$('[data-count]');
  if (counters.length && 'IntersectionObserver' in window) {
    var co = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; co.unobserve(e.target);
        var el = e.target, to = +el.getAttribute('data-count'), t0 = performance.now(), d = 900;
        if (reduce) { el.textContent = to; return; }
        (function step(t) { var p = Math.min(1, (t - t0) / d); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 4))); if (p < 1) requestAnimationFrame(step); })(t0);
      });
    }, { threshold: 0.4 });
    counters.forEach(function (c) { co.observe(c); });
  }

  /* toast (reactive Vue 3 HUD when CDN loaded, CSP-safe render function) */
  var toastEl, toastT, toastState;
  function initVueToast(rootClass) {
    var V = window.Vue;
    if (!V || typeof V.createApp !== 'function' || toastState) return false;
    var host = document.createElement('div');
    document.body.appendChild(host);
    toastState = V.reactive({ show: false, msg: '', err: false, href: '', label: 'View' });
    V.createApp({
      setup: function () {
        return function () {
          var cls = rootClass + (toastState.show ? ' show' : '') + (toastState.err ? ' err' : '');
          var kids = [toastState.msg];
          if (toastState.href) kids.push(V.h('a', { href: toastState.href }, toastState.label || 'View'));
          return V.h('div', { class: cls, role: 'status', 'aria-live': 'polite' }, kids);
        };
      }
    }).mount(host);
    return true;
  }
  function toast(msg, opts) {
    opts = opts || {};
    if (initVueToast('toast') || toastState) {
      toastState.msg = msg;
      toastState.err = !!opts.error;
      toastState.href = opts.href || '';
      toastState.label = opts.label || 'View';
      toastState.show = false;
      requestAnimationFrame(function () { toastState.show = true; });
      clearTimeout(toastT); toastT = setTimeout(function () { toastState.show = false; }, 3200);
      return;
    }
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.toggle('err', !!opts.error);
    if (opts.href) { var a = document.createElement('a'); a.href = opts.href; a.textContent = opts.label || 'View'; toastEl.appendChild(a); }
    requestAnimationFrame(function () { toastEl.classList.add('show'); });
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 3200);
  }

  /* Add-Product / Add-to-Bag Success & Failed Popup Modal */
  function makeSealSvg(ok) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '64'); svg.setAttribute('height', '64'); svg.setAttribute('viewBox', '0 0 64 64');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M32 4c3.5 0 6.1 3.1 9.3 4.4s7-.2 9.4 2.2 1 6.2 2.3 9.4S58 28.5 58 32s-3.1 6.1-4.4 9.3.2 7-2.2 9.4-6.2 1-9.4 2.3S35.5 58 32 58s-6.1-3.1-9.3-4.4-7 .2-9.4-2.2-1-6.2-2.3-9.4S6 35.5 6 32s3.1-6.1 4.4-9.3-.2-7 2.2-9.4 6.2-1 9.4-2.3S28.5 4 32 4z');
    p.setAttribute('fill', ok ? '#bcf56d' : '#fecaca');
    var mark = document.createElementNS(ns, 'path');
    mark.setAttribute('d', ok ? 'M23 32.5l6.2 6.2L41.5 26' : 'M24.5 24.5l15 15M39.5 24.5l-15 15');
    mark.setAttribute('fill', 'none');
    mark.setAttribute('stroke', ok ? '#14532d' : '#991b1b');
    mark.setAttribute('stroke-width', '4.2');
    mark.setAttribute('stroke-linecap', 'round');
    mark.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(p); svg.appendChild(mark);
    return svg;
  }
  function showResultPopup(opts) {
    opts = opts || {};
    var prev = $('.eh-modal-bg'); if (prev) prev.remove();
    var bg = document.createElement('div'); bg.className = 'eh-modal-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true');
    var card = document.createElement('div'); card.className = 'eh-modal-card';
    var seal = document.createElement('div'); seal.className = 'eh-modal-seal'; seal.appendChild(makeSealSvg(!!opts.ok));
    var h = document.createElement('h2'); h.className = 'eh-modal-title'; h.textContent = opts.title || (opts.ok ? 'Successful' : 'Failed to Add');
    var msg = document.createElement('p'); msg.className = 'eh-modal-msg'; msg.textContent = opts.msg || '';
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'eh-modal-done'; btn.textContent = 'Done';
    var close = function () { bg.classList.remove('open'); setTimeout(function () { bg.remove(); }, 180); };
    btn.addEventListener('click', close);
    bg.addEventListener('click', function (ev) { if (ev.target === bg) close(); });
    card.appendChild(seal); card.appendChild(h); card.appendChild(msg); card.appendChild(btn);
    if (opts.href) {
      var lnk = document.createElement('a'); lnk.className = 'eh-modal-link'; lnk.href = opts.href; lnk.textContent = opts.linkLabel || 'View bag →';
      card.appendChild(lnk);
    }
    bg.appendChild(card); document.body.appendChild(bg);
    requestAnimationFrame(function () { bg.classList.add('open'); btn.focus(); });
  }
  window.EHPopup = showResultPopup;

  /* add to cart + fly-to-bag */
  var bag = $('.bag');
  var wishHdr = $('.hdr-wish');
  var wishSet = new Set($$('.wish-btn.is-liked, .wish-pdp-btn.is-liked').map(function (b) { return +b.getAttribute('data-wish'); }));
  function syncWishButtons(pid, on, count) {
    if (on) wishSet.add(pid); else wishSet.delete(pid);
    $$('[data-wish="' + pid + '"]').forEach(function (btn) {
      btn.classList.toggle('is-liked', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      var lbl = $('[data-wish-lbl]', btn);
      if (lbl) lbl.textContent = on ? 'Saved' : 'Save for later';
    });
    if (count !== undefined) {
      $$('[data-wish-count]').forEach(function (c) { c.textContent = String(count); });
    }
    if (wishHdr && on) { wishHdr.classList.remove('bump'); void wishHdr.offsetWidth; wishHdr.classList.add('bump'); }
  }
  function makeHeartSvg() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '14'); svg.setAttribute('height', '14'); svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '1.65');
    svg.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M12 20.6s-7.4-4.7-9.6-9C.6 8 2.6 4.2 6.5 4.2c2.2 0 4.1 1.2 5.5 3.1 1.4-1.9 3.3-3.1 5.5-3.1 3.9 0 5.9 3.8 4.1 7.4-2.2 4.3-9.6 9-9.6 9z');
    svg.appendChild(p);
    return svg;
  }
  document.addEventListener('click', function (e) {
    var w = e.target.closest('[data-wish]');
    if (w) {
      e.preventDefault(); e.stopPropagation();
      if (w.getAttribute('aria-busy') === 'true') return;
      var pid = +w.getAttribute('data-wish');
      var pName = w.getAttribute('data-name') || 'Piece';
      var wasOn = w.classList.contains('is-liked');
      w.setAttribute('aria-busy', 'true');
      syncWishButtons(pid, !wasOn);
      api('/api/wishlist/toggle', { id: pid }).then(function (r) {
        syncWishButtons(pid, !!r.liked, r.count);
        var savedPageCard = $('[data-saved-card="' + pid + '"]');
        if (savedPageCard && !r.liked) {
          savedPageCard.classList.add('out');
          setTimeout(function () {
            savedPageCard.remove();
            var cntEl = $('#saved-cnt'); if (cntEl) cntEl.textContent = r.count + (r.count === 1 ? ' piece' : ' pieces');
            var gr = $('#saved-grid');
            if (gr && !gr.children.length) location.reload();
          }, 210);
        }
        toast(r.liked ? ('Saved "' + pName + '" to Favorites') : ('Removed "' + pName + '" from Favorites'), { href: '/saved', label: 'View Saved →' });
      }).catch(function (err) {
        syncWishButtons(pid, wasOn);
        toast(err.message || 'Could not update saved items', { error: true });
      }).then(function () { w.removeAttribute('aria-busy'); });
      return;
    }
    var mv = e.target.closest('[data-move-bag]');
    if (mv) {
      e.preventDefault(); e.stopPropagation();
      if (mv.getAttribute('aria-busy') === 'true') return;
      var mpid = +mv.getAttribute('data-move-bag');
      var mName = mv.getAttribute('data-name') || 'Piece';
      mv.setAttribute('aria-busy', 'true');
      mv.textContent = 'Moving to Bag…';
      api('/api/wishlist/move-to-bag', { id: mpid }).then(function (r) {
        setCount(r.count);
        syncWishButtons(mpid, false, r.wishCount);
        var sc = $('[data-saved-card="' + mpid + '"]');
        if (sc) {
          sc.classList.add('out');
          setTimeout(function () {
            sc.remove();
            var cntEl = $('#saved-cnt'); if (cntEl) cntEl.textContent = r.wishCount + (r.wishCount === 1 ? ' piece' : ' pieces');
            var gr = $('#saved-grid');
            if (gr && !gr.children.length) location.reload();
          }, 210);
        }
        showResultPopup({ ok: true, title: 'Moved to Bag', msg: '"' + mName + '" is now in your Shopping Bag (Flat ₹50 off active).', href: '/cart', linkLabel: 'Open Shopping Bag →' });
      }).catch(function (err) {
        mv.textContent = 'Move to Bag · −₹50';
        mv.removeAttribute('aria-busy');
        toast(err.message || 'Failed to move to bag', { error: true });
      });
    }
  });
  function setCount(n) {
    var c = $('.bag .n'); if (c) c.textContent = n;
    if (bag) { bag.classList.remove('bump'); void bag.offsetWidth; bag.classList.add('bump'); }
  }
  function fly(from) {
    if (reduce || !bag || !from.animate) return;
    var a = from.getBoundingClientRect(), b = bag.getBoundingClientRect(), d = document.createElement('i');
    d.className = 'fly'; document.body.appendChild(d);
    var an = d.animate([
      { transform: 'translate(' + (a.left + a.width / 2) + 'px,' + (a.top + a.height / 2) + 'px) scale(1)', opacity: 1 },
      { transform: 'translate(' + (b.left + b.width / 2) + 'px,' + (b.top + b.height / 2) + 'px) scale(.3)', opacity: .4 }
    ], { duration: 360, easing: 'cubic-bezier(.4,0,.2,1)' });
    an.onfinish = function () { d.remove(); };
  }
  var bagN = function () { var c = $('.bag .n'); return c ? (+c.textContent || 0) : 0; };
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-add]'); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    if (t.getAttribute('aria-busy') === 'true') return;
    var pName = t.getAttribute('data-name') || ($('h1') && $('h1').textContent.trim()) || ($('.nm', t.closest('.card')) && $('.nm', t.closest('.card')).textContent.trim()) || 'Product';
    var qEl = $('#qty'); var qty = qEl && t.hasAttribute('data-useqty') ? +qEl.textContent || 1 : 1;
    var buyNow = t.hasAttribute('data-buynow'), before = bagN(); if (buyNow && !t.getAttribute('data-label')) t.setAttribute('data-label', t.textContent);
    t.setAttribute('aria-busy', 'true');
    if (buyNow) { t.textContent = 'Taking you to checkout…'; }
    else { setCount(before + qty); fly(t); }
    api('/api/cart/add', { id: +t.getAttribute('data-add'), qty: qty }).then(function (r) {
      var c = $('.bag .n'); if (c) c.textContent = r.count;
      if (buyNow) { location.href = '/checkout'; return; }
      showResultPopup({
        ok: true,
        title: 'Successful',
        msg: '"' + pName + '" is successfully added to your bag (Flat ₹50 off active).',
        href: '/cart',
        linkLabel: 'Open Shopping Bag →',
      });
    }).catch(function (err) {
      var c = $('.bag .n'); if (c) c.textContent = before;
      if (buyNow) t.textContent = t.getAttribute('data-label') || 'Buy now';
      showResultPopup({
        ok: false,
        title: 'Failed to Add',
        msg: 'Failed to add "' + pName + '": ' + (err.message || 'Could not add item.'),
      });
    }).then(function () { t.removeAttribute('aria-busy'); });
  });

  /* product gallery + numbered index + size pill toggle */
  var stage = $('.stage');
  if (stage) {
    var main = $('img.main', stage), swap = $('img.swap', stage), thumbs = $$('.thumbs button'), nums = $$('[data-gal-idx]'), cur = 0;
    var show = function (i) {
      var b = thumbs[i]; if (!b) return; cur = i;
      thumbs.forEach(function (x, k) { x.setAttribute('aria-current', k === i); });
      nums.forEach(function (x, k) { x.setAttribute('aria-current', k === i); });
      var vid = $('video.pv', stage);
      if (b.dataset.kind === 'video') { if (vid) { vid.hidden = false; vid.play().catch(function () {}); } main.style.opacity = 0; swap.style.opacity = 0; return; }
      if (vid) { vid.pause(); vid.hidden = true; }
      swap.src = b.dataset.src; swap.alt = b.dataset.alt || '';
      swap.style.opacity = 1; main.style.opacity = 0;
      setTimeout(function () { main.src = swap.src; main.alt = swap.alt; main.style.opacity = 1; swap.style.opacity = 0; }, 180);
    };
    thumbs.forEach(function (b, i) { b.addEventListener('click', function () { show(i); }); });
    nums.forEach(function (b) { b.addEventListener('click', function () { show(+b.dataset.galIdx || 0); }); });
    $$('[data-gal]').forEach(function (b) { b.addEventListener('click', function () { show((cur + (+b.dataset.gal) + thumbs.length) % thumbs.length); }); });
    stage.addEventListener('pointermove', function (e) {
      if (!fine) return; var r = stage.getBoundingClientRect();
      stage.classList.add('zoom'); main.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%';
    }, { passive: true });
    stage.addEventListener('pointerleave', function () { stage.classList.remove('zoom'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') show((cur + 1) % thumbs.length); if (e.key === 'ArrowLeft') show((cur - 1 + thumbs.length) % thumbs.length); });
  }
  var sizes = $$('[data-size]');
  sizes.forEach(function (b) {
    b.addEventListener('click', function () {
      sizes.forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    });
  });

  /* best-sellers rail arrows */
  var rail = $('[data-rail-track]');
  $$('[data-rail]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!rail) return; var c = rail.firstElementChild; var w = c ? c.getBoundingClientRect().width + 12 : 320;
      rail.scrollBy({ left: (+b.dataset.rail) * w * 2, behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  /* category-level Left/Right swap carousel across ALL 12 categories (4 real items visible at once) */
  var catPageCache = new Map();
  function buildCardNode(p, i) {
    var im = (p.images || []).slice(0, 4);
    var art = document.createElement('article');
    art.className = 'card in';
    art.setAttribute('data-i', String(i % 4));
    var ph = document.createElement('div');
    ph.className = 'ph';
    ph.setAttribute('data-card-imgs', JSON.stringify(im));
    ph.setAttribute('data-card-idx', '0');

    var a = document.createElement('a');
    a.href = '/product/' + p.slug;
    a.setAttribute('aria-label', (p.brand || '') + ' ' + (p.name || ''));
    var img1 = document.createElement('img');
    img1.className = 'c-main';
    img1.src = im[0] || ('/media/p/' + p.id + '/1.svg');
    img1.alt = (p.brand || '') + ' ' + (p.name || '');
    img1.width = 800; img1.height = 1000; img1.decoding = 'async';
    a.appendChild(img1);
    if (im[1]) {
      var img2 = document.createElement('img');
      img2.className = 'c-alt';
      img2.src = im[1];
      img2.alt = '';
      img2.width = 800; img2.height = 1000; img2.decoding = 'async'; img2.loading = 'lazy';
      a.appendChild(img2);
    }
    ph.appendChild(a);

    if (im.length > 1) {
      var bPrev = document.createElement('button');
      bPrev.type = 'button'; bPrev.className = 'c-vbtn prev';
      bPrev.setAttribute('data-cview', '-1'); bPrev.setAttribute('aria-label', 'Previous view');
      bPrev.textContent = '‹';
      var bNext = document.createElement('button');
      bNext.type = 'button'; bNext.className = 'c-vbtn next';
      bNext.setAttribute('data-cview', '1'); bNext.setAttribute('aria-label', 'Next view');
      bNext.textContent = '›';
      ph.appendChild(bPrev); ph.appendChild(bNext);
    }

    if (p.stock < 1 || p.stock <= 5 || p.evidence_type === 'viral' || p.rank <= 10) {
      var tg = document.createElement('span');
      tg.className = 'tag' + (p.stock <= 5 ? ' low' : '');
      tg.textContent = p.stock < 1 ? 'Out of stock' : p.stock <= 5 ? 'Only ' + p.stock + ' left' : p.evidence_type === 'viral' ? 'Viral' : 'Top Pick';
      ph.appendChild(tg);
    }
    var liked = wishSet.has(+p.id);
    var wb = document.createElement('button');
    wb.type = 'button';
    wb.className = 'wish-btn' + (liked ? ' is-liked' : '');
    wb.setAttribute('data-wish', String(p.id));
    wb.setAttribute('data-name', p.name || '');
    wb.setAttribute('aria-pressed', liked ? 'true' : 'false');
    wb.setAttribute('aria-label', liked ? 'Remove from saved' : 'Save for later');
    wb.appendChild(makeHeartSvg());
    ph.appendChild(wb);
    if (p.stock > 0) {
      var qb = document.createElement('button');
      qb.type = 'button'; qb.className = 'btn quick';
      qb.setAttribute('data-add', String(p.id)); qb.setAttribute('data-name', p.name || ''); qb.textContent = 'Add to bag';
      ph.appendChild(qb);
    }
    art.appendChild(ph);

    var meta = document.createElement('a');
    meta.className = 'meta'; meta.href = '/product/' + p.slug;
    var ml = document.createElement('div'); ml.className = 'meta-l';
    var nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = p.name || '';
    var br = document.createElement('span'); br.className = 'brand';
    br.textContent = (p.brand || '') + (p.rating ? (' · ★' + Number(p.rating).toFixed(1)) : '');
    ml.appendChild(nm); ml.appendChild(br);

    var mp = document.createElement('div'); mp.className = 'meta-p';
    var pr = document.createElement('span'); pr.className = 'pr';
    pr.textContent = '₹' + Number(p.price_inr || 0).toLocaleString('en-IN');
    mp.appendChild(pr);
    if (p.price_usd) {
      var pu = document.createElement('span'); pu.className = 'pr-usd';
      pu.textContent = '$' + Number(p.price_usd).toFixed(0);
      mp.appendChild(pu);
    }
    meta.appendChild(ml); meta.appendChild(mp);
    art.appendChild(meta);
    return art;
  }

  function swapCategoryGrid(cat, dir) {
    var grid = $$('[data-cat-grid]').find(function (el) { return el.getAttribute('data-cat-grid') === cat; });
    if (!grid || grid.dataset.busy === '1') return;
    var curPg = +(grid.getAttribute('data-cat-page') || 1);
    var totalPages = Math.max(1, +(grid.getAttribute('data-cat-pages') || 1));
    var nextPg = ((curPg - 1 + dir + totalPages) % totalPages) + 1;
    grid.dataset.busy = '1';
    grid.classList.remove('swap-in-r', 'swap-in-l', 'swap-out-l', 'swap-out-r');
    grid.classList.add(dir > 0 ? 'swap-out-l' : 'swap-out-r');

    var key = cat + ':' + nextPg;
    var loadPromise = catPageCache.has(key)
      ? Promise.resolve(catPageCache.get(key))
      : api('/api/shop?cat=' + encodeURIComponent(cat) + '&limit=4&page=' + nextPg).then(function (d) {
          catPageCache.set(key, d);
          return d;
        });

    Promise.all([loadPromise, new Promise(function (r) { setTimeout(r, reduce ? 10 : 170); })]).then(function (res) {
      var data = res[0];
      var list = (data && data.items && data.items.length) ? data.items.slice(0, 4) : [];
      if (data && data.pages) totalPages = data.pages;
      if (list.length) {
        var frag = document.createDocumentFragment();
        list.forEach(function (it, idx) { frag.appendChild(buildCardNode(it, idx)); });
        grid.replaceChildren(frag);
      }
      grid.setAttribute('data-cat-page', String(nextPg));
      grid.setAttribute('data-cat-pages', String(totalPages));
      var pgLbl = $$('[data-cat-pg]').find(function (el) { return el.getAttribute('data-cat-pg') === cat; });
      if (pgLbl) pgLbl.textContent = String(nextPg).padStart(2, '0') + ' / ' + String(totalPages).padStart(2, '0');
      grid.classList.remove('swap-out-l', 'swap-out-r');
      void grid.offsetWidth;
      grid.classList.add(dir > 0 ? 'swap-in-r' : 'swap-in-l');
    }).catch(function () {
      grid.classList.remove('swap-out-l', 'swap-out-r');
    }).then(function () {
      setTimeout(function () { grid.dataset.busy = '0'; grid.classList.remove('swap-in-r', 'swap-in-l'); }, 360);
    });
  }

  document.addEventListener('click', function (e) {
    var sw = e.target.closest('[data-cat-swap]');
    if (sw) {
      e.preventDefault();
      swapCategoryGrid(sw.getAttribute('data-cat-swap'), +(sw.getAttribute('data-dir') || 1));
      return;
    }
    var cv = e.target.closest('[data-cview]');
    if (cv) {
      e.preventDefault(); e.stopPropagation();
      var ph = cv.closest('.ph[data-card-imgs]');
      if (!ph) return;
      var imgs = [];
      try { imgs = JSON.parse(ph.getAttribute('data-card-imgs') || '[]'); } catch (_) {}
      if (imgs.length < 2) return;
      var idx = +(ph.getAttribute('data-card-idx') || 0);
      var dir = +(cv.getAttribute('data-cview') || 1);
      idx = (idx + dir + imgs.length) % imgs.length;
      ph.setAttribute('data-card-idx', String(idx));
      var mainImg = $('img.c-main', ph);
      if (mainImg) {
        mainImg.style.opacity = '0.28';
        mainImg.style.transform = 'scale(1.03)';
        setTimeout(function () {
          mainImg.src = imgs[idx];
          mainImg.style.opacity = '1';
          mainImg.style.transform = '';
        }, 110);
      }
      var altImg = $('img.c-alt', ph);
      if (altImg) altImg.src = imgs[(idx + 1) % imgs.length];
    }
  });

  /* touch swipe left/right inside any category grid */
  var touchStartX = 0, touchGrid = null;
  document.addEventListener('touchstart', function (e) {
    var g = e.target.closest('[data-cat-grid]');
    if (!g || !e.touches[0]) { touchGrid = null; return; }
    touchGrid = g; touchStartX = e.touches[0].clientX;
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!touchGrid || !e.changedTouches[0]) return;
    var dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 48) swapCategoryGrid(touchGrid.getAttribute('data-cat-grid'), dx < 0 ? 1 : -1);
    touchGrid = null;
  }, { passive: true });
  /* qty stepper */
  $$('[data-step]').forEach(function (b) {
    b.addEventListener('click', function () {
      var o = $('#qty'), max = +o.getAttribute('data-max') || 10;
      var next = Math.min(max, Math.max(1, (+o.textContent || 1) + (+b.dataset.step)));
      if (next === (+o.textContent || 1) && +b.dataset.step > 0) toast(max < 10 ? 'Only ' + max + ' in stock' : 'Maximum 10 per order', { error: true });
      o.textContent = next;
    });
  });
  /* live stock */
  var live = $('[data-live-stock]');
  if (live) api('/api/products/' + live.dataset.liveStock + '/summary').then(function (s) {
    live.textContent = s.stock < 1 ? 'Out of stock' : s.stock <= 5 ? 'Only ' + s.stock + ' left' : 'In stock';
    live.className = 'stock' + (s.stock < 1 ? ' out' : s.stock <= 5 ? ' low' : '');
  }).catch(function () {});

  /* shop filter input validation & auto-submit */
  var shopForm = $('#shop-filter-form');
  if (shopForm) {
    shopForm.addEventListener('submit', function (e) {
      var qIn = $('input[name="q"]', shopForm);
      if (qIn) qIn.value = qIn.value.trim().slice(0, 60);
      var mn = $('input[name="min"]', shopForm), mx = $('input[name="max"]', shopForm);
      if (mn && mn.value && (+mn.value < 1 || !Number.isFinite(+mn.value))) { e.preventDefault(); toast('Minimum price must be ₹1 or higher', { error: true }); mn.focus(); return; }
      if (mx && mx.value && (+mx.value < 1 || !Number.isFinite(+mx.value))) { e.preventDefault(); toast('Maximum price must be ₹1 or higher', { error: true }); mx.focus(); return; }
      if (mn && mx && mn.value && mx.value && +mn.value > +mx.value) {
        var tmp = mn.value; mn.value = mx.value; mx.value = tmp;
      }
    });
  }
  $$('select[data-auto], input[data-auto]').forEach(function (s) {
    s.addEventListener('change', function () {
      if (s.form) s.form.requestSubmit ? s.form.requestSubmit() : s.form.submit();
    });
  });

  /* cart & Savana coupon apply with animated ✓ / ✕ feedback */
  var cartSeq = 0;
  function renderCouponFeedback(ok, text) {
    var fb = $('#coupon-feedback');
    if (!fb) return;
    fb.hidden = false;
    fb.className = 'cpn-fb show ' + (ok ? 'is-ok cpn-pop' : 'is-err cpn-shake');
    fb.replaceChildren();
    var mk = document.createElement('span');
    mk.className = 'cpn-mark ' + (ok ? 'ok' : 'rej');
    mk.setAttribute('aria-hidden', 'true');
    mk.textContent = ok ? '✓' : '✕';
    var msg = document.createElement('span');
    msg.className = 'cpn-msg';
    msg.textContent = text;
    fb.appendChild(mk);
    fb.appendChild(msg);
    if (ok) {
      var clr = document.createElement('button');
      clr.type = 'button'; clr.className = 'cpn-clear';
      clr.setAttribute('data-clear-coupon', '');
      clr.setAttribute('aria-label', 'Remove coupon');
      clr.textContent = '×';
      fb.appendChild(clr);
    }
  }
  function refreshCart(onAfter) {
    var my = ++cartSeq;
    return fetch('/cart', { credentials: 'same-origin' }).then(function (r) { return r.text(); }).then(function (html) {
      if (my !== cartSeq) return;
      var doc = new DOMParser().parseFromString(html, 'text/html'), nw = $('#cart-root', doc), old = $('#cart-root');
      if (nw && old) { old.replaceWith(document.importNode(nw, true)); }
      var n = $('.bag .n', doc); if (n && $('.bag .n')) $('.bag .n').textContent = n.textContent;
      if (typeof onAfter === 'function') onAfter();
    });
  }
  function showCouponAppliedEffect(code, savedRs, pct, flatOff) {
    var prev = $('.eh-cpn-fx-bg'); if (prev) prev.remove();
    var bg = document.createElement('div');
    bg.className = 'eh-cpn-fx-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true');
    var card = document.createElement('div'); card.className = 'eh-cpn-fx-card';
    var conf = document.createElement('div'); conf.className = 'eh-cpn-confetti'; conf.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 14; i++) conf.appendChild(document.createElement('i'));
    var burst = document.createElement('div'); burst.className = 'eh-cpn-fx-burst';
    var ring = document.createElement('div'); ring.className = 'eh-cpn-fx-ring';
    var badge = document.createElement('div'); badge.className = 'eh-cpn-fx-badge';
    var ns = 'http://www.w3.org/2000/svg';
    var chkSvg = document.createElementNS(ns, 'svg');
    chkSvg.setAttribute('width', '34'); chkSvg.setAttribute('height', '34'); chkSvg.setAttribute('viewBox', '0 0 24 24');
    chkSvg.setAttribute('fill', 'none'); chkSvg.setAttribute('stroke', '#ffffff'); chkSvg.setAttribute('stroke-width', '3');
    chkSvg.setAttribute('stroke-linecap', 'round'); chkSvg.setAttribute('stroke-linejoin', 'round'); chkSvg.setAttribute('aria-hidden', 'true');
    var chkPath = document.createElementNS(ns, 'path'); chkPath.setAttribute('d', 'M5 13l4 4L19 7');
    chkSvg.appendChild(chkPath);
    badge.appendChild(chkSvg);
    burst.appendChild(ring); burst.appendChild(badge);
    var pill = document.createElement('div'); pill.className = 'eh-cpn-fx-pill'; pill.textContent = "'" + code + "' APPLIED";
    var totalSave = (+savedRs || 0) + (+flatOff || 0);
    var h = document.createElement('h2'); h.className = 'eh-cpn-fx-save';
    h.textContent = totalSave ? ('Yay! ₹' + totalSave + ' saved') : (savedRs ? ('₹' + savedRs + ' saved!') : 'Coupon applied!');
    var sub = document.createElement('p'); sub.className = 'eh-cpn-fx-sub';
    sub.textContent = (savedRs ? ('₹' + savedRs + (pct ? ' (' + pct + '% off)' : '') + ' coupon savings') : 'Instant coupon savings')
      + (flatOff ? (' + ₹' + flatOff + ' automatic bag discount applied.') : ' unlocked on your shopping bag.');
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'eh-cpn-fx-btn'; btn.textContent = 'YAY, THANKS!';
    var timer = 0;
    var close = function () {
      if (timer) clearTimeout(timer);
      bg.classList.remove('open');
      setTimeout(function () { bg.remove(); }, 200);
    };
    btn.addEventListener('click', close);
    bg.addEventListener('click', function (ev) { if (ev.target === bg) close(); });
    card.appendChild(conf); card.appendChild(burst); card.appendChild(pill); card.appendChild(h); card.appendChild(sub); card.appendChild(btn);
    bg.appendChild(card); document.body.appendChild(bg);
    requestAnimationFrame(function () { bg.classList.add('open'); btn.focus(); });
    timer = setTimeout(close, 3600);
  }
  function submitCouponCode(codeRaw, triggerBtn) {
    var code = String(codeRaw || '').trim().toUpperCase();
    if (!code || code.length >= 10 || !/^[A-Z0-9]{2,9}$/.test(code)) {
      renderCouponFeedback(false, 'Rejected: coupon code must be 2 to 9 letters/numbers.');
      return;
    }
    var gotoCart = triggerBtn && triggerBtn.hasAttribute('data-goto-cart');
    api('/api/cart/coupon', { code: code }).then(function (res) {
      var pct = (res.totals && res.totals.couponPct) || (res.coupon && res.coupon.discount_pct) || '';
      var rs = (res.totals && res.totals.couponDiscount) || (res.coupon && res.coupon.discount_rs) || '';
      var flatOff = (res.totals && res.totals.flatDiscount) || 0;
      var okMsg = code + ' applied' + (rs ? (' · Saved ₹' + rs + (pct ? ' (' + pct + '% off)' : '')) : '');
      showCouponAppliedEffect(code, rs, pct, flatOff);
      if ($('#cart-root')) {
        refreshCart(function () { renderCouponFeedback(true, okMsg); });
      } else {
        renderCouponFeedback(true, okMsg);
        $$('[data-coupon-card]').forEach(function (card) {
          var hit = card.getAttribute('data-coupon-card') === code;
          card.classList.toggle('is-applied', hit);
          var chk = $('.sv-t-check', card);
          if (chk) { chk.classList.toggle('on', hit); chk.textContent = hit ? '✓' : '○'; }
          var btn = $('.sv-use-btn', card);
          if (btn) btn.textContent = hit ? '✓ Applied in Bag' : 'Tap Key to Apply →';
        });
        toast('✓ ' + okMsg, gotoCart ? { href: '/cart', label: 'Open Bag' } : {});
      }
    }).catch(function (err) {
      renderCouponFeedback(false, err.message || 'Coupon is expired or invalid.');
      var cIn = $('#coupon-code-in');
      if (cIn) { cIn.classList.remove('bad'); void cIn.offsetWidth; cIn.classList.add('bad'); }
      toast('✕ ' + (err.message || 'Coupon rejected'), { error: true });
    });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-set]'); if (b) {
      e.preventDefault();
      var q = +b.dataset.qty, line = b.closest('.hm-row, .cart-row, .line');
      if (line) {
        if (q === 0) { if (!reduce) line.classList.add('out'); else line.hidden = true; }
        else { var o = $('output', line); if (o) o.textContent = q; }
      }
      api('/api/cart/set', { id: +b.dataset.set, qty: q })
        .then(refreshCart)
        .catch(function (er) { if (line) { line.classList.remove('out'); line.hidden = false; } toast(er.message, { error: true }); refreshCart().catch(function () {}); });
      return;
    }
    var ap = e.target.closest('[data-apply-coupon]');
    if (ap) {
      e.preventDefault();
      var code = ap.getAttribute('data-apply-coupon');
      var inEl = $('#coupon-code-in');
      if (inEl) inEl.value = code;
      submitCouponCode(code, ap);
      return;
    }
    var cl = e.target.closest('[data-clear-coupon]');
    if (cl) {
      e.preventDefault();
      api('/api/cart/coupon', { code: '' }).then(function () { refreshCart(); toast('Coupon removed'); });
    }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.closest('#coupon-form'); if (!f) return;
    e.preventDefault();
    submitCouponCode(f.code.value);
  });

  /* checkout form + Geoapify Detect My Location & Validate */
  var chk = $('#checkout-form');
  var geoDetect = $('#geo-detect-btn'), geoVerify = $('#geo-verify-btn'), geoStatus = $('#geo-status');
  function setGeoStatus(kind, msg) {
    if (!geoStatus) return;
    geoStatus.hidden = false;
    geoStatus.className = 'full geo-status ' + (kind === 'ok' ? 'is-ok' : kind === 'err' ? 'is-err' : 'is-wait');
    geoStatus.textContent = (kind === 'ok' ? '✓ ' : kind === 'err' ? '✕ ' : '') + msg;
  }
  function fillGeoPlace(loc) {
    if (!chk || !loc) return;
    if (loc.line1 && !$('[name="line1"]', chk).value.trim()) $('[name="line1"]', chk).value = loc.line1;
    else if (loc.line1) $('[name="line1"]', chk).value = loc.line1;
    if (loc.city) $('[name="city"]', chk).value = loc.city;
    if (loc.state) $('[name="state"]', chk).value = loc.state;
    if (loc.pin) $('[name="pin"]', chk).value = loc.pin;
    setGeoStatus('ok', 'Location detected via Geoapify' + (loc.formatted ? ' (' + loc.formatted + ')' : ''));
  }
  if (geoDetect && chk) {
    geoDetect.addEventListener('click', function () {
      geoDetect.disabled = true;
      setGeoStatus('wait', 'Detecting your live location…');
      var useIpFallback = function () {
        api('/api/geo/reverse?mode=ip').then(function (r) { fillGeoPlace(r.location); })
          .catch(function (er) { setGeoStatus('err', er.message || 'Location detection failed'); })
          .then(function () { geoDetect.disabled = false; });
      };
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(function (pos) {
          api('/api/geo/reverse?lat=' + encodeURIComponent(pos.coords.latitude) + '&lon=' + encodeURIComponent(pos.coords.longitude))
            .then(function (r) { fillGeoPlace(r.location); geoDetect.disabled = false; })
            .catch(useIpFallback);
        }, useIpFallback, { enableHighAccuracy: true, timeout: 5500, maximumAge: 60000 });
      } else {
        useIpFallback();
      }
    });
  }
  if (geoVerify && chk) {
    geoVerify.addEventListener('click', function () {
      var body = {
        line1: $('[name="line1"]', chk).value.trim(),
        city: $('[name="city"]', chk).value.trim(),
        state: $('[name="state"]', chk).value.trim(),
        pin: $('[name="pin"]', chk).value.trim(),
      };
      geoVerify.disabled = true;
      setGeoStatus('wait', 'Verifying address with Geoapify…');
      api('/api/geo/validate', body).then(function (r) {
        if (r.valid) setGeoStatus('ok', 'Verified: ' + ((r.normalized && r.normalized.formatted) || (body.city + ' ' + body.pin)));
        else setGeoStatus('err', r.reason || 'Address could not be verified');
      }).catch(function (er) {
        setGeoStatus('err', er.message || 'Validation failed');
      }).then(function () { geoVerify.disabled = false; });
    });
  }

  /* white full-screen loading screen */
  var loadEl;
  function showLoading() {
    if (loadEl) return;
    loadEl = document.createElement('div'); loadEl.className = 'payload'; loadEl.setAttribute('role', 'status'); loadEl.setAttribute('aria-live', 'polite');
    var im = document.createElement('img'); im.src = '/img/loading.png'; im.alt = ''; im.width = 256; im.height = 256; im.decoding = 'async';
    var tx = document.createElement('p'); tx.textContent = 'Taking you to secure payment…';
    loadEl.appendChild(im); loadEl.appendChild(tx); document.body.appendChild(loadEl);
    requestAnimationFrame(function () { loadEl.classList.add('on'); });
  }
  function hideLoading() { if (!loadEl) return; var el = loadEl; loadEl = null; el.classList.remove('on'); setTimeout(function () { el.remove(); }, 180); }

  if (chk) { var pre = new Image(); pre.src = '/img/loading.png'; }
  if (chk) chk.addEventListener('submit', function (e) {
    e.preventDefault();
    var body = {};
    new FormData(chk).forEach(function (v, k) { body[k] = String(v || '').trim(); });
    var digits = (body.phone || '').replace(/\D/g, '');
    if (!body.name || body.name.length < 2) { toast('Please enter a valid recipient name', { error: true }); $('[name="name"]', chk).focus(); return; }
    if (digits.length < 7 || digits.length > 15) { toast('Please enter a valid phone number (7–15 digits)', { error: true }); $('[name="phone"]', chk).focus(); return; }
    if (!body.line1 || body.line1.length < 4 || !body.city || body.city.length < 2 || !body.state || body.state.length < 2 || !/^[A-Za-z0-9\- ]{4,10}$/.test(body.pin || '')) {
      setGeoStatus('err', 'Complete street address, city, state, and a valid PIN/postal code before paying.');
      toast('Complete valid shipping address details', { error: true });
      return;
    }
    if (body.gstin) {
      body.gstin = body.gstin.replace(/\s+/g, '').toUpperCase();
      if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(body.gstin)) {
        toast('Enter a valid 15-character GSTIN or leave it blank', { error: true });
        $('[name="gstin"]', chk).focus();
        return;
      }
    }

    var btn = $('button[type=submit]', chk);
    if (btn.disabled) return; btn.disabled = true; btn.setAttribute('data-label', btn.textContent); btn.textContent = 'Verifying location & order…';
    var resetBtn = function () { btn.disabled = false; btn.textContent = btn.getAttribute('data-label') || 'Pay online'; };
    showLoading();
    var minWait = new Promise(function (ok) { setTimeout(ok, 650); });
    Promise.all([api('/api/checkout', body), minWait]).then(function (res) {
      var r = res[0];
      if (r.provider === 'razorpay' && r.razorpay) {
        hideLoading();
        if (typeof window.Razorpay !== 'function') throw new Error('Razorpay checkout did not load. Please refresh and retry.');
        var settled = false;
        var rzp = new window.Razorpay({
          key: r.razorpay.key,
          amount: r.razorpay.amount,
          currency: r.razorpay.currency,
          name: r.razorpay.name,
          description: r.razorpay.description,
          order_id: r.razorpay.orderId,
          prefill: r.razorpay.prefill,
          theme: { color: '#111111' },
          handler: function (resp) {
            settled = true;
            showLoading();
            api('/api/checkout/razorpay/verify', {
              orderNo: r.orderNo,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
            }).then(function (v) {
              location.href = v.redirectUrl || ('/orders/' + r.orderNo);
            }).catch(function (err) {
              hideLoading(); toast(err.message, { error: true }); resetBtn();
            });
          },
          modal: {
            ondismiss: function () {
              if (settled) return;
              api('/api/checkout/razorpay/cancel', { orderNo: r.orderNo }).catch(function () {});
              toast('Payment cancelled. Your bag is still saved.', { error: true });
              resetBtn();
            },
          },
        });
        rzp.on('payment.failed', function (ev) {
          toast((ev && ev.error && ev.error.description) || 'Payment failed. Please try again.', { error: true });
        });
        rzp.open();
        return;
      }
      if (r.checkoutUrl) { location.href = r.checkoutUrl; return; }
      throw new Error('Could not start payment. Please try again.');
    }).catch(function (er) {
      hideLoading();
      if (er.data && (er.data.field === 'geo' || er.data.field === 'pin')) setGeoStatus('err', er.message);
      toast(er.message, { error: true });
      resetBtn();
    });
  });

  if (/[?&]e=payment_failed/.test(location.search)) toast('Payment was not completed. You have not been charged; please try again.', { error: true });
  if (/[?&]e=payment_cancelled/.test(location.search)) toast('Payment cancelled. Your bag is still saved.', { error: true });
  window.addEventListener('pageshow', function (ev) {
    if (!ev.persisted) return;
    hideLoading();
    if (chk) { var b = $('button[type=submit]', chk); if (b) { b.disabled = false; if (b.getAttribute('data-label')) b.textContent = b.getAttribute('data-label'); } }
    api('/api/me').then(function (r) { var c = $('.bag .n'); if (c && r.ctx) c.textContent = r.ctx.cartCount || 0; }).catch(function () {});
  });

  /* order tracking page: Rupee / Dollar toggle + receipt close/reopen */
  var trkRoot = $('.trk-page');
  if (trkRoot) {
    var cToggle = $('[data-curr-toggle]', trkRoot);
    if (cToggle) cToggle.addEventListener('click', function () {
      var next = trkRoot.getAttribute('data-curr-mode') === 'usd' ? 'inr' : 'usd';
      trkRoot.setAttribute('data-curr-mode', next);
      cToggle.textContent = next === 'usd' ? 'Show in ₹ INR' : 'Show in $ USD';
      $$('[data-inr][data-usd]', trkRoot).forEach(function (el) {
        el.textContent = el.getAttribute('data-' + next) || el.textContent;
      });
    });
    var rcptStage = $('#rcpt-stage', trkRoot), rcptClose = $('#rcpt-close', trkRoot), rcptOpen = $('#rcpt-open', trkRoot);
    if (rcptStage && rcptClose) {
      rcptClose.addEventListener('click', function () { rcptStage.hidden = true; if (rcptOpen) rcptOpen.hidden = false; });
      if (rcptOpen) rcptOpen.addEventListener('click', function () { rcptStage.hidden = false; rcptOpen.hidden = true; });
    }
  }

  /* floating "help" AI assistant (Vue 3 reactive app via jsDelivr CDN, fallback vanilla if offline) */
  var vueHelpHost = $('#vue-help-root');
  if (vueHelpHost && window.Vue && typeof window.Vue.createApp === 'function') {
    var V = window.Vue;
    var quickPrompts = [
      { label: 'Reward coupons', q: 'How do I earn and apply reward coupons?' },
      { label: 'Delivery time', q: 'How long does delivery take and how can I track it?' },
      { label: 'Shoe picks', q: 'Recommend trending shoes or vintage pieces.' }
    ];
    V.createApp({
      setup: function () {
        var open = V.ref(false);
        var busy = V.ref(false);
        var draft = V.ref('');
        var msgs = V.ref([{ id: 1, role: 'bot', err: false, text: 'Hi! Ask about flat ₹50 bag off, Savana reward coupons, sizing, Geoapify address check, or order tracking.' }]);
        var hist = [];
        var msgSeq = 1;
        var msgsRef = V.ref(null);
        var inRef = V.ref(null);

        function scrollBottom() {
          V.nextTick(function () {
            if (msgsRef.value) msgsRef.value.scrollTop = msgsRef.value.scrollHeight;
          });
        }
        function toggleHelp(val) {
          open.value = val === undefined ? !open.value : !!val;
          if (open.value) setTimeout(function () { if (inRef.value) inRef.value.focus(); }, 40);
        }
        function askHelp(q) {
          var text = String(q || '').trim();
          if (text.length < 2) { toast('Type at least 2 characters', { error: true }); return; }
          if (busy.value) return;
          busy.value = true;
          msgs.value.push({ id: ++msgSeq, role: 'usr', err: false, text: text });
          var botId = ++msgSeq;
          msgs.value.push({ id: botId, role: 'bot', err: false, text: 'Thinking…' });
          scrollBottom();
          api('/api/help', { message: text, history: hist }).then(function (r) {
            var reply = r.reply || 'Here to help!';
            var item = msgs.value.find(function (m) { return m.id === botId; });
            if (item) item.text = reply;
            hist.push({ role: 'user', content: text }, { role: 'assistant', content: reply });
            if (hist.length > 8) hist = hist.slice(-8);
          }).catch(function (er) {
            var item = msgs.value.find(function (m) { return m.id === botId; });
            if (item) { item.err = true; item.text = er.message || 'Assistant is unavailable right now.'; }
          }).then(function () {
            busy.value = false;
            scrollBottom();
          });
        }
        function onEsc(e) { if (e.key === 'Escape' && open.value) toggleHelp(false); }
        V.onMounted(function () { document.addEventListener('keydown', onEsc); });
        V.onUnmounted(function () { document.removeEventListener('keydown', onEsc); });

        return function () {
          return V.h(V.Fragment, null, [
            V.h('button', {
              type: 'button', class: 'help-fab', id: 'help-fab',
              'aria-label': 'help', 'aria-expanded': String(open.value), 'aria-controls': 'help-box',
              onClick: function () { toggleHelp(); }
            }, [
              V.h('img', { src: '/img/help-bot.svg', alt: '', width: 15, height: 15, decoding: 'async' }),
              V.h('span', null, 'help')
            ]),
            V.h('section', { class: 'help-box', id: 'help-box', 'aria-label': 'Help assistant', hidden: !open.value }, [
              V.h('header', { class: 'help-hdr' }, [
                V.h('div', { class: 'help-id' }, [
                  V.h('img', { src: '/img/help-bot.svg', alt: '', width: 20, height: 20, decoding: 'async' }),
                  V.h('div', null, [V.h('b', null, 'EternalHouse Help'), V.h('span', null, 'AI Shopping Assistant')])
                ]),
                V.h('button', { type: 'button', class: 'help-close', id: 'help-close', 'aria-label': 'Close help', onClick: function () { toggleHelp(false); } }, '×')
              ]),
              V.h('div', { class: 'help-msgs', id: 'help-msgs', role: 'log', 'aria-live': 'polite', ref: msgsRef },
                msgs.value.map(function (m) {
                  return V.h('div', { key: m.id, class: 'help-msg ' + (m.role === 'usr' ? 'usr' : 'bot') + (m.err ? ' err' : '') }, m.text);
                })
              ),
              V.h('div', { class: 'help-chips' }, quickPrompts.map(function (c) {
                return V.h('button', { key: c.label, type: 'button', 'data-help-q': c.q, onClick: function () { askHelp(c.q); } }, c.label);
              })),
              V.h('form', {
                class: 'help-form', id: 'help-form', novalidate: true,
                onSubmit: function (e) {
                  e.preventDefault();
                  var v = draft.value.trim();
                  if (v.length < 2) { toast('Ask a brief question first', { error: true }); if (inRef.value) inRef.value.focus(); return; }
                  draft.value = '';
                  askHelp(v);
                }
              }, [
                V.h('input', {
                  type: 'text', class: 'help-in', id: 'help-in', placeholder: 'Ask anything...',
                  minlength: 2, maxlength: 400, autocomplete: 'off', required: true, ref: inRef,
                  value: draft.value, onInput: function (e) { draft.value = e.target.value; }
                }),
                V.h('button', { type: 'submit', class: 'help-send', 'aria-label': 'Send message', disabled: busy.value }, '→')
              ])
            ])
          ]);
        };
      }
    }).mount(vueHelpHost);
  } else {
    var hFab = $('#help-fab'), hBox = $('#help-box'), hClose = $('#help-close'), hMsgs = $('#help-msgs'), hForm = $('#help-form'), hIn = $('#help-in');
    var hHist = [];
    if (hFab && hBox && hMsgs && hForm && hIn) {
      var toggleHelp = function (open) {
        var next = open === undefined ? hBox.hidden : open;
        hBox.hidden = !next;
        hFab.setAttribute('aria-expanded', String(next));
        if (next) setTimeout(function () { hIn.focus(); }, 40);
      };
      var addMsg = function (role, text, isErr) {
        var d = document.createElement('div');
        d.className = 'help-msg ' + (role === 'user' ? 'usr' : 'bot') + (isErr ? ' err' : '');
        d.textContent = text;
        hMsgs.appendChild(d);
        hMsgs.scrollTop = hMsgs.scrollHeight;
        return d;
      };
      var askHelp = function (q) {
        var text = String(q || '').trim();
        if (text.length < 2) { toast('Type at least 2 characters', { error: true }); return; }
        addMsg('user', text);
        var btn = $('.help-send', hForm);
        if (btn) btn.disabled = true;
        var waitEl = addMsg('bot', 'Thinking…');
        api('/api/help', { message: text, history: hHist }).then(function (r) {
          waitEl.textContent = r.reply || 'Here to help!';
          hHist.push({ role: 'user', content: text }, { role: 'assistant', content: waitEl.textContent });
          if (hHist.length > 8) hHist = hHist.slice(-8);
        }).catch(function (er) {
          waitEl.classList.add('err');
          waitEl.textContent = er.message || 'Assistant is unavailable right now.';
        }).then(function () {
          if (btn) btn.disabled = false;
          hMsgs.scrollTop = hMsgs.scrollHeight;
        });
      };
      hFab.addEventListener('click', function () { toggleHelp(); });
      if (hClose) hClose.addEventListener('click', function () { toggleHelp(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !hBox.hidden) toggleHelp(false); });
      $$('[data-help-q]').forEach(function (b) {
        b.addEventListener('click', function () { askHelp(b.getAttribute('data-help-q')); });
      });
        hForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var v = hIn.value.trim();
          if (v.length < 2) { toast('Ask a brief question first', { error: true }); hIn.focus(); return; }
          hIn.value = '';
          askHelp(v);
        });
      }
    }

  /* 6-digit email OTP password change flow (login modal & signed-in /account page) */
  function makeSealSvg(ok) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '64'); svg.setAttribute('height', '64'); svg.setAttribute('viewBox', '0 0 64 64');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M32 4c3.5 0 6.1 3.1 9.3 4.4s7-.2 9.4 2.2 1 6.2 2.3 9.4S58 28.5 58 32s-3.1 6.1-4.4 9.3.2 7-2.2 9.4-6.2 1-9.4 2.3S35.5 58 32 58s-6.1-3.1-9.3-4.4-7 .2-9.4-2.2-1-6.2-2.3-9.4S6 35.5 6 32s3.1-6.1 4.4-9.3-.2-7 2.2-9.4 6.2-1 9.4-2.3S28.5 4 32 4z');
    p.setAttribute('fill', ok ? '#bcf56d' : '#fecaca');
    var mark = document.createElementNS(ns, 'path');
    mark.setAttribute('d', ok ? 'M23 32.5l6.2 6.2L41.5 26' : 'M24.5 24.5l15 15M39.5 24.5l-15 15');
    mark.setAttribute('fill', 'none');
    mark.setAttribute('stroke', ok ? '#14532d' : '#991b1b');
    mark.setAttribute('stroke-width', '4.2');
    mark.setAttribute('stroke-linecap', 'round');
    mark.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(p); svg.appendChild(mark);
    return svg;
  }
  function showResultPopup(opts) {
    opts = opts || {};
    var prev = $('.eh-modal-bg'); if (prev) prev.remove();
    var bg = document.createElement('div'); bg.className = 'eh-modal-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true');
    var card = document.createElement('div'); card.className = 'eh-modal-card';
    var seal = document.createElement('div'); seal.className = 'eh-modal-seal'; seal.appendChild(makeSealSvg(!!opts.ok));
    var h = document.createElement('h2'); h.className = 'eh-modal-title'; h.textContent = opts.title || (opts.ok ? 'Success' : 'Failed');
    var msg = document.createElement('p'); msg.className = 'eh-modal-msg'; msg.textContent = opts.msg || '';
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'eh-modal-done'; btn.textContent = opts.btnText || 'Done';
    var close = function () {
      bg.classList.remove('open');
      setTimeout(function () { bg.remove(); }, 180);
      if (typeof opts.onDone === 'function') opts.onDone();
    };
    btn.addEventListener('click', close);
    bg.addEventListener('click', function (ev) { if (ev.target === bg) close(); });
    card.appendChild(seal); card.appendChild(h); card.appendChild(msg); card.appendChild(btn);
    bg.appendChild(card); document.body.appendChild(bg);
    requestAnimationFrame(function () { bg.classList.add('open'); btn.focus(); });
  }

  $$('[data-otp-flow]').forEach(function (flow) {
    var toggleBtn = $('[data-otp-toggle]', flow);
    var panel = $('[data-otp-panel]', flow);
    var reqForm = $('[data-otp-request]', flow);
    var resetForm = $('[data-otp-reset]', flow);
    var msgBox = $('[data-otp-msg]', flow);
    var sendBtn = $('[data-otp-send-btn]', flow);
    var saveBtn = $('[data-otp-save-btn]', flow);

    function showMsg(text, isErr) {
      if (!msgBox) return;
      msgBox.textContent = text;
      msgBox.classList.toggle('err', !!isErr);
      msgBox.hidden = false;
    }

    if (toggleBtn && panel) {
      toggleBtn.addEventListener('click', function () {
        var nextOpen = panel.hidden;
        panel.hidden = !nextOpen;
        toggleBtn.setAttribute('aria-expanded', String(nextOpen));
      });
    }

    if (reqForm) {
      reqForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var emailIn = reqForm.elements.email;
        var email = String((emailIn && emailIn.value) || '').trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
          showMsg('Enter a valid registered email address first.', true);
          showResultPopup({ ok: false, title: 'Invalid Email', msg: 'Please enter a valid registered email address.' });
          if (emailIn && emailIn.focus) emailIn.focus();
          return;
        }
        var prevTxt = sendBtn ? sendBtn.textContent : '';
        if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = 'Sending OTP…'; }
        api('/auth/password-otp/request', { email: email }).then(function (r) {
          showMsg(r.message || '6-digit OTP sent to your email. Enter it below.', false);
          if (resetForm) {
            resetForm.hidden = false;
            var otpIn = resetForm.elements.otp;
            if (otpIn && otpIn.focus) otpIn.focus();
          }
          toast('6-digit OTP sent to ' + (r.email || email));
          if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = 'Resend 6-Digit OTP'; }
        }).catch(function (er) {
          var errTxt = er.message || 'Could not send OTP right now.';
          showMsg(errTxt, true);
          showResultPopup({ ok: false, title: 'Failed to Send OTP', msg: errTxt });
          if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = prevTxt || 'Send 6-Digit OTP'; }
        });
      });
    }

    if (resetForm) {
      resetForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var reqEmail = reqForm && reqForm.elements.email ? reqForm.elements.email.value : '';
        var resetEmailIn = resetForm.elements.email;
        var email = String((resetEmailIn && resetEmailIn.value) || reqEmail || '').trim();
        var otp = String((resetForm.elements.otp && resetForm.elements.otp.value) || '').trim();
        var newPassword = String((resetForm.elements.newPassword && resetForm.elements.newPassword.value) || '');
        var confirmPassword = String((resetForm.elements.confirmPassword && resetForm.elements.confirmPassword.value) || '');

        if (!/^\d{6}$/.test(otp)) {
          var otpErr = 'Enter the exact 6-digit OTP sent to your email.';
          showMsg(otpErr, true);
          showResultPopup({ ok: false, title: 'Password Change Failed', msg: otpErr });
          if (resetForm.elements.otp) resetForm.elements.otp.focus();
          return;
        }
        if (newPassword.length < 8) {
          var lenErr = 'New password must be at least 8 characters long.';
          showMsg(lenErr, true);
          showResultPopup({ ok: false, title: 'Password Change Failed', msg: lenErr });
          if (resetForm.elements.newPassword) resetForm.elements.newPassword.focus();
          return;
        }
        if (newPassword !== confirmPassword) {
          var misErr = 'New password and Confirm password do not match.';
          showMsg(misErr, true);
          showResultPopup({ ok: false, title: 'Password Change Failed', msg: misErr });
          if (resetForm.elements.confirmPassword) resetForm.elements.confirmPassword.focus();
          return;
        }

        var prevSave = saveBtn ? saveBtn.textContent : '';
        if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Updating…'; }
        api('/auth/password-otp/reset', { email: email, otp: otp, newPassword: newPassword, confirmPassword: confirmPassword }).then(function (r) {
          var okMsg = r.message || 'Your password has been changed cleanly.';
          showMsg(okMsg, false);
          resetForm.reset();
          if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = prevSave || 'Update Password'; }
          showResultPopup({
            ok: true,
            title: 'Password Updated',
            msg: okMsg,
            onDone: function () {
              if (location.pathname === '/login') location.href = '/';
            },
          });
        }).catch(function (er) {
          var failMsg = er.message || 'Password change failed. Check your 6-digit OTP and try again.';
          showMsg(failMsg, true);
          if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = prevSave || 'Update Password'; }
          showResultPopup({
            ok: false,
            title: 'Password Change Failed',
            msg: failMsg,
          });
        });
      });
    }
  });

  /* Manual user signup & Sign In / Create Account tabs on /login */
  $$('[data-auth-root]').forEach(function (root) {
    var tabs = $$('[data-auth-tab]', root);
    var panels = $$('[data-auth-panel]', root);
    var hEl = $('[data-auth-heading]', root);
    var sEl = $('[data-auth-sub]', root);

    function activateTab(mode) {
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-auth-tab') === mode;
        t.classList.toggle('on', on);
        t.setAttribute('aria-selected', String(on));
      });
      panels.forEach(function (p) {
        p.hidden = p.getAttribute('data-auth-panel') !== mode;
      });
      if (hEl) hEl.textContent = mode === 'signup' ? 'Create your account' : 'Welcome back';
      if (sEl) sEl.textContent = mode === 'signup'
        ? 'Join EternalHouse to unlock member perks, coupons, and live order tracking.'
        : 'Sign in or create an account to save your bag, track orders and check out.';
    }

    tabs.forEach(function (t) {
      t.addEventListener('click', function () {
        activateTab(t.getAttribute('data-auth-tab'));
      });
    });

    var suForm = $('[data-signup-form]', root);
    var suMsg = $('[data-signup-msg]', root);
    var suBtn = $('[data-signup-btn]', root);
    function showSuMsg(txt, err) {
      if (!suMsg) return;
      suMsg.textContent = txt;
      suMsg.classList.toggle('err', !!err);
      suMsg.hidden = false;
    }

    if (suForm) {
      suForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var username = String((suForm.elements.username && suForm.elements.username.value) || '').trim().replace(/\s+/g, ' ');
        var email = String((suForm.elements.email && suForm.elements.email.value) || '').trim();
        var phone = String((suForm.elements.phone && suForm.elements.phone.value) || '').trim().replace(/\s+/g, ' ');
        var phoneDigits = phone.replace(/\D/g, '');
        var password = String((suForm.elements.password && suForm.elements.password.value) || '');
        var confirmPassword = String((suForm.elements.confirmPassword && suForm.elements.confirmPassword.value) || '');
        var nextUrl = suForm.getAttribute('data-next') || '/';

        var failField = function (msg, fieldName) {
          showSuMsg(msg, true);
          toast(msg, { error: true });
          if (suForm.elements[fieldName] && suForm.elements[fieldName].focus) suForm.elements[fieldName].focus();
        };

        if (username.length < 3 || username.length > 30 || !/^[A-Za-z0-9][A-Za-z0-9._\- ]{1,28}[A-Za-z0-9]$/.test(username)) {
          return failField('Username must be 3–30 chars (letters, numbers, dots, underscores, hyphens).', 'username');
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
          return failField('Please enter a valid email address.', 'email');
        }
        if (!/^[0-9+\-() ]{10,18}$/.test(phone) || phoneDigits.length < 10 || phoneDigits.length > 15 || /^(\d)\1{6,}$/.test(phoneDigits)) {
          return failField('Enter a valid 10–15 digit phone number.', 'phone');
        }
        if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
          return failField('Password must be at least 8 characters with letters and numbers.', 'password');
        }
        if (password !== confirmPassword) {
          return failField('Password and confirm password do not match.', 'confirmPassword');
        }

        var prevTxt = suBtn ? suBtn.textContent : '';
        if (suBtn) { suBtn.disabled = true; suBtn.textContent = 'Creating account…'; }
        api('/auth/signup', {
          username: username,
          email: email,
          phone: phone,
          password: password,
          confirmPassword: confirmPassword,
          next: nextUrl,
        }).then(function (r) {
          var okTxt = r.message || ('Welcome to EternalHouse, ' + username + '!');
          showSuMsg(okTxt, false);
          if (suBtn) { suBtn.disabled = false; suBtn.textContent = prevTxt || 'Create Account'; }
          showResultPopup({
            ok: true,
            title: 'Welcome, ' + ((r.user && r.user.name) || username),
            msg: okTxt,
            btnText: 'Start Shopping →',
            onDone: function () { location.href = r.next || nextUrl || '/'; },
          });
        }).catch(function (er) {
          var errTxt = er.message || 'Could not create account. Please check your details.';
          showSuMsg(errTxt, true);
          if (suBtn) { suBtn.disabled = false; suBtn.textContent = prevTxt || 'Create Account'; }
          showResultPopup({ ok: false, title: 'Signup Failed', msg: errTxt });
        });
      });
    }
  });
})();
