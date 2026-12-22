/* VAreCrazy CSS Graphic Engine v0.1 — thin JS layer (DEMO, not wired into the game).
   Pure presentation: never touches game state, rules, card data, DB or API.
   1) CONFIG   data-driven tokens (elements / rarities / environments)  → injected as CSS variables
   2) card()   builds card markup from a plain object (escape-safe)
   3) fx       plays battle effects on any element, cleans itself up
   4) tilt     pointer-driven card tilt/foil (high tier only)
   5) quality  auto tier (device + live FPS probe), off-screen pausing, reduced-motion */
(function (root) {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clampHex = s => (/^#[0-9a-fA-F]{3,8}$/.test(String(s)) ? String(s) : null);
  const safeId = s => (/^[a-z][a-z0-9-]{0,24}$/.test(String(s)) ? String(s) : null);

  /* ───── 1 · CONFIG (the single source of truth the Owner / CMS can edit) ───── */
  const DEFAULT_CONFIG = {
    version: 1,
    elements: {
      fire:      { c: '#ff6a2a', hi: '#ffd08a', lo: '#6a1a05', glyph: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 2 2 3 1-3 1-6 1-9z' },
      water:     { c: '#2f8fff', hi: '#a8dcff', lo: '#08265a', glyph: 'M12 2S5 10 5 15a7 7 0 0 0 14 0C19 10 12 2 12 2z' },
      lightning: { c: '#ffd62a', hi: '#fffbc2', lo: '#5a4600', glyph: 'M13 2L4 14h6l-1 8 9-12h-6z' },
      earth:     { c: '#b9803f', hi: '#ecc88f', lo: '#40260c', glyph: 'M3 19l4-10 5-5 6 5 3 10z' },
      nature:    { c: '#4fd05f', hi: '#c4f5b8', lo: '#0e3d16', glyph: 'M20 4C10 4 4 9 4 16c0 2 1 4 1 4s1-6 6-9c-3 3-4 7-4 9 9 0 13-7 13-16z' },
      poison:    { c: '#9be02a', hi: '#e0ff9a', lo: '#2f4a05', glyph: 'M12 3a8 8 0 0 0-5 14v3h3v-2h4v2h3v-3A8 8 0 0 0 12 3z' },
      alchemy:   { c: '#e070d8', hi: '#ffc6f8', lo: '#4d1049', glyph: 'M9 3h6v2h-1v5l5 9a2 2 0 0 1-2 3H7a2 2 0 0 1-2-3l5-9V5H9z' },
      dark:      { c: '#7c4fc0', hi: '#cdb3ff', lo: '#1a0b33', glyph: 'M15 3a9 9 0 1 0 6 14A8 8 0 0 1 15 3z' },
      holy:      { c: '#fff3c4', hi: '#ffffff', lo: '#8a7430', glyph: 'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z' },
      wind:      { c: '#4fd6c4', hi: '#c2fff4', lo: '#0a403a', glyph: 'M3 7h11a3 3 0 1 0-3-3v1H9V4a5 5 0 1 1 5 5H3zM3 12h15a4 4 0 1 1-4 4h2a2 2 0 1 0 2-2H3zM3 17h7v2H3z' },
      physical:  { c: '#c9ced8', hi: '#ffffff', lo: '#3c4252', glyph: 'M5 3l7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z' },
      neutral:   { c: '#b8a68a', hi: '#f0e4cc', lo: '#473d2b', glyph: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10z' }
    },
    rarities: ['common', 'board', 'rare', 'mythic'],
    environments: {
      obsidian: { e1: '#241d30', e2: '#08060b', e3: '#d9a93b', fog: true, flash: false, parts: 14 },
      ember:    { e1: '#3a1408', e2: '#0c0403', e3: '#ff7a2a', fog: true, flash: false, parts: 18 },
      tide:     { e1: '#0d2a4a', e2: '#040b16', e3: '#8fd0ff', fog: true, flash: false, parts: 12 },
      storm:    { e1: '#2a2a4a', e2: '#06060f', e3: '#ffe66b', fog: true, flash: true,  parts: 10 },
      grove:    { e1: '#0f3a1c', e2: '#030b05', e3: '#b6ff9a', fog: true, flash: false, parts: 16 },
      void:     { e1: '#2b1250', e2: '#05020b', e3: '#cdb3ff', fog: true, flash: false, parts: 14 },
      sanctum:  { e1: '#4a4020', e2: '#0e0b04', e3: '#fff3c4', fog: true, flash: false, parts: 14 }
    }
  };
  let config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  const glyphURL = d => 'url("data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='" + String(d).replace(/[^0-9a-zA-Z .,\-]/g, '') + "'/></svg>") + '")';

  /** Validate + apply a config (returns list of problems; invalid parts are skipped, never thrown). */
  function applyConfig(cfg) {
    const problems = []; let css = '';
    const next = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    if (!cfg || typeof cfg !== 'object') return ['config is not an object'];
    for (const [id, e] of Object.entries(cfg.elements || {})) {
      if (!safeId(id)) { problems.push('bad element id: ' + id); continue; }
      const c = clampHex(e.c), hi = clampHex(e.hi), lo = clampHex(e.lo);
      if (!c || !hi || !lo) { problems.push('element ' + id + ': colours must be #hex'); continue; }
      next.elements[id] = { c, hi, lo, glyph: e.glyph || (next.elements[id] || {}).glyph || 'M12 1l7 11-7 11-7-11z' };
    }
    for (const [id, e] of Object.entries(cfg.environments || {})) {
      if (!safeId(id)) { problems.push('bad environment id: ' + id); continue; }
      const e1 = clampHex(e.e1), e2 = clampHex(e.e2), e3 = clampHex(e.e3);
      if (!e1 || !e2 || !e3) { problems.push('environment ' + id + ': colours must be #hex'); continue; }
      next.environments[id] = { e1, e2, e3, fog: e.fog !== false, flash: !!e.flash, parts: Math.max(0, Math.min(40, e.parts | 0)) };
    }
    config = next;
    for (const [id, e] of Object.entries(config.elements))
      css += `[data-el=${id}],[data-vgel=${id}]{--el:${e.c};--el-hi:${e.hi};--el-lo:${e.lo};--el-glow:${e.c}99}` +
             `[data-el=${id}] .vg-gem,.vg-gem[data-el=${id}]{--glyph:${glyphURL(e.glyph)}}`;
    for (const [id, e] of Object.entries(config.environments))
      css += `.vg-env[data-env=${id}]{--e1:${e.e1};--e2:${e.e2};--e3:${e.e3}}`;
    let st = document.getElementById('vg-config-css');
    if (!st) { st = document.createElement('style'); st.id = 'vg-config-css'; document.head.appendChild(st); }
    st.textContent = css;
    root.dispatchEvent(new CustomEvent('vg:config', { detail: config }));
    return problems;
  }
  const getConfig = () => JSON.parse(JSON.stringify(config));

  /* ───── 2 · CARD BUILDER ───── */
  const ELS = () => Object.keys(config.elements);
  /** o: {id,name,el,kind('char'|'spell'|'trap'),lv,hp,atk,def,rarity,art,text,title,ribbon,back} */
  function card(o) {
    const el = safeId(o.el) ? o.el : 'neutral';
    const rar = config.rarities.includes(o.rarity) ? o.rarity : 'common';
    const kind = ['char', 'spell', 'trap'].includes(o.kind) ? o.kind : 'char';
    const art = /^\/?assets\/[\w\-./]+$/.test(o.art || '') ? (o.art[0] === '/' ? o.art : '/' + o.art) : '';
    if (o.back) return `<div class="vg-card back" data-el="${el}" data-rarity="${rar}" tabindex="0"><div class="vg-card__body"><div class="vg-back"></div></div><div class="vg-card__frame"><span class="vg-ring"></span><i class="vg-cn tl"></i><i class="vg-cn tr"></i><i class="vg-cn bl"></i><i class="vg-cn br"></i></div></div>`;
    const stats = kind === 'char'
      ? `<div class="vg-card__stats"><span class="vg-stat"><i class="vg-ic hp"></i>${esc(o.hp)}</span><span class="vg-stat"><i class="vg-ic atk"></i>${esc(o.atk)}</span><span class="vg-stat"><i class="vg-ic def"></i>${esc(o.def)}</span></div>` : '';
    const lvTxt = kind === 'char' ? esc(o.lv) : (kind === 'spell' ? 'S' : 'T');
    return `<div class="vg-card" data-el="${el}" data-rarity="${rar}" data-kind="${kind}"${kind === 'char' && [15, 40, 70, 99].includes(+o.lv) ? ` data-lv="${+o.lv}"` : ''} tabindex="0" aria-label="${esc(o.name)}">` +
      `<div class="vg-card__body">` +
      `<div class="vg-card__name${/\d/.test(o.name) ? ' d' : ''}">${esc(o.name)}</div>` +
      `<div class="vg-card__art">${art ? `<img src="${esc(art)}" alt="" loading="lazy" decoding="async">` : ''}</div>` +
      `<div class="vg-card__info"><b>${esc(o.title || '')}</b>${esc(o.text || '')}</div>${stats}</div>` +
      `<span class="vg-card__lv">${lvTxt}</span><span class="vg-gem vg-card__el" data-el="${el}"></span>` +
      (o.ribbon ? `<span class="vg-ribbon">${esc(o.ribbon)}</span>` : '') +
      `<div class="vg-card__frame"><span class="vg-ring"></span><i class="vg-cn tl"></i><i class="vg-cn tr"></i><i class="vg-cn bl"></i><i class="vg-cn br"></i></div>` +
      `<div class="vg-card__sheen"></div></div>`;
  }

  /* ───── 3 · BATTLE FX ───── */
  const FX_TYPES = ['hit', 'crit', 'shield', 'negate', 'magic', 'heal', 'summon', 'evolve', 'buff', 'trap'];
  const DUR = { crit: 900, shield: 1100, negate: 900, magic: 1200, hit: 700, heal: 1000, summon: 1100, evolve: 1600, buff: 1000, trap: 900 };
  let fxCount = 0;
  /** play(target, type, {el, dmg, shake}) — returns a Promise that resolves when the effect is gone. */
  function play(target, type, opt) {
    opt = opt || {};
    if (!target || !FX_TYPES.includes(type)) return Promise.resolve();
    const tier = document.documentElement.dataset.gfx;
    if (tier === 'off') return Promise.resolve();
    const el = safeId(opt.el) ? opt.el : (target.dataset.el || 'neutral');
    const fixed = !!opt.fixed;   // fixed = overlay on <body> in viewport coords (safe inside clipped/overflow:hidden game cells)
    const host = fixed ? document.body : (target.classList.contains('vg-card') ? target.parentElement : target);
    if (!fixed && getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const fx = document.createElement('div');
    fx.className = 'vg-fx' + (fixed ? ' fixed' : ''); fx.dataset.fx = type; fx.dataset.el = el;
    fx.style.setProperty('--d', (DUR[type] / 1000) + 's');
    if (tier !== 'low') fx.innerHTML = '<i class="vg-sig"></i>';
    // centre the overlay on the target even when the host is bigger than the target
    const t = target.getBoundingClientRect(), h = fixed ? { left: 0, top: 0 } : host.getBoundingClientRect();
    fx.style.cssText += `;inset:auto;left:${t.left - h.left - t.width * .18}px;top:${t.top - h.top - t.height * .18}px;width:${t.width * 1.36}px;height:${t.height * 1.36}px`;
    host.appendChild(fx); fxCount++;
    if (type === 'hit' || type === 'crit') {
      target.classList.remove('vg-shake', 'vg-flashred'); void target.offsetWidth;
      target.classList.add('vg-shake', 'vg-flashred');
      if (opt.dmg != null) floatNum(target, '-' + opt.dmg, false);
      if (type === 'crit' && !opt.nolabel) { const c = document.createElement('div'); c.className = 'vg-crit'; c.textContent = 'CRITICAL'; c.style.left = (t.left - h.left + t.width / 2) + 'px'; c.style.top = (t.top - h.top) + 'px'; c.style.containerType = 'inline-size'; host.appendChild(c); setTimeout(() => c.remove(), 1150); }
      if (opt.screen && tier !== 'low') { document.body.classList.remove('vg-screenshake'); void document.body.offsetWidth; document.body.classList.add('vg-screenshake'); }
    }
    if (type === 'heal' && opt.dmg != null) floatNum(target, '+' + opt.dmg, true);
    return new Promise(res => setTimeout(() => { fx.remove(); fxCount--; target.classList.remove('vg-shake', 'vg-flashred'); res(); }, DUR[type] + 80));
  }
  function floatNum(target, text, heal) {
    const host = target.classList.contains('vg-card') ? target.parentElement : target;
    const n = document.createElement('div');
    n.className = 'vg-dmg' + (heal ? ' heal' : ''); n.textContent = text;
    const t = target.getBoundingClientRect(), h = host.getBoundingClientRect();
    n.style.left = (t.left - h.left + t.width / 2) + 'px'; n.style.top = (t.top - h.top + t.height * .25) + 'px';
    n.style.containerType = 'inline-size';
    host.appendChild(n); setTimeout(() => n.remove(), 1050);
  }
  function lunge(a, b) {
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    a.style.setProperty('--lx', ((rb.left - ra.left) * .55) + 'px'); a.style.setProperty('--ly', ((rb.top - ra.top) * .55) + 'px');
    a.classList.remove('vg-lunge'); void a.offsetWidth; a.classList.add('vg-lunge');
    return new Promise(r => setTimeout(() => { a.classList.remove('vg-lunge'); r(); }, 520));
  }
  function banner(host, kind) {
    host.querySelectorAll('.vg-banner').forEach(n => n.remove());
    if (kind !== 'victory' && kind !== 'defeat') return null;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const b = document.createElement('div'); b.className = 'vg-banner ' + kind; b.setAttribute('role', 'status');
    b.innerHTML = '<b>' + (kind === 'victory' ? 'VICTORY' : 'DEFEAT') + '</b>'; host.appendChild(b); return b;
  }
  const dissolve = t => { t.classList.add('vg-dissolve'); return new Promise(r => setTimeout(r, 1000)); };

  /* ───── 4 · TILT / FOIL ───── */
  function tilt(scope) {
    (scope || document).addEventListener('pointermove', e => {
      const c = e.target.closest && e.target.closest('.vg-card:not(.back)');
      if (!c || e.pointerType === 'touch') return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--mx', (x * 100) + '%'); c.style.setProperty('--my', (y * 100) + '%');
      if (getComputedStyle(document.documentElement).getPropertyValue('--vg-fx-tilt').trim() === '1') {
        c.style.setProperty('--rx', ((x - .5) * 14) + 'deg'); c.style.setProperty('--ry', ((.5 - y) * 14) + 'deg'); c.classList.add('tilting');
      }
    }, { passive: true });
    (scope || document).addEventListener('pointerout', e => {
      const c = e.target.closest && e.target.closest('.vg-card');
      if (c && !c.contains(e.relatedTarget)) { c.classList.remove('tilting'); c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); }
    }, { passive: true });
  }

  /* ───── 5 · QUALITY / PERFORMANCE ───── */
  const Q = { tier: 'high', fps: 0, mode: 'auto', cores: navigator.hardwareConcurrency || 4, mem: navigator.deviceMemory || 4, reduced: matchMedia('(prefers-reduced-motion:reduce)').matches };
  function setTier(t) { Q.tier = t; document.documentElement.dataset.gfx = t; root.dispatchEvent(new CustomEvent('vg:quality', { detail: Q })); }
  function guess() {
    if (Q.reduced) return 'off';
    if (Q.cores <= 2 || Q.mem <= 1) return 'low';
    if (Q.cores <= 4 || Q.mem <= 2 || matchMedia('(hover:none)').matches) return 'mid';
    return 'high';
  }
  function probeFps(ms) {
    return new Promise(res => {
      let n = 0, t0 = performance.now();
      (function f(t) { n++; if (t - t0 < (ms || 600)) requestAnimationFrame(f); else { Q.fps = Math.round(n * 1000 / (t - t0)); res(Q.fps); } })(t0);
    });
  }
  async function auto() {
    Q.mode = 'auto'; let t = guess(); setTier(t);
    const fps = await probeFps(700);
    if (Q.mode !== 'auto') return Q.tier;
    if (fps && fps < 40 && t !== 'off' && t !== 'low') t = t === 'high' ? 'mid' : 'low'; else if (fps && fps < 24 && t === 'low') t = 'low';
    setTier(t); return t;
  }
  function manual(t) { Q.mode = 'manual'; setTier(t); }
  /* pause looping animation when a card/env is off-screen */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('vg-paused', !e.isIntersecting)), { rootMargin: '80px' }) : null;
  const watch = scope => { if (io) (scope || document).querySelectorAll('.vg-card,.vg-env,.vg-bar').forEach(n => io.observe(n)); };
  /* live FPS meter (diagnostic only) */
  function meter(cb) { let n = 0, t0 = performance.now(); (function f(t) { n++; if (t - t0 >= 1000) { cb(Math.round(n * 1000 / (t - t0))); n = 0; t0 = t; } requestAnimationFrame(f); })(t0); }

  /* ───── helpers: environment + toast ───── */
  function env(node, id) {
    const e = config.environments[id] || config.environments.obsidian;
    node.dataset.env = id; node.classList.toggle('flash', !!e.flash);
    node.querySelector('.vg-env__fog').style.display = e.fog ? '' : 'none';
    const p = node.querySelector('.vg-env__parts'); p.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < e.parts; i++) {
      const s = document.createElement('i');
      s.style.cssText = `--x:${(i * 97 % 100)}%;--s:${2 + (i * 7 % 5)}px;--t:${7 + (i * 3 % 7)}s;--dl:-${(i * 5 % 9)}s;--dx:${(i % 2 ? 1 : -1) * (10 + i * 3 % 30)}px`;
      frag.appendChild(s);
    }
    p.appendChild(frag);
  }
  function toast(msg) { const t = document.createElement('div'); t.className = 'vg-toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2500); }

  applyConfig(DEFAULT_CONFIG);
  root.VGFX = { esc, card, play, banner, lunge, dissolve, floatNum, tilt, applyConfig, getConfig, DEFAULT_CONFIG, elements: ELS, quality: Q, auto, manual, probeFps, watch, meter, env, toast, activeFx: () => fxCount };
})(window);
