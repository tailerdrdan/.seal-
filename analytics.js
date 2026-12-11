// =====================================================================
// Анонимная статистика «Мэр-Тюлень» (по ТЗ «анонимная статистика»)
// Игра вызывает только Analytics.track(...). Куда уходят данные, знает только этот файл:
// чтобы перейти, например, на Firebase, достаточно переписать send().
// =====================================================================
const Analytics = (() => {
  // ---------- НАСТРОЙКИ ----------
  const CONFIG = {
    // Адрес веб-приложения Google Apps Script (см. файл АНАЛИТИКА.md). Пока пусто — ничего не отправляется,
    // события копятся в локальной очереди (до 500) и уйдут, когда адрес появится.
    ENDPOINT: '',
    // Тестовый режим: события пишутся в консоль и уходят на лист test, а не events. Можно включить, добавив ?debug=1 к адресу.
    DEBUG: /[?&]debug=1/.test(location.search),
    APP_VERSION: '1.4.0',
    QUEUE_LIMIT: 500, BATCH: 20, EVERY_MS: 10000,
  };
  const K = { id: 'mayor-anon-id', consent: 'mayor-consent', queue: 'mayor-an-queue' };

  // ---------- белый список событий и их полей (раздел 5 ТЗ) ----------
  const COMMON = ['event_id', 'anon_id', 'session_id', 'timestamp_utc', 'event_name', 'app_version'];
  const EVENTS = {
    session_start: ['language'],
    consent_set: ['granted'],
    location_opened: ['location_id', 'source'],
    problem_seen: ['problem_id', 'location_id', 'source'],
    dialog_started: ['problem_id', 'npc_id'],
    choice1: ['problem_id', 'decision'],
    arguments_viewed: ['problem_id'],
    choice2: ['problem_id', 'decision'],
    solution_selected: ['problem_id', 'solution_id', 'cost', 'points'],
    minigame_started: ['problem_id', 'solution_id', 'attempt_no'],
    minigame_finished: ['problem_id', 'attempt_no', 'score_percent', 'passed'],
    problem_solved: ['problem_id', 'attempts_total', 'fish_spent'],
    session_end: ['duration_sec'],
  };

  // ---------- идентификаторы из ТЗ (латиница, нижний регистр) ----------
  const LOC_ID = { tec: 'tpp', landfill: 'landfill', academy: 'academy_of_sciences', alatoo: 'ala_too_square', alaarcha: 'lower_ala_archa',
    dordoi: 'dordoi', osh: 'osh_bazaar', botan: 'botanical_garden', ordo: 'yntymak_ordo', hosp: 'hospitals', minzdrav: 'health_ministry',
    minobr: 'education_ministry', oak: 'park', reserv: 'reservoirs', dug1: 'dug_up_streets', dug2: 'dug_up_streets', mall: 'shopping_center',
    chui: 'chui_avenue', pobeda: 'victory_square', opera: 'opera_theatre', con: 'public_service_center', tech: 'high_tech_park', shelter: 'animal_shelter' };
  const PROB_ID = { smog: 'smog', tecfail: 'energy', outage: 'blackouts', trash: 'garbage', traffic: 'traffic_jams', nightbus: 'night_buses',
    dug: 'road_closures', heat: 'heat', water: 'water_leaks', poach: 'poaching', schools: 'education', hosp: 'hospital_queues', prices: 'food_prices',
    housing: 'housing_prices', science: 'science', art: 'vandalism', tender: 'corruption', jam: 'traffic_lights', cleanup: 'holiday_litter',
    culture: 'culture', docs: 'migrants', net: 'internet', strays: 'animal_culling', swim: 'unsafe_swimming' };
  const locId = id => LOC_ID[id] || String(id).toLowerCase();
  const probId = id => PROB_ID[id] || String(id).toLowerCase();

  // ---------- утилиты: ничего из этого не должно ломать игру ----------
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
  const uuid = () => { try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    const b = new Uint8Array(16); try { crypto.getRandomValues(b); } catch (e) { for (let i = 0; i < 16; i++) b[i] = Math.random() * 256 | 0; }
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; };
  const clean = v => typeof v === 'boolean' || typeof v === 'number' ? (Number.isFinite(v) || typeof v === 'boolean' ? v : 0) : String(v ?? '').replace(/[^\w\-.:]/g, '_').slice(0, 64);

  let session = uuid(), started = Date.now(), timer = 0, sending = false;
  const anonId = () => { let id = ls.get(K.id); if (!id) { id = uuid(); ls.set(K.id, id); } return id; };
  const consent = () => ls.get(K.consent) === '1';
  const asked = () => ls.get(K.consent) !== null;
  const readQ = () => { try { return JSON.parse(ls.get(K.queue) || '[]'); } catch (e) { return []; } };
  const writeQ = q => ls.set(K.queue, JSON.stringify(q.slice(-CONFIG.QUEUE_LIMIT)));

  // ---------- отправка: одна точка, легко заменить ----------
  async function send(batch) {
    if (!CONFIG.ENDPOINT) return false; // адрес ещё не настроен — оставляем в очереди
    // text/plain — «простой» запрос без предварительной проверки CORS; Apps Script читает тело как JSON
    await fetch(CONFIG.ENDPOINT, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ sheet: CONFIG.DEBUG ? 'test' : 'events', events: batch }) });
    return true; // ответ при no-cors не читается; при отсутствии сети fetch бросит ошибку и пачка останется
  }
  async function flush() {
    try {
      if (!consent() || sending || !navigator.onLine) return; let q = readQ(); if (!q.length) return; sending = true;
      while (q.length) { const batch = q.slice(0, CONFIG.BATCH); if (!(await send(batch))) break; q = readQ().filter(e => !batch.some(b => b.event_id === e.event_id)); writeQ(q); }
    } catch (e) { /* сеть или таблица недоступны — попробуем позже, игроку ничего не показываем */ }
    sending = false;
  }

  function track(name, params = {}) {
    try {
      if (!EVENTS[name] || !consent()) return; // без согласия событие даже не попадает в очередь
      const ev = { event_id: uuid(), anon_id: anonId(), session_id: session, timestamp_utc: new Date().toISOString(), event_name: name, app_version: CONFIG.APP_VERSION };
      for (const f of EVENTS[name]) { let v = params[f]; if (v === undefined) continue;
        if (f === 'location_id') v = locId(v); if (f === 'problem_id') v = probId(v); ev[f] = clean(v); }
      if (CONFIG.DEBUG) console.log('[analytics]', ev);
      const q = readQ(); q.push(ev); writeQ(q);
      if (q.length >= CONFIG.BATCH) flush();
    } catch (e) { /* аналитика никогда не ломает игру */ }
  }
  function setConsent(granted) {
    try {
      const was = consent(); ls.set(K.consent, granted ? '1' : '0');
      if (granted) { track('consent_set', { granted: true }); if (!was) track('session_start', { language: (navigator.language || 'ru').slice(0, 5) }); flush(); }
      else ls.del(K.queue); // отказ: неотправленная очередь удаляется, новые события не пишутся
    } catch (e) {}
  }
  function resetId() { ls.del(K.id); ls.del(K.queue); session = uuid(); }
  function init() {
    try {
      if (consent()) track('session_start', { language: (navigator.language || 'ru').slice(0, 5) });
      clearInterval(timer); timer = setInterval(flush, CONFIG.EVERY_MS);
      addEventListener('online', flush);
      const end = () => { if (!consent() || end.done) return; end.done = 1; track('session_end', { duration_sec: Math.round((Date.now() - started) / 1000) }); flush(); };
      addEventListener('pagehide', end);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') end(); else if (end.done) { end.done = 0; session = uuid(); started = Date.now(); if (consent()) track('session_start', { language: (navigator.language || 'ru').slice(0, 5) }); } });
    } catch (e) {}
  }
  return { init, track, setConsent, flush, resetId, consent, asked, anonId, get queued() { return readQ().length; }, CONFIG };
})();
Analytics.init();
