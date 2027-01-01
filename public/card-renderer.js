// Card renderer v2: uses the owner's frame image (assets/frame/frame.webp) + data overlay.
// viewBox is the frame's native 1024x1536 space. Art sits UNDER the frame; numbers/text drawn on top.
const VCZ = (() => {
  const FLAME = 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 2 2 3 1-3 1-6 1-9z';
  const DROP = 'M12 2S5 10 5 15a7 7 0 0 0 14 0C19 10 12 2 12 2z';
  const FLASK = 'M9 3h6v2h-1v5l5 9a2 2 0 0 1-2 3H7a2 2 0 0 1-2-3l5-9V5H9z';
  const SHIELD = 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p = (d, c) => `<path d="${esc(d)}" fill="${esc(c)}"/>`;
  const GLYPH = {
    hp: p(SHIELD, '#d9302c', 'stroke="#f3d98a" stroke-width="1.2"'),
    def: p(SHIELD, '#3a78c8', 'stroke="#f3d98a" stroke-width="1.2"'),
    fire: p(FLAME, '#ff8a1f'), fire_mp: p(FLAME, '#ff8a1f'), purple_flame: p(FLAME, '#a06bff'),
    water: p(DROP, '#3fa7ff'), drop_green: p(DROP, '#5fd35f'),
    mp_blue: p(FLASK, '#3fa7ff'), mp_green: p(FLASK, '#58c258'), potion_purple: p(FLASK, '#b56bff'), potion_mortar: p(FLASK, '#7ccf6a'),
    lightning: p('M13 2L4 14h6l-1 8 9-12h-6z', '#ffd84a'),
    leaf: p('M20 4C10 4 4 9 4 16c0 2 1 4 1 4s1-6 6-9c-3 3-4 7-4 9 9 0 13-7 13-16z', '#58c258'),
    moon: p('M15 3a9 9 0 1 0 6 14A8 8 0 0 1 15 3z', '#cdbbff'),
    sun: '<circle cx="12" cy="12" r="4.5" fill="#ffc83a"/><g stroke="#ffc83a" stroke-width="2" stroke-linecap="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></g>',
    cross: p('M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z', '#fff4d6'),
    swords: '<g stroke="#e6e6ef" stroke-width="2.6" stroke-linecap="round"><path d="M5 19L19 5M5 5l14 14"/></g><g stroke="#d9a93b" stroke-width="2" stroke-linecap="round"><path d="M4 16l4 4M20 16l-4 4"/></g>',
    halo: '<ellipse cx="12" cy="8" rx="7" ry="3" fill="none" stroke="#ffe28a" stroke-width="2.4"/><circle cx="12" cy="16" r="4" fill="#ffe9b8"/>',
    rock_mp: p('M4 18l3-9 5-4 6 4 2 9z', '#c8924a'),
    wind: '<g fill="none" stroke="#8fe3d0" stroke-width="2.4" stroke-linecap="round"><path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 13h15a3 3 0 1 1-3 3"/><path d="M3 18h7"/></g>',
    coin: '<circle cx="12" cy="12" r="9" fill="#f2c94c"/><circle cx="12" cy="12" r="6" fill="none" stroke="#b8860b" stroke-width="1.6"/>',
    skull: p('M12 3a8 8 0 0 0-5 14v3h3v-2h4v2h3v-3A8 8 0 0 0 12 3z', '#ececf2') + '<circle cx="9" cy="11" r="2" fill="#2a1646"/><circle cx="15" cy="11" r="2" fill="#2a1646"/>',
    smoke: p('M7 19a4 4 0 0 1 0-8 5 5 0 0 1 9-1 4.5 4.5 0 0 1 1 9z', '#a99cc4'),
    demon: p('M4 3l4.5 4h7L20 3v9a8 8 0 0 1-16 0z', '#c24ac2') + '<circle cx="9" cy="12" r="1.6" fill="#fff"/><circle cx="15" cy="12" r="1.6" fill="#fff"/>',
  };
  const glyph = (k, x, y, s) => `<g transform="translate(${+x} ${+y}) scale(${+s / 24})">${GLYPH[k] || GLYPH.fire}</g>`;
  const defs = '';
  const ref = { frame: '' };            // page sets VCZ.ref.frame = URL of frame image
  const F = `font-family="Georgia,'Times New Roman',serif" font-weight="800"`;
  // Names: Cinzel for Latin, Kanit for Thai (both loaded by play.html); Noto Sans Thai/Tahoma are fallbacks (e.g. the Admin page).
  const FN = `font-family="Cinzel,Kanit,'Noto Sans Thai',Tahoma,sans-serif" font-weight="700"`;
  const FK = `font-family="Kanit,'Noto Sans Thai',Tahoma,sans-serif" font-weight="600"`;   // Cinzel's "1" looks like an I, so names with digits use Kanit
  const THAI = /[\u0E00-\u0E7F]/, THAI_MARK = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g;
  // Approximate rendered width in em, ignoring Thai combining marks, so long names shrink to fit the ribbon/label.
  const em = t => { let w = 0; for (const ch of String(t).replace(THAI_MARK, '')) w += THAI.test(ch) ? 0.56 : /[A-Z0-9]/.test(ch) ? 0.82 : 0.62; return w; };
  const fit = (t, max, min, width) => Math.max(min, Math.min(max, width / Math.max(1, em(t))));

  /* ---- layout v3 (owner 2026-01-01): the owner's frames compressed, three stat slots, ability badges, tier effects ---- */
  let UID = 0;
  const V3 = /\/assets\/frame\/v3\//, MARKS = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g;
  const ELB = { holy: ['#c99a10', 'sun'], water: ['#1565c0', 'water'], fire: ['#c0391b', 'fire'], wind: ['#16806c', 'wind'], earth: ['#7a5522', 'rock_mp'], lightning: ['#8a6d00', 'lightning'],
    nature: ['#2d7a2d', 'leaf'], poison: ['#3f7a1e', 'drop_green'], dark: ['#3a2466', 'moon'], alchemy: ['#226655', 'mp_green'], neutral: ['#555b70', 'coin'], physical: ['#6a4a3a', 'swords'] };
  const AB = {
    ability: ['#5b2a86', 'มีสกิล'],
    evo: ['#8a5a00', 'วิวัฒนาการได้'],
    fusion: ['#1b6f8f', 'ฟิวชั่นได้'],
    synergy: ['#17703a', 'ทีม Synergy'],
    story: ['#8a2f5c', 'คู่ Story'],
    sign: ['#444a66', 'มีการ์ด Signature'] };
  const ABG = {
    ability: '<path d="M27 6L12 27h10l-2 15 16-23H25z" fill="#ffe27a"/>',
    evo: '<path d="M12 24l12-12 12 12M12 37l12-12 12 12" fill="none" stroke="#fff3c4" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
    fusion: '<g fill="none" stroke="#fff" stroke-width="4.5"><circle cx="18" cy="24" r="10"/><circle cx="30" cy="24" r="10"/></g>',
    synergy: '<g fill="#e8fff0"><circle cx="24" cy="15" r="7"/><circle cx="13" cy="28" r="6"/><circle cx="35" cy="28" r="6"/><path d="M14 40c1-14 19-14 20 0z"/></g>',
    story: '<path d="M8 12c7-3 12-1 16 3 4-4 9-6 16-3v24c-7-3-12-1-16 3-4-4-9-6-16-3z" fill="#fff0f6"/><path d="M24 15v24" stroke="#8a2f5c" stroke-width="3"/>',
    sign: '<path d="M24 6l5 13h13l-11 8 4 14-11-8-11 8 4-14-11-8h13z" fill="#fff"/>',
  };
  const elBadge3 = k => `<g transform="translate(830 214) scale(${100 / 52})"><title>ธาตุ</title><circle cx="26" cy="26" r="24" fill="${esc(ELB[k][0])}" stroke="#f3d98a" stroke-width="3.5"/><g transform="translate(2 2)"><g transform="translate(9 9) scale(1.25)">${GLYPH[ELB[k][1]] || GLYPH.fire}</g></g></g>`;
  const abBadge3 = (k, i) => `<g transform="translate(102 ${348 + +i * 96}) scale(${82 / 52})"><title>${esc(AB[k][1])}</title><circle cx="26" cy="26" r="24" fill="${esc(AB[k][0])}" stroke="#f3d98a" stroke-width="3.5"/><g transform="translate(2 2)">${ABG[k] || ABG.ability}</g></g>`;
  let cv = null;
  const measure = (t, size, fam) => {
    if (typeof document !== 'undefined') { cv = cv || document.createElement('canvas').getContext('2d'); if (cv) { cv.font = `800 ${size}px ${fam}`; return cv.measureText(t).width; } }
    return em(t) * size;
  };
  const words = t => (typeof Intl !== 'undefined' && Intl.Segmenter ? Array.from(new Intl.Segmenter('th', { granularity: 'word' }).segment(t), x => x.segment) : String(t).split(/(?<= )/));
  /* A name stays inside the ribbon: one line while it can be big enough, else two smaller lines. */
  const titleLines = (t, fam) => {
    const W = 540;
    for (let z = 68; z >= 48; z -= 2) if (measure(t, z, fam) <= W) return { z, lines: [t] };
    const w = words(t); let best = null;
    for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join('').trim(), b = w.slice(i).join('').trim(); if (!a || !b) continue; const m = Math.max(measure(a, 40, fam), measure(b, 40, fam)); if (!best || m < best.m) best = { m, lines: [a, b] }; }
    if (!best) { let z = 46; while (z > 22 && measure(t, z, fam) > W) z -= 2; return { z, lines: [t] }; }
    let z = 40; while (z > 22 && Math.max(...best.lines.map(l => measure(l, z, fam))) > W) z -= 2;
    return { z, lines: best.lines };
  };
  const wrapText = (t, z, width) => { if (String(t).includes('\n')) return String(t).split('\n').flatMap(l => wrapText(l, z, width)); const out = ['']; for (const w of words(t)) { const a = out[out.length - 1] + w; if (measure(a.trim(), z, 'Kanit,sans-serif') > width && out[out.length - 1]) out.push(w.trimStart()); else out.splice(out.length - 1, 1, a); } return out.filter(Boolean); };
  const star = (x, y, r, f) => `<path d="M${+x} ${+y - +r}Q${+x} ${+y} ${+x + +r} ${+y}Q${+x} ${+y} ${+x} ${+y + +r}Q${+x} ${+y} ${+x - +r} ${+y}Q${+x} ${+y} ${+x} ${+y - +r}Z" fill="${esc(f)}"/>`;
  const SPOTS = [[70, 330, 34], [955, 470, 30], [66, 900, 24], [958, 1040, 34], [90, 70, 30], [940, 90, 24], [300, 1505, 22], [760, 1500, 26]];
  const GOLD_SPOTS = SPOTS.concat([[512, 30, 30], [40, 560, 26], [985, 760, 28], [45, 1300, 30], [980, 1320, 26], [170, 45, 22], [855, 40, 22]]);
  /* Rarity is painted on the frame only (masked by the frame picture): no extra borders. */
  function tierFx(t, fr, u) {
    if (!t || t === 'common') return '';
    const mask = `<mask id="m${+u}" style="mask-type:alpha"><image href="${esc(fr)}" width="1023" height="1538"/></mask>`;
    const sheen = `<linearGradient id="sh${+u}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1023" y2="900"><stop offset=".18" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".5"/><stop offset=".37" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-color="#fff" stop-opacity=".38"/><stop offset=".8" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
    const on = f => `<rect width="1023" height="1538" fill="${esc(f)}" mask="url(#m${+u})"/>`;
    if (t === 'uncommon') return `<defs>${mask}<pattern id="p${+u}" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M22 2L42 22L22 42L2 22Z" fill="none" stroke="#fff" stroke-width="3.5" opacity=".4"/></pattern></defs>${on(`url(#p${+u})`)}`;
    const head = `<defs>${mask}${sheen}</defs>`;
    if (t === 'rare') return head + on(`url(#sh${+u})`);
    if (t === 'epic') return head + on(`url(#sh${+u})`) + SPOTS.map(a => star(a[0], a[1], a[2], '#fff')).join('');
    let dust = ''; for (let i = 0; i < 110; i++) dust += `<circle cx="${(i * 397) % 1023}" cy="${(i * 761) % 1538}" r="${3 + (i % 4) * 2}" fill="#fff2a8"/>`;
    return head + `<rect width="1023" height="1538" fill="#ffd45a" mask="url(#m${+u})" style="mix-blend-mode:soft-light" opacity=".9"/><g mask="url(#m${+u})" opacity=".85">${dust}</g>` + on(`url(#sh${+u})`) + GOLD_SPOTS.map(a => star(a[0], a[1], a[2] * 1.35, '#fff3b0')).join('');
  }
  function svg3(card, base, fr) {
    const u = ++UID, unit = card.hp != null || card.atk != null, banner = /(fusion|evolution)\.webp/.test(fr);
    const col = k => (base[k] == null || card[k] === base[k]) ? '#3b2410' : card[k] > base[k] ? '#0a7a2a' : '#b3201a';
    const nm = String(card.chain_name || card.name).toUpperCase(), lv = String(card.level || '✦');
    const txt = (x, y, z, t, fill, stroke, sw, fam = 'K') => `<text x="${+x}" y="${+y}" text-anchor="middle" ${fam === 'N' ? FN : FK} font-size="${+z}" fill="${esc(fill)}" stroke="${esc(stroke)}" stroke-width="${+sw}" stroke-linejoin="round" paint-order="stroke">${esc(t)}</text>`;
    let o = `<svg viewBox="0 0 1023 1538" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(nm)} ${esc(card.name)} Lv.${esc(lv)}"><rect x="20" y="20" width="983" height="1498" rx="30" fill="#120620"/>`
      + `<image href="${esc(card.img)}" x="56" y="150" width="911" height="${unit ? 1020 : 1050}" preserveAspectRatio="xMidYMid slice"/><image href="${esc(fr)}" x="0" y="0" width="1023" height="1538"/>` + tierFx(card.tier, fr, u);
    if (!banner) { // the name follows the ribbon's arch
      const fam = /[0-9]/.test(nm) ? 'Kanit,sans-serif' : 'Cinzel,Kanit,sans-serif', T = titleLines(nm, fam);
      T.lines.forEach((line, i) => {
        const mid = T.lines.length === 1 ? 110 : i === 0 ? 88 : 133, y = mid + T.z * 0.36;
        o += `<path id="a${+u}_${+i}" d="M150 ${+y + 36}Q512 ${+y - 36} 874 ${+y + 36}" fill="none"/><text ${/[0-9]/.test(nm) ? FK : FN} font-size="${+T.z}" fill="#fff0b8" stroke="#2a0f0a" stroke-width="${T.lines.length === 1 ? 8 : 6}" stroke-linejoin="round" paint-order="stroke" text-anchor="middle"><textPath href="#a${+u}_${+i}" startOffset="50%">${esc(line)}</textPath></text>`;
      });
    }
    o += `<circle cx="142" cy="264" r="52" fill="#2a1244" stroke="#e2b440" stroke-width="8"/>` + txt(142, 264 + (lv.length > 2 ? 16 : 20), lv.length > 2 ? 44 : 54, lv, '#fff0b8', '#12061f', 4);
    if (card.el && ELB[card.el]) o += elBadge3(card.el);
    (card.abilities || []).filter(k => AB[k]).forEach((k, i) => { o += abBadge3(k, i); });
    if (unit) {
      o += txt(512, 1228, fit(String(card.name).toUpperCase(), 40, 26, 620), String(card.name).toUpperCase(), '#3b2410', '#f6e6b8', 5);
      [[90, 'hp', card.hp], [373, 'def', card.def ?? 0], [656, 'atk', card.atk]].forEach(([x, k, v]) => { if (v != null) o += txt(x + 184, 1382, String(v).length > 2 ? 80 : 94, v, col(k), '#f6e6b8', 6); });
    } else {
      const body = String(card.text || (banner ? '' : card.name)), room = banner ? 118 : 178; let z = banner ? 38 : 46, L = [];
      for (; z >= 24; z -= 2) { L = wrapText(body, z, banner ? 690 : 730); if (L.length * z * 1.28 <= room) break; }
      const lh = z * 1.28, mid = banner ? 1330 : 1305;
      if (banner) { let nz = 46; while (nz > 28 && measure(String(card.name), nz, 'Kanit,sans-serif') > 660) nz -= 2; o += txt(512, 1252, nz, card.name, '#3b2410', '#f6e6b8', 3); }
      L.forEach((l, i) => { o += txt(512, mid - ((L.length - 1) * lh) / 2 + i * lh + z * 0.35, z, l, '#3b2410', '#f6e6b8', 2); });
    }
    return o + '</svg>';
  }
  function svg(card, base = {}) {
    let fr3 = String(card.frame || ref.frame); if (V3.test(fr3)) { if (card.hp == null && card.atk == null) fr3 = fr3.replace(/(base|lv40|lv70|lv99)\.webp/, 'spell.webp'); return svg3(card, base, fr3); }
    const col = k => (base[k] == null || card[k] === base[k]) ? '#3b2410' : card[k] > base[k] ? '#0a7a2a' : '#b3201a';
    const nm = String(card.chain_name || card.name).toUpperCase(), cls = String(card.name).toUpperCase(), thaiNm = THAI.test(nm), thaiCls = THAI.test(cls);
    const nfs = fit(nm, thaiNm ? 92 : 80, 40, 560);
    // Spell/trap frames have one big parchment panel, the label sits in its middle. The standard frame has two stat plates there, so a card
    // without numbers drawn on it (its own frame missing or not loaded yet) keeps the label in the parchment strip like a character.
    const noStats = card.hp == null && card.atk == null && !/frame\/frame\.webp/.test(String(card.frame || ref.frame));
    const cfs = noStats ? fit(cls, thaiCls ? 70 : 60, 36, 640) : fit(cls, thaiCls ? 50 : 44, 30, 560);
    const lv = String(card.level), lfs = lv.length > 2 ? 46 : 56;
    const FAMS = { F: F, N: FN, K: FK };   // font attribute sets by key (so no raw attribute string is passed around)
    const pt = (x, y, sz, t, fill, stroke, sw, ls = 0, ff = 'F') => `<text x="${+x}" y="${+y}" text-anchor="middle" ${FAMS[ff]} font-size="${+sz}" fill="${esc(fill)}" stroke="${esc(stroke)}" stroke-width="${+sw}" paint-order="stroke" letter-spacing="${+ls}">${esc(t)}</text>`;
    const def = card.def > 0 ? `<g transform="translate(715 1040)"><rect width="190" height="84" rx="42" fill="#2a1244" stroke="#e2b440" stroke-width="6"/>${glyph('def', 16, 12, 60)}<text x="128" y="60" text-anchor="middle" ${F} font-size="50" fill="${card.def === base.def || base.def == null ? '#fff1c9' : card.def > base.def ? '#7dffa0' : '#ff8a80'}" stroke="#12061f" stroke-width="5" paint-order="stroke">${esc(card.def)}</text></g>` : '';
    return `<svg viewBox="0 0 1023 1538" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(nm)} ${esc(card.name)} Lv.${esc(lv)}">
      <rect x="20" y="20" width="983" height="1498" rx="30" fill="#120620"/>
      <image href="${esc(card.img)}" x="60" y="172" width="903" height="990" preserveAspectRatio="xMidYMid slice"/>
      <image href="${esc(card.frame||ref.frame)}" x="0" y="0" width="1023" height="1538"/>
      ${pt(512, 128 + nfs * 0.3, nfs, nm, '#f6df9a', '#2a0f44', 8, thaiNm ? 0 : 3, /[0-9]/.test(nm) ? 'K' : 'N')}
      <circle cx="122" cy="262" r="54" fill="#2a1244" stroke="#e2b440" stroke-width="7"/>
      ${pt(122, 262 + lfs * 0.35, lfs, lv, '#f6df9a', '#12061f', 4)}
      ${pt(512, noStats ? 1322 + cfs * 0.1 : 1238, cfs, cls, '#3b2410', '#f3e2b0', 3, thaiCls ? 0 : 2, /[0-9]/.test(cls) ? 'K' : 'N')}
      ${card.hp==null?'':pt(372, 1385, 96, card.hp, col('hp'), '#f3e2b0', 4)}
      ${card.atk==null?'':pt(800, 1385, 96, card.atk, col('atk'), '#f3e2b0', 4)}
      ${def}
    </svg>`;
  }
  return { svg, defs, ref, glyph: (k, s = 16) => `<svg viewBox="0 0 24 24" width="${+s}" height="${+s}" style="vertical-align:middle">${GLYPH[k] || GLYPH.fire}</svg>`, hasGlyph: k => k in GLYPH };
})();
