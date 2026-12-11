{
// ================= утилиты =================
const $ = s => document.querySelector(s);
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hh = s => { let h = hash(s); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; return (h ^ (h >>> 15)) >>> 0; };
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
// Картинки берутся из папки img/ под вашими именами файлов.
// Героев игра сама вырезает из листов концепт-арта при запуске.
const SHEETS = { bars: 'img/bars_concept.png', dog: 'img/taigan_concept.png', seal: 'img/seal_concept.png' };
const EXTRA = { seal_c: 'img/seal_candidate.png', seal_m: 'img/seal_2d.svg', bars_c: 'img/bars_c.png', dog_c: 'img/dog_c.png' }; // готовые картинки тюленя
const FACES3 = [[812, 950], [1075, 950], [1337, 950]];
// координаты на листе 2000×1500: c — образ кандидата, m — основной вид, e — центры эмоций (радость, тревога, раздумье)
const CUT = {
  bars:  { c: [1590, 830, 1890, 1390], m: [110, 210, 600, 1075], e: FACES3, r: 115 },
  dog:   { c: [1600, 830, 1880, 1390], m: [140, 220, 560, 1075], e: FACES3, r: 115 },
  seal:  { c: [1610, 830, 1850, 1390], m: [150, 210, 500, 1075], e: FACES3, r: 115 },
};
const SPR = {};
const IMG = (h, k) => SPR[h + '_' + k] || '';
const FISH = '<svg class="fish" viewBox="0 0 26 16" aria-hidden="true"><path d="M2 8c4-6 12-7 18-2l4-4v12l-4-4C14 15 6 14 2 8z" fill="#f6b445"/><circle cx="7" cy="7" r="1.3" fill="#1b1206"/></svg>';
const som = n => `${n} ${FISH}`;
const CATCOL = { place: '#a98bff', gov: '#a98bff', trade: '#5aa9ff', park: '#3ddc97', nature: '#2fd4c0', power: '#f6b445', health: '#ff5d5d', road: '#ff9a3d' };
const STATCOL = { air: '#7cc4ff', trans: '#ff9a3d', energy: '#f6d045', social: '#ff7a8a', nature: '#3ddc97' };
const KEY = 'mayor-bishkek-v1';
const locOf = id => LOCS.find(l => l.id === id);
const realLoc = l => l.alias || l.id;

let S = null;
const DPS = 3, GOAL = 1600; // решений за сезон и цель по вложениям
const poll = () => clamp(Math.round(50 + (S.rating - (S.rival ?? 45)) / 2), 5, 95);
const fresh = hero => ({ hero, budget: 1000, rating: 40, st: { air: 28, trans: 34, energy: 40, social: 42, nature: 45 },
  season: 0, inSeason: 0, turn: 0, rival: 45, invested: 0, income: 0, solved: {}, log: [], chains: [], bribed: {}, bribes: 0, pos: { x: 1195, y: 760 } });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
const wipe = () => { try { localStorage.removeItem(KEY); } catch (e) {} };
const heroName = id => HEROES.find(h => h.id === id).name;
const active = p => p.season === 'all' || p.season === SEASONS[S.season].id;
const probsAt = lid => PROBS.filter(p => p.loc === lid);

function show(id) { document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === id)); }
let toastT;
function toast(html, ms = 3200) { const t = $('#toast'); t.innerHTML = html; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
function sheet(html) { $('#spanel').innerHTML = html; $('#sheet').classList.add('on'); $('#spanel').scrollTop = 0; }
function closeSheet() { $('#sheet').classList.remove('on'); }
const effHtml = eff => Object.entries(eff || {}).map(([k, v]) => `<span class="${v >= 0 ? 'up' : 'dn'}">${STATS[k]} ${v > 0 ? '+' : ''}${v}</span>`).join('');
const ptsHtml = n => `<span class="pts">Польза ${[1, 2, 3].map(i => `<i class="${i <= n ? 'f' : ''}"></i>`).join('')}</span>`;

// ================= звук: всё синтезируется в браузере, файлы не нужны =================
const SND = (() => {
  let ctx = null, master = null, musicBus = null, padT = 0, step = 0;
  let on = (() => { try { return localStorage.getItem('mayor-snd') !== '0'; } catch (e) { return true; } })();
  const init = () => {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = on ? 0.7 : 0; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.22; musicBus.connect(comp);
    // городской гул: розовый шум через низкочастотный фильтр
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); let l = 0;
    for (let i = 0; i < len; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    const g = ctx.createGain(); g.gain.value = 0.08; src.connect(f); f.connect(g); g.connect(musicBus); src.start();
    music();
  };
  const tone = (fr, dur = 0.12, type = 'sine', vol = 0.2, when = 0, to = 0, bus) => {
    if (!ctx || !on) return; const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(fr, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || master); o.start(t); o.stop(t + dur + 0.05);
  };
  const noise = (dur, vol, type = 'bandpass', fr = 1200, when = 0) => {
    if (!ctx || !on) return; const t = ctx.currentTime + when, n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = type; f.frequency.value = fr; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  };
  // медленная эмбиент-музыка: Am – F – C – G
  const CH = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 261.6, 329.6], [196, 246.9, 293.7]];
  const music = () => { clearInterval(padT); const play = () => { if (!on || !ctx) return; const c = CH[step++ % 4];
      c.forEach((fq, i) => { tone(fq, 4.6, 'sine', 0.09, i * 0.05, 0, musicBus); tone(fq * 2, 4.2, 'triangle', 0.018, 0.2 + i * 0.1, 0, musicBus); });
      tone(c[0] / 2, 4.6, 'sine', 0.12, 0, 0, musicBus);
      [0, 1, 2, 3].forEach(k => Math.random() < 0.55 && tone(c[rnd(3)] * 4, 0.6, 'sine', 0.025, 0.6 + k * 1.05, 0, musicBus)); };
    play(); padT = setInterval(play, 4200); };
  return {
    init, get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('mayor-snd', on ? '1' : '0'); } catch (e) {} init(); if (master) master.gain.setTargetAtTime(on ? 0.7 : 0, ctx.currentTime, 0.1); return on; },
    ui: () => tone(740, 0.05, 'triangle', 0.08),
    hover: () => tone(1100, 0.03, 'sine', 0.025),
    type: () => tone(1400 + Math.random() * 400, 0.018, 'square', 0.012),
    ok: () => [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, i * 0.07)),
    good: () => { tone(880, 0.12, 'triangle', 0.1); tone(1318.5, 0.2, 'triangle', 0.1, 0.07); },
    bad: () => { tone(260, 0.22, 'sawtooth', 0.06, 0, 180); tone(196, 0.3, 'sawtooth', 0.05, 0.12, 140); },
    coin: () => { tone(988, 0.08, 'square', 0.05); tone(1319, 0.25, 'square', 0.05, 0.07); },
    alarm: () => { for (let i = 0; i < 3; i++) { tone(660, 0.18, 'sawtooth', 0.05, i * 0.36, 880); tone(880, 0.18, 'sawtooth', 0.05, i * 0.36 + 0.18, 660); } },
    paper: () => { noise(0.35, 0.5, 'highpass', 2000); noise(0.25, 0.35, 'bandpass', 900, 0.18); },
    flash: () => { noise(0.08, 0.5, 'highpass', 3000); tone(2400, 0.05, 'square', 0.02); },
    whoosh: () => noise(0.9, 0.25, 'lowpass', 600),
    step: () => tone(160 + Math.random() * 40, 0.06, 'sine', 0.06),
    tick: () => tone(1600, 0.03, 'square', 0.03),
    // голос тюленя: «ар-ар-ар» — пила с падающей высотой через «горловой» фильтр + выдох
    seal: (n = 3, k = 1) => { for (let i = 0; i < n; i++) bark(i * 0.24, k * (1 - i * 0.04), 0.17); },
    sealHappy: () => { bark(0, 1.35, 0.12); bark(0.16, 1.5, 0.12); bark(0.34, 1.7, 0.2, true); },
    sealSad: () => { bark(0, 0.75, 0.75); bark(0.85, 0.62, 0.9); },
    mic: () => { tone(1760, 0.06, 'sine', 0.05); tone(2350, 0.09, 'sine', 0.05, 0.07); noise(0.12, 0.15, 'highpass', 4000, 0.02); },
  };
  function bark(when, k, dur, up) {
    if (!ctx || !on) return; const t = ctx.currentTime + when;
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), bp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'square';
    const f0 = 430 * k, f1 = up ? 620 * k : 260 * k;
    o.frequency.setValueAtTime(f0 * 0.85, t); o.frequency.linearRampToValueAtTime(f0, t + dur * 0.25); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o2.frequency.setValueAtTime(f0 * 0.5, t); o2.frequency.exponentialRampToValueAtTime(f1 * 0.5, t + dur);
    lfo.frequency.value = 28; lg.gain.value = 18 * k; lfo.connect(lg); lg.connect(o.frequency);
    bp.type = 'bandpass'; bp.frequency.setValueAtTime(1100 * k, t); bp.frequency.exponentialRampToValueAtTime(700 * k, t + dur); bp.Q.value = 3.5;
    lp.type = 'lowpass'; lp.frequency.value = 2600;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.015); g.gain.exponentialRampToValueAtTime(0.25, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    o.connect(bp); o2.connect(g2); g2.connect(bp); bp.connect(lp); lp.connect(g); g.connect(master);
    [o, o2, lfo].forEach(x => { x.start(t); x.stop(t + dur + 0.05); });
    noise(dur * 0.8, 0.08, 'bandpass', 1800, when);
  }
})();
addEventListener('pointerdown', () => SND.init(), { once: true });
addEventListener('keydown', () => SND.init(), { once: true });
document.addEventListener('click', e => { if (e.target.closest('button,.pin,.actor.npc')) SND.ui(); }, true);
document.addEventListener('pointerover', e => { const b = e.target.closest('.sol:not([disabled]),.hero,.opt:not([disabled]),.btn.pri'); if (b && b !== document.__lastHover) { document.__lastHover = b; SND.hover(); } });

// ================= графика: ночной город =================
let PX = 't';
const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function winGrid(x, y, w, h, seed, lit = 0.4, cw = 9, chh = 12, gx = 7, gy = 9) {
  let o = '';
  for (let yy = y + gy; yy + chh <= y + h - gy; yy += chh + gy) for (let xx = x + gx; xx + cw <= x + w - gx; xx += cw + gx) {
    const r = hh(seed + ':' + xx + ':' + yy) % 100;
    if (r < lit * 100) o += `<rect x="${xx}" y="${yy}" width="${cw}" height="${chh}" fill="${r % 9 ? '#ffcf7a' : '#bfe0ff'}" opacity="${(0.45 + (r % 6) / 10).toFixed(2)}"/>`;
  }
  return o;
}
function skyDefs(a) {
  return `<linearGradient id="${PX}skyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix('#17130f', '#060b18', a)}"/><stop offset=".55" stop-color="${mix('#3a2b1f', '#14244a', a)}"/><stop offset=".82" stop-color="${mix('#8a5f3a', '#7a4f4a', a)}"/><stop offset="1" stop-color="${mix('#b98250', '#e0925a', a)}"/></linearGradient>
  <linearGradient id="${PX}mt1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34436a"/><stop offset="1" stop-color="#151d33"/></linearGradient>
  <linearGradient id="${PX}mt2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2842"/><stop offset="1" stop-color="#0d1322"/></linearGradient>
  <linearGradient id="${PX}fac" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d273b"/><stop offset="1" stop-color="#0d131f"/></linearGradient>
  <linearGradient id="${PX}gnd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${S && S.season === 0 ? '#2b3446' : '#161d2b'}"/><stop offset="1" stop-color="#05070c"/></linearGradient>
  <linearGradient id="${PX}fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix('#b07a48', '#7f9cc9', a)}" stop-opacity="0"/><stop offset=".55" stop-color="${mix('#b07a48', '#7f9cc9', a)}" stop-opacity="${(0.42 - a * 0.25).toFixed(2)}"/><stop offset="1" stop-color="${mix('#b07a48', '#7f9cc9', a)}" stop-opacity="0"/></linearGradient>
  <radialGradient id="${PX}vig" cx="50%" cy="45%" r="75%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></radialGradient>
  <radialGradient id="${PX}glow"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".75"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
  <radialGradient id="${PX}redglow"><stop offset="0" stop-color="#ff4d4d" stop-opacity=".8"/><stop offset="1" stop-color="#ff4d4d" stop-opacity="0"/></radialGradient>
  <radialGradient id="${PX}smk"><stop offset="0" stop-color="#8a7562" stop-opacity=".85"/><stop offset="1" stop-color="#5a4a3c" stop-opacity="0"/></radialGradient>`;
}
function skyBack(a, seed = 's') {
  const stars = Array.from({ length: Math.round(20 + a * 70) }, (_, i) => `<circle cx="${hh(seed + 'x' + i) % 1600}" cy="${hh(seed + 'y' + i) % 380}" r="${(hh(seed + 'r' + i) % 3) * 0.5 + 0.6}" fill="#fff" opacity="${(0.3 + (i % 5) / 8).toFixed(2)}"${i % 4 ? '' : ' class="tw"'}/>`).join('');
  return `<rect y="-700" width="1600" height="1600" fill="url(#${PX}skyg)"/>${stars}
  <circle cx="1290" cy="140" r="38" fill="#f3ead2" opacity="${(0.35 + a * 0.6).toFixed(2)}"/><circle cx="1290" cy="140" r="110" fill="url(#${PX}glow)" opacity=".18"/>`;
}
function mountains(a) {
  return `<path d="M0 470 L120 360 L230 410 L380 250 L520 380 L640 300 L790 220 L930 350 L1060 270 L1210 330 L1360 210 L1500 320 L1600 280 V600 H0Z" fill="url(#${PX}mt1)"/>
  <path d="M380 250 L425 300 L400 296 L380 318 L352 290Z M790 220 L840 274 L812 268 L790 292 L762 270 L742 276Z M1360 210 L1412 266 L1384 260 L1360 284 L1334 262Z M1060 270 L1098 310 L1060 318 L1030 306Z" fill="#dfe7f3" opacity="${(0.35 + a * 0.5).toFixed(2)}"/>
  <path d="M0 540 L160 450 L300 500 L470 420 L620 490 L760 440 L920 500 L1100 430 L1260 490 L1420 440 L1600 500 V640 H0Z" fill="url(#${PX}mt2)"/>`;
}
function skyline(seed, base = 700, scale = 1, lit = 0.4) {
  let x = -20, o = '';
  while (x < 1620) {
    const w = (40 + hh(seed + 'w' + x) % 90) * scale, h = (70 + hh(seed + 'h' + x) % 230) * scale, y = base - h;
    o += `<rect x="${x}" y="${y}" width="${w}" height="${h + 40}" fill="url(#${PX}fac)"/><rect x="${x}" y="${y}" width="${w}" height="2" fill="#3a4866" opacity=".7"/>` + winGrid(x, y, w, h, seed + x, lit, 6 * scale, 8 * scale, 6 * scale, 8 * scale);
    if (h > 230 * scale && hh(seed + 'a' + x) % 2) o += `<circle cx="${x + w / 2}" cy="${y - 4}" r="3" fill="#ff4d4d" class="blink"/>`;
    x += w + 4;
  }
  return o;
}
function smogBand(a) {
  return `<rect y="380" width="1600" height="380" fill="url(#${PX}fog)"/><rect y="-700" width="1600" height="1600" fill="#5a3e26" opacity="${((1 - a) * 0.32).toFixed(2)}"/>`;
}
function snowfall() {
  if (!S || S.season !== 0 || RM()) return '';
  return Array.from({ length: 60 }, (_, i) => { const x = hh('sx' + i) % 1600, d = 6 + hh('sd' + i) % 8, r = 1.5 + (i % 3);
    return `<circle cx="${x}" cy="-10" r="${r}" fill="#fff" opacity=".8"><animate attributeName="cy" from="${-20 - hh('so' + i) % 900}" to="920" dur="${d}s" repeatCount="indefinite"/></circle>`; }).join('');
}
function titleScene() {
  PX = 't';
  const a = 0.6;
  $('#tsvg').innerHTML = `<defs>${skyDefs(a)}</defs>${skyBack(a, 't')}${mountains(a)}
    <g opacity=".9">${skyline('far', 640, 0.6, 0.3)}</g>${skyline('near', 760, 1, 0.42)}${smogBand(a)}
    <rect y="760" width="1600" height="200" fill="#05070c"/><rect y="-700" width="1600" height="1600" fill="url(#${PX}vig)"/>
    <linearGradient id="tl" x1="0" x2="1"><stop offset="0" stop-color="#05070c" stop-opacity=".85"/><stop offset=".55" stop-color="#05070c" stop-opacity="0"/></linearGradient><rect y="-700" width="1600" height="1600" fill="url(#tl)"/>`;
}

// ================= выбор героя =================
function renderPick() {
  $('#heroes').innerHTML = HEROES.map((h, i) => `<button class="hero" data-h="${h.id}"><div class="stage"><img src="${IMG(h.id, 'c')}" alt=""></div><div class="bd">
    ${h.id === 'seal' ? '<span class="star">★ Главный герой</span>' : ''}<span class="arch">0${i + 1} · ${esc(h.arch)}</span><b>${esc(h.name)}</b><span class="bio">${esc(h.bio)}</span>
    <div class="attr">${Object.entries(h.attr).map(([k, v]) => `<span>${esc(k)}</span><i style="--v:${v}%"></i>`).join('')}</div>
    <span class="perk">${esc(h.perk)}</span></div></button>`).join('');
  const sv = load(); if (sv && !HEROES.some(h => h.id === sv.hero)) wipe();
  $('#cont').innerHTML = '';
}
$('#heroes').addEventListener('pointerover', e => { const b = e.target.closest('[data-h="seal"]'); if (b && b !== $('#heroes').__s) { $('#heroes').__s = b; SND.init(); SND.seal(2); } });
$('#heroes').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b) return; if (b.dataset.h === 'seal') SND.sealHappy(); prevHud = null; S = fresh(b.dataset.h); stPut(d => d.started = (d.started || 0) + 1); save(); playIntro(); });
function disclaimer(go) {
  sheet(`<p class="onair" style="color:var(--amber)"><span style="background:var(--amber);box-shadow:0 0 12px var(--amber)"></span>ПЕРЕД НАЧАЛОМ</p><h2>Внимание!</h2>
    <p class="sub" style="font-size:16px">Всё в игре сделано исключительно в ознакомительно-развлекательных целях. Любые совпадения с реальностью случайны.</p>
    <p class="mute" style="font-size:14px;margin:0 0 12px">Анонимную статистику можно включить или выключить в «Настройках». Никнейм остаётся только на этом устройстве и никуда не отправляется.</p>
    <label class="nick"><span>Ваш никнейм (необязательно)</span><input id="nk" maxlength="20" placeholder="Например: Мэр_Айбек" value="${esc(nick())}" autocomplete="off"></label>
    <div class="foot"><button class="btn" id="dq">Назад</button><button class="btn pri" id="dok">Понятно, начать</button></div>`);
  $('#nk').focus({ preventScroll: true });
  $('#dq').onclick = closeSheet;
  $('#dok').onclick = () => { try { localStorage.setItem('mayor-nick', $('#nk').value.trim().replace(/\s+/g, ' ')); } catch (e) {} closeSheet(); SND.ok(); go(); };
  $('#nk').onkeydown = e => { if (e.key === 'Enter') $('#dok').click(); };
}

// ================= согласие на анонимную статистику и настройки =================
function consentScreen(after) {
  sheet(`<p class="onair" style="color:var(--amber)"><span style="background:var(--amber);box-shadow:0 0 12px var(--amber)"></span>АНОНИМНАЯ СТАТИСТИКА</p>
    <h2>Можно мы посчитаем ваши выборы?</h2>
    <p class="sub" style="font-size:18px">Мы собираем анонимную статистику выбора, чтобы понять, какие проблемы города волнуют игроков. Личные данные не собираются.</p>
    <ul class="mute" style="font-size:14px;margin:0 0 6px;padding-left:20px"><li>Не собираем имя, почту, телефон, местоположение и текст, который вы вводите (никнейм и свои решения остаются на устройстве).</li><li>Вместо имени — случайный номер, его можно сбросить в «Настройках».</li><li>Без согласия игра работает полностью.</li></ul>
    <div class="foot"><button class="btn" id="cno">Отказаться</button><button class="btn pri" id="cyes">Согласен</button></div>`);
  const done = v => { Analytics.setConsent(v); closeSheet(); SND.ui(); after && after(); };
  $('#cyes').onclick = () => done(true); $('#cno').onclick = () => done(false); $('#cyes').focus({ preventScroll: true });
}
function settings() {
  const on = Analytics.consent(), id = Analytics.anonId();
  sheet(`<h2>Настройки</h2>
    <div class="setrow"><div><b>Анонимная статистика</b><p class="mute">Какие проблемы вы открываете и какие решения выбираете. Без имени и текстов.</p></div>
      <button class="tgl ${on ? 'on' : ''}" id="sc" role="switch" aria-checked="${on}" aria-label="Анонимная статистика"><i></i></button></div>
    <div class="setrow"><div><b>Анонимный номер</b><p class="mute">${on ? `<code>${esc(id.slice(0, 8))}…</code> · не связан с вами. ` : ''}Сброс создаст новый номер и удалит неотправленные события.</p></div><button class="btn" id="sr">Сбросить ID</button></div>
    <div class="setrow"><div><b>Звук</b><p class="mute">Музыка, звуки города и голос тюленя.</p></div><button class="tgl ${SND.on ? 'on' : ''}" id="ss" role="switch" aria-checked="${SND.on}" aria-label="Звук"><i></i></button></div>
    ${!$('#title').classList.contains('on') && S && S.season === 3 && S.inSeason > 0 && S.inSeason < 3 && !S.ended ? '<div class="setrow"><div><b>Финал года</b><p class="mute">Завершить последний сезон и перейти к теледебатам и выборам.</p></div><button class="btn" id="sdeb">К теледебатам</button></div>' : ''}
    <div class="foot">${$('#title').classList.contains('on') ? '<span></span>' : '<button class="btn" id="smenu">← Главное меню</button>'}<button class="btn pri" id="sx">Готово</button></div>`);
  if ($('#smenu')) $('#smenu').onclick = () => { GAME.id++; GAME.paused = false; if (S) save(); closeSheet(); try { closeDlg(); } catch (e) {} titleActs(); titleScene(); show('title'); SND.ui(); };
  if ($('#sdeb')) $('#sdeb').onclick = () => { closeSheet(); try { closeDlg(); } catch (e) {} seasonEnd(); };
  $('#sc').onclick = () => { Analytics.setConsent(!Analytics.consent()); settings(); };
  $('#sr').onclick = () => { Analytics.resetId(); toast('Анонимный номер сброшен.'); settings(); };
  $('#ss').onclick = () => { $('#snd').click(); settings(); };
  $('#sx').onclick = closeSheet;
}
$('#set').onclick = settings;
function titleActs() {
  const sv = load(), ok = sv && !sv.over && HEROES.some(h => h.id === sv.hero);
  $('#tacts').innerHTML = `<button class="btn pri" id="tnew">Новая игра</button><button class="btn" id="topn">Мнение горожан</button><button class="btn" id="tset">Настройки</button>${ok ? `<button class="btn" id="tres">Продолжить: ${esc(heroName(sv.hero))}, ${esc(SEASONS[sv.season].name.toLowerCase())}, рейтинг ${sv.rating}</button>` : ''}`;
  $('#tnew').onclick = () => { const go = () => disclaimer(() => { renderPick(); show('pick'); }); Analytics.asked() ? go() : consentScreen(go); };
  $('#topn').onclick = opinion; $('#tset').onclick = settings;
  if (ok) $('#tres').onclick = () => { S = sv; if (!resumeEnded()) startMap(); };
}

// ================= интро =================
function playIntro() {
  show('intro'); PX = 'i';
  const a = S.st.air / 100;
  const cats = [['Смог', 300, 610], ['Пробки', 560, 690], ['Мусор', 820, 620], ['Свет', 1080, 700], ['Больницы', 1320, 630], ['Школы', 420, 760], ['Коррупция', 980, 780], ['Жильё', 1240, 790]];
  $('#isvg').innerHTML = `<defs>${skyDefs(a)}<filter id="blur"><feGaussianBlur stdDeviation="30"/></filter></defs>
    <g id="cam" style="transform-origin:800px 300px;transform:scale(1.5) translate(0px,140px);transition:transform 5.5s cubic-bezier(.45,0,.2,1)">
      ${skyBack(a, 'i')}${mountains(a)}
      <path d="M240 700 L560 400 L690 300 L800 190 L900 290 L1040 380 L1360 700Z" fill="url(#${PX}mt2)"/><path d="M800 190 L700 290 L760 270 L800 300 L850 268 L900 290Z" fill="#dfe7f3" opacity=".85"/>
      <g opacity=".9">${skyline('ifar', 640, 0.6, 0.3)}</g>${skyline('inear', 780, 1, 0.42)}
      <g id="ismog" style="transition:opacity 3s" filter="url(#blur)" fill="#8a6a48" opacity=".75"><ellipse cx="300" cy="600" rx="460" ry="110"/><ellipse cx="900" cy="650" rx="560" ry="120"/><ellipse cx="1400" cy="590" rx="420" ry="110"/></g>
      ${smogBand(a)}
      ${cats.map(([t, x, y], i) => `<g class="ib" style="opacity:0;transition:opacity .6s ${0.18 * i}s"><circle cx="${x}" cy="${y}" r="34" fill="url(#${PX}redglow)"/><circle cx="${x}" cy="${y}" r="7" fill="#ff5d5d"/><circle cx="${x}" cy="${y}" r="16" fill="none" stroke="#ff5d5d" stroke-width="2" class="pulse"/><text x="${x}" y="${y - 24}" text-anchor="middle" style="font:600 17px Manrope;fill:#ffd0d0;paint-order:stroke;stroke:#05070c;stroke-width:5px">${t}</text></g>`).join('')}
      <image href="${IMG(S.hero, 'c')}" x="752" y="56" width="96" height="140" preserveAspectRatio="xMidYMax meet"/>
    </g><rect width="1600" height="900" fill="url(#${PX}vig)"/>`;
  const caps = [
    [`Ночь над Бишкеком. ${heroName(S.hero)} поднимается на вершину, откуда виден весь город.`, 0],
    ['Огни миллиона жителей тонут в смоге. Каждую зиму город задыхается.', 3000],
    ['Под дымом пробки, мусор, отключения света, очереди в больницах.', 6000],
    ['У вас один год. Город ждёт решений, а не обещаний.', 9000],
  ];
  const timers = [], cam = $('#cam');
  SND.whoosh();
  requestAnimationFrame(() => requestAnimationFrame(() => { cam.style.transform = 'scale(1.15) translate(0px, 30px)'; }));
  caps.forEach(([t, ms], i) => timers.push(setTimeout(() => {
    $('#cap').innerHTML = `<p>${esc(t)}</p>${i === caps.length - 1 ? '<button class="btn pri" id="go">Войти в город</button>' : ''}`;
    if (i === 1) $('#ismog').style.opacity = 1;
    if (i === 2) { document.querySelectorAll('.ib').forEach(g => g.style.opacity = 1); cam.style.transform = 'scale(1.35) translate(0px, -170px)'; }
    if (i === caps.length - 1) $('#go').onclick = finish;
  }, ms)));
  function finish() { timers.forEach(clearTimeout); startMap(); seasonCard(() => meetRival()); }
  $('#skip').onclick = finish;
}

// ================= карта =================
const W = 2400, H = 1600;
const HS = [[450, 'ул. Жибек Жолу'], [560, 'ул. Фрунзе'], [700, 'пр. Чуй'], [800, 'ул. Киевская'], [880, 'ул. Токтогула'], [960, 'ул. Московская'], [1060, ''], [1150, 'ул. Ахунбаева']];
const VS = [[420, ''], [560, ''], [700, 'пр. Манаса'], [900, 'ул. Тоголок Молдо'], [1050, 'ул. Панфилова'], [1230, 'бул. Эркиндик'], [1400, 'ул. Абдрахманова'], [1600, 'ул. Шопокова'], [1800, ''], [2000, ''], [2150, '']];
const PARK = [[1230, 560, 1400, 700], [1800, 960, 2150, 1150]];
const PLAZA = [1050, 700, 1230, 800];
const ICON = {
  place: '<path d="M6 3h2v18H6zM8 4h11l-3 4 3 4H8z"/>',
  park: '<circle cx="12" cy="9" r="6.5"/><rect x="10.8" y="13" width="2.4" height="8"/>',
  trade: '<path d="M3 9l2-5h14l2 5z"/><path d="M5 10h14v10h-5v-5h-4v5H5z"/>',
  power: '<path d="M3 21V11l5 3v-3l5 3V5h3v4h3v12z"/>',
  nature: '<path d="M2 20l7-12 4 6 3-4 6 10z"/>',
  health: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  gov: '<path d="M12 2l10 5H2z"/><path d="M4 9h2v9H4zM9 9h2v9H9zM13 9h2v9h-2zM18 9h2v9h-2zM2 19h20v3H2z"/>',
  road: '<path d="M10 3h4l5 16H5z"/><rect x="3" y="19" width="18" height="3"/>',
};
let view = { cx: 1150, cy: 760, k: 0.6 }, filt = 'all', query = '';

function buildMap() {
  const st = SEASONS[S.season], winter = S.season === 0;
  const blocks = [];
  for (let i = 0; i < HS.length - 1; i++) for (let j = 0; j < VS.length - 1; j++) {
    const x1 = VS[j][0], x2 = VS[j + 1][0], y1 = HS[i][0], y2 = HS[i + 1][0];
    const park = PARK.some(p => x1 >= p[0] && x2 <= p[2] && y1 >= p[1] && y2 <= p[3]);
    const plaza = x1 === PLAZA[0] && y1 === PLAZA[1];
    const bx = x1 + 14, by = y1 + 14, bw = x2 - x1 - 28, bh = y2 - y1 - 28;
    if (park) { blocks.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="url(#trees)"/>`); continue; }
    if (plaza) { blocks.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="#1a2336" stroke="#f6b445" stroke-opacity=".35"/><circle cx="${bx + bw / 2}" cy="${by + bh / 2}" r="18" fill="url(#lamp)"/>`); continue; }
    blocks.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="#111a2b"/>`);
    // здания внутри квартала
    let x = bx + 6; while (x < bx + bw - 26) { const w = 22 + hash(`b${i}${j}${x}`) % 30, h = Math.min(bh - 12, 24 + hash(`h${i}${j}${x}`) % 40), y = by + 6 + hash(`y${i}${j}${x}`) % Math.max(1, bh - h - 10);
      const ww = Math.min(w, bx + bw - 6 - x);
      blocks.push(`<rect x="${x}" y="${y}" width="${ww}" height="${h}" rx="2" class="bld" fill="${winter ? '#2a3448' : '#1c2740'}" stroke="#2c3a58" stroke-width="1"/>${winGrid(x, y, ww, h, `m${i}${j}${x}`, 0.35, 3, 3, 3, 4)}`);
      x += ww + 6; }
  }
  const road = (d, w, main) => `<path d="${d}" fill="none" stroke="#070b14" stroke-width="${w + 8}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${main ? '#2b3550' : '#202a40'}" stroke-width="${w}" stroke-linecap="round"/>${main ? `<path d="${d}" fill="none" stroke="#f6b445" stroke-width="${w + 26}" stroke-opacity=".07" stroke-linecap="round"/>` : ''}`;
  const streets = HS.map(([y]) => road(`M330 ${y}H2230`, y === 700 ? 30 : 18, y === 700)).join('') + VS.map(([x]) => road(`M${x} 430V1170`, 16, x === 1230)).join('') +
    road('M1230 450V170', 16) + road('M1800 450L1800 200', 12) + road('M1050 1150V1400', 16) + road('M1560 1150V1250', 12) + road('M2150 520H2300', 12);
  const lamps = HS.map(([y]) => Array.from({ length: 19 }, (_, k) => `<circle cx="${380 + k * 100}" cy="${y - 14}" r="2" fill="#ffd98f"/>`).join('')).join('');
  const labels = HS.filter(h => h[1]).map(([y, t]) => `<text class="street" x="${y === 700 ? 1500 : 760}" y="${y + 5}">${t}</text>`).join('') +
    VS.filter(v => v[1]).map(([x, t]) => `<text class="street" transform="translate(${x + 5} ${x % 200 ? 1120 : 1030}) rotate(-90)">${t}</text>`).join('');
  $('#msvg').innerHTML = `<defs>
    <pattern id="trees" width="46" height="46" patternUnits="userSpaceOnUse"><rect width="46" height="46" fill="${winter ? '#1d2636' : '#0f2219'}"/><circle cx="12" cy="13" r="9" fill="${winter ? '#3a465c' : '#17402c'}"/><circle cx="34" cy="32" r="10" fill="${winter ? '#323d52' : '#134028'}"/><circle cx="30" cy="10" r="1.6" fill="#ffd98f" opacity=".7"/></pattern>
    <pattern id="mkt" width="30" height="24" patternUnits="userSpaceOnUse"><rect width="30" height="24" fill="#141c2c"/><rect x="2" y="3" width="12" height="8" fill="#6b2f2a"/><rect x="16" y="3" width="12" height="8" fill="#23476b"/><rect x="2" y="13" width="12" height="8" fill="#6b5420"/><rect x="16" y="13" width="12" height="8" fill="#245236"/></pattern>
    <pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M80 0H0V80" fill="none" stroke="#ffffff" stroke-opacity=".025"/></pattern>
    <linearGradient id="foot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1422"/><stop offset="1" stop-color="#141e30"/></linearGradient>
    <radialGradient id="lamp"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".9"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
    <radialGradient id="cityglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#f6b445" stop-opacity=".16"/><stop offset="1" stop-color="#f6b445" stop-opacity="0"/></radialGradient>
    <radialGradient id="hl"><stop offset="0" stop-color="#fff6d8" stop-opacity=".95"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0"/></radialGradient>
    <radialGradient id="cg"><stop offset="0" stop-color="#a07a50" stop-opacity=".42"/><stop offset="1" stop-color="#6b4f33" stop-opacity="0"/></radialGradient>
    ${Object.entries(ICON).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('')}
  </defs>
  <g class="ground"><rect width="${W}" height="${H}" fill="#0a111e"/><rect width="${W}" height="${H}" fill="url(#grid)"/>
  <rect width="${W}" height="${H}" fill="${st.tint}" opacity=".06"/>
  <ellipse cx="1280" cy="800" rx="1100" ry="520" fill="url(#cityglow)"/>
  <path d="M0 1180 Q600 1120 1200 1190 T2400 1170 V1600 H0Z" fill="url(#foot)"/>
  <path d="M0 1600 L0 1420 L180 1330 L330 1440 L520 1300 L700 1420 L880 1320 L1000 1360 L1140 1290 L1300 1410 L1500 1340 L1700 1430 L1900 1300 L2100 1400 L2400 1320 V1600Z" fill="#18223a"/>
  <path d="M520 1300 L560 1340 L480 1340Z M1140 1290 L1180 1330 L1100 1330Z M1900 1300 L1945 1345 L1855 1345Z M180 1330 L215 1365 L145 1365Z" fill="#c9d6ea" opacity=".55"/>
  <ellipse cx="1560" cy="1270" rx="120" ry="44" fill="#0d2a45" stroke="#2f6fa8" stroke-opacity=".5"/>
  <path d="M0 380 Q300 350 600 385 T1200 375 T1800 390 T2400 370" fill="none" stroke="#123a5c" stroke-width="18"/><path d="M0 380 Q300 350 600 385 T1200 375 T1800 390 T2400 370" fill="none" stroke="#5aa9ff" stroke-opacity=".25" stroke-width="2"/>
  <path d="M380 0 Q420 400 360 800 T400 1600" fill="none" stroke="#123a5c" stroke-width="14"/>
  <path d="M2240 0 Q2200 500 2260 900 T2230 1600" fill="none" stroke="#123a5c" stroke-width="12"/>
  <rect x="1080" y="170" width="300" height="160" rx="12" fill="url(#mkt)"/>
  <path d="M1700 140 Q1800 90 1900 150 Q1940 230 1860 260 Q1760 280 1710 230Z" fill="#2a2218"/>
  <rect x="1960" y="470" width="180" height="90" fill="#1d2433"/><rect x="2020" y="420" width="16" height="60" fill="#2a3245"/><rect x="2060" y="410" width="16" height="70" fill="#2a3245"/><circle cx="2028" cy="416" r="3" fill="#ff4d4d" class="blink"/><circle cx="2068" cy="406" r="3" fill="#ff4d4d" class="blink"/>
  ${streets}${lamps}${blocks.join('')}</g>${labels}
  <text class="street" x="${1690}" y="${372}">Большой Чуйский канал</text>
  <g id="cars"></g>
  <rect id="smog" width="${W}" height="${H}" fill="#5a4330" pointer-events="none"/>
  <g id="upg" pointer-events="none"></g>
  <g id="clouds" pointer-events="none"></g>
  <g id="pins"></g>
  <g id="me" pointer-events="none"><ellipse rx="34" ry="10" fill="url(#lamp)"/><ellipse rx="20" ry="6" fill="rgba(0,0,0,.5)"/><image href="${IMG(S.hero, 'c')}" x="-30" y="-110" width="60" height="110" preserveAspectRatio="xMidYMax meet"/></g>`;
  addDayLayer($('#msvg'), '.ground', SEASON_HUE[S.season]);
  // днём здания темнее кварталов, чтобы город читался чётко
  { const dk = {}; document.querySelectorAll('#msvg .daylayer rect.bld').forEach(r => { const f = r.getAttribute('fill'); if (!/^#/.test(f)) return;
    if (!dk[f]) { const [hu, sa, l] = hexHsl(f); dk[f] = [hslHex(hu, Math.min(0.35, sa + 0.05), Math.max(0.22, l - 0.24)), hslHex(hu, Math.min(0.35, sa + 0.05), Math.max(0.15, l - 0.34))]; }
    r.setAttribute('fill', dk[f][0]); r.setAttribute('stroke', dk[f][1]); }); } dayClock(0);
  renderPins();
}

function locState(l) {
  const ps = probsAt(realLoc(l));
  const open = ps.filter(p => active(p) && !S.solved[p.id]);
  const done = ps.filter(p => S.solved[p.id]);
  return { ps, open, done };
}
function renderPins() {
  const q = query.trim().toLowerCase();
  const match = l => (!q || l.name.toLowerCase().includes(q)) && (filt === 'all' || (filt === 'prob' ? locState(l).open.length : (filt === 'gov' ? ['gov', 'place'].includes(l.cat) : l.cat === filt)));
  $('#pins').innerHTML = LOCS.map(l => {
    const { open, done, ps } = locState(l), c = open.length ? '#ff5d5d' : CATCOL[l.cat], m = match(l);
    const badge = open.length ? `<g transform="translate(20 -66)"><circle r="12" fill="#ff5d5d" stroke="#0a111e" stroke-width="3"/><text y="5" text-anchor="middle" font-weight="800" font-size="14" fill="#fff" font-family="Manrope">${open.length}</text></g>`
      : (ps.length && done.length ? `<g transform="translate(20 -66)"><circle r="11" fill="#3ddc97" stroke="#0a111e" stroke-width="3"/><path d="M-5 0l3.5 3.5 6.5-7" stroke="#062016" stroke-width="2.6" fill="none"/></g>` : '');
    const urg = S.urg && S.urg.loc === l.id ? `<circle class="pulse" cy="-44" r="46" fill="none" stroke="#ff5d5d" stroke-width="6"/>` : '';
    const ring = open.length ? `<circle class="pulse" cy="-44" r="32" fill="none" stroke="${c}" stroke-width="2" style="animation-duration:2.4s"/>` : '';
    return `<g class="pin" data-l="${l.id}" transform="translate(${l.x} ${l.y})" opacity="${m || urg ? 1 : .22}" tabindex="0" role="button" aria-label="${esc(l.name)}">
      <ellipse rx="26" ry="8" fill="${c}" opacity=".35"/><line y1="0" y2="-20" stroke="${c}" stroke-width="2" opacity=".8"/>${urg}${ring}<g class="pb">
      <circle cy="-44" r="40" fill="${c}" opacity=".16"/>
      <circle cy="-44" r="24" fill="#0b1322" stroke="${c}" stroke-width="3"/>
      <use href="#i-${l.cat}" x="-12" y="-56" width="24" height="24" fill="${c}"/>${badge}</g>
      <text class="mlabel" y="24" text-anchor="middle">${esc(l.name)}</text></g>`;
  }).join('');
  renderUpg();
  $('#smog').setAttribute('opacity', (clamp(100 - S.st.air, 0, 100) / 260).toFixed(2));
  placeMe();
  const res = (q || filt !== 'all') ? LOCS.filter(match) : [];
  $('#results').innerHTML = res.map(l => `<button data-go="${l.id}"><span class="dot" style="background:${CATCOL[l.cat]};color:${CATCOL[l.cat]}"></span>${esc(l.name)}${locState(l).open.length ? ` · проблем: ${locState(l).open.length}` : ''}</button>`).join('') || (q ? '<div style="padding:8px;font-size:14px" class="mute">Ничего не нашлось</div>' : '');
}
function placeMe() { const g = $('#me'); if (g) g.setAttribute('transform', `translate(${S.pos.x} ${S.pos.y})`); }

function setView() {
  const el = $('#msvg'), cw = el.clientWidth || innerWidth, ch = el.clientHeight || innerHeight;
  const kmin = Math.max(cw / W, ch / H);
  view.k = clamp(view.k, kmin, 2.2);
  const w = cw / view.k, h = ch / view.k;
  view.cx = clamp(view.cx, w / 2, W - w / 2); view.cy = clamp(view.cy, h / 2, H - h / 2);
  el.setAttribute('viewBox', `${view.cx - w / 2} ${view.cy - h / 2} ${w} ${h}`);
}
function zoomBy(f, sx, sy) {
  const el = $('#msvg'), r = el.getBoundingClientRect();
  sx = sx ?? r.width / 2; sy = sy ?? r.height / 2;
  const wx = view.cx + (sx - r.width / 2) / view.k, wy = view.cy + (sy - r.height / 2) / view.k;
  view.k *= f; setView();
  view.cx = wx - (sx - r.width / 2) / view.k; view.cy = wy - (sy - r.height / 2) / view.k; setView();
}
function flyTo(x, y, k) {
  const s = { ...view }, t0 = performance.now();
  const step = t => { const p = Math.min(1, (t - t0) / 600), e = p * (2 - p);
    view.cx = s.cx + (x - s.cx) * e; view.cy = s.cy + (y - s.cy) * e; if (k) view.k = s.k + (k - s.k) * e; setView(); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
// перетаскивание и щипок
{
  const el = $('#msvg'), pts = new Map(); let moved = 0, pinch = 0;
  let downPin = null;
  el.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; downPin = e.target.closest('.pin'); });
  el.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const [px, py] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(d / pinch); pinch = d; moved = 99; return; }
    moved += Math.abs(e.clientX - px) + Math.abs(e.clientY - py);
    if (moved > 8 && !el.classList.contains('drag')) { el.classList.add('drag'); try { el.setPointerCapture(e.pointerId); } catch (_) {} }
    if (moved <= 8) return;
    view.cx -= (e.clientX - px) / view.k; view.cy -= (e.clientY - py) / view.k; setView();
  });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (!pts.size) el.classList.remove('drag'); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { e.preventDefault(); const r = el.getBoundingClientRect(); zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  el.addEventListener('click', e => { if (moved > 8) return; const p = e.target.closest('.pin') || downPin; downPin = null; if (p) openCard(p.dataset.l); else $('#lcard').style.display = 'none'; });
  el.addEventListener('keydown', e => { const p = e.target.closest('.pin'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openCard(p.dataset.l); } });
}
$('#zin').onclick = () => zoomBy(1.3); $('#zout').onclick = () => zoomBy(1 / 1.3);
$('#zme').onclick = () => flyTo(S.pos.x, S.pos.y - 50);
document.querySelectorAll('#pad [data-d]').forEach(b => b.onclick = () => { const [dx, dy] = b.dataset.d.split(',').map(Number); flyTo(view.cx + dx * 220 / view.k * 0.6, view.cy + dy * 220 / view.k * 0.6); });
addEventListener('keydown', e => { if (!$('#map').classList.contains('on') || e.target.tagName === 'INPUT') return; const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (m) { view.cx += m[0] * 80 / view.k; view.cy += m[1] * 80 / view.k; setView(); } });
addEventListener('resize', () => { if ($('#map').classList.contains('on')) setView(); });
const CHIPS = [['all', 'Всё'], ['prob', 'Проблемы'], ['gov', 'Места'], ['trade', 'Торговля'], ['park', 'Парки'], ['nature', 'Природа'], ['health', 'Здоровье'], ['power', 'Энергия'], ['road', 'Дороги']];
$('#chips').innerHTML = CHIPS.map(([k, t]) => `<button data-c="${k}" class="${k === 'all' ? 'on' : ''}">${t}</button>`).join('');
$('#chips').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; filt = b.dataset.c; document.querySelectorAll('#chips button').forEach(x => x.classList.toggle('on', x === b)); renderPins(); };
$('#q').oninput = e => { query = e.target.value; renderPins(); };
$('#results').onclick = e => { const b = e.target.closest('[data-go]'); if (!b) return; const l = locOf(b.dataset.go); flyTo(l.x, l.y - 60, 1); setTimeout(() => openCard(l.id), 620); };
$('#statToggle').onclick = () => $('#stat').classList.toggle('show');

function openCard(id) {
  const l = locOf(id), { open, done, ps } = locState(l), el = $('#map').getBoundingClientRect(), r = $('#msvg').getBoundingClientRect();
  const sx = (l.x - view.cx) * view.k + r.width / 2, sy = (l.y - view.cy) * view.k + r.height / 2;
  const later = ps.filter(p => !active(p) && !S.solved[p.id]);
  const c = $('#lcard');
  const ue = S.urg && S.urg.loc === l.id ? EVENTS[S.urg.i] : null;
  c.innerHTML = `<h3>${esc(l.name)}</h3>${ue ? `<p style="color:var(--red);font-weight:700">Срочно: ${esc(ue.title)}! Осталось ${Math.ceil(S.urg.left)} с.</p>` : ''}<p>${esc(l.about)}</p><div class="tags">${open.map(p => `<span class="tag">${esc(p.title)}</span>`).join('')}${done.map(p => `<span class="tag ok">Решено: ${esc(p.title)}</span>`).join('')}</div>
    ${!open.length ? `<p class="mute" style="font-size:13px">${later.length ? `Проблемы этого места проявятся в другой сезон: ${later.map(p => esc(SEASONS.find(s => s.id === p.season).name.toLowerCase())).join(', ')}.` : 'Сейчас здесь спокойно.'}</p>` : ''}
    <div class="row"><button class="btn" id="cx">Закрыть</button><button class="btn pri" id="cgo">Пойти сюда</button></div>`;
  c.style.display = 'block';
  const cw = c.offsetWidth, chh = c.offsetHeight;
  c.style.left = clamp(sx - cw / 2, 8, el.width - cw - 8) + 'px';
  c.style.top = clamp(sy - chh - 90 > 8 ? sy - chh - 90 : sy + 34, 8, el.height - chh - 8) + 'px';
  $('#cx').onclick = () => c.style.display = 'none';
  $('#cgo').onclick = () => { c.style.display = 'none'; walkTo(l); };
}
function walkTo(l) {
  SND.whoosh();
  const s = { ...S.pos }, t0 = performance.now(), tx = l.x + 46, ty = l.y + 10, d = Math.hypot(tx - s.x, ty - s.y), dur = clamp(d * 0.9, 300, 1300);
  flyTo(l.x, l.y - 60);
  const step = t => { const p = Math.min(1, (t - t0) / dur); S.pos = { x: s.x + (tx - s.x) * p, y: s.y + (ty - s.y) * p - Math.sin(p * Math.PI * 6) * 4 }; placeMe();
    if (p < 1) requestAnimationFrame(step); else { S.pos = { x: l.x + 46, y: l.y + 10 }; save(); enterLoc(l.id); } };
  requestAnimationFrame(step);
}

let prevHud = null;
function renderHud() {
  if ($('#tick')) renderTicker();
  const s = SEASONS[S.season], h = HEROES.find(x => x.id === S.hero), p = prevHud;
  const dl = (a, b) => p && a !== b ? `<em class="d ${a > b ? 'up' : 'dn'}">${a > b ? '+' : ''}${a - b}</em>` : '';
  const rc = S.rating >= 60 ? 'var(--green)' : S.rating <= 20 ? 'var(--red)' : 'var(--amber)', C = 2 * Math.PI * 26;
  $('#stat').innerHTML = `<div class="top"><svg class="gauge" viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="6"/>
      <circle cx="32" cy="32" r="26" fill="none" stroke="${rc}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(C * S.rating / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)" style="filter:drop-shadow(0 0 6px ${rc});transition:stroke-dasharray .8s"/>
      <line x1="32" y1="3" x2="32" y2="10" stroke="#fff" stroke-opacity=".5" stroke-width="2" transform="rotate(216 32 32)"/>
      <text x="32" y="38" text-anchor="middle" font-family="Unbounded" font-size="17" font-weight="600" fill="#eaf0f8">${S.rating}</text></svg>
    <div><div class="lbl">Казна${dl(S.budget, p?.budget)}</div><div class="bud">${som(S.budget)}</div><div class="lbl">Рейтинг ${S.rating}/100${dl(S.rating, p?.rating)}</div></div></div>
    ${Object.entries(STATS).map(([k, t]) => `<div class="row"><span class="mute">${t}</span><span><b>${S.st[k]}</b>${dl(S.st[k], p?.st[k])}</span></div><div class="bar"><i style="width:${S.st[k]}%;background:${STATCOL[k]};box-shadow:0 0 10px ${STATCOL[k]}"></i></div>`).join('')}`;
  const cur = Math.min(100, S.inSeason / DPS * 100);
  $('#hero').innerHTML = `<img src="${IMG(S.hero, 'c')}" alt=""><div><b class="t">${esc(nick() || h.name)}</b> <span class="s">· ${esc(nick() ? h.name : h.arch)}</span><div class="s">${s.name} · решений ${S.inSeason}/${DPS}</div>
    <div class="tl" aria-label="Сезоны года">${SEASONS.map((x, i) => `<span class="${i < S.season ? 'done' : i === S.season ? 'cur' : ''}" style="--p:${cur}%" title="${esc(x.name)}"></span>`).join('')}</div></div>`;
  const gi = clamp(S.invested / GOAL * 100, 0, 100), gr = clamp(S.rating / 60 * 100, 0, 100);
  $('#goal').innerHTML = `<div class="row" style="margin-bottom:4px"><b style="font-family:Unbounded;font-size:13px">Цель года</b><span>сезон ${S.season + 1}/4</span></div>
    <div class="row"><span>Инвестиции</span><span><b>${S.invested}</b>/${GOAL}</span></div><div class="bar"><i style="width:${gi}%;background:var(--amber)"></i></div>
    <div class="row"><span>Рейтинг</span><span><b>${S.rating}</b>/60</span></div><div class="bar"><i style="width:${gr}%;background:${rc}"></i></div>
    <div class="row" style="margin-top:2px"><span>Опрос: вы против ${esc(RIVAL.name)}</span></div><div class="vs"><i style="width:${poll()}%"></i><span>${poll()}%</span><span>${100 - poll()}%</span></div>
    ${S.season === 3 && S.inSeason > 0 && S.inSeason < DPS ? '<button class="btn pri" id="todeb" style="width:100%;margin-top:8px;padding:8px">Завершить год: к теледебатам</button>' : ''}`;
  if ($('#todeb')) $('#todeb').onclick = () => { if (confirm('Завершить последний сезон и перейти к теледебатам? Нерешённые проблемы снизят рейтинг.')) { closeDlg(); seasonEnd(); } };
  prevHud = { budget: S.budget, rating: S.rating, st: { ...S.st } };
}
function startMap() {
  show('map'); buildMap(); renderHud();
  if (!S.metRival && S.turn + S.season > 0) setTimeout(meetRival, 500);
  if (S.newUpg && UPG[S.newUpg]) { const u = UPG[S.newUpg]; S.newUpg = null; save(); setTimeout(() => { flyTo(u.x, u.y, 0.9); SND.ok(); toast(`Город изменился: <b>${esc(u.t)}</b>. Решения видно прямо на карте.`, 4200); }, 700); }
  view.cx = S.pos.x; view.cy = S.pos.y - 60; view.k = innerWidth < 700 ? 0.55 : 0.75; setView();
  seasonUI(); dayClock(0); initLife(); renderTicker(); renderUrg(); renderNewsBtn(); if (!raf) { lastT = 0; raf = requestAnimationFrame(life); }
  if (innerHeight > innerWidth && innerWidth < 700 && !sessionStorage.rotx) { $('#rot').classList.add('show'); setTimeout(() => $('#rot').classList.remove('show'), 7000); }
}
$('#rotx').onclick = () => { $('#rot').classList.remove('show'); try { sessionStorage.rotx = 1; } catch (e) {} };


// ================= живая карта: машины, облака смога, срочные происшествия, лента =================
let cars = [], clouds = [], lastT = 0, raf = 0;
function initLife() {
  const n = 16 + Math.round((100 - S.st.trans) / 3), slow = 0.35 + S.st.trans / 110;
  cars = Array.from({ length: n }, () => { const h = Math.random() < 0.62, line = h ? HS[rnd(HS.length)][0] : VS[rnd(VS.length)][0];
    return { h, line, dir: Math.random() < 0.5 ? 1 : -1, p: Math.random(), v: (0.012 + Math.random() * 0.02) * slow, bus: Math.random() < 0.15 }; });
  $('#cars').innerHTML = cars.map((c, i) => `<g id="car${i}"><path d="M10 -6 L46 -16 L46 16 L10 6Z" fill="url(#hl)" opacity=".35"/><rect x="${c.bus ? -18 : -9}" y="-5" width="${c.bus ? 30 : 18}" height="10" rx="3" fill="${c.bus ? '#1f6b55' : '#1b2335'}"/><circle cx="${c.bus ? 12 : 9}" cy="-3" r="2.2" fill="#fff6d8"/><circle cx="${c.bus ? 12 : 9}" cy="3" r="2.2" fill="#fff6d8"/><circle cx="${c.bus ? -18 : -9}" cy="-3" r="1.8" fill="#ff4d4d"/><circle cx="${c.bus ? -18 : -9}" cy="3" r="1.8" fill="#ff4d4d"/></g>`).join('');
  const k = Math.round((100 - S.st.air) / 9);
  clouds = Array.from({ length: k }, () => ({ x: Math.random() * W, y: 300 + Math.random() * 900, r: 140 + Math.random() * 160, v: 6 + Math.random() * 10 }));
  $('#clouds').innerHTML = clouds.map((c, i) => `<ellipse id="cl${i}" rx="${c.r}" ry="${c.r * 0.5}" fill="url(#cg)"/>`).join('');
}
function life(t) {
  if (!$('#map').classList.contains('on')) { raf = 0; return; }
  const dt = lastT ? Math.min(0.1, (t - lastT) / 1000) : 0; lastT = t;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    cars.forEach((c, i) => { c.p = (c.p + c.v * dt * c.dir + 1) % 1; const e = document.getElementById('car' + i); if (!e) return;
      const x = c.h ? 330 + c.p * 1900 : c.line + (c.dir > 0 ? 6 : -6), y = c.h ? c.line + (c.dir > 0 ? -7 : 7) : 430 + c.p * 740;
      e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${c.h ? (c.dir > 0 ? 0 : 180) : (c.dir > 0 ? 90 : -90)})`); });
    clouds.forEach((c, i) => { c.x = (c.x + c.v * dt + c.r) % (W + 2 * c.r) - c.r; const e = document.getElementById('cl' + i); if (e) e.setAttribute('transform', `translate(${c.x.toFixed(1)} ${c.y})`); });
  }
  if (!$('#sheet').classList.contains('on') && ($('#map').classList.contains('on') || $('#loc').classList.contains('on'))) urgentTick(dt);
  raf = requestAnimationFrame(life);
}
function urgentTick(dt) {
  if (!S.urg) {
    if (S.urgSeason === S.season) return; // ЧП — один раз за сезон
    S.nextUrg = (S.nextUrg ?? 18) - dt;
    if (S.nextUrg <= 0) { const list = EVENTS.map((e, i) => i).filter(i => EVENTS[i].loc !== S.lastUrgLoc); const i = list[rnd(list.length)];
      S.urg = { i, loc: EVENTS[i].loc, left: 30 }; S.urgSeason = S.season; S.lastUrgLoc = EVENTS[i].loc; SND.alarm(); renderPins(); renderUrg(); toast(`Срочно: <b>${esc(EVENTS[i].title)}</b>! Успейте за 30 секунд.`); }
    return;
  }
  const before = Math.ceil(S.urg.left); S.urg.left -= dt;
  if (Math.ceil(S.urg.left) !== before) renderUrg();
  if (S.urg.left <= 0) {
    const e = EVENTS[S.urg.i]; applyEff(e.fail.eff, e.fail.rating);
    S.urg = null; S.nextUrg = 35 + rnd(25); save(); renderPins(); renderUrg(); renderHud(); renderTicker();
    toast(`Не успели: <b>${esc(e.title)}</b>. ${effHtml(e.fail.eff).replace(/<[^>]+>/g, ' ')} Рейтинг ${e.fail.rating}.`, 4500);
    if (S.rating <= 15) rally();
  }
}
// Рост замедляется ближе к 100: от 40 до 60 идёт легко, а 90+ даётся только очень сильными решениями. Падение — без замедления.
const grow = (v, d) => clamp(d > 0 ? v + Math.max(1, Math.round(d * Math.min(1, (100 - v) / 60))) : v + (d || 0), 0, 100);
function applyEff(eff, rating) { for (const [k, v] of Object.entries(eff || {})) S.st[k] = grow(S.st[k], v); S.rating = grow(S.rating, rating || 0); }
function renderUrg() {
  const b = $('#urg'); if (!S.urg) { b.style.display = 'none'; return; }
  const e = EVENTS[S.urg.i], l = locOf(e.loc);
  b.style.display = 'block'; b.textContent = `Срочно: ${e.title} · ${l.name} · ${Math.max(0, Math.ceil(S.urg.left))} с`;
  b.onclick = () => { flyTo(l.x, l.y - 60, Math.max(view.k, 0.8)); setTimeout(() => openCard(l.id), 620); };
}
function urgentScene() {
  const e = EVENTS[S.urg.i], opt = (o, k) => `<button class="sol" data-k="${k}" ${S.budget < o.cost ? 'disabled' : ''}><b>${esc(o.t)}</b><span class="eff">${effHtml(o.eff)}${o.rating ? `<span class="up">Рейтинг +${o.rating}</span>` : ''}</span><span class="cost">${o.cost ? som(o.cost) : 'Бесплатно'}</span></button>`;
  sheet(`<h2 style="color:#c8433c">Срочно: ${esc(e.title)}</h2><p class="sub">${esc(e.text)} Вы успели вовремя, горожане это видят: рейтинг +2. Решайте быстро:</p>
    <div class="sols">${opt(e.a, 'a')}${opt(e.b, 'b')}</div><div class="foot"><span>В казне: <b>${som(S.budget)}</b></span></div>`);
  document.querySelectorAll('.sol[data-k]').forEach(b => b.onclick = () => {
    const o = e[b.dataset.k]; S.budget -= o.cost; S.invested += o.cost; applyEff(o.eff, (o.rating || 0) + 2);
    S.urg = null; S.nextUrg = 35 + rnd(25); save(); closeSheet(); renderHud();
    toast(`Решено: ${esc(o.t)}. Рейтинг теперь ${S.rating}.`);
    enterLoc(curLoc.id);
  });
}
function renderTicker() {
  const posts = POSTS.map(([k, bad, good]) => S.st[k] < 35 ? bad : S.st[k] > 60 ? good : null).filter(Boolean);
  const last = S.log[S.log.length - 1];
  if (last) posts.unshift(`@gorozhanin_bsk: Мэр выбрал «${last.s}». Посмотрим, что будет.`);
  posts.splice(1, 0, RIVAL.posts[(S.turn + S.season) % RIVAL.posts.length]);
  posts.splice(2, 0, `${REPORTER.tag}: ${newsItems()[0][2]} Подробности — в «Новостях».`);
  if (S.lastQuote) posts.unshift(`@kabar_news: Мэр на пресс-конференции: «${S.lastQuote}»`);
  if (S.bribes) posts.push('@anon_kg: Говорят, мэр берёт конверты. Журналисты уже копают.');
  posts.push(S.rating >= 55 ? '@opros_bishkek: Рейтинг мэра растёт: горожане верят в перемены.' : S.rating < 30 ? '@opros_bishkek: Рейтинг мэра падает. На площади собираются недовольные.' : '@opros_bishkek: Горожане пока присматриваются к новому мэру.');
  const t = posts.join('     ·     ');
  $('#tick').textContent = t; $('#tick').style.animationDuration = Math.max(18, t.length / 7) + 's';
}
// ================= локация =================
let curLoc = null;
function bld(x, y, w, h, seed, lit = 0.45, fill = `url(#${PX}fac)`) { return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/><rect x="${x}" y="${y}" width="${w}" height="3" fill="#4a5a7c" opacity=".6"/>${winGrid(x, y, w, h, seed, lit, 14, 18, 12, 14)}`; }
const beam = (x, y, ang, c = '#ffcf7a') => `<path d="M${x} ${y} L${x + Math.cos(ang - 0.12) * 700} ${y - Math.sin(ang - 0.12) * 700} L${x + Math.cos(ang + 0.12) * 700} ${y - Math.sin(ang + 0.12) * 700}Z" fill="${c}" opacity=".07"/>`;
function landmark(cat, lid) {
  const air = S.st.air, smk = air < 70 ? `<g opacity="${(0.4 + (1 - air / 100) * 0.6).toFixed(2)}">${[0, 1, 2, 3].map(i => `<circle cx="${770 + i * 40}" cy="${220 - i * 70}" r="${50 + i * 26}" fill="url(#${PX}smk)"/>`).join('')}</g>` : '';
  if (lid === 'chui') return `<rect x="0" y="600" width="1600" height="100" fill="#1a2234"/>${Array.from({ length: 14 }, (_, i) => `<g transform="translate(${60 + i * 112} ${636 + i % 2 * 28})"><rect width="60" height="20" rx="5" fill="#141c2c"/><circle cx="56" cy="8" r="3" fill="#ff4d4d"/><circle cx="56" cy="8" r="16" fill="#ff4d4d" opacity=".25"/></g>`).join('')}${bld(120, 300, 300, 300, 'ch1', 0.5)}${bld(1160, 260, 320, 340, 'ch2', 0.5)}<g transform="translate(800 420)"><rect x="-6" width="12" height="180" fill="#2a3245"/><rect x="-22" y="-80" width="44" height="90" rx="8" fill="#0b0f18"/><circle cy="-58" r="11" fill="#ff5d5d" style="filter:drop-shadow(0 0 12px #ff5d5d)"/><circle cy="-34" r="11" fill="#3a2f12"/><circle cy="-10" r="11" fill="#12301f"/></g>`;
  if (lid === 'pobeda') return `<ellipse cx="800" cy="700" rx="420" ry="40" fill="#1a2336"/><path d="M560 700 Q560 320 800 300 Q1040 320 1040 700" fill="none" stroke="#2f3c58" stroke-width="40"/><path d="M640 700 Q640 400 800 380 Q960 400 960 700" fill="none" stroke="#2a3652" stroke-width="30"/><circle cx="800" cy="650" r="80" fill="url(#${PX}glow)"/><path d="M790 660 q10 -40 10 -60 q8 20 10 60z" fill="#ff9a3d"/>${Array.from({ length: 30 }, (_, i) => `<rect x="${200 + hh('pc' + i) % 1200}" y="${560 + hh('py' + i) % 120}" width="${4 + i % 3 * 4}" height="${3 + i % 2 * 2}" fill="#c9c9c9" opacity=".35"/>`).join('')}`;
  if (lid === 'opera') return `${beam(560, 700, 1.3, '#a98bff')}${beam(1040, 700, 1.85, '#a98bff')}<path d="M380 360 L800 250 L1220 360Z" fill="#2a2440"/><rect x="380" y="360" width="840" height="340" fill="url(#${PX}fac)"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${410 + i * 104}" y="380" width="30" height="300" fill="#3a3456"/>`).join('')}<rect x="700" y="560" width="200" height="140" fill="#ffcf7a" opacity=".35"/><path d="M640 300 l-30 40 M960 300 l30 40" stroke="#a98bff" stroke-width="4"/><path d="M420 430 l40 -20 M1180 430 l-40 -20" stroke="#5a4a2a" stroke-width="3" stroke-dasharray="6 6"/>`;
  if (lid === 'con') return `${bld(260, 360, 520, 340, 'cn1', 0.55)}${bld(820, 300, 520, 400, 'cn2', 0.35)}<rect x="560" y="610" width="480" height="90" fill="#0f1a2e"/><text x="800" y="668" text-anchor="middle" font-family="Unbounded" font-size="34" font-weight="600" fill="#5aa9ff" style="filter:drop-shadow(0 0 8px #5aa9ff)">ЦОН</text>${Array.from({ length: 9 }, (_, i) => `<circle cx="${420 + i * 90}" cy="${690}" r="14" fill="#141c2c"/><rect x="${410 + i * 90}" y="700" width="20" height="10" fill="#141c2c"/>`).join('')}`;
  if (lid === 'tech') return `${bld(300, 380, 1000, 320, 'tc', 0.75, '#141e34')}${Array.from({ length: 10 }, (_, i) => `<rect x="${340 + i * 95}" y="420" width="60" height="240" rx="4" fill="#0b1322" stroke="#5aa9ff" stroke-opacity=".4"/>${[0, 1, 2, 3, 4, 5].map(j => `<circle cx="${352 + i * 95}" cy="${440 + j * 38}" r="3" fill="${(i + j) % 3 ? '#3ddc97' : '#5aa9ff'}" class="${(i + j) % 4 ? '' : 'blink'}"/>`).join('')}`).join('')}<path d="M800 380 V240" stroke="#93a1b8" stroke-width="6"/><circle cx="800" cy="236" r="40" fill="none" stroke="#5aa9ff" stroke-width="3" class="pulse"/>`;
  if (lid === 'shelter') return `<rect x="0" y="640" width="1600" height="60" fill="#14201a"/>${[0, 1, 2, 3, 4].map(i => `<g transform="translate(${300 + i * 220} 500)"><rect width="180" height="140" fill="#1c2740"/><path d="M-10 0 L90 -50 L190 0Z" fill="#7a4a24"/>${Array.from({ length: 9 }, (_, k) => `<rect x="${10 + k * 20}" y="20" width="3" height="120" fill="#4a5a7c"/>`).join('')}<circle cx="90" cy="110" r="${14 + i % 2 * 6}" fill="${['#ff9a3d', '#b5783e', '#9aa3b2', '#e8d2a8', '#3a2f28'][i]}"/></g>`).join('')}<circle cx="1440" cy="460" r="60" fill="url(#${PX}glow)"/>`;
  if (lid === 'reserv') return `<ellipse cx="800" cy="700" rx="640" ry="70" fill="#0d2238"/><path d="M200 700 Q800 670 1400 700" stroke="#7fb3e6" stroke-opacity=".35" stroke-width="3" fill="none"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${560 + i * 80}" y="${690 + i % 2 * 8}" width="40" height="2" fill="#ffd98f" opacity=".5"/>`).join('')}<rect x="300" y="560" width="1000" height="40" fill="#1a2336"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${330 + i * 125}" y="600" width="20" height="100" fill="#141c2c"/>`).join('')}`;
  if (lid === 'landfill') return `${[0, 1, 2].map(i => `<circle cx="${520 + i * 260}" cy="${300 - i * 30}" r="${90 + i * 30}" fill="url(#${PX}smk)" opacity=".7"/>`).join('')}<path d="M80 700 Q300 420 560 520 Q760 360 980 500 Q1200 400 1520 700Z" fill="#231d16"/><path d="M80 700 Q300 420 560 520 Q760 360 980 500 Q1200 400 1520 700" fill="none" stroke="#4a3d2c" stroke-width="3"/>${Array.from({ length: 70 }, (_, i) => `<rect x="${160 + hh('lx' + i) % 1260}" y="${500 + hh('ly' + i) % 190}" width="${6 + i % 4 * 3}" height="${4 + i % 3 * 2}" fill="${['#7a2e28', '#1f4b78', '#c9c9c9', '#2f6b3f', '#b5861a'][i % 5]}" opacity=".7" transform="rotate(${hh('lr' + i) % 60 - 30} ${160 + hh('lx' + i) % 1260} ${500 + hh('ly' + i) % 190})"/>`).join('')}${[0, 1, 2, 3, 4].map(i => `<path d="M${400 + i * 190} ${260 + i % 2 * 40} q12 -12 24 0 q12 -12 24 0" stroke="#c9d1de" stroke-width="3" fill="none" opacity=".6"/>`).join('')}<g transform="translate(1120 560)"><rect width="150" height="70" fill="#c9951e"/><rect x="20" y="-44" width="56" height="46" fill="#b5861a"/><rect x="28" y="-36" width="40" height="26" fill="#ffcf7a" opacity=".5"/><rect x="-50" y="20" width="50" height="50" fill="#8a6a16"/><rect x="0" y="70" width="150" height="20" rx="10" fill="#0b0f18"/></g>${beam(1270, 600, 2.7)}${Array.from({ length: 16 }, (_, i) => `<rect x="${40 + i * 100}" y="640" width="4" height="60" fill="#2c3854"/>`).join('')}<path d="M40 650 H1600" stroke="#2c3854" stroke-width="2"/>`;
  if (lid === 'alaarcha') return `<path d="M100 700 L560 230 L800 460 L1080 190 L1520 700Z" fill="#1c2742"/><path d="M560 230 L620 300 L590 296 L560 330 L520 296 L500 300Z M1080 190 L1140 260 L1110 256 L1080 290 L1040 256 L1020 260Z" fill="#dfe7f3" opacity=".8"/>${[180, 260, 360, 1180, 1280, 1380, 1460].map((x, i) => `<path d="M${x} 705 l${46 + i % 3 * 8} -${170 + i % 2 * 40} l${46 + i % 3 * 8} ${170 + i % 2 * 40}Z" fill="#0b1a14"/>`).join('')}<circle cx="840" cy="640" r="40" fill="url(#${PX}glow)"/><path d="M820 680 l20 -40 l20 40Z" fill="#ff9a3d"/>`;
  switch (cat) {
    case 'power': return `${smk}${bld(360, 430, 640, 270, 'pw', 0.5)}<rect x="720" y="210" width="46" height="230" fill="#1a2234"/><rect x="810" y="170" width="50" height="270" fill="#1a2234"/>${[230, 300, 370].map(y => `<rect x="720" y="${y}" width="46" height="8" fill="#b33" opacity=".7"/><rect x="810" y="${y - 30}" width="50" height="8" fill="#b33" opacity=".7"/>`).join('')}<circle cx="743" cy="206" r="4" fill="#ff4d4d" class="blink"/><circle cx="835" cy="166" r="4" fill="#ff4d4d" class="blink"/>${[1080, 1260, 1440].map(x => `<path d="M${x} 700 L${x + 30} 380 L${x + 60} 700 M${x + 6} 440 H${x + 54} M${x + 14} 520 H${x + 46}" stroke="#2c3854" stroke-width="5" fill="none"/>`).join('')}<path d="M1110 400 Q1200 430 1290 400 T1470 400" stroke="#2c3854" stroke-width="2" fill="none"/>`;
    case 'trade': return lid === 'mall' ? `${bld(300, 380, 920, 320, 'mall', 0.15)}<rect x="300" y="380" width="920" height="70" fill="#0f1a2e"/><text x="760" y="430" text-anchor="middle" font-family="Unbounded" font-size="40" font-weight="600" fill="#5aa9ff" style="filter:drop-shadow(0 0 10px #5aa9ff)">ТЦ «ОРДО»</text>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${330 + i * 148}" y="480" width="128" height="200" fill="#ffcf7a" opacity="${0.12 + (i % 3) * 0.06}"/>`).join('')}${beam(420, 380, 1.3, '#5aa9ff')}${beam(1100, 380, 1.85, '#5aa9ff')}`
      : `${bld(200, 330, 260, 370, 'bz1', 0.4)}${bld(1180, 300, 280, 400, 'bz2', 0.4)}` + [0, 1, 2, 3, 4].map(i => `<g transform="translate(${360 + i * 180} 520)"><path d="M0 40 L20 0 H150 L170 40Z" fill="${['#7a2e28', '#1f4b78', '#7a5a1c', '#215a3a', '#6b2f4a'][i]}"/><rect x="10" y="40" width="150" height="140" fill="#161e2e"/><rect x="25" y="70" width="120" height="30" fill="${['#ff9a3d', '#f6d045', '#8cd96b', '#ff7a5a', '#f6b445'][i]}" opacity=".75"/><circle cx="85" cy="20" r="40" fill="url(#${PX}glow)" opacity=".7"/><circle cx="85" cy="44" r="5" fill="#ffe7b0"/></g>`).join('');
    case 'park': return [[260, 520, 110], [460, 460, 140], [700, 500, 120], [930, 450, 150], [1170, 510, 120], [1380, 480, 130]].map(([x, y, r]) => `<rect x="${x - 10}" y="${y}" width="20" height="${700 - y}" fill="#120d0a"/><circle cx="${x}" cy="${y}" r="${r}" fill="${S.season === 3 ? '#4a2a14' : S.season === 0 ? '#2c3648' : '#0f2a1c'}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.5}" fill="${S.season === 3 ? '#6b3c1a' : S.season === 0 ? '#3f4c63' : '#16402a'}" opacity=".8"/>`).join('') + [380, 820, 1270].map(x => `<rect x="${x}" y="520" width="6" height="180" fill="#1a2234"/><circle cx="${x + 3}" cy="516" r="70" fill="url(#${PX}glow)" opacity=".9"/><circle cx="${x + 3}" cy="516" r="7" fill="#ffe7b0"/>`).join('') + `<rect x="760" y="650" width="130" height="12" fill="#2a1d12"/>`;
    case 'gov': return `${beam(500, 700, 1.4)}${beam(1100, 700, 1.75)}<path d="M360 400 L800 280 L1240 400Z" fill="#1c2540"/><rect x="360" y="400" width="880" height="300" fill="url(#${PX}fac)"/>${[0, 1, 2, 3, 4, 5, 6].map(i => `<rect x="${400 + i * 124}" y="420" width="34" height="260" fill="#2a3656"/><rect x="${400 + i * 124}" y="420" width="34" height="260" fill="#ffcf7a" opacity=".08"/>`).join('')}${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${450 + i * 124}" y="460" width="50" height="70" fill="#ffcf7a" opacity="${0.35 + (i % 2) * 0.3}"/>`).join('')}<rect x="796" y="160" width="6" height="120" fill="#3a4660"/><rect x="802" y="160" width="74" height="46" fill="#d52b1e"/><circle cx="839" cy="183" r="13" fill="#f5d300"/>`;
    case 'health': return `${bld(380, 340, 840, 360, 'hp', 0.6, '#1a2438')}<rect x="730" y="360" width="140" height="140" rx="8" fill="#0d1424"/><path d="M780 380h40v40h40v40h-40v40h-40v-40h-40v-40h40z" fill="#ff5d5d" style="filter:drop-shadow(0 0 16px #ff5d5d)"/><rect x="1260" y="640" width="130" height="56" rx="8" fill="#e8edf5"/><rect x="1260" y="630" width="40" height="14" fill="#5aa9ff" class="blink"/><rect x="1310" y="630" width="40" height="14" fill="#ff5d5d"/>`;
    case 'road': return `<rect x="0" y="640" width="1600" height="90" fill="#1c2232"/><path d="M520 640 Q700 590 920 640Z" fill="#2a1f14"/>${[460, 600, 980, 1120].map(x => `<path d="M${x} 700 l20 -60 l20 60Z" fill="#ff9a3d"/><rect x="${x + 6}" y="664" width="28" height="6" fill="#fff" opacity=".7"/><circle cx="${x + 20}" cy="636" r="5" fill="#ff9a3d" class="blink"/>`).join('')}<g transform="translate(1140 520)"><rect width="170" height="84" fill="#c9951e"/><rect x="20" y="-50" width="64" height="52" fill="#b5861a"/><rect x="28" y="-42" width="48" height="30" fill="#ffcf7a" opacity=".5"/><path d="M160 10 L270 -60 L300 30" stroke="#a87a18" stroke-width="16" fill="none"/><circle cx="34" cy="94" r="22" fill="#0b0f18"/><circle cx="136" cy="94" r="22" fill="#0b0f18"/></g>${beam(1300, 560, 2.6)}`;
    default:
      return lid === 'academy' ? `${beam(560, 700, 1.3)}${beam(1040, 700, 1.85)}${bld(440, 280, 720, 420, 'ac', 0.55)}<path d="M440 280 L800 200 L1160 280Z" fill="#1c2540"/><circle cx="800" cy="252" r="22" fill="#5aa9ff" opacity=".5"/>`
        : `${beam(620, 700, 1.25)}${beam(980, 700, 1.9)}<rect x="300" y="660" width="1000" height="40" fill="#1a2234"/><rect x="560" y="360" width="480" height="300" fill="url(#${PX}fac)"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${590 + i * 75}" y="390" width="40" height="240" fill="#2a3656"/><rect x="${590 + i * 75}" y="390" width="40" height="240" fill="#ffcf7a" opacity=".12"/>`).join('')}<rect x="1180" y="240" width="8" height="420" fill="#3a4660"/><rect x="1188" y="240" width="110" height="70" fill="#d52b1e"/><circle cx="1243" cy="275" r="20" fill="#f5d300"/><ellipse cx="420" cy="650" rx="100" ry="22" fill="#0d2a45" stroke="#5aa9ff" stroke-opacity=".4"/>`;
  }
}
function drawScene(l) {
  PX = 'l'; seasonUI(); dayClock(0);
  const a = S.st.air / 100, w = S.season === 0;
  $('#lsvg').innerHTML = `<defs>${skyDefs(a)}</defs><g class="scene">${skyBack(a, l.id)}${mountains(a)}
    <g opacity=".75">${skyline('l' + l.id, 600, 0.7, 0.3)}</g>
    ${landmark(l.cat, realLoc(l))}
    <rect y="700" width="1600" height="200" fill="url(#${PX}gnd)"/><rect y="700" width="1600" height="2" fill="#ffcf7a" opacity=".15"/>
    ${w ? '<rect y="700" width="1600" height="16" fill="#cfd9e8" opacity=".25"/>' : ''}</g>
    <g class="smogb">${smogBand(a)}</g>${snowfall()}<rect class="vig" width="1600" height="900" fill="url(#${PX}vig)"/>`;
  addDayLayer($('#lsvg'), '.scene'); dayClock(0);
}
function mix(c1, c2, t) { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); const a = p(c1), b = p(c2); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); }

function enterLoc(id) {
  const l = locOf(id); curLoc = l; Analytics.track('location_opened', { location_id: realLoc(l), source: 'map' }); show('loc'); drawScene(l); closeDlg(); stPut(d => d.locs[l.name] = (d.locs[l.name] || 0) + 1);
  const { ps } = locState(l), vis = ps.filter(p => active(p) || S.solved[p.id]);
  vis.filter(p => !S.solved[p.id]).forEach(p => Analytics.track('problem_seen', { problem_id: p.id, location_id: realLoc(l), source: 'visible' }));
  $('#linfo').innerHTML = `<h2>${esc(l.name)}</h2><p>${esc(l.about)}</p>${vis.length ? `<div class="tags" style="margin-bottom:0">${vis.map(p => `<span class="tag ${S.solved[p.id] ? 'ok' : ''}">${esc(p.cat)}: ${esc(p.title)}</span>`).join('')}</div>` : `<p><i>Сейчас здесь всё спокойно${ps.length ? '. Загляните в другой сезон' : ''}.</i></p>`}`;
  $('#actors').innerHTML = `<div class="actor me" style="left:4%" ${S.hero === 'seal' ? 'title="Погладить тюленя"' : ''}><img src="${IMG(S.hero, 'c')}" alt="${esc(heroName(S.hero))}"><div class="nm">${esc(heroName(S.hero))}<small>кандидат в мэры</small></div></div>` +
    vis.slice(0, 3).map((p, i) => { return `<div class="actor npc" data-p="${p.id}" style="right:${4 + i * 22}%" role="button" tabindex="0" aria-label="Поговорить: ${esc(p.npc.name)}"><img src="${npcImg(p.id, p.npc.role, S.solved[p.id] ? 0 : 1)}" alt=""><div class="bub ${S.solved[p.id] ? 'ok' : ''}">${S.solved[p.id] ? '✓' : '!'}</div><div class="nm">${esc(p.npc.name)}<small>${esc(p.npc.role)}</small></div></div>`; }).join('');
  $('.actor.me').onclick = () => { if (S.hero === 'seal') { SND.seal(3); const a = $('.actor.me'); a.classList.remove('hop'); void a.offsetWidth; a.classList.add('hop'); } };
  if (S.hero === 'seal') setTimeout(() => SND.seal(1, 1.1), 500);
  document.querySelectorAll('.actor.npc').forEach(a => { const go = () => talk(PROBS.find(p => p.id === a.dataset.p)); a.onclick = go; a.onkeydown = e => { if (e.key === 'Enter') go(); }; });
  if (S.urg && S.urg.loc === l.id) return void setTimeout(() => urgentScene(), 400);
  const br = BRIBES.find(b => b.loc === realLoc(l)), bk = S.season + ':' + br?.loc;
  if (br && !S.bribed[bk] && Math.random() < 0.55) { S.bribed[bk] = 1; setTimeout(() => bribe(br), 700); }
}
$('#back').onclick = () => { closeDlg(); startMap(); };

let twT = 0, twFull = null;
function say(o) {
  $('#dlg').style.display = 'block';
  $('#dpor').src = npcImg(o.key, o.role, o.emo ?? 1, true);
  $('#dname').innerHTML = `${esc(o.who)}<small>${esc(o.role || '')}</small>`;
  const txt = o.text || '', tail = o.html || '', el = $('#dtext');
  clearInterval(twT); let n = 0;
  twFull = () => { clearInterval(twT); twFull = null; el.innerHTML = esc(txt) + tail; };
  if (RM() || !txt) twFull(); else { el.innerHTML = ''; twT = setInterval(() => { n += 2; if (n % 6 === 0) SND.type(); if (n >= txt.length) twFull(); else el.textContent = txt.slice(0, n); }, 16); }
  $('#dbtns').innerHTML = o.btns.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}"><kbd>${i + 1}</kbd>${b.t}</button>`).join('');
  $('#dbtns').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { twFull?.(); o.btns[b.dataset.i].fn(); } };
  $('#dbtns .btn:last-child')?.focus({ preventScroll: true });
}
$('#dtext').addEventListener('click', () => twFull?.());
addEventListener('keydown', e => { if ($('#dlg').style.display !== 'block' || $('#sheet').classList.contains('on') || !$('#loc').classList.contains('on')) return;
  const b = $(`#dbtns [data-i="${+e.key - 1}"]`); if (b) { e.preventDefault(); b.click(); } else if (e.key === ' ' && twFull) { e.preventDefault(); twFull(); } });
function closeDlg() { $('#dlg').style.display = 'none'; }

function talk(p) {
  if (!S.solved[p.id]) stPut(d => { d.att[p.cat] = (d.att[p.cat] || 0) + 1; d.probs[p.id] = (d.probs[p.id] || 0) + 1; });
  const base = { who: p.npc.name, role: p.npc.role, key: p.id };
  if (!S.solved[p.id]) { Analytics.track('dialog_started', { problem_id: p.id, npc_id: 'npc_' + p.id }); Analytics.track('problem_seen', { problem_id: p.id, location_id: realLoc(curLoc || locOf(p.loc)), source: 'npc' }); }
  if (S.solved[p.id]) return say({ ...base, emo: 0, text: `Спасибо, мэр! «${S.solved[p.id]}» уже работает. Люди это замечают.`, btns: [{ t: 'Рад помочь', fn: closeDlg }] });
  say({ ...base, emo: 1, text: p.hello, btns: [{ t: 'Идти дальше', fn: () => { Analytics.track('choice1', { problem_id: p.id, decision: 'decline' }); closeDlg(); } }, { t: 'Выслушать', cls: 'pri', fn: () =>
    say({ ...base, emo: 1, text: p.ask, html: `<div class="hist"><b>Откуда проблема.</b> ${esc(p.history)}</div>`, btns: [
      { t: 'Не сейчас', fn: () => { Analytics.track('choice1', { problem_id: p.id, decision: 'decline' }); closeDlg(); toast('Вы вернулись на локацию. Житель будет ждать.'); } },
      { t: 'Помогу', cls: 'pri', fn: () => { Analytics.track('choice1', { problem_id: p.id, decision: 'accept' }); args(p); } }] }) }] });
}
function advCard(side, a) {
  const ad = ADV[a.adv];
  return `<div class="arg" style="--c:${side === 'pro' ? 'var(--good)' : 'var(--bad)'}"><img src="${npcImg('adv-' + a.adv, ad.role, side === 'pro' ? 0 : 2, true)}" alt=""><div><span class="lab" style="background:${side === 'pro' ? 'var(--good)' : 'var(--bad)'}">${side === 'pro' ? 'За' : 'Против'}</span><b>${esc(ad.name)}</b><small>${esc(ad.role)}</small>${esc(a.t)}</div></div>`;
}
function args(p) {
  closeDlg(); Analytics.track('arguments_viewed', { problem_id: p.id });
  sheet(`<h2>${esc(p.title)}</h2><p class="sub">${esc(p.cat)}. Прежде чем тратить сомы, послушайте экспертов.</p>
    <div class="args">${advCard('pro', p.pro)}${advCard('con', p.con)}</div>
    <div class="foot"><span>В казне: <b>${som(S.budget)}</b></span><span style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" id="no">Не инвестировать</button><button class="btn pri" id="yes">Инвестировать сомы</button></span></div>`);
  $('#no').onclick = () => { Analytics.track('choice2', { problem_id: p.id, decision: 'skip' }); closeSheet(); say({ who: p.npc.name, role: p.npc.role, key: p.id, emo: 2, text: 'Жаль… Если передумаете, я буду здесь.', btns: [{ t: 'Вернуться на локацию', fn: closeDlg }] }); };
  $('#yes').onclick = () => { Analytics.track('choice2', { problem_id: p.id, decision: 'invest' }); sols(p); };
}
// ⓘ «почему такие последствия»: своё объяснение (s.why) или собранное из эффектов
const WHY_NEG = { social: 'жителям придётся потерпеть: стройка, перекрытые улицы или новые правила и платежи', air: 'во время работ будет больше пыли и выхлопов', trans: 'на время работ часть улиц перекроют', energy: 'новому оборудованию нужно больше электричества', nature: 'для стройки придётся занять часть зелёной территории' };
function whyText(s) {
  if (s.why) return s.why;
  const pos = Object.entries(s.eff || {}).filter(([, v]) => v > 0).map(([k]) => STATS[k].toLowerCase()), neg = Object.entries(s.eff || {}).filter(([, v]) => v < 0).map(([k]) => k);
  return `${pos.length ? `Улучшит: ${pos.join(', ')}.` : ''}${neg.length ? ` Минус, потому что ${neg.map(k => WHY_NEG[k]).join('; ')}.` : ' Побочных минусов нет.'} ${s.cost >= 300 ? 'Дорого: потратит большую часть казны.' : s.cost <= 50 ? 'Дёшево, но и эффект скромнее.' : ''}`.trim();
}
function sols(p) {
  const card = (s, i) => `<button class="sol" data-s="${i}" ${S.budget < s.cost ? 'disabled' : ''}><b>${esc(s.t)}<span class="info" role="button" tabindex="0" data-i="${i}" aria-label="Почему такие последствия" title="Почему такие последствия">i</span></b><span class="why" id="why${i}">${esc(whyText(s))}</span><span class="n">${esc(s.note)}</span>${ptsHtml(s.pts)}<span class="eff">${effHtml(s.eff)}${s.rating ? `<span class="${s.rating > 0 ? 'up' : 'dn'}">Рейтинг ${s.rating > 0 ? '+' : ''}${s.rating}</span>` : ''}${s.pay ? `<span class="up">Доход +${s.pay}/сезон</span>` : ''}</span><span class="cost">${s.cost ? som(s.cost) : 'Бесплатно'}${S.budget < s.cost ? ' · не хватает' : ''}</span></button>`;
  sheet(`<h2>Как решить: ${esc(p.title.toLowerCase())}?</h2><p class="sub">Идеального ответа нет: у каждого решения своя цена и побочные эффекты. Чем больше польза, тем заметнее перемены в городе.</p>
    <div class="sols">${p.sol.map(card).join('')}</div>
    <form class="own" id="own"><b class="w">Или предложите своё решение</b>
      <input class="w" id="ot" maxlength="80" placeholder="Например: субботник с жителями района">
      <select id="os" aria-label="На что направить">${Object.entries(STATS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select>
      <select id="oc" aria-label="Сколько вложить">${[100, 200, 300].map(c => `<option value="${c}" ${S.budget < c ? 'disabled' : ''}>${c} сомов</option>`).join('')}</select>
      <button class="btn w" ${S.budget < 100 ? 'disabled' : ''}>Предложить своё</button></form>
    <div class="foot"><span>В казне: <b>${som(S.budget)}</b></span><button class="btn" id="bk">Назад</button></div>`);
  document.querySelectorAll('.sol .info').forEach(b => { const f = e => { e.stopPropagation(); e.preventDefault(); SND.ui(); $('#why' + b.dataset.i).classList.toggle('on'); };
    b.onclick = f; b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') f(e); }; });
  document.querySelectorAll('.sol').forEach(b => b.onclick = e => { if (e.target.closest('.info')) return; choose(p, p.sol[b.dataset.s]); });
  $('#bk').onclick = () => args(p);
  $('#own').onsubmit = e => { e.preventDefault(); const c = +$('#oc').value, k = $('#os').value; if (S.budget < c) return;
    choose(p, { t: $('#ot').value.trim() || 'Своё решение мэра', note: 'Ваше решение', cost: c, pts: c >= 300 ? 2 : 1, eff: { [k]: Math.round(c / 30) }, game: p.sol[0].game, own: 1 }); };
}
// текущая попытка решить проблему: для статистики мини-игр
let curTry = null;
function choose(p, s) {
  const si = p.sol.indexOf(s), sid = si >= 0 ? 's' + (si + 1) : 'own';
  Analytics.track('solution_selected', { problem_id: p.id, solution_id: sid, cost: s.cost, points: s.pts });
  curTry = { pid: p.id, sid, n: 0, cost: s.cost };
  S.budget -= s.cost; S.invested += s.cost; save();
  runGame(s.game, () => resolve(p, s), () => { S.budget += s.cost; S.invested -= s.cost; save(); startMap(); toast('Вы вышли из мини-игры. Сомы вернулись в казну, проблема ждёт решения.'); });
}
function resolve(p, s) {
  Analytics.track('problem_solved', { problem_id: p.id, attempts_total: curTry && curTry.pid === p.id ? curTry.n : 1, fish_spent: s.cost }); curTry = null;
  const before = { ...S.st }, r0 = S.rating, pk = PERKS[S.hero] || {};
  for (const [k, v] of Object.entries(s.eff || {})) S.st[k] = grow(S.st[k], v > 0 && pk[k] ? Math.round(v * pk[k]) : v);
  S.rating = grow(S.rating, [0, 2, 4, 7][s.pts] + (s.rating || 0));
  S.income += s.pay || 0;
  S.solved[p.id] = s.t; S.log.push({ p: p.title, s: s.t, pts: s.pts, season: S.season, own: s.own, k: Object.keys(s.eff || {}) }); if (UPG[p.id]) S.newUpg = p.id;
  stPut(d => { if (s.own) d.ideas.push({ p: p.title, t: s.t }); else { d.choices[p.id] = d.choices[p.id] || {}; d.choices[p.id][s.t] = (d.choices[p.id][s.t] || 0) + 1; } });
  if (s.chain) S.chains.push({ at: S.turn + s.chain.in, ...s.chain });
  S.turn++; S.inSeason++; save(); SND.ok(); if (S.hero === 'seal') setTimeout(() => SND.sealHappy(), 450);
  sheet(`<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><img src="${npcImg(p.id, p.npc.role, 0, true)}" alt="" style="width:110px;height:110px;border-radius:50%;border:2px solid var(--green);box-shadow:0 0 0 6px rgba(61,220,151,.12)">
    <div style="flex:1"><p class="kick" style="color:var(--green);font-weight:700;margin:0 0 4px;font-size:13px">РЕШЕНИЕ ПРИНЯТО</p><h2>Проблема решена</h2><p class="sub">${esc(p.npc.name)}: «Спасибо, мэр! ${esc(s.t)}: город это почувствует».</p></div></div>
    <div class="eff" style="gap:8px;margin:8px 0">${Object.keys(s.eff || {}).map(k => `<span class="${S.st[k] >= before[k] ? 'up' : 'dn'}" style="font-size:15px;padding:5px 10px">${STATS[k]}: ${before[k]} → ${S.st[k]}</span>`).join('')}
    <span class="${S.rating >= r0 ? 'up' : 'dn'}" style="font-size:15px;padding:5px 10px">Рейтинг: ${r0} → ${S.rating}</span>${s.pay ? `<span class="up" style="font-size:15px;padding:5px 10px">Окупаемость: +${s.pay} сомов каждый сезон</span>` : ''}</div>
    ${Object.keys(s.eff || {}).some(k => (PERKS[S.hero] || {})[k]) ? `<p class="mute" style="font-size:14px">Сильная сторона кандидата: ${esc(HEROES.find(h => h.id === S.hero).perk.toLowerCase())}.</p>` : ''}
    ${ACT[p.id] ? `<div class="real"><b>В настоящем Бишкеке начните с малого:</b><ul>${ACT[p.id].map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
    ${s.chain ? '<p><i>У этого решения могут быть последствия через несколько ходов…</i></p>' : ''}
    <div class="foot"><span>В казне: <b>${som(S.budget)}</b></span><button class="btn pri" id="nx">Дальше</button></div>`);
  $('#nx').onclick = afterTurn;
}

// ================= ход: последствия, сезон, газета =================
function afterTurn() {
  const due = S.chains.filter(c => c.at <= S.turn); S.chains = S.chains.filter(c => c.at > S.turn);
  if (due.length) {
    due.forEach(c => { for (const [k, v] of Object.entries(c.eff || {})) S.st[k] = grow(S.st[k], v); S.rating = grow(S.rating, c.rating || 0); });
    save();
    sheet(`<h2>Цепные последствия</h2><p class="sub">Решения прошлых ходов дали о себе знать.</p>${due.map(c => `<div class="arg" style="margin-bottom:10px"><div><b>${esc(c.t)}</b><div class="eff" style="margin-top:6px">${effHtml(c.eff)}${c.rating ? `<span class="dn">Рейтинг ${c.rating}</span>` : ''}</div></div></div>`).join('')}<div class="foot"><span></span><button class="btn pri" id="nx">Понятно</button></div>`);
    $('#nx').onclick = afterChains; return;
  }
  afterChains();
}
function afterChains() {
  if (S.rating <= 15) return rally();
  if (S.inSeason >= DPS) return seasonEnd();
  S.press = S.press || {};
  if (!S.press[S.season] && S.inSeason === 1) { S.press[S.season] = 1; save(); return press(() => { closeSheet(); renderHud(); enterLoc(curLoc.id); }); }
  closeSheet(); renderHud(); enterLoc(curLoc.id);
}
const STATOF = { 'Воздух и климат': 'air', 'Транспорт и дороги': 'trans', 'Энергетика и связь': 'energy', 'Природа и животные': 'nature' };
let o_rival = [45, 45];
function seasonEnd() {
  const sid = SEASONS[S.season].id, missed = PROBS.filter(p => p.season === sid && !S.solved[p.id]);
  const r0 = S.rating;
  missed.forEach(p => { S.rating -= 3; const k = STATOF[p.cat] || 'social'; S.st[k] = clamp(S.st[k] - 4, 0, 100); });
  const avg = Object.values(S.st).reduce((a, b) => a + b, 0) / 5;
  S.rating = grow(S.rating, clamp(Math.round((avg - 45) / 4), -4, 3));
  const inc = Math.round((420 + S.income) * ((PERKS[S.hero] || {}).income || 1)); S.budget += inc;
  const dec = S.log.filter(x => x.season === S.season), q = dec.reduce((a, d) => a + d.pts, 0) / Math.max(1, dec.length);
  const mood = S.rating >= 55 && q >= 2 ? 'good' : S.rating < 35 || q < 1.6 ? 'bad' : 'mid';
  const final = S.season === 3, strong = dec.filter(d => d.pts >= 3).length, rv0 = S.rival ?? 45;
  S.rival = clamp(rv0 + 4 + missed.length * 2 - strong * 2 - (dec.length >= DPS ? 2 : 0) + (S.bribes ? 2 : 0), 20, 85);
  o_rival = [rv0, S.rival];
  S.ended = 1; save();
  paper({ title: final ? 'Итоги года' : `Итоги сезона: ${SEASONS[S.season].name.toLowerCase()}`, mood, dec, missed, r0, inc, avg, final });
}
function paper(o) {
  SND.paper(); setTimeout(() => SND.seal(2, 1.25), 500);
  const head = NEWS[o.mood][rnd(NEWS[o.mood].length)], voices = shuffle(VOICES[o.mood]).slice(0, 2);
  const opinion = { good: 'Большинство горожан считают, что жить стало лучше.', mid: 'Горожане разделились: кто-то видит перемены, кто-то пока нет.', bad: 'Большинство горожан считают, что жить стало хуже.' }[o.mood];
  const all = o.final ? S.log : o.dec;
  const pres = S.rating >= 60 && S.invested >= GOAL;
  const verdict = !o.final ? '' : pres ? `${heroName(S.hero)} идёт на президентские выборы!` : 'Кандидат не прошёл в президенты.';
  sheet(`<div class="paper" style="padding:clamp(14px,3vw,28px);margin:auto">
    <div class="mast">Городской вестник</div><div class="meta"><span>Бишкек</span><span>${esc(o.title)}</span><span>Год 1</span></div>
    <div class="byline"><img src="${reporterImg(o.mood === 'bad' ? 2 : 0)}" alt=""><span>Репортаж: <b>${esc(REPORTER.name)}</b>, ${esc(REPORTER.role)}</span></div>
    <h3>${esc(o.final ? (pres ? 'Мэр города идёт в президенты' : head) : head)}</h3>
    <div class="cols"><p><b>${esc(opinion)}</b> Средний индекс городской жизни: ${Math.round(o.avg)} из 100. Рейтинг мэра: ${S.rating} (был ${o.r0}).</p>
      <p><b>Соперник.</b> ${esc(RIVAL.name)} (${esc(RIVAL.party)}) ${o_rival[1] > o_rival[0] ? `набирает очки: ${o_rival[0]} → ${o_rival[1]}` : o_rival[1] < o_rival[0] ? `теряет сторонников: ${o_rival[0]} → ${o_rival[1]}` : `держится на уровне ${o_rival[1]}`}. Опрос: вы ${poll()}%, он ${100 - poll()}%.</p>
      <div class="chart"><b style="font-size:13px">Индексы города</b>${Object.entries(STATS).map(([k, t]) => `<div class="r"><span>${t}</span><i class="${S.st[k] < 35 ? 'lo' : ''}" style="width:${S.st[k]}%"></i><b>${S.st[k]}</b></div>`).join('')}</div>
      <p><b>Решения мэра:</b></p><ul>${all.map(d => `<li>${esc(d.p)}: ${esc(d.s)}${d.pts >= 3 ? ' (сильное решение)' : d.pts === 1 ? ' (слабое решение)' : ''}</li>`).join('') || '<li>Решений не было</li>'}</ul>
      ${o.missed.length ? `<p><b>Остались без внимания:</b> ${o.missed.map(p => esc(p.title.toLowerCase())).join(', ')}. Горожане это запомнили.</p>` : ''}
      ${S.bribes ? `<p><b>Слухи:</b> говорят, мэр брал «подарки» от бизнеса (${S.bribes} раз).</p>` : ''}
      <p><b>Голоса улиц.</b> ${voices.map(esc).join(' ')}</p>
      <p><b>Казна:</b> ${o.final ? `за год вложено ${S.invested} сомов.` : `в новом сезоне поступит ${o.inc} сомов (налоги и доход от инвестиций).`}</p>
      ${o.final ? `<p class="verdict">${esc(verdict)} ${pres ? '' : `Для выхода нужно: рейтинг 60 (у вас ${S.rating}) и вложения ${GOAL} сомов (у вас ${S.invested}).`}</p>` : ''}</div>
    <div class="foot">${o.final ? `<span>Впереди главное: теледебаты и выборы.</span><button class="btn pri" id="nx">Финал: теледебаты</button>` : `<span>Следующий сезон: <b>${SEASONS[S.season + 1].name}</b></span><button class="btn pri" id="nx">Продолжить</button>`}</div></div>`);
  $('#spanel').style.background = 'transparent'; $('#spanel').style.border = '0'; $('#spanel').style.boxShadow = 'none';
  const restore = () => { $('#spanel').style.background = ''; $('#spanel').style.border = ''; $('#spanel').style.boxShadow = ''; };
  if (o.final) {
    $('#nx').onclick = () => { restore(); debate(); };
  } else {
    $('#nx').onclick = () => { restore(); closeSheet(); nextSeason(); };
  }
}
function nextSeason() { S.season++; S.inSeason = 0; S.ended = 0; save(); startMap(); seasonCard(); }
// продолжение сохранённой игры: если сезон уже закончился (газета была показана), идём дальше, а не стоим на карте
function resumeEnded() {
  if (!S.ended) return false;
  if (S.season < 3) { nextSeason(); return true; }
  show('map'); buildMap(); renderHud();
  sheet(`<h2>Финал года</h2><p class="sub">Год закончился. Впереди теледебаты с ${esc(RIVAL.name)} и выборы по районам Бишкека.</p>
    <div class="foot"><span></span><button class="btn pri" id="nx">Начать теледебаты</button></div>`);
  $('#nx').onclick = debate; return true;
}
function rally() {
  closeSheet(); show('rally'); SND.bad(); if (S.hero === 'seal') setTimeout(() => SND.sealSad(), 600);
  const crowd = Array.from({ length: 26 }, (_, i) => { const x = 40 + i * 60 + (hash('c' + i) % 30), y = 640 + (i % 3) * 50;
    return `<image href="${npcImg('crowd' + i, ['', 'Студент', 'Водитель', 'Учительница', 'Торговка'][i % 5], 1)}" x="${x}" y="${y - 160}" width="90" height="180" preserveAspectRatio="xMidYMax meet"/>${i % 4 === 1 ? `<rect x="${x + 30}" y="${y - 260}" width="6" height="120" fill="#6b4a2a"/><rect x="${x - 30}" y="${y - 300}" width="130" height="60" fill="#f3efe6" stroke="#111" stroke-width="3"/><text x="${x + 35}" y="${y - 262}" text-anchor="middle" font-size="22" font-weight="800" font-family="Manrope">${['Отставку!', 'Где воздух?', 'Хватит!', 'Нам душно'][i % 4 === 1 ? (i / 4 | 0) % 4 : 0]}</text>` : ''}`; }).join('');
  PX = 'r'; const a = S.st.air / 100;
  $('#rsvg').innerHTML = `<defs>${skyDefs(a)}</defs>${skyBack(a, 'r')}${skyline('rl', 560, 0.8, 0.35)}<rect y="560" width="1600" height="340" fill="#0d121d"/>
    ${beam(300, 900, 1.2, '#ff5d5d')}${beam(1300, 900, 1.95, '#5aa9ff')}<rect x="500" y="200" width="600" height="360" fill="url(#rfac)"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${530 + i * 95}" y="230" width="40" height="300" fill="#2a3656"/>`).join('')}${crowd}<rect width="1600" height="900" fill="url(#rvig)"/>`;
  $('#rpanel').className = 'panel'; $('#rpanel').innerHTML = `<h2>Митинг на площади Ала-Тоо</h2><p>Рейтинг упал до ${S.rating}. Горожане вышли на улицы и требуют отставки мэра.</p><p><b>Городской вестник:</b> «Мэра отправили в отставку».</p><button class="btn pri" id="again">Попробовать снова</button>`;
  $('#again').onclick = () => { const h = S.hero; S = fresh(h); prevHud = null; save(); startMap(); };
}

// ================= пресс-конференция в прямом эфире =================
function press(cb) {
  S.pressUsed = S.pressUsed || [];
  let pool = PRESS.map((_, i) => i).filter(i => !S.pressUsed.includes(i)); if (!pool.length) { S.pressUsed = []; pool = PRESS.map((_, i) => i); }
  const qi = pool[rnd(pool.length)], P = PRESS[qi], T = 12; S.pressUsed.push(qi); save();
  const ans = shuffle(P.a.map((a, k) => ({ ...a, k }))); setTimeout(() => SND.seal(1, 1.3), 200);
  sheet(`<div class="press"><div class="flashes" id="fl"></div>
    <p class="onair"><span></span>ПРЯМОЙ ЭФИР · ПРЕСС-КОНФЕРЕНЦИЯ МЭРА</p><div class="host"><img src="${reporterImg(1)}" alt=""><span>Ведёт эфир <b>${esc(REPORTER.name)}</b>, ${esc(REPORTER.role)}: «Вопрос из зала!»</span></div>
    <div class="pq"><img src="${npcImg('press' + qi, 'Журналист', 2, true)}" alt=""><div><b>${esc(P.who)}</b><p>${esc(P.q)}</p></div></div>
    <div class="ptime"><i id="pt" style="animation-duration:${T}s"></i></div><p class="mute" style="font-size:13px;margin:0 0 10px">У вас ${T} секунд. Молчание — тоже ответ.</p>
    <div class="opts" id="pa">${ans.map((a, j) => `<button type="button" class="opt" data-j="${j}"><kbd>${j + 1}</kbd>${esc(a.t)}${a.cost > 0 ? ` <span class="mute">(${a.cost} сомов)</span>` : ''}</button>`).join('')}</div><div id="pr"></div></div>`);
  let done = false;
  const fl = setInterval(() => { const f = $('#fl'); if (!f) return clearInterval(fl); const d = document.createElement('i'); d.style.left = rnd(100) + '%'; d.style.top = rnd(60) + '%'; f.appendChild(d); SND.flash(); setTimeout(() => d.remove(), 500); }, 900);
  const finish = a => {
    if (done) return; done = true; clearInterval(fl); clearTimeout(to); removeEventListener('keydown', key);
    $('#pt').style.animationPlayState = 'paused';
    const r0 = S.rating; S.rating = grow(S.rating, a.r); if (a.cost) S.budget = Math.max(0, S.budget - a.cost); if (a.eff) applyEff(a.eff, 0);
    S.lastQuote = a.silent ? null : a.t; save(); a.r > 0 ? SND.ok() : SND.bad();
    document.querySelectorAll('#pa .opt').forEach((b, j) => { b.disabled = true; if (!a.silent && ans[j] === a) b.classList.add(a.r > 0 ? 'r' : 'w'); });
    $('#pr').innerHTML = `<div class="expl" style="border-color:${a.r > 0 ? 'rgba(61,220,151,.4)' : 'rgba(255,93,93,.4)'}"><b>Рейтинг: ${r0} → ${S.rating}</b>${a.cost < 0 ? ` · казна +${-a.cost} сомов` : a.cost > 0 ? ` · −${a.cost} сомов` : ''}${a.eff ? ' · ' + effHtml(a.eff).replace(/<[^>]+>/g, ' ') : ''}<br>${esc(a.note || (a.r > 0 ? 'Журналисты оценили честный и конкретный ответ.' : 'Ответ вызвал волну критики.'))}</div>
      <div class="foot"><span></span><button type="button" class="btn pri" id="pn">Закончить эфир</button></div>`;
    $('#pn').onclick = () => { if (S.rating <= 15) return rally(); cb(); }; $('#pn').focus({ preventScroll: true });
  };
  const to = setTimeout(() => finish({ r: -4, silent: 1, note: 'Мэр растерялся и промолчал. Видео уже в соцсетях.' }), T * 1000);
  $('#pa').onclick = e => { const b = e.target.closest('.opt'); if (b) { const a = ans[+b.dataset.j]; if (a.cost > 0 && S.budget < a.cost) return toast('Не хватает сомов на это обещание.'); finish(a); } };
  const key = e => { if (/^[1-3]$/.test(e.key)) { e.preventDefault(); $(`#pa [data-j="${+e.key - 1}"]`)?.click(); } };
  addEventListener('keydown', key);
}

// ================= постер итогов года для соцсетей =================
async function poster(verdict, pres) {
  const W2 = 1080, H2 = 1350, cv = document.createElement('canvas'); cv.width = W2; cv.height = H2; const c = cv.getContext('2d');
  try { await document.fonts.ready; } catch (e) {}
  const g = c.createLinearGradient(0, 0, 0, H2); g.addColorStop(0, '#070b16'); g.addColorStop(0.6, '#13213f'); g.addColorStop(1, '#2a1c14'); c.fillStyle = g; c.fillRect(0, 0, W2, H2);
  for (let i = 0; i < 120; i++) { c.globalAlpha = 0.3 + (hh('ps' + i) % 60) / 100; c.fillStyle = '#fff'; c.beginPath(); c.arc(hh('px' + i) % W2, hh('py' + i) % 600, (hh('pr' + i) % 3) * 0.6 + 0.6, 0, 7); c.fill(); }
  c.globalAlpha = 1; c.fillStyle = '#1d2842';
  c.beginPath(); c.moveTo(0, 900); [[120, 760], [260, 820], [420, 680], [560, 800], [720, 700], [880, 790], [1080, 720]].forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(W2, 1100); c.lineTo(0, 1100); c.fill();
  let x = -10; while (x < W2) { const w = 40 + hh('pw' + x) % 70, h = 80 + hh('ph' + x) % 220, y = 1180 - h; c.fillStyle = '#0d1424'; c.fillRect(x, y, w, h + 200);
    for (let yy = y + 10; yy < 1170; yy += 16) for (let xx = x + 7; xx < x + w - 8; xx += 12) if (hh(`pp${xx}:${yy}`) % 100 < 40) { c.fillStyle = hh(`pc${xx}:${yy}`) % 9 ? '#ffcf7a' : '#bfe0ff'; c.globalAlpha = 0.6; c.fillRect(xx, yy, 6, 8); c.globalAlpha = 1; }
    x += w + 3; }
  c.fillStyle = '#05070c'; c.fillRect(0, 1180, W2, 170);
  const F = (sz, w = 600, fam = 'Unbounded') => `${w} ${sz}px ${fam}, Manrope, sans-serif`;
  c.fillStyle = '#f6b445'; c.font = F(26, 700, 'Manrope'); c.fillText('СИМУЛЯТОР МЭРА · БИШКЕК', 70, 100);
  c.fillStyle = '#eaf0f8'; c.font = F(84); c.fillText('Итоги года', 66, 200);
  // герой
  try { const im = await loadImg(IMG(S.hero, 'c')); const hh2 = 430, ww = im.width * hh2 / im.height;
    const rg = c.createRadialGradient(830, 640, 10, 830, 640, 260); rg.addColorStop(0, 'rgba(246,180,69,.45)'); rg.addColorStop(1, 'rgba(246,180,69,0)'); c.fillStyle = rg; c.fillRect(560, 380, 540, 520);
    c.drawImage(im, 830 - ww / 2, 680 - hh2, ww, hh2); } catch (e) {}
  const h = HEROES.find(z => z.id === S.hero);
  c.fillStyle = '#eaf0f8'; c.font = F(40); c.fillText(h.name, 70, 290); c.fillStyle = '#93a1b8'; c.font = F(26, 600, 'Manrope'); c.fillText(h.arch + ' · кандидат в мэры', 70, 330);
  // кольцо рейтинга
  const col = S.rating >= 60 ? '#3ddc97' : S.rating <= 20 ? '#ff5d5d' : '#f6b445';
  c.lineWidth = 22; c.strokeStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.arc(190, 500, 110, 0, 7); c.stroke();
  c.strokeStyle = col; c.lineCap = 'round'; c.shadowColor = col; c.shadowBlur = 20; c.beginPath(); c.arc(190, 500, 110, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * S.rating / 100); c.stroke(); c.shadowBlur = 0;
  c.fillStyle = '#eaf0f8'; c.textAlign = 'center'; c.font = F(72); c.fillText(S.rating, 190, 522); c.font = F(22, 700, 'Manrope'); c.fillStyle = '#93a1b8'; c.fillText('РЕЙТИНГ', 190, 560); c.textAlign = 'left';
  c.fillStyle = '#93a1b8'; c.font = F(24, 600, 'Manrope'); c.fillText('Вложено в город', 350, 460); c.fillStyle = '#f6b445'; c.font = F(54); c.fillText(S.invested + ' сомов', 350, 520);
  c.fillStyle = '#93a1b8'; c.font = F(24, 600, 'Manrope'); c.fillText(`Решений: ${S.log.length} · взяток: ${S.bribes}`, 350, 565);
  // индексы
  let y = 690; Object.entries(STATS).forEach(([k, t]) => { c.fillStyle = '#c5cfdd'; c.font = F(24, 600, 'Manrope'); c.fillText(t, 70, y); c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(300, y - 18, 300, 14);
    c.fillStyle = STATCOL[k]; c.fillRect(300, y - 18, 3 * S.st[k], 14); c.fillStyle = '#eaf0f8'; c.font = F(24, 800, 'Manrope'); c.fillText(S.st[k], 620, y); y += 46; });
  // вердикт
  c.fillStyle = pres ? 'rgba(61,220,151,.16)' : 'rgba(255,93,93,.14)'; c.fillRect(60, 950, 960, 120); c.fillStyle = pres ? '#3ddc97' : '#ff8a8a'; c.fillRect(60, 950, 6, 120);
  c.fillStyle = '#eaf0f8'; c.font = F(36); const words = verdict.split(' '); let line = '', ly = 1000;
  words.forEach(w => { if (c.measureText(line + w).width > 900) { c.fillText(line, 90, ly); line = ''; ly += 46; } line += w + ' '; }); c.fillText(line, 90, ly);
  c.fillStyle = '#f6b445'; c.font = F(30, 800, 'Manrope'); c.fillText('А ты справишься лучше?', 70, 1270); c.fillStyle = '#93a1b8'; c.font = F(24, 600, 'Manrope'); c.fillText('Сыграй в «Симулятор мэра: Бишкек»', 70, 1310);
  const url = cv.toDataURL('image/png');
  let ov = $('#poster'); if (!ov) { ov = document.createElement('div'); ov.id = 'poster'; document.body.appendChild(ov); }
  ov.innerHTML = `<div class="pin2"><img src="${url}" alt="Постер с итогами года"><div class="row" style="gap:10px;justify-content:center;margin-top:12px"><a class="btn pri" href="${url}" download="mayor-bishkek-itogi.png">Скачать PNG</a><button class="btn" id="pclose">Закрыть</button></div><p class="mute" style="text-align:center;font-size:13px;margin:8px 0 0">Если скачивание не началось, нажмите на картинку правой кнопкой и выберите «Сохранить».</p></div>`;
  ov.classList.add('on'); SND.ok(); $('#pclose').onclick = () => ov.classList.remove('on');
}

// ================= город меняется на карте =================
function upgSvg(id) {
  const u = UPG[id], { x, y } = u, G = '#3ddc97';
  const lab = `<text x="${x}" y="${y + 40}" text-anchor="middle" class="ulab">✓ ${esc(u.t)}</text>`;
  const wins = (bx, by, w, h, sd) => winGrid(bx, by, w, h, sd, 0.6, 4, 5, 4, 5);
  const k = {
    gas: `<circle cx="${x}" cy="${y}" r="34" fill="#5aa9ff" opacity=".18"/><path d="M${x} ${y - 26}c10 12 16 20 16 30a16 16 0 0 1-32 0c0-10 6-18 16-30z" fill="#5aa9ff"/><path d="M${x} ${y - 6}c5 6 8 10 8 14a8 8 0 0 1-16 0c0-4 3-8 8-14z" fill="#cfe6ff"/>`,
    boiler: `<rect x="${x - 28}" y="${y - 22}" width="56" height="40" rx="4" fill="#1c2740" stroke="${G}" stroke-width="2"/><path d="M${x - 10} ${y - 2}l7 7 14-14" stroke="${G}" stroke-width="4" fill="none"/>`,
    solar: [0, 1, 2, 3, 4, 5].map(i => `<rect x="${x - 70 + (i % 3) * 48}" y="${y - 24 + Math.floor(i / 3) * 30}" width="42" height="24" fill="#1f4b8a" stroke="#7cc4ff" stroke-width="1.5"/><path d="M${x - 70 + (i % 3) * 48 + 14} ${y - 24 + Math.floor(i / 3) * 30}v24M${x - 70 + (i % 3) * 48 + 28} ${y - 24 + Math.floor(i / 3) * 30}v24" stroke="#7cc4ff" stroke-width=".8"/>`).join(''),
    recycle: `<rect x="${x - 40}" y="${y - 20}" width="80" height="44" fill="#14281f" stroke="${G}" stroke-width="2"/><circle cx="${x}" cy="${y + 2}" r="14" fill="none" stroke="${G}" stroke-width="4" stroke-dasharray="20 9"/>`,
    bike: `<path d="M330 716H2230" stroke="${G}" stroke-width="5" stroke-dasharray="16 10" opacity=".85" class="flow"/>`,
    bus: `<path d="M330 790H2230" stroke="#a98bff" stroke-width="6" stroke-dasharray="4 14" stroke-linecap="round" class="flow" style="filter:drop-shadow(0 0 6px #a98bff)"/>`,
    road: `<path d="M1050 1150V1400" stroke="#2b3550" stroke-width="22"/><path d="M1050 1150V1400" stroke="#f6d045" stroke-width="3" stroke-dasharray="14 12"/>`,
    trees: Array.from({ length: 18 }, (_, i) => `<circle cx="${1212 + (i % 2) * 36}" cy="${470 + i * 38}" r="11" fill="#1f7a4a" stroke="${G}" stroke-width="1.5"/>`).join(''),
    water: `<ellipse cx="${x}" cy="${y}" rx="130" ry="52" fill="none" stroke="#5aa9ff" stroke-width="4" class="pulse" style="animation-duration:3s"/><ellipse cx="${x}" cy="${y}" rx="110" ry="38" fill="#2f8fd8" opacity=".35"/>`,
    ranger: `<path d="M${x - 26} ${y + 14}L${x} ${y - 24}L${x + 26} ${y + 14}Z" fill="#245236" stroke="${G}" stroke-width="2"/><path d="M${x + 30} ${y + 14}V${y - 36}" stroke="#93a1b8" stroke-width="3"/><path d="M${x + 30} ${y - 36}h22l-6 8 6 8h-22z" fill="${G}"/>`,
    school: `<rect x="${x - 40}" y="${y - 26}" width="80" height="48" fill="#1c2740" stroke="#f6d045" stroke-width="2"/>${wins(x - 40, y - 26, 80, 48, 'sch')}<path d="M${x - 46} ${y - 26}L${x} ${y - 46}L${x + 46} ${y - 26}Z" fill="#f6d045"/>`,
    clinic: `<rect x="${x - 38}" y="${y - 30}" width="76" height="52" fill="#1c2740" stroke="#ff5d5d" stroke-width="2"/>${wins(x - 38, y - 30, 76, 52, 'cl')}<path d="M${x - 6} ${y - 46}h12v8h8v12h-8v8h-12v-8h-8v-12h8z" fill="#ff5d5d"/>`,
    fair: [0, 1, 2, 3].map(i => `<path d="M${x - 64 + i * 32} ${y}l4 -14h24l4 14z" fill="${['#ff9a3d', '#5aa9ff', '#3ddc97', '#f6d045'][i]}"/><rect x="${x - 62 + i * 32}" y="${y}" width="28" height="16" fill="#1c2740"/>`).join(''),
    tower: [0, 1, 2].map(i => `<rect x="${x - 50 + i * 36}" y="${y - 40 - i % 2 * 20}" width="30" height="${64 + i % 2 * 20}" fill="#1c2740" stroke="#7cc4ff" stroke-width="1.5"/>${wins(x - 50 + i * 36, y - 40 - i % 2 * 20, 30, 64 + i % 2 * 20, 't' + i)}`).join(''),
    antenna: `<path d="M${x} ${y + 20}V${y - 40}M${x - 16} ${y + 20}L${x} ${y - 10}L${x + 16} ${y + 20}" stroke="#93a1b8" stroke-width="3" fill="none"/><circle cx="${x}" cy="${y - 42}" r="5" fill="#5aa9ff"/><circle cx="${x}" cy="${y - 42}" r="18" fill="none" stroke="#5aa9ff" stroke-width="2" class="pulse"/>`,
    mural: [0, 1, 2, 3, 4].map(i => `<rect x="${x - 50 + i * 20}" y="${y - 20}" width="20" height="36" fill="${['#ff5d5d', '#f6b445', '#3ddc97', '#5aa9ff', '#a98bff'][i]}"/>`).join('') + `<circle cx="${x}" cy="${y - 2}" r="10" fill="#fff" opacity=".85"/>`,
    open: `<rect x="${x - 22}" y="${y - 28}" width="44" height="54" rx="4" fill="#1c2740" stroke="#5aa9ff" stroke-width="2"/><path d="M${x - 12} ${y - 14}h24M${x - 12} ${y - 4}h24M${x - 12} ${y + 6}h14" stroke="#5aa9ff" stroke-width="3"/><circle cx="${x + 16}" cy="${y + 20}" r="10" fill="${G}"/><path d="M${x + 11} ${y + 20}l4 4 6-7" stroke="#062016" stroke-width="2.4" fill="none"/>`,
    lights: [0, 1, 2].map(i => `<g transform="translate(${x - 44 + i * 44} ${y})"><rect x="-8" y="-26" width="16" height="40" rx="5" fill="#0b0f18" stroke="#93a1b8"/><circle cy="-16" r="4" fill="#ff5d5d" opacity=".35"/><circle cy="-6" r="4" fill="#f6d045" opacity=".35"/><circle cy="4" r="4" fill="${G}" style="filter:drop-shadow(0 0 5px ${G})"/></g>`).join(''),
    bins: ['#3ddc97', '#5aa9ff', '#f6d045', '#93a1b8'].map((c, i) => `<rect x="${x - 40 + i * 21}" y="${y - 18}" width="16" height="30" rx="2" fill="${c}"/><rect x="${x - 42 + i * 21}" y="${y - 22}" width="20" height="5" rx="2" fill="${c}" opacity=".7"/>`).join(''),
    stage: `<path d="M${x - 54} ${y - 8}L${x} ${y - 40}L${x + 54} ${y - 8}Z" fill="#a98bff"/><rect x="${x - 50}" y="${y - 8}" width="100" height="30" fill="#1c2740" stroke="#a98bff" stroke-width="2"/>${[0, 1, 2, 3, 4].map(i => `<rect x="${x - 44 + i * 20}" y="${y - 8}" width="6" height="30" fill="#a98bff" opacity=".6"/>`).join('')}`,
    paw: `<circle cx="${x}" cy="${y}" r="30" fill="#1c2740" stroke="#ff9a3d" stroke-width="2"/><ellipse cx="${x}" cy="${y + 6}" rx="11" ry="9" fill="#ff9a3d"/>${[[-12, -8], [-4, -15], [4, -15], [12, -8]].map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="4.5" fill="#ff9a3d"/>`).join('')}`,
    beach: `<ellipse cx="${x}" cy="${y}" rx="70" ry="22" fill="#e8c98a" opacity=".5"/><path d="M${x - 20} ${y + 6}V${y - 34}" stroke="#e8edf5" stroke-width="3"/><path d="M${x - 50} ${y - 30}Q${x - 20} ${y - 56} ${x + 10} ${y - 30}Z" fill="#ff5d5d"/><circle cx="${x + 34}" cy="${y - 4}" r="12" fill="none" stroke="#ff9a3d" stroke-width="5"/><path d="M${x + 50} ${y + 10}V${y - 40}h14v14h-14" fill="#3ddc97" stroke="#e8edf5" stroke-width="2"/>`,
  }[u.k];
  return `<g class="upg">${k}${['bike', 'bus', 'road', 'trees'].includes(u.k) ? `<text x="${x}" y="${y - 14}" text-anchor="middle" class="ulab">✓ ${esc(u.t)}</text>` : lab}</g>`;
}
function renderUpg() { const g = $('#upg'); if (g) g.innerHTML = Object.keys(S.solved).filter(id => UPG[id]).map(upgSvg).join(''); }

// ================= титр сезона =================
function seasonCard(after) {
  let el = $('#scard'); if (!el) { el = document.createElement('div'); el.id = 'scard'; document.body.appendChild(el); }
  const sn = SEASONS[S.season];
  el.innerHTML = `<p class="kick">Сезон ${S.season + 1} из 4</p><h2>${esc(sn.name)}</h2><p>${S.season === 3 ? 'Последний сезон перед выборами. Каждое решение на счету.' : `${DPS} решения до конца сезона. ${esc(RIVAL.name)} следит за каждым вашим шагом.`}</p>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); SND.whoosh();
  setTimeout(() => { el.classList.remove('on'); after && after(); }, 2600);
}
function meetRival() {
  if (S.metRival || !$('#map').classList.contains('on') || $('#sheet').classList.contains('on')) return; S.metRival = 1; save();
  sheet(`<div class="duel"><div class="side"><img src="${IMG(S.hero, 'c')}" alt=""><b>${esc(heroName(S.hero))}</b><small>это вы</small></div><div class="vsx">VS</div>
    <div class="side"><img src="${npcImg(RIVAL.key, RIVAL.role, 0)}" alt=""><b>${esc(RIVAL.name)}</b><small>${esc(RIVAL.party)}</small></div></div>
    <h2 style="text-align:center">У вас есть соперник</h2><p class="sub" style="text-align:center;max-width:60ch;margin:0 auto 10px">${esc(RIVAL.bio)} Его рейтинг растёт, когда проблемы города остаются без внимания. В конце года вас ждут <b>теледебаты</b> и <b>выборы по районам Бишкека</b>. Следите за опросом в правом нижнем углу.</p>
    <div class="foot" style="justify-content:center"><button class="btn pri" id="nx">Принять вызов</button></div>`);
  $('#nx').onclick = () => { closeSheet(); toast(`Сезон: <b>${SEASONS[S.season].name}</b>. Выберите точку на карте, чтобы узнать о проблемах.`, 4200); };
}

// ================= теледебаты =================
function debate() {
  const weak = Object.keys(STATS).sort((a, b) => S.st[a] - S.st[b]).slice(0, 3);
  const rounds = weak.map(k => ({ k, q: DEB[k].replace('{v}', S.st[k]) }));
  if (S.bribes) rounds.push({ k: 'bribe', q: `А как же конверты от бизнеса? Журналисты насчитали ${S.bribes}. Объяснитесь!` });
  let r = 0, meter = 50;
  const rivalImg = npcImg(RIVAL.key, RIVAL.role, 0, true), myImg = IMG(S.hero, 'c');
  const round = () => {
    const R = rounds[r], fact = R.k !== 'bribe' && S.log.filter(d => (d.k || []).includes(R.k)).sort((a, b) => b.pts - a.pts)[0];
    const opts = shuffle(R.k === 'bribe' ? [
      { t: 'Признаю ошибку. Деньги возвращены в казну, проверка открыта.', v: 4 },
      { t: 'Это ложь и провокация!', v: -6 },
      { t: 'Все так делают.', v: -9 }] : [
      fact ? { t: `Факт: «${fact.s}». Это уже работает, и цифры растут.`, v: fact.pts >= 3 ? 10 : 7 } : { t: 'Признаю: здесь мы отстаём. Вот мой план на следующий год, по пунктам.', v: 4 },
      { t: 'А что сделали вы за десять лет в горсовете? Ничего.', v: [-3, 2, 5][rnd(3)] },
      { t: 'Обещаю всё исправить за месяц!', v: -4 }]);
    sheet(`<div class="studio"><p class="onair"><span></span>ТЕЛЕДЕБАТЫ · РАУНД ${r + 1} ИЗ ${rounds.length}</p>
      <div class="duel sm"><div class="side"><img src="${myImg}" alt=""><b>${esc(heroName(S.hero))}</b></div>
        <div class="meter"><div class="mbar"><i style="width:${meter}%"></i></div><div class="row"><span>Зал за вас: <b>${meter}%</b></span><span>${100 - meter}%</span></div></div>
        <div class="side"><img src="${npcImg(RIVAL.key, RIVAL.role, 0)}" alt=""><b>${esc(RIVAL.name)}</b></div></div>
      <div class="pq"><img src="${rivalImg}" alt=""><div><b>${esc(RIVAL.name)} атакует</b><p>«${esc(R.q)}»</p></div></div>
      <div class="ptime"><i id="pt" style="animation-duration:15s"></i></div>
      <div class="opts" id="da">${opts.map((o, j) => `<button type="button" class="opt" data-j="${j}"><kbd>${j + 1}</kbd>${esc(o.t)}</button>`).join('')}</div><div id="dr"></div></div>`);
    let done = false;
    const fin = o => { if (done) return; done = true; clearTimeout(to); removeEventListener('keydown', key); $('#pt').style.animationPlayState = 'paused';
      meter = clamp(meter + o.v, 10, 90); o.v > 0 ? SND.ok() : SND.bad();
      document.querySelectorAll('#da .opt').forEach((b, j) => { b.disabled = true; if (opts[j] === o) b.classList.add(o.v > 0 ? 'r' : 'w'); });
      $('#dr').innerHTML = `<div class="expl">${o.v > 0 ? `Зал аплодирует: +${o.v}%.` : o.v === 0 ? 'Зал молчит.' : `Зал недоволен: ${o.v}%.`} ${o.silent ? 'Вы не успели ответить.' : o.v >= 7 ? 'Конкретный факт сильнее любых обещаний.' : ''}</div>
        <div class="foot"><span></span><button type="button" class="btn pri" id="dn">${r + 1 < rounds.length ? 'Следующий раунд' : 'К выборам'}</button></div>`;
      $('#dn').focus({ preventScroll: true });
      $('#dn').onclick = () => { r++; if (r < rounds.length) round(); else { S.deb = meter - 50; save(); election(); } }; };
    const to = setTimeout(() => fin({ v: -6, silent: 1 }), 15000);
    $('#da').onclick = e => { const b = e.target.closest('.opt'); if (b) fin(opts[+b.dataset.j]); };
    const key = e => { if (/^[1-3]$/.test(e.key)) { e.preventDefault(); $(`#da [data-j="${+e.key - 1}"]`)?.click(); } };
    addEventListener('keydown', key);
  };
  round();
}

// ================= ночь выборов =================
function election() {
  const res = DISTRICTS.map(d => { const ws = Object.entries(d.w).reduce((a, [k, w]) => a + S.st[k] * w, 0) / Object.values(d.w).reduce((a, b) => a + b, 0);
    return { ...d, share: clamp(Math.round(50 + (S.rating - (S.rival ?? 45)) * 0.45 + (ws - 45) * 0.35 + (S.deb || 0) * 0.4 + (hh(d.name + S.turn + S.rating) % 7 - 3)), 18, 82) }; });
  const total = Math.round(res.reduce((a, d) => a + d.share, 0) / res.length), win = total > 50;
  sheet(`<div class="elect"><p class="onair"><span></span>НОЧЬ ВЫБОРОВ · ЦИК БИШКЕКА</p><h2>Подсчёт голосов</h2>
    <p class="sub">Обработано бюллетеней: <b id="ep">0</b>%</p>
    <div class="legend"><span><i style="background:var(--amber)"></i>${esc(heroName(S.hero))}</span><span><i style="background:#a98bff"></i>${esc(RIVAL.name)}</span></div>
    ${res.map((d, i) => `<div class="dist"><span class="dn2">${esc(d.name)} район</span><div class="eb"><i id="eb${i}" style="width:50%"></i></div><b id="es${i}">—</b></div>`).join('')}
    <div class="dist tot"><span class="dn2">Весь город</span><div class="eb"><i id="ebt" style="width:50%"></i></div><b id="est">—</b></div><div id="eres"></div></div>`);
  const t0 = performance.now(), D = 7000; let last = -1;
  const step = t => {
    const p = Math.min(1, (t - t0) / D), noise = (1 - p) * 14;
    res.forEach((d, i) => { const v = clamp(Math.round(d.share + Math.sin(t / 300 + i * 2) * noise), 5, 95); $('#eb' + i).style.width = v + '%'; $('#es' + i).textContent = v + '%'; });
    const tv = clamp(Math.round(total + Math.sin(t / 250) * noise), 5, 95); $('#ebt').style.width = tv + '%'; $('#est').textContent = tv + '%';
    const pc = Math.round(p * 100); $('#ep').textContent = pc; if (Math.floor(pc / 5) !== last) { last = Math.floor(pc / 5); SND.tick(); }
    if (p < 1 && $('#ep')) requestAnimationFrame(step); else if ($('#ep')) result(win, total);
  };
  requestAnimationFrame(step);
}
function result(win, total) {
  const pres = win && S.rating >= 60 && S.invested >= GOAL, nm = heroName(S.hero);
  const verdict = win ? (pres ? `${nm} переизбран мэром и идёт на президентские выборы!` : `${nm} переизбран мэром Бишкека: ${total}% голосов.`) : `Победил ${RIVAL.name}: у вас ${total}% голосов.`;
  win ? SND.ok() : SND.bad(); if (S.hero === 'seal') setTimeout(() => win ? SND.sealHappy() : SND.sealSad(), 700);
  S.over = 1; save();
  if (!S.counted) { S.counted = 1; save(); stPut(d => { d.finished = (d.finished || 0) + 1; d.wins = (d.wins || 0) + (win ? 1 : 0); }); }
  $('#eres').innerHTML = `<div class="verdict2 ${win ? 'w' : 'l'}"><b>${esc(verdict)}</b><span>${win ? (pres ? 'Рейтинг 60+ и вложения в город открыли дорогу в президенты.' : `Для президентских выборов нужно ещё: рейтинг 60 (у вас ${S.rating}) и вложения ${GOAL} сомов (у вас ${S.invested}).`) : 'Горожане поверили обещаниям соперника. Попробуйте решать больше проблем и готовиться к дебатам фактами.'}</span></div>
    <div class="foot"><span style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" id="cp">Скопировать итоги</button><button class="btn" id="post">Постер для соцсетей</button><button class="btn" id="plan">Мой план для Бишкека</button><button class="btn" id="opn">Что выбирают другие</button></span><button class="btn pri" id="again">Сыграть ещё раз</button></div>`;
  $('#cp').onclick = async () => { const t = `Я сыграл(а) в «Симулятор мэра: Бишкек» за ${nm}. ${verdict} Рейтинг ${S.rating}, вложено ${S.invested} сомов.\nМои решения:\n${S.log.map(d => `• ${d.p}: ${d.s}`).join('\n')}`;
    try { await navigator.clipboard.writeText(t); $('#cp').textContent = 'Скопировано'; } catch (e) { $('#cp').textContent = 'Не удалось скопировать'; } };
  $('#post').onclick = () => poster(verdict, win);
  $('#plan').onclick = () => myPlan();
  $('#opn').onclick = () => opinion();
  $('#again').onclick = () => { closeSheet(); prevHud = null; const h = S.hero; S = fresh(h); save(); startMap(); seasonCard(); };
}

// ================= польза: мнение горожан, личный план, обращение =================
const SKEY = 'mayor-stats-v1';
const stGet = () => { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch (e) { return {}; } };
const consent = () => Analytics.consent();
const nick = () => { try { return localStorage.getItem('mayor-nick') || ''; } catch (e) { return ''; } };
const stPut = f => { if (!consent()) return; const d = stGet(); d.choices = d.choices || {}; d.ideas = d.ideas || []; d.att = d.att || {}; d.locs = d.locs || {}; d.probs = d.probs || {}; f(d); try { localStorage.setItem(SKEY, JSON.stringify(d)); } catch (e) {} };
function download(name, text, type = 'text/csv') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: type + ';charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
const bars = (obj, n = 8, col = 'var(--amber)') => { const e = Object.entries(obj || {}).sort((a, b) => b[1] - a[1]).slice(0, n), mx = e[0]?.[1] || 1;
  return e.map(([k, v]) => `<div class="opr"><span>${esc(k)}</span><div class="eb"><i style="width:${Math.round(v / mx * 100)}%;background:${col}"></i></div><b>${v}</b></div>`).join(''); };
function attHtml(d) {
  const att = d.att || {}, any = Object.keys(att).length;
  const probs = {}; Object.entries(d.probs || {}).forEach(([id, v]) => { const p = PROBS.find(x => x.id === id); if (p) probs[p.title] = v; });
  return `<h3 style="margin:6px 0 8px;font-size:18px">На что горожане чаще всего обращают внимание</h3>
    ${any ? `<div class="att"><div><b class="mute" style="font-size:13px">ТЕМЫ</b>${bars(att, 9)}</div><div><b class="mute" style="font-size:13px">ПРОБЛЕМЫ</b>${bars(probs, 6, 'var(--red)')}</div><div><b class="mute" style="font-size:13px">МЕСТА</b>${bars(d.locs, 6, 'var(--blue)')}</div></div>`
      : '<p class="mute">Пока нет данных: статистика появится, когда игроки начнут разговаривать с жителями.</p>'}`;
}
function opinion() {
  const d = stGet(), ch = d.choices || {}, total = Object.values(ch).reduce((a, o) => a + Object.values(o).reduce((x, y) => x + y, 0), 0);
  const rows = PROBS.filter(p => ch[p.id]).map(p => { const o = ch[p.id], n = Object.values(o).reduce((a, b) => a + b, 0);
    return `<div class="op"><b>${esc(p.title)}</b> <span class="mute">· ${n} ${n % 10 === 1 && n % 100 !== 11 ? 'голос' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'голоса' : 'голосов'}</span>${Object.entries(o).sort((a, b) => b[1] - a[1]).map(([t, c]) => `<div class="opr"><span>${esc(t)}</span><div class="eb"><i style="width:${Math.round(c / n * 100)}%"></i></div><b>${Math.round(c / n * 100)}%</b></div>`).join('')}</div>`; }).join('');
  sheet(`<p class="onair" style="color:var(--green)"><span style="background:var(--green);box-shadow:0 0 12px var(--green)"></span>ГРАЖДАНСКИЙ ОПРОС</p><h2>Что выбирают горожане</h2>
    <p class="sub">Каждое решение в игре — это голос игрока за способ решить реальную проблему Бишкека. Данные собираются анонимно на этом устройстве: на стенде хакатона так видно мнение всех, кто сыграл.</p>
    <div class="kpis"><div><b>${d.started || 0}</b><span>игр начато</span></div><div><b>${d.finished || 0}</b><span>дошли до выборов</span></div><div><b>${total}</b><span>решений принято</span></div><div><b>${(d.ideas || []).length}</b><span>своих идей</span></div></div>
    ${attHtml(d)}
    <h3 style="margin:18px 0 8px;font-size:18px">Какие решения выбирают</h3>
    ${rows || '<p class="mute">Пока нет данных. Сыграйте, и здесь появятся результаты.</p>'}
    ${(d.ideas || []).length ? `<h3 style="margin:18px 0 8px;font-size:18px">Идеи игроков</h3><ul class="ideas">${d.ideas.slice(-20).reverse().map(i => `<li><b>${esc(i.t)}</b> <span class="mute">— ${esc(i.p)}</span></li>`).join('')}</ul>` : ''}
    <div class="foot"><span style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" id="csv" ${total ? '' : 'disabled'}>Скачать таблицу (CSV)</button><button class="btn" id="clr" ${total ? '' : 'disabled'}>Очистить</button></span><button class="btn pri" id="cl">Закрыть</button></div>`);
  $('#cl').onclick = closeSheet;
  $('#csv').onclick = () => { const L = [['Проблема', 'Решение', 'Голосов']]; PROBS.forEach(p => Object.entries(ch[p.id] || {}).forEach(([t, c]) => L.push([p.title, t, c]))); (d.ideas || []).forEach(i => L.push([i.p, 'Своя идея: ' + i.t, 1]));
    Object.entries(d.att || {}).forEach(([k, v]) => L.push(['Внимание к теме', k, v])); Object.entries(d.locs || {}).forEach(([k, v]) => L.push(['Посещения места', k, v]));
    download('mnenie-gorozhan-bishkek.csv', L.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n')); };
  $('#clr').onclick = () => { if (confirm('Удалить все собранные ответы на этом устройстве?')) { try { localStorage.removeItem(SKEY); } catch (e) {} opinion(); } };
}
function myPlan(back) {
  const cnt = {}; S.log.forEach(d => (d.k || []).forEach(k => cnt[k] = (cnt[k] || 0) + 1));
  const pri = Object.keys(STATS).sort((a, b) => (cnt[b] || 0) - (cnt[a] || 0)).slice(0, 3);
  const weak = Object.keys(STATS).sort((a, b) => S.st[a] - S.st[b])[0];
  let ch; try { ch = JSON.parse(localStorage.getItem('mayor-chal')); } catch (e) {} if (!ch || ch.k !== weak) ch = { k: weak, done: [] };
  const best = S.log.slice().sort((a, b) => b.pts - a.pts).filter((d, i, a) => a.findIndex(x => x.p === d.p) === i).slice(0, 3);
  const letter = `Уважаемый мэр города Бишкек!\n\nЯ, [ваше имя], живу в [название] районе. Для меня самые важные темы для города: ${pri.map(k => STATS[k].toLowerCase()).join(', ')}.\n\nПредлагаю:\n${best.map((d, i) => `${i + 1}. ${d.s} — чтобы решить проблему «${d.p.toLowerCase()}».`).join('\n') || '1. [ваше предложение]'}\n\nПрошу рассмотреть эти предложения и сообщить, какие из них возможно реализовать.\n\nС уважением,\n[ваше имя], [контакт для ответа]`;
  sheet(`<p class="onair" style="color:var(--amber)"><span style="background:var(--amber);box-shadow:0 0 12px var(--amber)"></span>ИЗ ИГРЫ — В ЖИЗНЬ</p><h2>Мой план для Бишкека</h2>
    <p class="sub">Игра закончилась, а город настоящий. Вот что можно сделать уже на этой неделе.</p>
    <div class="plan">
      <div><h3>Ваши приоритеты</h3><ol>${pri.map(k => `<li>${STATS[k]} <span class="mute">· решений: ${cnt[k] || 0}</span></li>`).join('')}</ol>
        <h3>Челлендж на 7 дней: ${STATS[weak].toLowerCase()}</h3><p class="mute" style="margin:0 0 8px;font-size:14px">Это самый слабый показатель вашего города. Отмечайте шаги, игра их запомнит.</p>
        <div class="chal">${CHAL[weak].map((t, i) => `<label><input type="checkbox" data-c="${i}" ${ch.done.includes(i) ? 'checked' : ''}><span>День ${i + 1}. ${esc(t)}</span></label>`).join('')}</div><p id="chp" class="mute" style="font-size:14px"></p></div>
      <div><h3>Обращение в мэрию</h3><p class="mute" style="margin:0 0 8px;font-size:14px">Черновик собран из ваших лучших решений. Допишите имя и район, затем отправьте через официальный сайт мэрии или портал электронных обращений.</p>
        <textarea id="let" rows="13">${esc(letter)}</textarea><button class="btn" id="lc" style="margin-top:8px">Скопировать текст</button></div>
    </div>
    <div class="foot"><span></span><button class="btn pri" id="pb">${back ? 'Назад' : 'Закрыть'}</button></div>`);
  const upd = () => { $('#chp').textContent = `Выполнено: ${ch.done.length} из 7${ch.done.length === 7 ? '. Вы настоящий мэр своего двора!' : ''}`; };
  document.querySelectorAll('.chal input').forEach(c => c.onchange = () => { const i = +c.dataset.c; ch.done = c.checked ? [...new Set([...ch.done, i])] : ch.done.filter(x => x !== i); if (c.checked) SND.good(); try { localStorage.setItem('mayor-chal', JSON.stringify(ch)); } catch (e) {} upd(); });
  upd();
  $('#lc').onclick = async () => { try { await navigator.clipboard.writeText($('#let').value); $('#lc').textContent = 'Скопировано'; } catch (e) { $('#let').select(); $('#lc').textContent = 'Нажмите Ctrl+C'; } };
  $('#pb').onclick = back || closeSheet;
}

// ================= взятки =================
function bribe(b) {
  say({ who: b.who, role: 'Предлагает «договориться»', key: 'br-' + b.who, emo: 2, text: b.t, btns: [
    { t: `Взять ${b.sum} сомов`, fn: () => { SND.coin(); S.budget += b.sum; S.rating = clamp(S.rating - 5, 0, 100); S.bribes++;
        if (Math.random() < 0.6) S.chains.push({ at: S.turn + 2, t: `Журналисты раскрыли взятку: «${b.who}» платил мэру. Скандал!`, rating: -12, eff: { social: -4 } });
        save(); renderHud(); closeDlg(); toast(`Вы взяли ${b.sum} сомов. Рейтинг −5. Надеетесь, что никто не узнает…`); } },
    { t: 'Отказаться', cls: 'pri', fn: () => { const r0 = S.rating; S.rating = grow(S.rating, 3); save(); closeDlg(); toast(`Вы отказались от взятки. Горожане это услышали: рейтинг +${S.rating - r0}.`); } }] });
}

// ================= мини-игры =================
// GAME.id меняется при каждом запуске/выходе: таймеры старых игр сами останавливаются. GAME.paused — пауза.
const GAME = { id: 0, paused: false };
const INSTR = {
  pipes: 'Нажимайте на трубы, чтобы поворачивать их. Соедините станцию с домами, пока не вышло время.',
  sort: 'Читайте, что за предмет, и отправляйте его в правильный бак. После ответа появится подсказка.',
  quiz: 'Выберите правильный ответ. После каждого вопроса вы узнаете, почему это так. Можно отвечать клавишами 1–3.',
  catch: 'Нажимайте на нужные цели, пока они не исчезли. Ошибки уменьшают результат.',
  lights: 'Вы управляете светофором на перекрёстке. Нажимайте «Переключить» (или пробел), чтобы пропускать ту улицу, где очередь длиннее. Если очередь дойдёт до края, образуется пробка.',
  kickback: 'Перед вами смета подрядчика. Сравните цену в смете со средней ценой на рынке и отметьте завышенные строки. Затем нажмите «Проверить».',
  triage: 'В приёмный покой пришли пациенты. Решите для каждого: нужна помощь срочно, сегодня или можно записаться на приём.',
  cover: 'Нажимайте на клетки карты, чтобы поставить объект. Каждый объект покрывает клетки вокруг себя. Покройте как можно больше нужных клеток.',
  adopt: 'Прочитайте, какая семья пришла в приют, и выберите питомца, который подойдёт им лучше всего.',
  rhythm: 'Ноты падают по трём дорожкам. Нажимайте на дорожку (или клавиши A, S, D), когда нота касается золотой линии.',
  stamps: 'Проверьте документы по правилам слева. Если всё верно, одобрите. Если есть ошибка, откажите.',
};
const COVER = {
  school: { title: 'Школа в 15 минутах', what: 'школу', icon: '🏫', target: 'дома', hint: 'До каждого дома должно быть не больше 15 минут пешком (2 клетки).' },
  tower:  { title: 'Вышки связи', what: 'вышку', icon: '📡', target: 'дома', hint: 'Каждая вышка покрывает 2 клетки вокруг себя.' },
  sensor: { title: 'Сейсмограф', what: 'датчик', icon: '📍', target: 'участки разлома', hint: 'Датчики должны покрыть всю линию разлома под городом.' },
};
const gTitle = (type, arg) => ({ sort: 'Сортировка мусора', pipes: 'Соедини трубы', quiz: 'Проверка знаний', catch: CATCH[arg]?.title, lights: 'Светофоры', kickback: 'Найди откат',
  triage: 'Сортировка пациентов', cover: COVER[arg]?.title, adopt: 'Найди дом', rhythm: 'Ритм', stamps: 'Проверка документов' })[type];
const fishFor = pct => pct >= 100 ? 20 : pct >= 90 ? 15 : pct >= 75 ? 10 : pct >= 50 ? 5 : 0;
function runGame(spec, onWin, onQuit) {
  const [type, arg] = spec.split(':'), title = gTitle(type, arg);
  S.plays = S.plays || {}; const lvl = Math.min(2, S.plays[spec] || 0);
  const intro = () => {
    GAME.id++; GAME.paused = false;
    sheet(`<p class="onair" style="color:var(--amber)"><span style="background:var(--amber);box-shadow:0 0 12px var(--amber)"></span>МИНИ-ИГРА${lvl ? ` · УРОВЕНЬ ${lvl + 1}` : ''}</p><h2>${esc(title)}</h2>
      <p class="sub" style="font-size:17px">${esc(INSTR[type])}${type === 'cover' ? ' ' + esc(COVER[arg].hint) : ''}</p>
      <div class="rew"><span>50% — <b>5</b> ${FISH}</span><span>75% — <b>10</b> ${FISH}</span><span>90% — <b>15</b> ${FISH}</span><span>100% — <b>20</b> ${FISH}</span></div>
      <p class="mute" style="font-size:14px">Чтобы решение заработало, наберите хотя бы 50%. Во время игры можно поставить паузу.</p>
      <div class="foot"><button class="btn" id="gq">Выйти</button><button class="btn pri" id="gs">Начать игру</button></div>`);
    $('#gs').onclick = play; $('#gq').onclick = quit; $('#gs').focus({ preventScroll: true });
  };
  const quit = () => { GAME.id++; GAME.paused = false; closeSheet(); onQuit && onQuit(); };
  const play = () => {
    GAME.id++; GAME.paused = false; const my = GAME.id;
    if (curTry) { curTry.n++; Analytics.track('minigame_started', { problem_id: curTry.pid, solution_id: curTry.sid, attempt_no: curTry.n }); }
    const done = pct => {
      if (GAME.id !== my) return; GAME.id++;
      const ok = pct >= 50, fish = fishFor(pct);
      if (curTry) Analytics.track('minigame_finished', { problem_id: curTry.pid, attempt_no: curTry.n, score_percent: clamp(Math.round(pct), 0, 100), passed: ok }); ok ? SND.ok() : SND.bad();
      if (ok) { S.plays[spec] = (S.plays[spec] || 0) + 1; S.budget += fish; if (fish) SND.coin(); save(); }
      sheet(`<div style="text-align:center"><p class="big" style="color:${ok ? 'var(--good)' : 'var(--bad)'}">${pct}%</p><h2>${ok ? 'Получилось!' : 'Не хватило до 50%'}</h2>
        <p class="sub">${ok ? `Решение заработало. Награда: <b>+${fish}</b> ${FISH}` : 'Проблема не решится, пока вы не наберёте хотя бы половину. Попытки бесплатные.'}</p>
        <button class="btn pri" id="gn">${ok ? 'Продолжить' : 'Ещё раз'}</button></div>`);
      $('#gn').onclick = ok ? onWin : play;
    };
    sheet(`<div class="ghead"><h2>${esc(title)}</h2><button class="zb" id="gp" aria-label="Пауза" title="Пауза"><svg viewBox="0 0 24 24" width="18" height="18"><rect x="6" y="5" width="4" height="14" fill="currentColor"/><rect x="14" y="5" width="4" height="14" fill="currentColor"/></svg></button></div>
      <div id="ghint" class="sub"></div><div id="gwrap"><div id="gbody"></div><div id="gpause"><h2>Пауза</h2><div class="row" style="gap:10px;justify-content:center"><button class="btn" id="gm">Выйти на карту</button><button class="btn pri" id="gc">Продолжить</button></div></div></div>`);
    const pause = v => { GAME.paused = v; $('#gpause').classList.toggle('on', v); if (v) $('#gc').focus({ preventScroll: true }); };
    $('#gp').onclick = () => pause(true); $('#gc').onclick = () => pause(false);
    $('#gm').onclick = () => { pause(false); quit(); };
    ({ sort: gSort, pipes: gPipes, quiz: gQuiz, catch: gCatch, lights: gLights, kickback: gKick, triage: gTriage, cover: gCover, adopt: gAdopt, rhythm: gRhythm, stamps: gStamps })[type](arg, done, lvl, my);
  };
  intro();
}
// общий «тикер» для игр со временем: вызывает f(dt) каждые 100 мс, пока игра жива и не на паузе
function gTick(my, f) { const t = setInterval(() => { if (GAME.id !== my || !$('#sheet').classList.contains('on')) return clearInterval(t); if (!GAME.paused) f(0.1); }, 100); return t; }
function gQuiz(set, done) {
  const qs = shuffle(QUIZ[set]).slice(0, 4); let i = 0, ok = 0, answered = false, busy = false;
  $('#ghint').textContent = 'Ответьте на вопросы. Каждый правильный ответ приближает решение. Клавиши 1–3 и Enter тоже работают.';
  const body = $('#gbody');
  const q = () => {
    const [t, opts] = qs[i]; answered = false;
    body.innerHTML = `<div class="prog"><i style="width:${i / qs.length * 100}%"></i></div><div class="gq">${i + 1}/${qs.length}. ${esc(t)}</div><div class="opts">${opts.map((o, j) => `<button type="button" class="opt" data-j="${j}"><kbd>${j + 1}</kbd>${esc(o)}</button>`).join('')}</div><div id="qex"></div>`;
  };
  const pick = j => {
    if (answered) return; answered = true; const [, , r, ex] = qs[i];
    if (j === r) { ok++; SND.good(); } else SND.bad();
    body.querySelectorAll('.opt').forEach((x, k) => { x.disabled = true; if (k === r) x.classList.add('r'); else if (k === j) x.classList.add('w'); });
    body.querySelector('#qex').innerHTML = `<div class="expl">${esc(ex)}</div><div class="foot"><span class="mute" style="font-size:13px">Enter — дальше</span><button type="button" class="btn pri" data-next="1">${i + 1 < qs.length ? 'Дальше' : 'Итог'}</button></div>`;
    body.querySelector('[data-next]').focus({ preventScroll: true });
  };
  const next = kb => { if (!answered || (kb && busy)) return; busy = true; setTimeout(() => busy = false, 250); i++; if (i < qs.length) q(); else { removeEventListener('keydown', key); done(Math.round(ok / qs.length * 100)); } };
  body.onclick = e => { const o = e.target.closest('.opt'); if (o) return pick(+o.dataset.j); if (e.target.closest('[data-next]')) next(); };
  const key = e => { if (!$('#sheet').classList.contains('on') || !body.isConnected || !body.querySelector('.opt')) return removeEventListener('keydown', key);
    if (/^[1-4]$/.test(e.key) && !answered) { const j = +e.key - 1; if (j < qs[i][1].length) { e.preventDefault(); pick(j); } }
    else if ((e.key === 'Enter' || e.key === ' ') && answered && !e.repeat) { e.preventDefault(); next(true); } };
  addEventListener('keydown', key);
  q();
}
function gSort(_, done, lvl = 0, my = GAME.id) {
  const items = shuffle(SORT_ITEMS).slice(0, 6); let i = 0, ok = 0, lock = false;
  $('#ghint').textContent = 'Отправьте каждый предмет в правильный бак.';
  const r = () => {
    $('#gbody').innerHTML = `<div class="prog"><i style="width:${i / items.length * 100}%"></i></div><div class="item" id="it">${esc(items[i][0])}</div><div class="bins">${Object.entries(BINS).map(([k, [t, c]]) => `<button class="bin" data-b="${k}" style="background:${c}">${t}</button>`).join('')}</div><div id="ex" class="expl" style="visibility:hidden">.</div>`;
    document.querySelectorAll('.bin').forEach(b => b.onclick = () => {
      if (lock) return; lock = true; const right = items[i][1], good = b.dataset.b === right; if (good) ok++; good ? SND.good() : SND.bad();
      $('#it').style.background = good ? 'rgba(61,220,151,.18)' : 'rgba(255,93,93,.18)';
      $('#ex').style.visibility = 'visible'; $('#ex').textContent = (good ? 'Верно! ' : `Нет, это «${BINS[right][0]}». `) + SORT_TIPS[right];
      setTimeout(() => { if (GAME.id !== my) return; lock = false; i++; i < items.length ? r() : done(Math.round(ok / items.length * 100)); }, good ? 900 : 1700);
    });
  };
  r();
}
function gPipes(_, done, lvl = 0, my = GAME.id) {
  const R = 3, C = 5 + lvl, rot = m => ((m << 1) | (m >> 3)) & 15, N = 1, E = 2, Sd = 4, Wd = 8;
  const g = Array.from({ length: R }, () => Array(C).fill(0)), path = [];
  let r = rnd(R);
  for (let c = 0; c < C; c++) { path.push([r, c]); if (c < C - 1 && Math.random() < 0.65) { const t = rnd(R); while (r !== t) { r += t > r ? 1 : -1; path.push([r, c]); } } }
  path.forEach(([pr, pc], k) => {
    const nb = (a, b) => { if (!b) return 0; const [br, bc] = b; return br < a[0] ? N : br > a[0] ? Sd : bc > a[1] ? E : Wd; };
    g[pr][pc] = (k === 0 ? Wd : nb([pr, pc], path[k - 1])) | (k === path.length - 1 ? E : nb([pr, pc], path[k + 1]));
  });
  const kinds = [5, 10, 3, 6, 12, 9];
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) if (!g[y][x]) g[y][x] = kinds[rnd(6)];
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { for (let t = rnd(4); t > 0; t--) g[y][x] = rot(g[y][x]); }
  const sr = path[0][0], er = path[path.length - 1][0];
  let tl = 60, fin = false;
  $('#ghint').innerHTML = 'Поворачивайте трубы нажатием, чтобы тепло дошло от станции до домов. Время: <b id="tm">60</b> с.';
  const reach = () => { const seen = new Set(), st = []; if (g[sr][0] & Wd) { st.push([sr, 0]); seen.add(sr + ',0'); }
    while (st.length) { const [y, x] = st.pop(); for (const [d, dy, dx, o] of [[N, -1, 0, Sd], [E, 0, 1, Wd], [Sd, 1, 0, N], [Wd, 0, -1, E]]) { const ny = y + dy, nx = x + dx; if (g[y][x] & d && ny >= 0 && ny < R && nx >= 0 && nx < C && g[ny][nx] & o && !seen.has(ny + ',' + nx)) { seen.add(ny + ',' + nx); st.push([ny, nx]); } } }
    return seen; };
  { const seen = reach(); if (seen.has(er + ',' + (C - 1)) && g[er][C - 1] & E) { const [fy, fx] = path[0]; g[fy][fx] = rot(g[fy][fx]); } } // не отдаём уже собранную схему
  const pipe = (m, on) => `<svg viewBox="0 0 100 100">${[[N, 'M50 50V0'], [E, 'M50 50H100'], [Sd, 'M50 50V100'], [Wd, 'M50 50H0']].filter(([d]) => m & d).map(([, p]) => `<path d="${p}" stroke="${on ? '#3ddc97' : '#3a4866'}" stroke-width="22" stroke-linecap="butt" ${on ? 'style="filter:drop-shadow(0 0 6px #3ddc97)"' : ''}/>`).join('')}<circle cx="50" cy="50" r="13" fill="${on ? '#3ddc97' : '#3a4866'}"/></svg>`;
  const draw = () => {
    const seen = reach(), win = seen.has(er + ',' + (C - 1)) && g[er][C - 1] & E;
    $('#gbody').innerHTML = `<div class="pgrid" style="grid-template-columns:repeat(${C + 2},minmax(0,1fr))">${Array.from({ length: R }, (_, y) =>
      `<div style="display:grid;place-items:center;font-size:12px;font-weight:700;text-align:center">${y === sr ? '<svg viewBox="0 0 40 40" width="70%"><rect x="6" y="14" width="28" height="22" fill="#93a1b8"/><rect x="10" y="4" width="6" height="12" fill="#93a1b8"/><rect x="22" y="2" width="6" height="14" fill="#93a1b8"/></svg>Станция' : ''}</div>` +
      g[y].map((m, x) => `<button class="tile ${seen.has(y + ',' + x) ? 'on' : ''}" data-y="${y}" data-x="${x}" aria-label="Труба">${pipe(m, seen.has(y + ',' + x))}</button>`).join('') +
      `<div style="display:grid;place-items:center;font-size:12px;font-weight:700;text-align:center">${y === er ? `<svg viewBox="0 0 40 40" width="70%"><path d="M4 20L20 6l16 14v16H4z" fill="${win ? '#e5b62b' : '#c8603f'}"/></svg>Дома` : ''}</div>`).join('')}</div>
      <div class="foot"><span>Соединено участков: ${seen.size}</span><button class="btn" id="pd">Готово</button></div>`;
    document.querySelectorAll('.tile').forEach(b => b.onclick = () => { g[b.dataset.y][b.dataset.x] = rot(g[b.dataset.y][b.dataset.x]); draw(); });
    $('#pd').onclick = () => end();
    if (win) setTimeout(() => end(), 500);
  };
  const end = () => { if (fin) return; fin = true; clearInterval(tm); const seen = reach(), win = seen.has(er + ',' + (C - 1)) && g[er][C - 1] & E;
    done(win ? 100 : Math.min(90, Math.round(path.filter(([y, x]) => seen.has(y + ',' + x)).length / path.length * 100))); };
  let acc = 0; const tm = gTick(my, dt => { acc += dt; if (acc < 1) return; acc = 0; tl--; const e = $('#tm'); if (e) e.textContent = tl; if (tl <= 0) end(); });
  draw();
}
function tok(v, good) {
  const d = {
    light: good ? '<rect x="8" y="8" width="48" height="48" rx="4" fill="#2b3550"/><rect x="14" y="14" width="16" height="16" fill="#ffd862"/><rect x="34" y="14" width="16" height="16" fill="#ffd862"/><rect x="14" y="34" width="16" height="16" fill="#ffd862"/><rect x="34" y="34" width="16" height="16" fill="#ffd862"/>'
      : '<rect x="8" y="10" width="48" height="46" rx="4" fill="#fff"/><path d="M27 16h10v10h10v10H37v10H27V36H17V26h10z" fill="#d0453f"/>',
    tree: good ? '<circle cx="32" cy="40" r="22" fill="#7a5a3a"/><path d="M32 40V20M32 28l-8-6M32 24l8-6" stroke="#4f9a3e" stroke-width="5"/>' : '<rect x="6" y="14" width="52" height="36" fill="#777"/><path d="M10 32h12M28 32h12M46 32h10" stroke="#fff" stroke-width="4"/>',
    leak: good ? '<rect x="4" y="22" width="56" height="16" fill="#8f9aa6"/><path d="M32 40c-6 10-6 14 0 16 6-2 6-6 0-16z" fill="#5fb3e8"/>' : '<rect x="20" y="16" width="24" height="40" rx="6" fill="#d0453f"/><rect x="14" y="26" width="36" height="8" fill="#a8302b"/><circle cx="32" cy="14" r="8" fill="#d0453f"/>',
    clean: good ? '<path d="M18 14h28l-4 42H22z" fill="#c9c9c9"/><rect x="16" y="10" width="32" height="6" rx="2" fill="#9aa"/><path d="M26 24c6 4 10 4 14 0" stroke="#666" stroke-width="2" fill="none"/>' : '<circle cx="32" cy="26" r="8" fill="#ff7a8a"/><circle cx="22" cy="20" r="7" fill="#ffb0c0"/><circle cx="42" cy="20" r="7" fill="#ffb0c0"/><circle cx="32" cy="24" r="4" fill="#f6d045"/><path d="M32 34v22" stroke="#3ddc97" stroke-width="4"/>',
    swim: good ? '<rect x="0" y="36" width="64" height="28" fill="#2f8fd8" opacity=".6"/><circle cx="32" cy="28" r="9" fill="#e3b58f"/><path d="M14 22l8 10M50 22l-8 10" stroke="#e3b58f" stroke-width="5" stroke-linecap="round"/><path d="M4 40q8-6 16 0t16 0t16 0t12 0" stroke="#fff" stroke-width="3" fill="none"/>' : '<rect x="0" y="44" width="64" height="20" fill="#e5c27a"/><circle cx="20" cy="30" r="8" fill="#e3b58f"/><rect x="12" y="38" width="30" height="8" rx="4" fill="#3d7cc9"/><path d="M44 12v34M44 12q12 4 12 12H44" fill="#ff5d5d" stroke="#888" stroke-width="2"/>',
    poach: good ? '<circle cx="32" cy="14" r="9" fill="#3a2f22"/><rect x="22" y="24" width="20" height="28" rx="6" fill="#3a2f22"/><path d="M38 30L60 16" stroke="#222" stroke-width="5"/>' : '<circle cx="32" cy="14" r="9" fill="#e3b58f"/><rect x="22" y="24" width="20" height="28" rx="6" fill="#3d7cc9"/><rect x="12" y="26" width="12" height="20" rx="3" fill="#e5872b"/>',
  }[v];
  return `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="31" fill="rgba(255,255,255,.18)"/>${d}</svg>`;
}
function gCatch(v, done, lvl = 0, my = GAME.id) {
  const cfg = CATCH[v], life = 3 - lvl * 0.5, every = 0.8 - lvl * 0.12; let hit = 0, bad = 0, spawned = 0, t = 25, acc = 0, sp = 0, fin = false;
  $('#ghint').innerHTML = `${esc(cfg.hint)} Время: <b id="tm">25</b> с.`;
  $('#gbody').innerHTML = `<div id="field" style="background:${cfg.bg}"></div><div class="foot"><span id="sc">Успехи: 0 · Ошибки: 0</span><span>Нужно больше половины</span></div>`;
  const f = $('#field'), live = [];
  const spawn = () => {
    const good = Math.random() < 0.82; if (good) spawned++;
    const b = document.createElement('button'); b.className = 'tgt'; b.innerHTML = tok(v, good) + `<span>${good ? cfg.good : cfg.bad}</span>`;
    b.style.left = (10 + Math.random() * 80) + '%'; b.style.top = (15 + Math.random() * 68) + '%';
    b.setAttribute('aria-label', good ? cfg.good : cfg.bad);
    b.onclick = () => { if (GAME.paused) return; good ? (hit++, SND.tick()) : (bad++, SND.bad()); b.remove(); $('#sc').textContent = `Успехи: ${hit} · Ошибки: ${bad}`; };
    f.appendChild(b); live.push({ b, age: 0 });
  };
  gTick(my, dt => {
    if (fin) return;
    live.forEach(o => { o.age += dt; if (o.age > life) o.b.remove(); });
    sp += dt; if (sp >= every) { sp = 0; spawn(); }
    acc += dt; if (acc >= 1) { acc = 0; t--; const e = $('#tm'); if (e) e.textContent = t;
      if (t <= 0) { fin = true; done(clamp(Math.round((hit - bad * 0.5) / Math.max(1, spawned * 0.7) * 100), 0, 100)); } }
  });
  spawn();
}

// ---------- Светофоры ----------
function gLights(_, done, lvl = 0, my = GAME.id) {
  const MAXQ = 9; let qH = 2, qV = 1, green = 'H', yellow = 0, rel = 0, passed = 0, arrived = 3, jam = 0, t = 30, acc = 0, wave = 0;
  $('#ghint').innerHTML = `Пропускайте ту улицу, где очередь длиннее. Время: <b id="tm">30</b> с.`;
  $('#gbody').innerHTML = `<div class="lights"><svg viewBox="0 0 400 300" id="lsv"></svg></div><div class="foot"><span id="sc"></span><button class="btn pri" id="sw">Переключить <kbd>пробел</kbd></button></div>`;
  const draw = () => {
    const car = (x, y, r, i) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-11" y="-6" width="22" height="12" rx="3" fill="${['#ff9a3d', '#5aa9ff', '#e8edf5', '#3ddc97'][i % 4]}"/><rect x="3" y="-4" width="5" height="8" fill="#0b1322"/></g>`;
    const cars = Array.from({ length: qH }, (_, i) => car(160 - i * 26, 158, 0, i)).join('') + Array.from({ length: qV }, (_, i) => car(208, 110 - i * 26, 90, i + 1)).join('');
    const lc = d => yellow > 0 ? '#f6d045' : green === d ? '#3ddc97' : '#ff5d5d';
    $('#lsv').innerHTML = `<rect width="400" height="300" fill="#0d1424"/><rect y="130" width="400" height="44" fill="#202a40"/><rect x="180" width="44" height="300" fill="#202a40"/>
      <path d="M0 152H400M202 0V300" stroke="#f6d045" stroke-width="1.5" stroke-dasharray="10 8" opacity=".4"/><rect x="-10" y="132" width="${Math.min(qH / MAXQ, 1) * 180}" height="4" fill="${qH >= MAXQ - 1 ? '#ff5d5d' : '#ff9a3d'}" opacity=".7"/>
      ${cars}<g transform="translate(160 118)"><rect x="-8" y="-10" width="16" height="20" rx="4" fill="#0b0f18"/><circle r="6" fill="${lc('H')}" style="filter:drop-shadow(0 0 6px ${lc('H')})"/></g>
      <g transform="translate(236 110)"><rect x="-8" y="-10" width="16" height="20" rx="4" fill="#0b0f18"/><circle r="6" fill="${lc('V')}" style="filter:drop-shadow(0 0 6px ${lc('V')})"/></g>
      <text x="10" y="200" fill="#93a1b8" font-size="13" font-family="Manrope">пр. Чуй: ${qH}</text><text x="232" y="20" fill="#93a1b8" font-size="13" font-family="Manrope">ул. Советская: ${qV}</text>`;
    $('#sc').textContent = `Проехало: ${passed} · Развернулись в пробке: ${jam}`;
  };
  const sw = () => { if (GAME.paused || yellow > 0) return; yellow = 0.6; green = green === 'H' ? 'V' : 'H'; SND.tick(); draw(); };
  $('#sw').onclick = sw;
  const key = e => { if (GAME.id !== my) return removeEventListener('keydown', key); if (e.key === ' ') { e.preventDefault(); sw(); } };
  addEventListener('keydown', key);
  gTick(my, dt => {
    wave += dt; const heavyH = Math.floor(wave / 6) % 2 === 0, base = 0.085 + lvl * 0.02;
    if (Math.random() < (heavyH ? base * 1.4 : base * 0.6)) { arrived++; qH < MAXQ ? qH++ : (jam++, SND.bad()); }
    if (Math.random() < (heavyH ? base * 0.6 : base * 1.4)) { arrived++; qV < MAXQ ? qV++ : (jam++, SND.bad()); }
    if (yellow > 0) yellow -= dt; else { rel += dt; if (rel >= 0.45) { rel = 0; if (green === 'H' && qH) { qH--; passed++; } else if (green === 'V' && qV) { qV--; passed++; } } }
    acc += dt; if (acc >= 1) { acc = 0; t--; $('#tm').textContent = t; if (t <= 0) { removeEventListener('keydown', key); done(clamp(Math.round(passed / Math.max(1, passed + jam * 1.5 + (qH + qV) * 0.5) * 100 * 1.08), 0, 100)); return; } }
    draw();
  });
  draw();
}
// ---------- Найди откат ----------
function gKick(_, done, lvl = 0) {
  const R = 3; let r = 0, score = 0;
  $('#ghint').textContent = 'Сравните цену за единицу со средней ценой на рынке. Отметьте завышенные строки.';
  const round = () => {
    const n = 6 + lvl, items = shuffle(KICK_ITEMS).slice(0, n), bad = new Set(shuffle([...Array(n).keys()]).slice(0, 2));
    const rows = items.map(([nm, u, m], i) => { const k = bad.has(i) ? (lvl ? 1.8 + Math.random() * 1.2 : 3 + Math.random() * 5) : 0.9 + Math.random() * 0.25; return { nm, u, m, p: Math.max(1, Math.round(m * k)), q: 2 + rnd(18), bad: bad.has(i) }; });
    const flag = new Set();
    $('#gbody').innerHTML = `<div class="prog"><i style="width:${r / R * 100}%"></i></div><p class="gq">Смета ${r + 1} из ${R}: ремонт ${['сквера', 'школьного двора', 'улицы'][r]}</p>
      <div class="smeta"><div class="sh"><span>Что</span><span>Кол-во</span><span>Цена в смете</span><span>Цена на рынке</span></div>${rows.map((x, i) => `<button type="button" class="sr" data-i="${i}"><span>${esc(x.nm)}</span><span>${x.q} ${esc(x.u)}</span><span><b>${x.p}</b></span><span class="mute">${x.m}</span></button>`).join('')}</div>
      <div id="kr"></div><div class="foot"><span class="mute" id="kc">Отмечено: 0</span><button class="btn pri" id="kg">Проверить</button></div>`;
    document.querySelectorAll('.sr').forEach(b => b.onclick = () => { if ($('#kg').disabled) return; const i = +b.dataset.i; flag.has(i) ? flag.delete(i) : flag.add(i); b.classList.toggle('f', flag.has(i)); $('#kc').textContent = `Отмечено: ${flag.size}`; SND.tick(); });
    $('#kg').onclick = () => {
      $('#kg').disabled = true; const found = [...flag].filter(i => rows[i].bad).length, wrong = flag.size - found, pts = Math.max(0, found - wrong) / 2; score += pts;
      document.querySelectorAll('.sr').forEach((b, i) => { if (rows[i].bad) b.classList.add('bad'); else if (flag.has(i)) b.classList.add('wr'); });
      pts >= 1 ? SND.good() : SND.bad();
      const lost = rows.filter(x => x.bad).reduce((a, x) => a + (x.p - x.m) * x.q, 0);
      $('#kr').innerHTML = `<div class="expl">${found === 2 && !wrong ? 'Отлично, оба завышения найдены!' : `Найдено ${found} из 2${wrong ? `, ошибочно отмечено ${wrong}` : ''}.`} На этой смете из бюджета могли украсть <b>${lost}</b> сомов. Открытые цены помогают ловить такие схемы.</div>`;
      const nb = $('#kg'); nb.disabled = false; nb.textContent = r + 1 < R ? 'Следующая смета' : 'Итог';
      nb.onclick = () => { r++; r < R ? round() : done(Math.round(score / R * 100)); };
    };
  };
  round();
}
// ---------- Сортировка пациентов ----------
function gTriage(_, done, lvl = 0, my = GAME.id) {
  const P = shuffle(TRIAGE).slice(0, 6 + lvl), CAT = [['Срочно', '#ff5d5d'], ['Сегодня', '#f6b445'], ['По записи', '#3ddc97']]; let i = 0, ok = 0, lock = false;
  $('#ghint').textContent = 'Определите, насколько срочно каждому нужна помощь. Клавиши 1–3 тоже работают.';
  const r = () => {
    $('#gbody').innerHTML = `<div class="prog"><i style="width:${i / P.length * 100}%"></i></div><div class="patient"><img src="${npcImg('pat' + i + P[i][0].length, ['Студент', 'Учительница', 'Водитель', 'Торговка'][i % 4], 1, true)}" alt=""><div><small class="mute">Пациент ${i + 1} из ${P.length}</small><p>«${esc(P[i][0])}»</p></div></div>
      <div class="bins" style="grid-template-columns:repeat(3,minmax(0,1fr))">${CAT.map(([t, c], k) => `<button class="bin" data-k="${k}" style="background:${c};color:#0b1322"><kbd>${k + 1}</kbd> ${t}</button>`).join('')}</div><div id="ex" class="expl" style="visibility:hidden">.</div>`;
    document.querySelectorAll('.bin').forEach(b => b.onclick = () => pick(+b.dataset.k));
  };
  const pick = k => { if (lock) return; lock = true; const good = k === P[i][1]; if (good) { ok++; SND.good(); } else SND.bad();
    $('#ex').style.visibility = 'visible'; $('#ex').textContent = (good ? 'Верно! ' : `Нужно было: «${CAT[P[i][1]][0]}». `) + P[i][2];
    setTimeout(() => { if (GAME.id !== my) return; lock = false; i++; i < P.length ? r() : (removeEventListener('keydown', key), done(Math.round(ok / P.length * 100))); }, good ? 1200 : 2400); };
  const key = e => { if (!$('.patient')) return removeEventListener('keydown', key); if (/^[1-3]$/.test(e.key)) pick(+e.key - 1); };
  addEventListener('keydown', key);
  r();
}
// ---------- Покрытие: школы, вышки, сейсмодатчики ----------
function gCover(arg, done, lvl = 0) {
  const cfg = COVER[arg], C = 9, R = 6, K = 3, RAD = 2, dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  const tg = new Set(), key = (x, y) => x + ',' + y;
  if (arg === 'sensor') { let y = 1 + rnd(4); for (let x = 0; x < C; x++) { tg.add(key(x, y)); if (x % 3 === 2 && Math.random() < 0.6) { y = clamp(y + (Math.random() < 0.5 ? -1 : 1), 0, R - 1); tg.add(key(x, y)); } } }
  else { const cs = [[1 + rnd(2), 1 + rnd(4)], [4, 1 + rnd(4)], [6 + rnd(2), 1 + rnd(4)]];
    cs.forEach(c => { let n = 0, tries = 0; while (n < 5 + lvl && tries++ < 60) { const x = c[0] + rnd(5) - 2, y = c[1] + rnd(5) - 2; if (x >= 0 && x < C && y >= 0 && y < R && dist([x, y], c) <= RAD && !tg.has(key(x, y))) { tg.add(key(x, y)); n++; } } }); }
  const obj = [];
  $('#ghint').textContent = `${cfg.hint} У вас ${K} ${arg === 'school' ? 'школы' : arg === 'tower' ? 'вышки' : 'датчика'}.`;
  const cov = () => new Set([...tg].filter(k => { const [x, y] = k.split(',').map(Number); return obj.some(o => dist(o, [x, y]) <= RAD); }));
  const draw = () => {
    const cv = cov(), near = (x, y) => obj.some(o => dist(o, [x, y]) <= RAD);
    $('#gbody').innerHTML = `<div class="cgrid" style="grid-template-columns:repeat(${C},minmax(0,1fr))">${Array.from({ length: R * C }, (_, i) => { const x = i % C, y = Math.floor(i / C), k = key(x, y), o = obj.some(p => p[0] === x && p[1] === y);
      return `<button type="button" class="cc ${near(x, y) ? 'n' : ''} ${tg.has(k) ? (cv.has(k) ? 'ok' : 't') : ''} ${arg === 'sensor' && tg.has(k) ? 'fault' : ''}" data-x="${x}" data-y="${y}">${o ? `<span class="ob">${cfg.icon}</span>` : tg.has(k) ? (arg === 'sensor' ? '' : '<svg viewBox="0 0 20 20"><path d="M3 10L10 4l7 6v7H3z" fill="currentColor"/></svg>') : ''}</button>`; }).join('')}</div>
      <div class="foot"><span>Поставлено: <b>${obj.length}</b> из ${K} · Покрыто ${cfg.target}: <b>${cv.size}</b> из ${tg.size}</span><button class="btn pri" id="cd" ${obj.length ? '' : 'disabled'}>Готово</button></div>`;
    document.querySelectorAll('.cc').forEach(b => b.onclick = () => { const x = +b.dataset.x, y = +b.dataset.y, i = obj.findIndex(p => p[0] === x && p[1] === y);
      if (i >= 0) obj.splice(i, 1); else if (obj.length < K) { obj.push([x, y]); SND.tick(); } else { toast(`Можно поставить только ${K}. Нажмите на поставленный объект, чтобы убрать его.`); return; } draw(); });
    $('#cd').onclick = () => done(Math.round(cov().size / tg.size * 100));
  };
  draw();
}
// ---------- Найди дом ----------
function petSvg(k) {
  const cat = (fur, dk) => `<path d="M30 40l8-22 10 14h24l10-14 8 22" fill="${fur}"/><ellipse cx="60" cy="62" rx="32" ry="28" fill="${fur}"/><circle cx="48" cy="58" r="5" fill="#0b1322"/><circle cx="72" cy="58" r="5" fill="#0b1322"/><path d="M56 70l4 4 4-4" stroke="${dk}" stroke-width="3" fill="none"/><path d="M30 68h-16M30 74h-14M90 68h16M90 74h14" stroke="${dk}" stroke-width="2"/>`;
  const dog = (fur, dk, s = 1) => `<g transform="translate(60 60) scale(${s}) translate(-60 -60)"><ellipse cx="32" cy="50" rx="12" ry="22" fill="${dk}"/><ellipse cx="88" cy="50" rx="12" ry="22" fill="${dk}"/><ellipse cx="60" cy="60" rx="30" ry="30" fill="${fur}"/><ellipse cx="60" cy="74" rx="16" ry="12" fill="#f3e2c8"/><circle cx="48" cy="54" r="5" fill="#0b1322"/><circle cx="72" cy="54" r="5" fill="#0b1322"/><ellipse cx="60" cy="68" rx="6" ry="4" fill="#0b1322"/></g>`;
  const d = { cat: cat('#ff9a3d', '#9a4a1e'), old: cat('#9aa3b2', '#4a5262'), dog: dog('#b5783e', '#6b4220'), big: dog('#3a2f28', '#1a1410', 1.1), puppy: dog('#e8d2a8', '#b08a5a', 0.8),
    none: '<path d="M20 70h80l-8 26H28z" fill="#5aa9ff"/><ellipse cx="60" cy="70" rx="40" ry="8" fill="#3d7cc9"/><path d="M60 52c-8-12-24-4-14 8l14 12 14-12c10-12-6-20-14-8z" fill="#ff5d5d"/>' }[k];
  return `<svg viewBox="0 0 120 110" width="96" height="88" style="width:96px;height:88px;flex:none">${d}</svg>`;
}
function gAdopt(_, done, lvl = 0) {
  const Q = shuffle(ADOPT).slice(0, 4 + Math.min(lvl, 1)); let i = 0, ok = 0, ans = false;
  $('#ghint').textContent = 'Хороший выбор — это когда животное и семья подходят друг другу. Тогда питомца не вернут в приют.';
  const r = () => { ans = false; const q = Q[i];
    $('#gbody').innerHTML = `<div class="prog"><i style="width:${i / Q.length * 100}%"></i></div><p class="gq">${i + 1}/${Q.length}. ${esc(q.fam)}</p>
      <div class="pets">${q.opts.map(([k, t], j) => `<button type="button" class="pet" data-j="${j}">${petSvg(k)}<span><kbd>${j + 1}</kbd>${esc(t)}</span></button>`).join('')}</div><div id="ax"></div>`;
    document.querySelectorAll('.pet').forEach(b => b.onclick = () => pick(+b.dataset.j)); };
  const pick = j => { if (ans) return; ans = true; const q = Q[i], good = j === q.r; if (good) { ok++; SND.good(); } else SND.bad();
    document.querySelectorAll('.pet').forEach((b, k) => { b.disabled = true; if (k === q.r) b.classList.add('r'); else if (k === j) b.classList.add('w'); });
    $('#ax').innerHTML = `<div class="expl">${good ? 'Отличная пара! ' : ''}${esc(q.ex)}</div><div class="foot"><span></span><button class="btn pri" id="an">${i + 1 < Q.length ? 'Дальше' : 'Итог'}</button></div>`;
    $('#an').focus({ preventScroll: true }); $('#an').onclick = next; };
  const next = () => { i++; if (i < Q.length) r(); else { removeEventListener('keydown', key); done(Math.round(ok / Q.length * 100)); } };
  const key = e => { if (!$('.pets')) return; if (/^[1-3]$/.test(e.key) && !ans) pick(+e.key - 1); else if (e.key === 'Enter' && ans) { e.preventDefault(); next(); } };
  addEventListener('keydown', key);
  r();
}
// ---------- Ритм ----------
function gRhythm(_, done, lvl = 0, my = GAME.id) {
  const H = 340, LINE = 290, WIN = 34, SPEED = 170 + lvl * 50, DUR = 24, N = 22 + lvl * 8;
  const notes = Array.from({ length: N }, (_, i) => ({ lane: rnd(3), at: 1.2 + i * (DUR - 3) / N + Math.random() * 0.2, st: 0 }));
  let tm = 0, hit = 0, miss = 0, wrong = 0, last = 0, fin = false;
  $('#ghint').innerHTML = 'Нажимайте дорожку или клавиши <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>, когда нота на золотой линии.';
  $('#gbody').innerHTML = `<div class="rh" id="rh" style="height:${H}px">${[0, 1, 2].map(l => `<button type="button" class="lane" data-l="${l}"><span>${'ASD'[l]}</span></button>`).join('')}<div class="rline" style="top:${LINE}px"></div><div id="rn"></div></div><div class="foot"><span id="sc">Попаданий: 0</span><span class="mute">Музыка: театр оперы и балета</span></div>`;
  const rn = $('#rn');
  notes.forEach((n, i) => { n.el = document.createElement('i'); n.el.className = 'note'; n.el.style.left = (n.lane * 33.33 + 16.66) + '%'; rn.appendChild(n.el); });
  const press = l => { if (GAME.paused || fin) return; const lane = $(`.lane[data-l="${l}"]`); lane.classList.add('p'); setTimeout(() => lane.classList.remove('p'), 120);
    const y = n => (tm - n.at) * SPEED + LINE; const c = notes.filter(n => !n.st && n.lane === l && Math.abs(y(n) - LINE) < WIN).sort((a, b) => Math.abs(y(a) - LINE) - Math.abs(y(b) - LINE))[0];
    if (c) { c.st = 1; hit++; c.el.classList.add('hit'); SND.tick(); } else { wrong++; }
    $('#sc').textContent = `Попаданий: ${hit} из ${N}`; };
  document.querySelectorAll('.lane').forEach(b => b.onpointerdown = e => { e.preventDefault(); press(+b.dataset.l); });
  const key = e => { if (GAME.id !== my) return removeEventListener('keydown', key); const l = { a: 0, s: 1, d: 2, ф: 0, ы: 1, в: 2, 1: 0, 2: 1, 3: 2 }[e.key.toLowerCase()]; if (l !== undefined) { e.preventDefault(); press(l); } };
  addEventListener('keydown', key);
  const loop = now => {
    if (GAME.id !== my || fin) return removeEventListener('keydown', key);
    if (!last) last = now; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!GAME.paused) {
      tm += dt;
      notes.forEach(n => { const y = (tm - n.at) * SPEED + LINE; if (!n.st && y > LINE + WIN + 6) { n.st = 2; miss++; n.el.classList.add('miss'); }
        n.el.style.transform = `translate(-50%, ${y.toFixed(1)}px)`; n.el.style.opacity = y < -10 || n.st === 1 ? 0 : 1; });
      if (tm > DUR) { fin = true; removeEventListener('keydown', key); done(clamp(Math.round((hit - wrong * 0.3) / N * 100 * 1.1), 0, 100)); return; }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
// ---------- Проверка документов ----------
function gStamps(_, done, lvl = 0, my = GAME.id) {
  const Y = 2026, rules = ['Паспорт действителен (год окончания не раньше ' + Y + ')', 'Имя в заявлении совпадает с паспортом', 'Приложена справка о месте жительства'].concat(lvl ? ['Заявителю есть 16 лет (родился не позже ' + (Y - 16) + ')'] : []);
  const cases = Array.from({ length: 6 }, (_, i) => { const nm = STAMP_NAMES[rnd(STAMP_NAMES.length)], err = Math.random() < 0.5 ? rnd(rules.length) : -1;
    const c = { nm, app: nm, exp: Y + 1 + rnd(8), born: 1960 + rnd(45), spr: true, err };
    if (err === 0) c.exp = Y - 1 - rnd(4); if (err === 1) c.app = STAMP_NAMES.filter(x => x !== nm)[rnd(STAMP_NAMES.length - 1)].split(' ')[0] + ' ' + nm.split(' ')[1]; if (err === 2) c.spr = false; if (err === 3) c.born = Y - 15 + rnd(5);
    return c; });
  let i = 0, ok = 0, lock = false;
  $('#ghint').textContent = 'Будьте внимательны: ошибка может быть в одной букве или цифре.';
  const r = () => { const c = cases[i];
    $('#gbody').innerHTML = `<div class="prog"><i style="width:${i / cases.length * 100}%"></i></div><div class="desk">
      <div class="rules"><b>Правила</b><ol>${rules.map(t => `<li>${esc(t)}</li>`).join('')}</ol></div>
      <div class="doc pass"><small>ПАСПОРТ КР</small><b>${esc(c.nm)}</b><span>Дата рождения: 12.04.${c.born}</span><span>Действителен до: 01.09.${c.exp}</span></div>
      <div class="doc app"><small>ЗАЯВЛЕНИЕ НА ПРОПИСКУ</small><b>${esc(c.app)}</b><span>Адрес: мкр. Джал, д. ${3 + rnd(40)}</span><span>Справка о жительстве: ${c.spr ? '✓ приложена' : '— нет'}</span></div></div>
      <div class="row" style="gap:12px;justify-content:center;margin-top:14px"><button class="btn st no" data-v="0"><kbd>1</kbd>Отказать</button><button class="btn st yes" data-v="1"><kbd>2</kbd>Одобрить</button></div><div id="ex" class="expl" style="visibility:hidden">.</div>`;
    document.querySelectorAll('.st').forEach(b => b.onclick = () => pick(+b.dataset.v)); };
  const pick = v => { if (lock) return; lock = true; const c = cases[i], right = (c.err === -1) === !!v; if (right) { ok++; SND.good(); } else SND.bad();
    $('#ex').style.visibility = 'visible'; $('#ex').textContent = (right ? 'Верно! ' : 'Ошибка. ') + (c.err === -1 ? 'Все документы в порядке.' : `Нарушено правило: «${rules[c.err]}».`);
    setTimeout(() => { if (GAME.id !== my) return; lock = false; i++; i < cases.length ? r() : (removeEventListener('keydown', key), done(Math.round(ok / cases.length * 100))); }, right ? 1100 : 2300); };
  const key = e => { if (!$('.desk')) return removeEventListener('keydown', key); if (e.key === '1') pick(0); if (e.key === '2') pick(1); };
  addEventListener('keydown', key);
  r();
}


// ================= тюлень-репортёр «Бишкек 24» (отдельный персонаж, не игрок) =================
const REPORTER = { name: 'Тюля', role: 'репортёр «Бишкек 24»', tag: '@tyulya_b24' };
const REP_CACHE = {};
function reporterImg(emo = 1) {
  if (REP_CACHE[emo]) return REP_CACHE[emo];
  const mouth = emo === 2 ? '<path d="M184 238 q16 -10 32 0" stroke="#2b2f38" stroke-width="5" fill="none" stroke-linecap="round"/>'
    : emo === 0 ? '<path d="M178 232 q22 30 44 0 q-22 8 -44 0z" fill="#7a2c34" stroke="#2b2f38" stroke-width="4" stroke-linejoin="round"/><path d="M190 246 q10 6 20 0" fill="#ff8a8a"/>'
    : '<path d="M182 234 q18 14 36 0" stroke="#2b2f38" stroke-width="5" fill="none" stroke-linecap="round"/>';
  const spots = [[228, 120, 6], [158, 112, 5], [246, 140, 4], [150, 132, 4]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.8}" fill="#4e5662" opacity=".55"/>`).join('');
  const NAVY = '#1f2a44', NAVY2 = '#2c3a5e', LINE = '#121827';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 720" width="400" height="720"><defs>
    <radialGradient id="rg" cx="38%" cy="28%" r="80%"><stop offset="0" stop-color="#b9c1cb"/><stop offset=".6" stop-color="#8d96a2"/><stop offset="1" stop-color="#6b7480"/></radialGradient>
    <linearGradient id="jk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#18223a"/><stop offset=".5" stop-color="${NAVY2}"/><stop offset="1" stop-color="#18223a"/></linearGradient></defs>
    <ellipse cx="200" cy="708" rx="108" ry="9" fill="#000" opacity=".1"/>
    <path d="M176 600 C158 626 138 656 136 686 C135 706 150 712 164 700 C180 686 190 668 200 656 C210 668 220 686 236 700 C250 712 265 706 264 686 C262 656 242 626 224 600Z" fill="#7d8692" stroke="#454b56" stroke-width="4"/>
    <path d="M200 64 C142 64 116 112 118 168 C120 214 100 262 92 330 C84 420 104 500 140 560 C156 586 168 604 174 616 L226 616 C232 604 244 586 260 560 C296 500 316 420 308 330 C300 262 280 214 282 168 C284 112 258 64 200 64Z" fill="url(#rg)" stroke="#454b56" stroke-width="5"/>
    <!-- пиджак -->
    <path d="M108 300 C98 380 100 480 136 556 C152 586 166 604 174 616 L226 616 C234 604 248 586 264 556 C300 480 302 380 292 300 C272 272 238 260 200 260 C162 260 128 272 108 300Z" fill="url(#jk)" stroke="${LINE}" stroke-width="4"/>
    <!-- рубашка и галстук -->
    <path d="M168 262 C182 258 218 258 232 262 L200 352Z" fill="#f4f6f9" stroke="#c9ced8" stroke-width="2"/>
    <path d="M168 262 L178 280 L200 270 L222 280 L232 262 C218 257 182 257 168 262Z" fill="#ffffff" stroke="#c9ced8" stroke-width="2"/>
    <path d="M192 272 L208 272 L212 284 L205 292 L214 350 L200 368 L186 350 L195 292 L188 284Z" fill="#8e1d27" stroke="#5a0f16" stroke-width="2"/>
    <path d="M194 300 L208 296 M193 318 L210 313 M191 336 L211 330" stroke="#b33a44" stroke-width="2"/>
    <!-- лацканы -->
    <path d="M166 262 L200 352 L182 352 L146 318 L158 290 L150 280Z" fill="${NAVY}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M234 262 L200 352 L218 352 L254 318 L242 290 L250 280Z" fill="${NAVY}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M200 352 L200 600" stroke="${LINE}" stroke-width="3"/><circle cx="206" cy="400" r="5" fill="#0d1220"/><circle cx="206" cy="440" r="5" fill="#0d1220"/>
    <!-- платок в кармане и бейдж прессы -->
    <path d="M128 352 H168" stroke="${LINE}" stroke-width="3"/><path d="M134 352 L142 336 L150 346 L158 334 L164 352Z" fill="#ffffff"/>
    <rect x="232" y="334" width="44" height="22" rx="3" fill="#f6f0e0" stroke="#c9b98a" stroke-width="2"/><text x="254" y="350" text-anchor="middle" font-family="Arial" font-weight="900" font-size="11" fill="#1f2a44">PRESS</text>
    <!-- левый ласт в рукаве -->
    <path d="M110 320 C80 370 80 424 102 452 C116 468 132 450 134 420 C136 390 132 360 128 330Z" fill="${NAVY}" stroke="${LINE}" stroke-width="4"/>
    <path d="M100 440 C104 456 116 462 128 448 L132 430 C120 438 108 440 100 440Z" fill="#ffffff" stroke="#c9ced8" stroke-width="2"/>
    <ellipse cx="114" cy="462" rx="14" ry="10" fill="#7d8692" stroke="#454b56" stroke-width="3"/>
    <!-- микрофон -->
    <g transform="rotate(18 300 300)"><rect x="292" y="270" width="16" height="110" rx="6" fill="#1d2028"/><rect x="280" y="236" width="40" height="38" rx="5" fill="#d6453d"/><text x="300" y="262" text-anchor="middle" font-family="Arial" font-weight="900" font-size="15" fill="#fff">Б24</text><circle cx="300" cy="222" r="24" fill="#a7adb6" stroke="#3a3f4a" stroke-width="4"/><path d="M284 214h32M282 224h36M286 234h28" stroke="#3a3f4a" stroke-width="2"/></g>
    <!-- правый ласт в рукаве, держит микрофон -->
    <path d="M290 322 C318 366 322 404 306 432 C294 450 276 438 274 410 C272 382 276 356 282 330Z" fill="${NAVY}" stroke="${LINE}" stroke-width="4"/>
    <path d="M276 404 C278 424 290 432 304 424 L308 410 C296 414 286 412 276 404Z" fill="#ffffff" stroke="#c9ced8" stroke-width="2"/>
    <ellipse cx="294" cy="396" rx="15" ry="12" fill="#7d8692" stroke="#454b56" stroke-width="3"/>
    ${spots}
    <ellipse cx="176" cy="216" rx="24" ry="19" fill="#c9ced5"/><ellipse cx="224" cy="216" rx="24" ry="19" fill="#c9ced5"/>
    ${[0, 1, 2].map(i => `<circle cx="${166 + i * 8}" cy="${212 + i % 2 * 8}" r="2.4" fill="#4e5662"/><circle cx="${218 + i * 8}" cy="${212 + i % 2 * 8}" r="2.4" fill="#4e5662"/>`).join('')}
    <path d="M152 214 L100 200 M152 222 L98 226 M248 214 L300 200 M248 222 L302 226" stroke="#e8ecf0" stroke-width="2.5" stroke-linecap="round"/>
    ${mouth}<path d="M188 196 q12 -10 24 0 q-2 12 -12 14 q-10 -2 -12 -14z" fill="#2b2f38"/>
    <circle cx="166" cy="160" r="19" fill="#14161c"/><circle cx="234" cy="160" r="19" fill="#14161c"/><circle cx="172" cy="152" r="6" fill="#fff"/><circle cx="240" cy="152" r="6" fill="#fff"/><circle cx="160" cy="168" r="2.5" fill="#fff"/><circle cx="228" cy="168" r="2.5" fill="#fff"/>
    <circle cx="166" cy="160" r="28" fill="none" stroke="#1d2028" stroke-width="5"/><circle cx="234" cy="160" r="28" fill="none" stroke="#1d2028" stroke-width="5"/><path d="M194 158 q6 -6 12 0" stroke="#1d2028" stroke-width="5" fill="none"/>
    ${emo === 2 ? '<path d="M142 124 l40 10 M258 124 l-40 10" stroke="#2b2f38" stroke-width="6" stroke-linecap="round"/>' : ''}
  </svg>`;
  return REP_CACHE[emo] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
// выпуск новостей собирается из того, что реально происходит в игре
function newsItems() {
  const it = [], last = S.log[S.log.length - 1];
  if (S.urg) it.push(['СРОЧНО', '#ff5d5d', `${EVENTS[S.urg.i].title}! Осталось ${Math.ceil(S.urg.left)} секунд, чтобы вмешаться.`]);
  if (last) it.push(['РЕШЕНИЕ', '#3ddc97', `Мэр выбрал: «${last.s}» (${last.p.toLowerCase()}). ${last.pts >= 3 ? 'Эксперты называют это сильным ходом.' : last.pts === 1 ? 'Эксперты сомневаются, что этого хватит.' : 'Горожане ждут результата.'}`]);
  const worst = Object.entries(S.st).sort((a, b) => a[1] - b[1])[0];
  it.push(['ГОРОД', '#f6b445', `Хуже всего в городе с показателем «${STATS[worst[0]]}»: ${worst[1]} из 100. ${worst[1] < 35 ? 'Жители жалуются в соцсетях.' : 'Ситуация терпимая, но расслабляться рано.'}`]);
  const open = PROBS.filter(p => typeof active === 'function' && active(p) && !S.solved[p.id]).slice(0, 2);
  if (open.length) it.push(['ЖАЛОБЫ', '#ff9a3d', `Горожане ждут мэра: ${open.map(p => `${p.title.toLowerCase()} (${locOf(p.loc).name})`).join('; ')}.`]);
  it.push(['ВЫБОРЫ', '#a98bff', `${RIVAL.name} заявил: «${RIVAL.posts[(S.turn + S.season) % RIVAL.posts.length].replace(/^@\S+:\s*/, '')}». Опрос: мэр ${poll()}%, ${RIVAL.name} ${100 - poll()}%.`]);
  if (S.bribes) it.push(['РАССЛЕДОВАНИЕ', '#ff5d5d', `Наша редакция проверяет слухи о «подарках» мэру от бизнеса. Случаев: ${S.bribes}.`]);
  if (S.lastQuote) it.push(['ЦИТАТА', '#5aa9ff', `Мэр на пресс-конференции: «${S.lastQuote}»`]);
  return it.slice(0, 5);
}
const newsKey = () => S.log.length + ':' + (S.urg ? S.urg.i : '-') + ':' + S.season;
function renderNewsBtn() { const b = $('#news'); if (b) b.classList.toggle('new', S.newsSeen !== newsKey()); }
function news() {
  S.newsSeen = newsKey(); save(); renderNewsBtn(); SND.mic(); setTimeout(() => SND.sealHappy(), 250);
  const items = newsItems(), hello = S.urg ? 'Срочный выпуск! С вами Тюля и «Бишкек 24».' : `${(h => h < 4 || h >= 22 ? 'Доброй ночи' : h < 11 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер')((S.time ?? 0.35) * 24)}, Бишкек! С вами Тюля и «Бишкек 24».${nick() ? ` Сегодня в центре внимания мэр ${nick()}.` : ''} ${SEASONS[S.season].name}, сезон ${S.season + 1} из 4.`;
  sheet(`<div class="tv"><div class="tvtop"><span class="onair"><span></span>БИШКЕК 24 · НОВОСТИ</span><span class="mute">${esc(SEASONS[S.season].name)}</span></div>
    <div class="tvbody"><div class="anchor"><img src="${reporterImg(S.urg ? 2 : 1)}" alt="Тюля, репортёр"><b>${esc(REPORTER.name)}</b><small>${esc(REPORTER.role)}</small></div>
      <div class="nlist"><p class="hello" id="nh"></p>${items.map(([t, c, x], i) => `<div class="nit" style="animation-delay:${0.5 + i * 0.18}s"><span class="ntag" style="color:${c};border-color:${c}">${t}</span><p>${esc(x)}</p></div>`).join('')}</div></div>
    <div class="crawl"><span>${esc(items.map(i => i[2]).join('   ·   '))}</span></div>
    <div class="foot"><span class="mute" style="font-size:13px">Тюля — журналист, а не кандидат: она рассказывает, что происходит в городе.</span><button class="btn pri" id="nx">Спасибо, Тюля</button></div></div>`);
  let k = 0; const h = $('#nh'), tw = setInterval(() => { if (!h.isConnected) return clearInterval(tw); h.textContent = hello.slice(0, ++k); if (k % 3 === 0) SND.type(); if (k >= hello.length) clearInterval(tw); }, 22);
  $('#nx').onclick = () => { SND.seal(2, 1.2); closeSheet(); };
}
$('#news').onclick = news;


// ================= время суток и сезонный интерфейс =================
// Сутки в игре длятся 4 минуты: утро → день → вечер → ночь. Сезон меняет цвета интерфейса и частицы.
const DAY_LEN = 300;
// Днём улицы перекрашиваются в светлые тона (фильтр-палитра), вечером и ночью — исходный тёмный вид.
// k = «насколько сейчас день»: 0 — ночь (как было), 1 — полный день.
const dayK = h => h < 5 ? 0 : h < 8 ? (h - 5) / 3 : h < 17.5 ? 1 : h < 20.5 ? 1 - (h - 17.5) / 3 : 0;
const SFX_SEASON = ['winter', 'spring', 'summer', 'autumn'];
function seasonUI() {
  const id = SFX_SEASON[S.season] || 'winter';
  if (document.body.dataset.season !== id) {
    document.body.dataset.season = id;
    document.querySelectorAll('.sfx').forEach(f => { f.innerHTML = Array.from({ length: id === 'summer' ? 18 : 26 }, (_, i) => `<i style="left:${(i * 37 + 7) % 100}%;animation-duration:${(id === 'winter' ? 7 : 10) + (i % 7) * 1.3}s;animation-delay:-${(i * 1.7) % 12}s;--dx:${(i % 2 ? 1 : -1) * (30 + i % 5 * 25)}px;--rot:${(i % 2 ? 1 : -1) * 360}deg"></i>`).join(''); });
  }
  const nm = SEASONS[S.season].name;
  $('#map').dataset.sname = nm + ' · сезон ' + (S.season + 1); $('#loc').dataset.sname = nm;
}
function dayClock(dt) {
  S.time = ((S.time ?? 0.4) + dt / DAY_LEN) % 1;
  const h = S.time * 24, k = dayK(h), e = k * k * (3 - 2 * k); // плавный переход
  // дневной слой (светлая палитра) поверх ночного: прозрачность = «насколько день»
  document.querySelectorAll('.daylayer').forEach(g => { g.style.opacity = e.toFixed(3); g.style.display = e < 0.01 ? 'none' : ''; });
  document.querySelectorAll('#msvg .ground, #lsvg .scene').forEach(g => g.style.visibility = e > 0.99 ? 'hidden' : '');
  document.querySelectorAll('#lsvg .vig').forEach(v => v.style.opacity = (1 - 0.85 * e).toFixed(3));
  // закат и рассвет — тёплый оттенок; ночью и днём — без оверлея
  const warm = h >= 17 && h < 21 ? Math.sin((h - 17) / 4 * Math.PI) : h >= 4.5 && h < 8 ? Math.sin((h - 4.5) / 3.5 * Math.PI) * 0.7 : 0;
  const r = document.documentElement.style;
  r.setProperty('--dn-c', warm > 0.02 ? `rgba(255,120,60,${(0.18 * warm).toFixed(3)})` : 'transparent'); r.setProperty('--dn-b', 'soft-light');
  r.setProperty('--ci', h >= 17 && h < 21 ? '#ff8a4d' : h >= 4.5 && h < 8 ? '#ffb36b' : '#ffe27a');
  const night = k === 0;
  document.body.classList.toggle('night', night); document.body.classList.toggle('day', e > 0.5);
  const ck = $('#clock'); if (ck) { const hh2 = Math.floor(h), mm = Math.floor((h - hh2) * 6) * 10;
    ck.querySelector('.ct').textContent = `${String(hh2).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    const part = h < 5 ? 'ночь' : h < 10 ? 'утро' : h < 17.5 ? 'день' : h < 20.5 ? 'вечер' : 'ночь';
    if (ck.dataset.p !== part) { if (ck.dataset.p) toast(`${{ 'утро': 'Утро в Бишкеке', 'день': 'Наступил день', 'вечер': 'Вечер: город зажигает огни', 'ночь': 'Ночь над Бишкеком' }[part]}.`, 1800); ck.dataset.p = part; }
    ck.querySelector('.cp').textContent = part; }
}
// часы идут и на карте, и в локациях
setInterval(() => { if (S && ($('#map').classList.contains('on') || $('#loc').classList.contains('on')) && !$('#sheet').classList.contains('on')) { dayClock(0.5); seasonUI(); } }, 500);


// панель показателей всегда под поиском: поиск может стать выше (подсказки, перенос кнопок), тогда панель сдвигается
(() => { const fit = () => { const se = $('#search'), st = $('#stat'); if (!se || !st || innerWidth <= 700 || matchMedia('(max-height:500px)').matches) { if (st) st.style.top = ''; return; }
  const chips = $('#chips'); st.style.top = (se.offsetTop + (chips ? chips.offsetTop + chips.offsetHeight + 10 : se.offsetHeight) + 12) + 'px'; };
  try { new ResizeObserver(fit).observe($('#search')); } catch (e) {} addEventListener('resize', fit); setTimeout(fit, 0); })();

// ================= дневная палитра =================
// Тёмные цвета ночной картинки превращаются в светлые чистые (как на дневной карте), яркие (окна, фонари, акценты) не трогаем.
const DAYC = {};
// Оттенок города по сезону: зима — синяя, весна и лето — зелёные, осень — оранжевая (null — не трогать)
const SEASON_HUE = [null, 38, 38, 30]; // зима — синяя; весна и лето — нейтральные (светло-серые с тёплым оттенком, не синие); осень — оранжевая
const SEASON_SAT = [0, 0.1, 0.12, 0.5]; // насыщенность земли днём
let mapSat = 0;
let mapHue = null; // во время сборки карты — оттенок сезона; для сцен локаций — null (небо остаётся голубым)
function hexHsl(hx) {
  let h = hx.slice(1); if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let hu = 0; const sa = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  if (d) hu = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(hu * 60 + 360) % 360, sa, l];
}
function hslHex(hu, Sa, L) {
  const C = (1 - Math.abs(2 * L - 1)) * Sa, X = C * (1 - Math.abs((hu / 60) % 2 - 1)), m = L - C / 2;
  const [R, G, B] = hu < 60 ? [C, X, 0] : hu < 120 ? [X, C, 0] : hu < 180 ? [0, C, X] : hu < 240 ? [0, X, C] : hu < 300 ? [X, 0, C] : [C, 0, X];
  return '#' + [R, G, B].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}
// серо-синие тона земли и кварталов (не вода: она насыщеннее)
const isGround = (hu, sa) => hu > 190 && hu < 255 && sa < 0.45;
function nightHex(hx) { // ночная карта: тот же оттенок сезона, но тёмный
  const k = 'n' + hx + mapHue + '_' + mapSat; if (DAYC[k]) return DAYC[k];
  const [hu, sa, l] = hexHsl(hx);
  return DAYC[k] = (mapHue == null || l >= 0.5 || !isGround(hu, sa)) ? hx : hslHex(mapHue, mapSat < 0.3 ? Math.min(0.1, sa) : Math.min(0.42, sa + 0.12), l);
}
function dayHex(hx) {
  const k = hx + mapHue + '_' + mapSat; if (DAYC[k]) return DAYC[k];
  let [hu, sa, l] = hexHsl(hx);
  if (l >= 0.5) return DAYC[k] = hx;
  if (mapHue != null && (isGround(hu, sa) || (Math.abs(hu - mapHue) < 3 && sa < 0.5))) return DAYC[k] = hslHex(mapHue, mapSat, Math.max(0.36, 0.86 - 1.1 * l)); // земля сезона днём: мягкий тон, без кислотности
  const L = Math.max(0.3, 0.9 - 1.15 * l), Sa = Math.min(0.78, sa * 1.15 + (hu > 70 && hu < 170 ? 0.2 : hu > 190 && hu < 250 ? 0.15 : 0.05)); // контрастнее и сочнее, без «тумана»
  return DAYC[k] = hslHex(hu, Sa, L);
}
const dayMarkup = html => html.replace(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g, m => /url\(|id=/.test(m) ? m : dayHex(m))
  .replace(/\bid="([^"]+)"/g, 'id="$1_d"').replace(/url\(#([^)]+)\)/g, 'url(#$1_d)').replace(/href="#([^"]+)"/g, 'href="#$1_d"');
const hexIn = (html, f) => html.replace(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g, f);
function addDayLayer(svg, sel, hue = null) {
  const g = svg.querySelector(sel); if (!g) return;
  const defs = svg.querySelector('defs');
  mapHue = hue; mapSat = SEASON_SAT[S ? S.season : 0] || 0;
  if (hue != null) { // ночная карта тоже в цветах сезона
    if (defs) [...defs.children].forEach(n => { if (n.tagName !== 'symbol' && n.tagName !== 'filter') n.outerHTML = hexIn(n.outerHTML, nightHex); });
    g.innerHTML = hexIn(g.innerHTML, nightHex);
  }
  if (defs) defs.insertAdjacentHTML('beforeend', dayMarkup([...defs.children].filter(n => n.tagName !== 'symbol').map(n => n.outerHTML).join('')));
  g.insertAdjacentHTML('afterend', `<g class="daylayer" style="opacity:0;display:none">${dayMarkup(g.innerHTML)}</g>`);
  mapHue = null;
}
// ================= старт =================
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(src); i.src = src; });
// вырезает кусок листа, убирает белый фон по краям (заливкой от границ) и обрезает пустые поля
function cutOut(img, box, outH = 420) {
  const kx = img.naturalWidth / 2000, ky = img.naturalHeight / 1500;
  const [x1, y1, x2, y2] = box ? [box[0] * kx, box[1] * ky, box[2] * kx, box[3] * ky] : [0, 0, img.naturalWidth || 400, img.naturalHeight || 720];
  const w = Math.round(x2 - x1), h = Math.round(y2 - y1);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'); cx.drawImage(img, x1, y1, w, h, 0, 0, w, h);
  const d = cx.getImageData(0, 0, w, h), px = d.data, orig = px.slice(), seen = new Uint8Array(w * h), st = [];
  const white = i => px[i * 4 + 3] > 0 && px[i * 4] > 222 && px[i * 4 + 1] > 222 && px[i * 4 + 2] > 222;
  // контур «утолщаем» на 3 px, чтобы заливка фона не протекала через щели в линиях внутрь белой морды (барс, тюлень)
  const R = 3, block = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!white(y * w + x) && px[(y * w + x) * 4 + 3] > 0)
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) block[Y * w + X] = 1; }
  for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
  while (st.length) { const i = st.pop(); if (seen[i] || !white(i) || block[i]) continue; seen[i] = 1; px[i * 4 + 3] = 0; const x = i % w;
    if (x > 0) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (i >= w) st.push(i - w); if (i < w * (h - 1)) st.push(i + w); }
  // снимаем оставшийся белый ореол снаружи контура (ровно R шагов, внутрь не проходит)
  for (let k = 0; k < R; k++) { const rm = [];
    for (let i = 0; i < w * h; i++) if (!seen[i] && white(i)) { const x = i % w; if ((x > 0 && seen[i - 1]) || (x < w - 1 && seen[i + 1]) || (i >= w && seen[i - w]) || (i < w * (h - 1) && seen[i + w])) rm.push(i); }
    rm.forEach(i => { seen[i] = 1; px[i * 4 + 3] = 0; }); }
  // возвращаем белые области, которые со всех четырёх сторон окружены рисунком (морда барса, грудь, живот):
  // заливка фона могла просочиться туда через тонкие щели между усами
  { const op = i => px[i * 4 + 3] > 8, L = new Int32Array(w * h), Rr = new Int32Array(w * h), U = new Int32Array(w * h), D = new Int32Array(w * h);
    for (let y = 0; y < h; y++) { let l = 0; for (let x = 0; x < w; x++) { const i = y * w + x; if (op(i)) l = 1; L[i] = l; } let r = 0; for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (op(i)) r = 1; Rr[i] = r; } }
    for (let x = 0; x < w; x++) { let u = 0; for (let y = 0; y < h; y++) { const i = y * w + x; if (op(i)) u = 1; U[i] = u; } let dd = 0; for (let y = h - 1; y >= 0; y--) { const i = y * w + x; if (op(i)) dd = 1; D[i] = dd; } }
    for (let i = 0; i < w * h; i++) if (!op(i) && L[i] && Rr[i] && U[i] && D[i] && orig[i * 4 + 3] > 0) { px[i * 4 + 3] = orig[i * 4 + 3]; } }
  let a = w, b = h, c = 0, e = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 8) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); e = Math.max(e, y); }
  cx.putImageData(d, 0, 0);
  const tw = c - a + 1, th = e - b + 1, sc = outH / th, out = document.createElement('canvas');
  out.width = Math.round(tw * sc); out.height = outH;
  out.getContext('2d').drawImage(cv, a, b, tw, th, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}
function face(img, [fx, fy], r) {
  const kx = img.naturalWidth / 2000, ky = img.naturalHeight / 1500, cv = document.createElement('canvas'); cv.width = cv.height = 180;
  const cx = cv.getContext('2d'); cx.beginPath(); cx.arc(90, 90, 90, 0, Math.PI * 2); cx.clip();
  cx.drawImage(img, (fx - r) * kx, (fy - r) * ky, 2 * r * kx, 2 * r * ky, 0, 0, 180, 180);
  return cv.toDataURL('image/png');
}
async function boot() {
  titleScene(); show('title');
  const ld = $('#tload');
  try {
    const list = Object.entries(SHEETS);
    for (let n = 0; n < list.length; n++) {
      const [h, src] = list[n], img = await loadImg(src), cfg = CUT[h];
      ld.textContent = `Загрузка… ${Math.round((n + 1) / (list.length + 1) * 100)}%`;
      SPR[h + '_c'] = cutOut(img, cfg.c); SPR[h + '_m'] = cutOut(img, cfg.m);
      cfg.e.forEach((pt, i) => SPR[h + '_e' + i] = face(img, pt, cfg.r));
    }
    for (const [k, src] of Object.entries(EXTRA)) { try { SPR[k] = cutOut(await loadImg(src)); } catch (e) { /* нет файла: остаётся вырезка из листа */ } }
  } catch (err) {
    const tainted = err && err.name === 'SecurityError';
    ld.innerHTML = `<b style="color:var(--red)">Картинки не загрузились.</b> ${tainted
      ? 'Браузер не даёт обработать картинки, когда игра открыта двойным кликом по файлу. Запустите её через Live Server: кнопка «Go Live» в VS Code.'
      : `Не найден файл <code>${esc(err)}</code>. Положите картинки в папку <code>img</code> рядом с index.html и проверьте имена файлов.`}`;
    return;
  }
  ld.textContent = '';
  titleActs(); if (!Analytics.asked()) setTimeout(() => { if (!Analytics.asked() && !$('#sheet').classList.contains('on')) consentScreen(); }, 600);
}
const sndIco = on => on ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>' : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
$('#snd').innerHTML = sndIco(SND.on); $('#snd').onclick = () => { const v = SND.toggle(); $('#snd').innerHTML = sndIco(v); $('#snd').setAttribute('aria-label', v ? 'Выключить звук' : 'Включить звук'); };
boot();
}
