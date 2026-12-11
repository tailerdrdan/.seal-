/**
 * Google Apps Script для анонимной статистики «Мэр-Тюлень».
 * Принимает пачку событий (POST, JSON), проверяет их и дописывает строки в лист events (или test).
 * Инструкция по установке — в файле АНАЛИТИКА.md.
 */
const MAX_BATCH = 50;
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
// все столбцы таблицы по порядку
const COLUMNS = COMMON.concat(['language', 'granted', 'location_id', 'source', 'problem_id', 'npc_id', 'decision', 'solution_id',
  'cost', 'points', 'attempt_no', 'score_percent', 'passed', 'attempts_total', 'fish_spent', 'duration_sec']);
const NUMERIC = ['cost', 'points', 'attempt_no', 'score_percent', 'attempts_total', 'fish_spent', 'duration_sec'];
const BOOL = ['granted', 'passed'];
const ENUMS = { source: ['map', 'minimap', 'visible', 'npc'], decision: ['accept', 'decline', 'invest', 'skip'] };

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const events = Array.isArray(body.events) ? body.events : [];
    if (!events.length || events.length > MAX_BATCH) return reply(false, 'bad batch size');
    const sheetName = body.sheet === 'test' ? 'test' : 'events';
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      const sh = sheet_(sheetName);
      const seen = seenIds_(sh);
      const rows = [];
      events.forEach(ev => { const row = validate_(ev); if (row && !seen[ev.event_id]) { seen[ev.event_id] = 1; rows.push(row); } });
      if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, COLUMNS.length).setValues(rows);
      return reply(true, 'saved ' + rows.length);
    } finally { lock.releaseLock(); }
  } catch (err) { return reply(false, 'error'); }
}
function doGet() { return reply(true, 'ok'); }

// Проверка одного события: белый список имён, типы и длина полей. Лишние поля игнорируются. IP и заголовки не пишутся.
function validate_(ev) {
  if (!ev || typeof ev !== 'object' || !EVENTS[ev.event_name]) return null;
  const allowed = COMMON.concat(EVENTS[ev.event_name]);
  const row = [];
  for (const col of COLUMNS) {
    if (allowed.indexOf(col) < 0 || ev[col] === undefined) { row.push(''); continue; }
    let v = ev[col];
    if (NUMERIC.indexOf(col) >= 0) { v = Number(v); if (!isFinite(v) || v < 0 || v > 100000) return null; }
    else if (BOOL.indexOf(col) >= 0) { if (typeof v !== 'boolean') return null; }
    else { v = String(v); if (v.length > 64 || !/^[\w\-.:]*$/.test(v)) return null; if (ENUMS[col] && ENUMS[col].indexOf(v) < 0) return null; }
    row.push(v);
  }
  if (!ev.event_id || !ev.anon_id) return null;
  return row;
}
function sheet_(name) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(COLUMNS); sh.setFrozenRows(1); }
  return sh;
}
function seenIds_(sh) {
  const n = sh.getLastRow() - 1, map = {};
  if (n > 0) sh.getRange(2, 1, n, 1).getValues().forEach(r => map[r[0]] = 1);
  return map;
}
function reply(ok, msg) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok, message: msg })).setMimeType(ContentService.MimeType.JSON);
}

/**
 * Лист summary: сводка. Запускайте вручную (Выполнить → buildSummary) или поставьте триггер «раз в час».
 */
function buildSummary() {
  const ss = SpreadsheetApp.getActive(), src = ss.getSheetByName('events');
  if (!src || src.getLastRow() < 2) return;
  const data = src.getRange(2, 1, src.getLastRow() - 1, COLUMNS.length).getValues();
  const c = name => COLUMNS.indexOf(name);
  const players = {}, perAnon = {}, funnel = {}, sols = {}, games = {};
  const F = p => funnel[p] = funnel[p] || { seen: 0, dialog: 0, accept: 0, invest: 0, solved: 0 };
  data.forEach(r => {
    const ev = r[c('event_name')], p = r[c('problem_id')], a = r[c('anon_id')];
    players[a] = 1; perAnon[a] = (perAnon[a] || 0) + 1;
    if (ev === 'problem_seen') F(p).seen++;
    if (ev === 'dialog_started') F(p).dialog++;
    if (ev === 'choice1' && r[c('decision')] === 'accept') F(p).accept++;
    if (ev === 'choice2' && r[c('decision')] === 'invest') F(p).invest++;
    if (ev === 'problem_solved') F(p).solved++;
    if (ev === 'solution_selected') { const k = p + ' / ' + r[c('solution_id')]; sols[k] = (sols[k] || 0) + 1; }
    if (ev === 'minigame_finished') { const g = games[p] = games[p] || { n: 0, sum: 0, att: 0, pass: 0 }; g.n++; g.sum += Number(r[c('score_percent')]) || 0; g.att = Math.max(g.att, Number(r[c('attempt_no')]) || 0); if (r[c('passed')] === true) g.pass++; }
  });
  let sh = ss.getSheetByName('summary'); if (!sh) sh = ss.insertSheet('summary'); sh.clear();
  const out = [['Уникальных игроков', Object.keys(players).length, '', '', '', ''], ['', '', '', '', '', ''],
    ['Воронка по проблемам: problem_id', 'увидели', 'начали диалог', 'согласились', 'инвестировали', 'решили']];
  Object.keys(funnel).sort((x, y) => funnel[y].seen - funnel[x].seen).forEach(p => { const f = funnel[p]; out.push([p, f.seen, f.dialog, f.accept, f.invest, f.solved]); });
  out.push(['', '', '', '', '', ''], ['Популярность решений: проблема / решение', 'выбрали', '', '', '', '']);
  Object.keys(sols).sort((x, y) => sols[y] - sols[x]).forEach(k => out.push([k, sols[k], '', '', '', '']));
  out.push(['', '', '', '', '', ''], ['Мини-игры: problem_id', 'сыграно', 'средний результат, %', 'успешно', 'макс. попыток', '']);
  Object.keys(games).forEach(p => { const g = games[p]; out.push([p, g.n, Math.round(g.sum / g.n), g.pass, g.att, '']); });
  out.push(['', '', '', '', '', ''], ['Проверка на аномалии: anon_id с > 2000 событий', '', '', '', '', '']);
  Object.keys(perAnon).filter(a => perAnon[a] > 2000).forEach(a => out.push([a, perAnon[a], '', '', '', '']));
  sh.getRange(1, 1, out.length, 6).setValues(out);
}
