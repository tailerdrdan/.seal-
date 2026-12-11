// ===== Генератор NPC: свои звери, не похожие на героев =====
// Рисуется кодом в SVG в том же стиле (толстый серый контур, плоские цвета, большие глаза).
// npcImg(key, role, emo, face) → data-URL картинки. emo: 0 радость, 1 тревога, 2 раздумье. face=true — круглый портрет.

const NPC_SPECIES = {
  fox:    { name: 'Лиса',    fur: '#e07a3a', belly: '#fff3e3', dark: '#9a4a1e', ears: 'pointy', muzzle: 'fox' },
  bear:   { name: 'Медведь', fur: '#8a5a3b', belly: '#c9a079', dark: '#5e3c25', ears: 'round',  muzzle: 'bear' },
  marmot: { name: 'Сурок',   fur: '#b98a5a', belly: '#ead4ab', dark: '#7d5a36', ears: 'tiny',   muzzle: 'marmot' },
  owl:    { name: 'Сова',    fur: '#8d7a66', belly: '#ece0c8', dark: '#5f4f40', ears: 'tufts',  muzzle: 'owl' },
  hare:   { name: 'Заяц',    fur: '#cbbfab', belly: '#fbf8f1', dark: '#8f8371', ears: 'long',   muzzle: 'hare' },
  ram:    { name: 'Архар',   fur: '#dccfb6', belly: '#f4ecdc', dark: '#9b876a', ears: 'horns',  muzzle: 'ram' },
};
const NPC_KEYS = Object.keys(NPC_SPECIES);

// одежда по профессии: [цвет одежды, головной убор, аксессуар, длина]
function npcOutfit(role) {
  const r = (role || '').toLowerCase();
  const has = (...w) => w.some(x => r.includes(x));
  if (has('предлагает')) return { c: '#2d2d35', hat: 'none', acc: 'shades', long: 0, tie: '#c9a227' };
  if (has('министерств', 'мэрия', 'госстрой', 'агентство')) return { c: '#34405a', hat: 'none', acc: 'none', long: 0, tie: '#c8603f' };
  if (has('врач', 'доктор')) return { c: '#ffffff', hat: 'none', acc: 'stetho', long: 1 };
  if (has('инженер', 'мастер')) return { c: '#3d6fa8', hat: 'helmet', acc: 'none', long: 0 };
  if (has('егерь')) return { c: '#55703f', hat: 'ranger', acc: 'none', long: 0 };
  if (has('эколог', 'ботаник')) return { c: '#5f9b4e', hat: 'none', acc: 'leaf', long: 0 };
  if (has('водител')) return { c: '#d0702c', hat: 'cap', acc: 'none', long: 0 };
  if (has('студент')) return { c: '#7a5cc0', hat: 'none', acc: 'hood', long: 0 };
  if (has('учительн')) return { c: '#b65a6a', hat: 'none', acc: 'glasses', long: 0 };
  if (has('профессор', 'сейсмолог', 'учён')) return { c: '#8a6a4a', hat: 'none', acc: 'glasses', long: 1 };
  if (has('торговк', 'продав')) return { c: '#d9a63c', hat: 'scarf', acc: 'apron', long: 0 };
  if (has('художник', 'граффит')) return { c: '#2f8fa8', hat: 'beret', acc: 'paint', long: 0 };
  if (has('журналист')) return { c: '#6c7a86', hat: 'none', acc: 'press', long: 0 };
  return { c: '#7c9cb8', hat: 'none', acc: 'none', long: 0 };
}

function npcHash(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function npcSpecies(key) { return NPC_KEYS[npcHash(key) % NPC_KEYS.length]; }

const NPC_CACHE = {};
function npcImg(key, role, emo = 1, face = false) {
  const id = [key, role, emo, face].join('|');
  if (NPC_CACHE[id]) return NPC_CACHE[id];
  const svg = npcSvg(npcSpecies(key), npcOutfit(role), emo, face);
  return NPC_CACHE[id] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function npcSvg(spKey, o, emo, face) {
  const sp = NPC_SPECIES[spKey], L = '#5b5f6b';
  const st = `stroke="${L}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
  const thin = `stroke="${L}" stroke-width="3" stroke-linecap="round" fill="none"`;
  const sleeve = o.long !== undefined ? o.c : sp.fur;
  let s = '';
  // хвост
  if (spKey === 'fox') s += `<path d="M140 250 C185 245 196 200 178 175 C170 205 155 225 135 232Z" fill="${sp.fur}" ${st}/><path d="M178 175 C190 190 188 205 182 214 C176 200 174 190 178 175Z" fill="#fff"/>`;
  if (spKey === 'marmot' || spKey === 'bear') s += `<ellipse cx="146" cy="262" rx="14" ry="10" fill="${sp.dark}" ${st}/>`;
  // лапы-ноги
  s += `<ellipse cx="76" cy="281" rx="22" ry="10" fill="${sp.dark}" ${st}/><ellipse cx="124" cy="281" rx="22" ry="10" fill="${sp.dark}" ${st}/>`;
  // тело
  s += `<path d="M100 138 C58 138 46 190 50 232 C53 268 72 284 100 284 C128 284 147 268 150 232 C154 190 142 138 100 138Z" fill="${sp.fur}" ${st}/>`;
  s += `<ellipse cx="100" cy="230" rx="31" ry="44" fill="${sp.belly}"/>`;
  if (spKey === 'owl') s += [0, 1, 2].map(i => `<path d="M86 ${208 + i * 18} l7 6 l7 -6 M100 ${208 + i * 18} l7 6 l7 -6" ${thin} stroke-width="2.5"/>`).join('');
  // одежда
  const bottom = o.long ? 268 : 238;
  s += `<path d="M64 158 C74 148 126 148 136 158 L147 ${bottom} C122 ${bottom + 10} 78 ${bottom + 10} 53 ${bottom}Z" fill="${o.c}" ${st}/>`;
  if (o.long) s += `<path d="M100 160 V${bottom + 6}" ${thin}/>`;
  if (o.tie) s += `<path d="M93 152 L107 152 L104 162 L109 200 L100 210 L91 200 L96 162Z" fill="${o.tie}" ${st} stroke-width="3"/>`;
  if (o.acc === 'apron') s += `<path d="M76 176 H124 L128 236 C110 242 90 242 72 236Z" fill="#fbf3dc" ${st} stroke-width="3"/><path d="M88 200 h24" ${thin}/>`;
  if (o.acc === 'stetho') s += `<path d="M84 154 C78 190 96 200 104 196 M116 154 C120 175 112 192 104 196" ${thin} stroke="#3b4250"/><circle cx="104" cy="200" r="6" fill="#b9c2cc" ${st} stroke-width="2.5"/><path d="M66 190 h18" stroke="#c8433c" stroke-width="5"/>`;
  if (o.acc === 'paint') s += `<circle cx="80" cy="190" r="5" fill="#e5b62b"/><circle cx="118" cy="205" r="6" fill="#d0453f"/><circle cx="96" cy="222" r="4" fill="#5fb86b"/><circle cx="125" cy="178" r="4" fill="#fff"/>`;
  if (o.acc === 'press') s += `<rect x="108" y="176" width="24" height="16" rx="2" fill="#fff" ${st} stroke-width="2.5"/><path d="M113 184 h14" ${thin} stroke-width="2"/>`;
  if (o.acc === 'leaf') s += `<path d="M118 176 C130 168 138 176 132 188 C124 190 118 184 118 176Z" fill="#9bd07a" ${st} stroke-width="2.5"/>`;
  if (o.acc === 'hood') s += `<path d="M68 156 C80 140 120 140 132 156 C120 166 80 166 68 156Z" fill="${o.c}" ${st} stroke-width="3"/><path d="M92 164 v18 M108 164 v18" ${thin} stroke="#fff"/>`;
  if (o.tie === '#c9a227') s += `<path d="M80 166 C90 182 110 182 120 166" stroke="#e5c24a" stroke-width="4" fill="none"/>`;
  // руки
  s += `<path d="M60 170 C40 192 38 224 47 240 C53 249 64 245 66 233 C68 214 70 194 72 180Z" fill="${spKey === 'owl' ? sp.fur : sleeve}" ${st}/><circle cx="54" cy="241" r="9" fill="${sp.fur}" ${st} stroke-width="3"/>`;
  s += `<path d="M140 170 C160 192 162 224 153 240 C147 249 136 245 134 233 C132 214 130 194 128 180Z" fill="${spKey === 'owl' ? sp.fur : sleeve}" ${st}/><circle cx="146" cy="241" r="9" fill="${sp.fur}" ${st} stroke-width="3"/>`;
  // уши / рога (до головы)
  if (sp.ears === 'pointy') s += `<path d="M52 70 L60 16 L96 46Z" fill="${sp.fur}" ${st}/><path d="M148 70 L140 16 L104 46Z" fill="${sp.fur}" ${st}/><path d="M60 24 L66 40 L76 34Z M140 24 L134 40 L124 34Z" fill="#3a2a22"/>`;
  if (sp.ears === 'round') s += `<circle cx="56" cy="50" r="19" fill="${sp.fur}" ${st}/><circle cx="144" cy="50" r="19" fill="${sp.fur}" ${st}/><circle cx="56" cy="50" r="9" fill="${sp.belly}"/><circle cx="144" cy="50" r="9" fill="${sp.belly}"/>`;
  if (sp.ears === 'tiny') s += `<circle cx="60" cy="56" r="11" fill="${sp.fur}" ${st}/><circle cx="140" cy="56" r="11" fill="${sp.fur}" ${st}/>`;
  if (sp.ears === 'long') s += `<ellipse cx="78" cy="22" rx="13" ry="40" fill="${sp.fur}" ${st} transform="rotate(-10 78 22)"/><ellipse cx="122" cy="22" rx="13" ry="40" fill="${sp.fur}" ${st} transform="rotate(10 122 22)"/><ellipse cx="78" cy="24" rx="6" ry="28" fill="#f2c4c4" transform="rotate(-10 78 24)"/><ellipse cx="122" cy="24" rx="6" ry="28" fill="#f2c4c4" transform="rotate(10 122 24)"/>`;
  if (sp.ears === 'tufts') s += `<path d="M50 60 L52 26 L78 46Z" fill="${sp.dark}" ${st}/><path d="M150 60 L148 26 L122 46Z" fill="${sp.dark}" ${st}/>`;
  if (sp.ears === 'horns') s += `<path d="M66 60 C30 40 20 90 44 104 C58 112 66 96 56 88 C48 82 44 70 62 72" fill="none" stroke="#a88c63" stroke-width="13" stroke-linecap="round"/><path d="M134 60 C170 40 180 90 156 104 C142 112 134 96 144 88 C152 82 156 70 138 72" fill="none" stroke="#a88c63" stroke-width="13" stroke-linecap="round"/>`;
  // голова
  s += `<circle cx="100" cy="96" r="56" fill="${sp.fur}" ${st}/>`;
  if (spKey === 'ram') s += [62, 82, 100, 118, 138].map((x, i) => `<circle cx="${x}" cy="${48 + (i % 2) * 6}" r="11" fill="#efe6d4" ${st} stroke-width="3"/>`).join('');
  // морда
  if (sp.muzzle === 'fox') s += `<path d="M56 104 C70 130 88 140 100 140 C112 140 130 130 144 104 C130 112 112 112 100 100 C88 112 70 112 56 104Z" fill="#fff6ea"/>`;
  if (sp.muzzle === 'bear') s += `<ellipse cx="100" cy="118" rx="26" ry="20" fill="${sp.belly}"/>`;
  if (sp.muzzle === 'marmot') s += `<ellipse cx="100" cy="118" rx="24" ry="18" fill="${sp.belly}"/><rect x="94" y="124" width="12" height="11" rx="2" fill="#fff" ${st} stroke-width="2.5"/>`;
  if (sp.muzzle === 'owl') s += `<circle cx="78" cy="94" r="22" fill="${sp.belly}"/><circle cx="122" cy="94" r="22" fill="${sp.belly}"/>`;
  if (sp.muzzle === 'hare') s += `<ellipse cx="100" cy="118" rx="20" ry="15" fill="${sp.belly}"/>`;
  if (sp.muzzle === 'ram') s += `<ellipse cx="100" cy="112" rx="30" ry="28" fill="#d8c3a2"/>`;
  // глаза
  const eye = (x, dx) => `<ellipse cx="${x + dx}" cy="94" rx="9" ry="11" fill="#17161b"/><circle cx="${x + dx + 3}" cy="90" r="3.4" fill="#fff"/>`;
  if (emo === 0) s += `<path d="M70 96 Q79 84 88 96 M112 96 Q121 84 130 96" ${thin} stroke="#17161b" stroke-width="4.5"/>`;
  else if (emo === 1) s += eye(79, 0) + eye(121, 0) + `<path d="M68 78 L88 72 M112 72 L132 78" ${thin} stroke-width="4"/>`;
  else s += eye(79, 4) + eye(121, 4) + `<path d="M68 76 L88 76 M112 70 L132 76" ${thin} stroke-width="4"/>`;
  // нос / клюв
  if (sp.muzzle === 'owl') s += `<path d="M92 108 L108 108 L100 124Z" fill="#f2b23a" ${st} stroke-width="3"/>`;
  else s += `<ellipse cx="100" cy="${sp.muzzle === 'fox' ? 118 : 110}" rx="${sp.muzzle === 'bear' ? 11 : 8}" ry="${sp.muzzle === 'bear' ? 8 : 6}" fill="${sp.muzzle === 'hare' ? '#e88f9a' : '#2a2226'}"/>`;
  // рот
  const my = sp.muzzle === 'fox' ? 128 : sp.muzzle === 'owl' ? 130 : 124;
  if (emo === 0) s += `<path d="M88 ${my} Q100 ${my + 16} 112 ${my}Z" fill="#7a2a33" ${st} stroke-width="3"/><path d="M95 ${my + 7} Q100 ${my + 12} 105 ${my + 7}" fill="#e88f9a"/>`;
  else if (emo === 1) s += `<path d="M90 ${my + 6} Q100 ${my - 3} 110 ${my + 6}" ${thin}/>`;
  else s += `<path d="M93 ${my + 3} L110 ${my}" ${thin}/>`;
  // головные уборы и очки
  if (o.hat === 'helmet') s += `<path d="M48 70 Q52 26 100 24 Q148 26 152 70Z" fill="#f0a028" ${st}/><path d="M40 70 H160" ${st} stroke-width="7"/><path d="M100 26 V68" ${thin}/>`;
  if (o.hat === 'cap') s += `<path d="M52 66 Q56 30 100 30 Q144 30 148 66Z" fill="${o.c}" ${st}/><path d="M100 66 Q140 60 168 70 Q150 78 100 72Z" fill="${o.c}" ${st}/>`;
  if (o.hat === 'beret') s += `<ellipse cx="92" cy="48" rx="50" ry="17" fill="#c8433c" ${st} transform="rotate(-8 92 48)"/><circle cx="92" cy="30" r="5" fill="#c8433c" ${st} stroke-width="3"/>`;
  if (o.hat === 'scarf') s += `<path d="M44 100 C40 40 160 40 156 100 C150 70 130 52 100 52 C70 52 50 70 44 100Z" fill="#c8433c" ${st}/><circle cx="80" cy="60" r="3" fill="#fbf3dc"/><circle cx="110" cy="56" r="3" fill="#fbf3dc"/><circle cx="132" cy="66" r="3" fill="#fbf3dc"/>`;
  if (o.hat === 'ranger') s += `<ellipse cx="100" cy="60" rx="70" ry="13" fill="#7a6a45" ${st}/><path d="M68 60 Q70 26 100 26 Q130 26 132 60Z" fill="#7a6a45" ${st}/><path d="M68 52 H132" stroke="#4b3f28" stroke-width="5"/>`;
  if (o.acc === 'glasses') s += `<circle cx="79" cy="94" r="16" ${thin} stroke="#2a2226"/><circle cx="121" cy="94" r="16" ${thin} stroke="#2a2226"/><path d="M95 94 H105" ${thin} stroke="#2a2226"/>`;
  if (o.acc === 'shades') s += `<path d="M62 86 H96 L92 102 H68Z M104 86 H138 L132 102 H108Z" fill="#17161b"/><path d="M96 90 H104" stroke="#17161b" stroke-width="4"/>`;
  const vb = face ? '36 20 128 128' : '0 -30 200 330';
  const bg = face ? `<circle cx="100" cy="84" r="64" fill="#dfe8ef"/>` : `<ellipse cx="100" cy="290" rx="62" ry="7" fill="rgba(0,0,0,.12)"/>`;
  const clip = face ? `<clipPath id="c"><circle cx="100" cy="84" r="64"/></clipPath>` : '';
  s = npcDedupe(s);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${face ? 180 : 200}" height="${face ? 180 : 330}"><defs>${clip}</defs>${bg}<g${face ? ' clip-path="url(#c)"' : ''}>${s}</g></svg>`;
}

// в SVG атрибут не может повторяться: оставляем последнее значение
function npcDedupe(str) {
  return str.replace(/<([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g, (m, tag, attrs, sl) => {
    const map = new Map(); attrs.replace(/([\w:-]+)="([^"]*)"/g, (_, k, v) => { map.delete(k); map.set(k, v); });
    return `<${tag}${[...map].map(([k, v]) => ` ${k}="${v}"`).join('')}${sl ? '/' : ''}>`;
  });
}
