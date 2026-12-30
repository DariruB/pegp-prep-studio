'use strict';
/* ============================================================
   Geography Map Lab — offline Leaflet map + explore + quiz
   Covers the 20 official Geography map tasks (Θέματα 51–70).
   ============================================================ */

const GEO_GROUPS = {
  'city-island': { label: 'Cities / island capitals', color: '#bf5438' },
  'city': { label: 'Cities', color: '#d3773c' },
  'island': { label: 'Islands', color: '#2b8a6b' },
  'river': { label: 'Rivers', color: '#2e82ad' },
  'lagoon': { label: 'Lagoons', color: '#279c9e' },
  'lake': { label: 'Artificial lakes', color: '#3f72bb' },
  'volcano': { label: 'Volcano islands', color: '#d05f2f' },
  'waterfall': { label: 'Waterfall areas', color: '#3b92b1' },
  'marble': { label: 'Marble areas', color: '#927965' },
  'bridge': { label: 'Bridges', color: '#795a3e' },
  'region': { label: 'Regions / geographic areas', color: '#7e5aa1' },
  'citrus': { label: 'Citrus regional units', color: '#bd9424' },
  'spa': { label: 'Spa towns', color: '#ad5e88' },
  'port': { label: 'Ports', color: '#295e80' }
};
const GEO_GROUP_ORDER = Object.keys(GEO_GROUPS);
let GEO_MAP = { tasks: [], entities: [] };
let GEO_UNITS = null;
let GEO_REGIONS = [];
let GEO_UNIT_INFO = [];
let geoMapInstance = null;
let geoMarkerById = {};
const mapState = { mode: 'explore', layers: null, labels: false, selected: null, view: null, quiz: null, quizFilter: 'all', regions: true, units: false, worksheet: null, worksheetTask: null, wsView: null };

function ensureMapState() {
  if (!mapState.layers) mapState.layers = GEO_GROUP_ORDER.slice();
  if (mapState.quizFilter == null) mapState.quizFilter = 'all';
  if (mapState.regions === undefined) mapState.regions = true;
  if (mapState.units === undefined) mapState.units = false;
  if (mapState.regions && mapState.units) mapState.units = false;
  if (!state.geoQuiz) state.geoQuiz = {};
}
function geoEntity(id) { return (GEO_MAP.entities || []).find(e => e.id === id) || null; }
function geoTask(n) { return (GEO_MAP.tasks || []).find(t => t.n === Number(n)) || null; }
function geoRegionByPrefix(prefix) { return (GEO_REGIONS || []).find(r => r.id === String(prefix)) || null; }
function geoUnitInfo(id) { return (GEO_UNIT_INFO || []).find(u => u.id === String(id)) || null; }
function geoPrettyUnit(s) {
  s = String(s || '');
  if (!s) return '';
  return 'Π.Ε. ' + s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}
function geoBaseRadius(ent) { return ent.area ? 8 : 6; }
function geoMasteredCount() {
  return Object.values(state.geoQuiz || {}).filter(p => (p.best || 0) >= 2).length;
}
function geoInfoHtml(id) {
  const ent = id ? geoEntity(id) : null;
  if (!ent) {
    return `<div class="geo-info-empty"><div class="geo-info-ic">◎</div><strong>Tap a marker</strong><div class="small muted">Every dot is one of the places, rivers, lakes, bridges or regions tested in the official map tasks. Click it for its name and task.</div></div>`;
  }
  const rec = state.geoQuiz ? state.geoQuiz[ent.id] : null;
  const pills = ent.groups.map(g => `<span class="geo-info-pill" style="border-color:${GEO_GROUPS[g].color}55"><span class="geo-info-dot" style="background:${GEO_GROUPS[g].color}"></span>${esc(GEO_GROUPS[g].label)}</span>`).join('');
  return `<div class="eyebrow">Selected place</div>
    <div class="geo-info-title">${esc(ent.el)}</div>
    <div class="geo-info-en">${esc(ent.en)}</div>
    ${ent.altEl ? `<div class="small muted" style="margin-top:3px">Also: ${esc(ent.altEl)}</div>` : ''}
    <div class="geo-info-pills">${pills}</div>
    ${ent.note ? `<p class="small muted" style="margin-top:8px">${esc(ent.note)}</p>` : ''}
    ${ent.area ? `<p class="small muted" style="margin-top:8px">Area marker — approximate reference point for this region.</p>` : ''}
    ${ent.linear ? `<p class="small muted" style="margin-top:8px">The dot marks a reference point on the river, not its full course.</p>` : ''}
    <div class="small" style="margin-top:10px">Official map task${ent.tasks.length > 1 ? 's' : ''}: <strong>${ent.tasks.map(n => 'Q' + n).join(' · ')}</strong></div>
    ${rec ? `<div class="small muted" style="margin-top:3px">Map quiz so far: ${rec.correct || 0} correct · ${rec.wrong || 0} wrong · best streak ${rec.best || 0}</div>` : ''}
    <div class="btn-row" style="margin-top:11px"><button class="btn btn-outline btn-sm" data-action="practice-one" data-id="geo-${ent.tasks[0]}">Practice Q${ent.tasks[0]} →</button></div>`;
}
function geoInfoUpdate(id) {
  mapState.selected = id;
  const info = document.getElementById('geoInfo');
  if (info) info.innerHTML = geoInfoHtml(id);
  for (const ent of GEO_MAP.entities) {
    const m = geoMarkerById[ent.id];
    if (!m) continue;
    const on = ent.id === id;
    try {
      m.setStyle({ weight: on ? 3.4 : 1.5, color: on ? '#163e47' : '#ffffff', opacity: 1 });
      m.setRadius(on ? 10 : geoBaseRadius(ent));
      if (on && m.bringToFront) m.bringToFront();
    } catch (e) {}
  }
  const jump = document.getElementById('geoJump');
  if (jump) jump.value = id;
}
function geoFocusEntity(id) {
  const ent = geoEntity(id);
  if (!ent) return;
  for (const g of ent.groups) if (!mapState.layers.includes(g)) mapState.layers.push(g);
  mapState.selected = id;
  mapState.view = { center: [ent.lat, ent.lng], zoom: ent.area ? 7 : 8 };
  renderAll({ keepScroll: true });
}
function mapModeSet(mode) {
  ensureMapState();
  mapState.mode = mode;
  if (mode === 'quiz' && !mapState.quiz) mapState.quiz = createGeoQuiz(mapState.quizFilter);
  if (mode === 'worksheet' && !mapState.worksheet) {
    const n = geoTask(mapState.worksheetTask) ? mapState.worksheetTask : 63;
    mapState.worksheet = createGeoWorksheet(n);
    mapState.worksheetTask = n;
    mapState.wsView = null;
  }
  renderAll({ keepScroll: true });
}
function geoWorksheetOpen(n) {
  const task = geoTask(n);
  if (!task) return;
  mapState.mode = 'worksheet';
  mapState.worksheet = createGeoWorksheet(task.n);
  mapState.worksheetTask = task.n;
  mapState.wsView = null;
  go('#/map');
}
function mapToggleLayer(group) {
  ensureMapState();
  const i = mapState.layers.indexOf(group);
  if (i >= 0) mapState.layers.splice(i, 1);
  else mapState.layers.push(group);
  renderAll({ keepScroll: true });
}
function mapLayerSet(all) {
  ensureMapState();
  mapState.layers = all ? GEO_GROUP_ORDER.slice() : [];
  renderAll({ keepScroll: true });
}
function mapToggleLabels() {
  mapState.labels = !mapState.labels;
  renderAll({ keepScroll: true });
}
function mapToggleRegions() {
  mapState.regions = !mapState.regions;
  if (mapState.regions) mapState.units = false;
  renderAll({ keepScroll: true });
}
function mapToggleUnits() {
  mapState.units = !mapState.units;
  if (mapState.units) mapState.regions = false;
  renderAll({ keepScroll: true });
}
function mapResetView() {
  mapState.view = null;
  mapState.wsView = null;
  renderAll({ keepScroll: true });
}

/* ---------- quiz ---------- */
function geoQuizCandidates(item) {
  const target = geoEntity(item.target);
  const task = geoTask(item.task);
  let ids = task ? task.entityIds.slice() : [item.target];
  if (!ids.includes(item.target)) ids.push(item.target);
  const groups = new Set(target.groups);
  const extra = shuffle(GEO_MAP.entities.filter(e => !ids.includes(e.id) && e.groups.some(g => groups.has(g)))).slice(0, 3).map(e => e.id);
  return ids.concat(extra);
}
function createGeoQuiz(filter = 'all') {
  const tasks = filter === 'all' ? GEO_MAP.tasks.slice() : GEO_MAP.tasks.filter(t => String(t.n) === String(filter));
  const seen = new Set();
  let items = [];
  for (const t of tasks) {
    for (const id of t.entityIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      items.push({ target: id, task: t.n });
    }
  }
  items = shuffle(items);
  for (const it of items) it.candidates = geoQuizCandidates(it);
  return { filter: String(filter), items, i: 0, correct: 0, answered: 0, answeredFlag: false, chosen: null, isCorrect: null, finished: false, missed: [] };
}
function geoRecordQuizResult(id, correct) {
  ensureMapState();
  const rec = state.geoQuiz[id] || { seen: 0, correct: 0, wrong: 0, streak: 0, best: 0, last: 0 };
  rec.seen = (rec.seen || 0) + 1;
  rec.last = Date.now();
  if (correct) {
    rec.correct = (rec.correct || 0) + 1;
    rec.streak = (rec.streak || 0) + 1;
    rec.best = Math.max(rec.best || 0, rec.streak);
  } else {
    rec.wrong = (rec.wrong || 0) + 1;
    rec.streak = 0;
  }
  state.geoQuiz[id] = rec;
  bumpDay({ answered: 1, correct: correct ? 1 : 0 });
  const ent = geoEntity(id);
  logActivity('geo', 'Map quiz: ' + (ent ? ent.el : id), correct ? 'Correct' : 'Incorrect');
}
function mapQuizPick(id) {
  const q = mapState.quiz;
  if (!q || q.finished || q.answeredFlag) return;
  const it = q.items[q.i];
  if (!it) return;
  const ok = id === it.target;
  q.answeredFlag = true;
  q.chosen = id;
  q.isCorrect = ok;
  q.answered++;
  if (ok) q.correct++;
  else if (!q.missed.includes(it.target)) q.missed.push(it.target);
  geoRecordQuizResult(it.target, ok);
  renderAll({ keepScroll: true });
}
function mapQuizReveal() {
  const q = mapState.quiz;
  if (!q || q.finished || q.answeredFlag) return;
  const it = q.items[q.i];
  q.answeredFlag = true;
  q.chosen = null;
  q.isCorrect = false;
  q.answered++;
  if (!q.missed.includes(it.target)) q.missed.push(it.target);
  geoRecordQuizResult(it.target, false);
  renderAll({ keepScroll: true });
}
function mapQuizNext() {
  const q = mapState.quiz;
  if (!q || !q.answeredFlag || q.finished) return;
  if (q.i + 1 >= q.items.length) q.finished = true;
  else {
    q.i++;
    q.answeredFlag = false;
    q.chosen = null;
    q.isCorrect = null;
  }
  renderAll({ keepScroll: true });
}
function mapQuizRestart() {
  mapState.quiz = createGeoQuiz(mapState.quizFilter);
  mapState.mode = 'quiz';
  renderAll({ keepScroll: true });
}
function geoSetQuizFilter(value) {
  mapState.quizFilter = value;
  mapState.quiz = createGeoQuiz(value);
  mapState.mode = 'quiz';
  renderAll({ keepScroll: true });
}

/* ---------- Map worksheet: place dots, write names, check answers ---------- */
const GEO_EXTRA_ALIASES = {
  ionia: ['Ιόνια Νησιά', 'Ionian Islands', 'Heptanese'],
  mytilini: ['Λέσβος', 'Lesbos', 'Lesvos', 'Mytilini'],
  santorini: ['Θήρα', 'Thira', 'Thera'],
  dodecanese: ['Δωδεκάνησα', 'Dodecanese']
};
// Map-task prompts often list only the specific part of a name: e.g. "Μεσολογγίου"
// while the entity is stored as "Λιμνοθάλασσα Μεσολογγίου", or "Ευρίπου Χαλκίδας"
// while the entity is "Γέφυρα Ευρίπου Χαλκίδας". Treat these leading kind words as
// optional for name matching in both directions.
const GEO_KIND_PREFIX = /^(?:λιμνοθαλασσα|λιμνη|ποταμος|ποταμοι|νησος|νησι|νησιδα|βουνο|ορος|γεφυρα|χερσονησος|κολπος|λιμανι|πολη|περιοχη|δημος|νομος|ακρωτηριο|χωριο|παραλια)\s+/;
const GEO_REGION_ENTITY_PREFIX = {
  peloponnese: '10', ionia: '06', 'north-aegean': '11', 'west-macedonia': '03',
  epirus: '04', attica: '09', 'central-macedonia': '02', thessaly: '05', 'west-greece': '07'
};
const GEO_SPECIAL_UNITS = {
  dodecanese: ['1211', '1206', '1203', '1204'], // Rhodes, Kos, Kalymnos, Karpathos
  thrace: ['0102', '0106', '0105']               // Evros, Rodopi, Xanthi
};
const GEO_ENTITY_UNIT = { argolida: '1001', lakonia: '1004', aitoloakarnania: '0701', arta: '0401' };
const geoAliasCache = {};

function geoNormName(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\./g, '').replace(/ς/g, 'σ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}
function geoCleanInput(s) {
  let n = geoNormName(s);
  n = n.replace(/^(?:(?:η|ο|το|οι|τα|τους|τις)\s+)?(?:περιφερειακη ενοτητα|περιφερειακη ενοτητας|περιφερεια|regional unit|region|πε)\s+/, '');
  n = n.replace(GEO_KIND_PREFIX, '');
  return n;
}
function geoAliases(ent) {
  if (geoAliasCache[ent.id]) return geoAliasCache[ent.id];
  const raw = [ent.el, ent.en, ent.altEl || '', ...(GEO_EXTRA_ALIASES[ent.id] || [])];
  const pref = GEO_REGION_ENTITY_PREFIX[ent.id];
  if (pref) { const reg = geoRegionByPrefix(pref); if (reg) raw.push(reg.el, reg.en); }
  const arr = [];
  for (const s of raw) {
    for (const v of [s, ...String(s).split(/[()/,]+/)]) {
      const n = geoNormName(v);
      if (n && !arr.includes(n)) arr.push(n);
      const clean = geoCleanInput(v);
      if (clean && !arr.includes(clean)) arr.push(clean);
    }
  }
  geoAliasCache[ent.id] = arr;
  return arr;
}
function geoLev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}
function geoNameMatches(input, ent) {
  const n = geoCleanInput(input);
  if (!n) return false;
  const aliases = geoAliases(ent);
  for (const a of aliases) {
    if (n === a) return true;
    const len = Math.max(n.length, a.length);
    const allowed = len >= 11 ? 2 : len >= 5 ? 1 : 0;
    if (allowed && geoLev(n, a) <= allowed) return true;
  }
  if (n.includes(' ')) {
    const sorted = n.split(' ').sort().join(' ');
    for (const a of aliases) if (a.includes(' ') && a.split(' ').sort().join(' ') === sorted) return true;
  }
  return false;
}
function geoDistanceKm(lat1, lng1, lat2, lng2) {
  const rad = x => x * Math.PI / 180;
  const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function geoPointInRing(lat, lng, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if (((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
function geoPointInPolygon(lat, lng, rings) {
  if (!geoPointInRing(lat, lng, rings[0])) return false;
  for (let i = 1; i < rings.length; i++) if (geoPointInRing(lat, lng, rings[i])) return false;
  return true;
}
function geoPointInGeometry(lat, lng, g) {
  if (!g) return false;
  if (g.type === 'Polygon') return geoPointInPolygon(lat, lng, g.coordinates);
  if (g.type === 'MultiPolygon') return g.coordinates.some(rings => geoPointInPolygon(lat, lng, rings));
  return false;
}
function geoUnitAtPoint(lat, lng) {
  if (!GEO_UNITS) return null;
  for (const f of GEO_UNITS.features) if (geoPointInGeometry(lat, lng, f.geometry)) return String(f.properties.id);
  return null;
}
function geoWorksheetRadius(ent) {
  const g = ent.groups || [];
  if (g.includes('city-island')) return 40;
  if (g.includes('city')) return 18;
  if (g.includes('island')) return 30;
  if (g.includes('river')) return 70;
  if (g.includes('lagoon')) return 18;
  if (g.includes('lake')) return 22;
  if (g.includes('volcano')) return 25;
  if (g.includes('waterfall')) return 30;
  if (g.includes('marble')) return 32;
  if (g.includes('bridge')) return 8;
  if (g.includes('spa')) return 15;
  if (g.includes('port')) return 15;
  if (g.includes('citrus')) return 25;
  if (g.includes('region')) return 30;
  return 20;
}
function geoLocationOk(taskN, ent, lat, lng) {
  // Π.Ε. answers (Q68): anywhere inside that regional unit is accepted.
  if (taskN === 68 && GEO_ENTITY_UNIT[ent.id]) return geoUnitAtPoint(lat, lng) === GEO_ENTITY_UNIT[ent.id];
  // Regions / geographic departments (Q61–63): test polygon membership, with a small centre fallback.
  const pref = GEO_REGION_ENTITY_PREFIX[ent.id];
  if ((taskN === 61 || taskN === 62 || taskN === 63) && pref) {
    const uid = geoUnitAtPoint(lat, lng);
    return (!!uid && uid.slice(0, 2) === pref) || geoDistanceKm(lat, lng, ent.lat, ent.lng) <= 20;
  }
  const units = (taskN === 61 || taskN === 62 || taskN === 63) ? GEO_SPECIAL_UNITS[ent.id] : null;
  if (units) {
    const uid = geoUnitAtPoint(lat, lng);
    return (!!uid && units.includes(uid)) || geoDistanceKm(lat, lng, ent.lat, ent.lng) <= 25;
  }
  return geoDistanceKm(lat, lng, ent.lat, ent.lng) <= geoWorksheetRadius(ent);
}
function geoPermutations(arr, n) {
  const out = [], used = new Array(arr.length).fill(false), cur = [];
  const rec = () => {
    if (cur.length === n) { out.push(cur.slice()); return; }
    for (let i = 0; i < arr.length; i++) {
      if (used[i]) continue;
      used[i] = true; cur.push(arr[i]); rec(); cur.pop(); used[i] = false;
    }
  };
  rec();
  return out;
}
function createGeoWorksheet(n) {
  const task = geoTask(n);
  if (!task) return null;
  const required = task.required || task.entityIds.length;
  return { task: task.n, required, slots: Array(required).fill(null), names: Array(required).fill(''), checked: false, result: null, stale: false };
}
function geoWorksheetEvaluate(ws, task) {
  const targets = task.entityIds.map(geoEntity).filter(Boolean);
  const n = ws.slots.length;
  let best = null;
  for (const perm of geoPermutations(targets, n)) {
    let score = 0;
    const details = [];
    for (let i = 0; i < n; i++) {
      const dot = ws.slots[i];
      const name = (ws.names[i] || '').trim();
      const nameOk = !!name && geoNameMatches(name, perm[i]);
      const locOk = !!dot && geoLocationOk(task.n, perm[i], dot.lat, dot.lng);
      score += (nameOk && locOk ? 1000 : 0) + (locOk ? 10 : 0) + (nameOk ? 1 : 0);
      details.push({ nameOk, locOk, targetId: perm[i].id });
    }
    if (!best || score > best.score) best = { score, details };
  }
  if (!best) best = { score: 0, details: ws.slots.map(() => ({ nameOk: false, locOk: false, targetId: null })) };
  let correct = 0;
  for (const d of best.details) if (d.nameOk && d.locOk) correct++;
  return { correct, total: n, slots: best.details };
}
function geoWorksheetSlotFeedback(ws, res, i) {
  const s = res.slots[i] || {};
  const target = s.targetId ? geoEntity(s.targetId) : null;
  const dot = ws.slots[i];
  const name = (ws.names[i] || '').trim();
  if (!dot && !name) return { ok: false, html: 'No answer yet — place a dot and write its name.' };
  if (!dot) return { ok: false, html: s.nameOk ? 'The name is correct, but no dot was placed for it.' : 'No dot placed for this answer.' };
  if (!name) return { ok: false, html: 'Dot placed — now write its name.' };
  if (!target) return { ok: false, html: 'Not correct yet.' };
  if (s.nameOk && s.locOk) return { ok: true, html: `✓ Correct — <strong>${esc(target.el)}</strong>.` };
  if (s.nameOk) return { ok: false, html: `The name is correct (<strong>${esc(target.el)}</strong>), but the dot is too far away. Drag it closer.` };
  if (s.locOk) return { ok: false, html: `The dot is in the right area for <strong>${esc(target.el)}</strong>, but the name is wrong.` };
  return { ok: false, html: 'Not correct yet. Check the name and position, then try again.' };
}
function geoWorksheetAddPoint(lat, lng) {
  const ws = mapState.worksheet;
  if (!ws || mapState.mode !== 'worksheet') return;
  const i = ws.slots.findIndex(x => !x);
  if (i < 0) { toast(`All ${ws.slots.length} dots are already on the map. Drag one to move it, or remove one first.`); return; }
  ws.slots[i] = { lat: Math.round(lat * 100000) / 100000, lng: Math.round(lng * 100000) / 100000 };
  ws.checked = false; ws.result = null; ws.stale = false;
  renderAll({ keepScroll: true });
}
function mapWorksheetRemove(i) {
  const ws = mapState.worksheet;
  if (!ws || !ws.slots[i]) return;
  ws.slots[i] = null; ws.checked = false; ws.result = null; ws.stale = false;
  renderAll({ keepScroll: true });
}
function mapWorksheetClear() {
  const ws = mapState.worksheet;
  if (!ws) return;
  ws.slots = Array(ws.required).fill(null);
  ws.names = Array(ws.required).fill('');
  ws.checked = false; ws.result = null; ws.stale = false;
  renderAll({ keepScroll: true });
}
function mapWorksheetCheck() {
  const ws = mapState.worksheet;
  const task = ws && geoTask(ws.task);
  if (!ws || !task) return;
  if (ws.slots.every(x => !x) && ws.names.every(x => !String(x || '').trim())) { toast('Place a dot on the map and write its name first.'); return; }
  ws.result = geoWorksheetEvaluate(ws, task);
  ws.checked = true; ws.stale = false;
  renderAll({ keepScroll: true });
}
function geoSetWorksheetTask(value) {
  const n = Number(value);
  if (!geoTask(n)) return;
  mapState.worksheet = createGeoWorksheet(n);
  mapState.worksheetTask = n;
  mapState.wsView = null;
  mapState.mode = 'worksheet';
  renderAll({ keepScroll: true });
}
function geoWorksheetSideHtml() {
  const ws = mapState.worksheet;
  if (!ws) return '<p class="small muted">Choose a map task to start.</p>';
  const task = geoTask(ws.task);
  const q = THEORY_BY_ID['geo-' + task.n];
  const req = ws.slots.length;
  const en = (translationOn() && TRANSLATIONS.theory && q && TRANSLATIONS.theory[q.id]) ? TRANSLATIONS.theory[q.id].text : '';
  const options = GEO_MAP.tasks.map(t => `<option value="${t.n}"${t.n === task.n ? ' selected' : ''}>Q${t.n} · ${esc(t.en)} (${t.required || t.entityIds.length})</option>`).join('');
  const rows = ws.slots.map((dot, i) => {
    const res = ws.result && ws.result.slots ? ws.result.slots[i] : null;
    const fb = res ? geoWorksheetSlotFeedback(ws, ws.result, i) : null;
    return `<div class="geo-ws-row${dot ? ' placed' : ''}${res ? ' checked' : ''}">
      <div class="geo-ws-rowhead"><span class="geo-ws-num">${i + 1}</span><span class="geo-ws-dotstatus">${dot ? '● dot placed' : '○ no dot yet'}</span>${dot ? `<button class="geo-ws-remove" data-action="map-ws-remove" data-i="${i}" title="Remove dot ${i + 1}">×</button>` : ''}</div>
      <input class="geo-ws-input" id="geoWsName${i}" data-geo-ws-i="${i}" value="${esc(ws.names[i] || '')}" placeholder="Write the name for dot ${i + 1}…" aria-label="Name for dot ${i + 1}" autocomplete="off" spellcheck="false">
      ${fb ? `<div class="geo-ws-feedback ${fb.ok ? 'ok' : 'bad'}">${fb.html}</div>` : ''}
    </div>`;
  }).join('');
  let resultBlock = '';
  if (ws.checked && ws.result) {
    const accepted = task.entityIds.map(id => geoEntity(id)?.el).filter(Boolean);
    const perfect = ws.result.correct === ws.result.total;
    resultBlock = `<div class="geo-ws-result${perfect ? ' done' : ''}"><div class="geo-ws-score">${ws.result.correct} / ${ws.result.total} <span>correct</span></div><div class="small muted">${perfect ? 'All required places correct — well done!' : 'A correct answer needs both the right name and a dot in the right area.'}</div><div class="geo-ws-answerkey"><strong>Official answer:</strong> ${task.acceptAny ? `Any ${task.required} of: ` : ''}${esc(accepted.join(' · '))}</div></div>`;
  }
  return `<div class="eyebrow">Map worksheet</div>
    <h2 class="geo-side-title">Mark the map</h2>
    <div class="field"><label for="geoWorksheetTask">Official map task</label><select id="geoWorksheetTask">${options}</select></div>
    <div class="geo-ws-prompt">${esc(q ? q.prompt : '')}</div>
    ${en ? enBlock(en) : ''}
    <p class="small muted geo-ws-intro">Place <strong>${req}</strong> dot${req === 1 ? '' : 's'} on the map and write the name for each dot. Drag a dot to adjust it, then press <strong>Check map</strong>.</p>
    <div class="geo-ws-rows">${rows}</div>
    <div class="btn-row" style="margin-top:10px"><button class="btn btn-primary" data-action="map-ws-check">Check map</button><button class="btn btn-outline btn-sm" data-action="map-ws-clear">Clear</button></div>
    <div id="geoWsStale" class="small geo-ws-stale" ${ws.stale ? '' : 'hidden'}>Answers changed — press Check map again.</div>
    ${resultBlock}
    <div class="small muted" style="margin-top:9px">Study check: each required dot is marked individually. In the exam each Thematic Units question is worth 2 points.</div>`;
}
function geoWorksheetButtonForQuestion(q) {
  if (!q || q.code !== 'geo') return '';
  const task = geoTask(q.num);
  if (!task) return '';
  return `<div class="geo-ws-cta"><button class="btn btn-outline" data-action="map-worksheet-open" data-task="${task.n}">⌖ Open Map worksheet for Q${task.n} →</button><span class="small muted">Place dots, write the names and get them checked.</span></div>`;
}

function geoExploreSideHtml() {
  const visible = GEO_MAP.entities.filter(e => mapState.layers && e.groups.some(g => mapState.layers.includes(g))).length;
  const jump = `<div class="field" style="margin-top:2px"><label for="geoJump">Jump to a place</label><select id="geoJump"><option value="">Choose a place…</option>${GEO_GROUP_ORDER.map(g => {
    const list = GEO_MAP.entities.filter(e => e.groups[0] === g).sort((a, b) => a.el.localeCompare(b.el, 'el'));
    if (!list.length) return '';
    return `<optgroup label="${esc(GEO_GROUPS[g].label)}">${list.map(e => `<option value="${esc(e.id)}"${mapState.selected === e.id ? ' selected' : ''}>${esc(e.el)} — ${esc(e.en)}</option>`).join('')}</optgroup>`;
  }).join('')}</select></div>`;
  const layers = GEO_GROUP_ORDER.map(g => {
    const count = GEO_MAP.entities.filter(e => e.groups.includes(g)).length;
    const on = mapState.layers.includes(g);
    return `<button class="geo-layer${on ? ' active' : ''}" data-action="map-toggle-layer" data-group="${g}" aria-pressed="${on}"><span class="geo-layer-dot" style="background:${GEO_GROUPS[g].color}"></span><span>${esc(GEO_GROUPS[g].label)}</span><span class="geo-layer-count">${count}</span></button>`;
  }).join('');
  const regionsOn = mapState.regions !== false;
  const unitsOn = !!mapState.units;
  const regionLegend = regionsOn ? `<div class="geo-region-legend">${GEO_REGIONS.map(r => `<div class="geo-region-legend-item"><i style="background:${r.color}"></i><span>${esc(r.el)}</span></div>`).join('')}</div>` : '';
  const unitLegend = unitsOn ? `<details class="geo-unit-list" open><summary>All 74 Π.Ε. names</summary><div class="geo-region-legend geo-unit-legend">${GEO_UNIT_INFO.slice().sort((a, b) => a.nameEl.localeCompare(b.nameEl, 'el')).map(u => `<div class="geo-region-legend-item"><i style="background:${u.color}"></i><span>${esc(u.el)}</span></div>`).join('')}</div></details>` : '';
  const colourNote = regionsOn
    ? 'The 13 administrative regions, each with its own colour and name label on the map.'
    : unitsOn
      ? 'The 74 regional units (Π.Ε.), each with its own colour and a «Π.Ε.» name label on the map.'
      : 'Plain map — choose a colour layer above.';
  return `<div class="eyebrow">Explore</div>
    <h2 class="geo-side-title">Study the map</h2>
    <p class="small muted">Tap any marker to see its Greek and English name, its category, and the official Geography task it belongs to.</p>
    ${jump}
    <div class="geo-region-box">
      <div class="eyebrow" style="margin-bottom:5px">Colour map by</div>
      <button class="geo-layer geo-region-layer${regionsOn ? ' active' : ''}" data-action="map-toggle-regions" aria-pressed="${regionsOn}"><span class="geo-region-swatch"></span><span>Regions of Greece (13)</span><span class="geo-layer-count">13</span></button>
      <button class="geo-layer geo-unit-layer${unitsOn ? ' active' : ''}" data-action="map-toggle-units" aria-pressed="${unitsOn}"><span class="geo-unit-swatch"></span><span>Π.Ε. — Regional Units (74)</span><span class="geo-layer-count">74</span></button>
      <p class="small muted geo-region-note">${colourNote}</p>
      ${regionLegend}
      ${unitLegend}
    </div>
    <div class="geo-layer-head"><span class="eyebrow">Layers</span><span class="geo-layer-actions"><button data-action="map-layer-all">All</button><button data-action="map-layer-none">None</button></span></div>
    <div class="geo-layers">${layers}</div>
    <div class="geo-showing small muted">Showing ${visible} of ${GEO_MAP.entities.length} places</div>
    <div id="geoInfo" class="geo-info">${geoInfoHtml(mapState.selected)}</div>`;
}
function geoQuizSideHtml() {
  const q = mapState.quiz;
  const options = `<option value="all"${mapState.quizFilter === 'all' ? ' selected' : ''}>All 20 official map tasks</option>` + GEO_MAP.tasks.map(t => `<option value="${t.n}"${String(mapState.quizFilter) === String(t.n) ? ' selected' : ''}>Q${t.n} · ${esc(t.en)} (${t.entityIds.length})</option>`).join('');
  let body = '';
  if (!q) body = '<p class="small muted">Choose a scope and start.</p>';
  else if (q.finished) {
    const pct = q.answered ? Math.round(100 * q.correct / q.answered) : 0;
    const missed = q.missed.slice(0, 8).map(id => geoEntity(id)?.el).filter(Boolean).join(' · ');
    body = `<div class="eyebrow" style="margin-top:16px">Quiz complete</div>
      <div class="geo-quiz-result">${q.correct} <span>/ ${q.answered}</span></div>
      <div class="geo-quiz-result-label">${pct}% correct</div>
      ${missed ? `<p class="small muted" style="margin-top:10px">To revisit: ${esc(missed)}${q.missed.length > 8 ? ' …' : ''}</p>` : '<p class="small" style="margin-top:10px;color:var(--success)">Clean sweep — every dot found.</p>'}
      <div class="btn-row" style="margin-top:13px"><button class="btn btn-primary" data-action="map-quiz-restart">Try again →</button><button class="btn btn-outline" data-action="map-mode" data-mode="explore">Explore map</button></div>`;
  } else {
    const it = q.items[q.i];
    const target = geoEntity(it.target);
    const task = geoTask(it.task);
    const quizEl = it.task === 64 && target.altEl ? target.altEl : target.el;
    const pct = q.items.length ? Math.round(100 * q.i / q.items.length) : 0;
    let feedback = '';
    if (q.answeredFlag) {
      if (q.isCorrect) feedback = `<div class="geo-feedback correct"><strong>✓ Correct.</strong> ${esc(quizEl)} — ${esc(target.en)}</div>`;
      else {
        const picked = q.chosen ? geoEntity(q.chosen) : null;
        feedback = `<div class="geo-feedback wrong"><strong>${q.chosen ? 'Not quite.' : 'Answer:'}</strong> ${picked ? `You clicked <strong>${esc(picked.el)}</strong>. ` : ''}The correct place is <strong>${esc(quizEl)}</strong>.</div>`;
      }
    }
    body = `<div class="geo-quiz-meta"><span>Question ${q.i + 1} of ${q.items.length}</span><span>${q.correct} correct</span></div>
      <div class="geo-progress"><span style="width:${pct}%"></span></div>
      <div class="geo-quiz-card">
        <div class="eyebrow">Find on the map</div>
        <div class="geo-quiz-target">${esc(quizEl)}</div>
        ${translationOn() ? `<div class="geo-quiz-target-en">${esc(target.en)}</div>` : ''}
        <div class="small muted">Official Geography Q${it.task} · ${esc(task ? task.en : '')}</div>
      </div>
      ${!q.answeredFlag ? `<p class="small muted geo-quiz-tip">Click the correct dot on the map. Zoom in or drag the map if you need to. Names are hidden during the quiz.</p>
        <div class="btn-row" style="margin-top:11px"><button class="btn btn-outline btn-sm" data-action="map-quiz-reveal">Show me the answer</button></div>`
      : `${feedback}<div class="btn-row" style="margin-top:11px"><button class="btn btn-primary btn-lg" data-action="map-quiz-next">${q.i + 1 >= q.items.length ? 'See result →' : 'Next place →'}</button></div>`}
      <div class="geo-quiz-help small muted">${q.items.length > 1 ? 'One dot is the answer; the others are other places from the same topic. Wrong answers bring the correct dot up in green.' : ''}</div>`;
  }
  return `<div class="eyebrow">Map quiz</div>
    <h2 class="geo-side-title">Find the place</h2>
    <div class="field"><label for="geoQuizTask">Quiz set</label><select id="geoQuizTask">${options}</select></div>
    ${body}`;
}

function renderMapLab() {
  ensureMapState();
  if (mapState.mode === 'quiz' && !mapState.quiz) mapState.quiz = createGeoQuiz(mapState.quizFilter);
  if (mapState.mode === 'worksheet' && !mapState.worksheet) {
    const n = geoTask(mapState.worksheetTask) ? mapState.worksheetTask : 63;
    mapState.worksheet = createGeoWorksheet(n);
    mapState.worksheetTask = n;
    mapState.wsView = null;
  }
  const mastered = geoMasteredCount();
  const side = mapState.mode === 'explore' ? geoExploreSideHtml() : mapState.mode === 'worksheet' ? geoWorksheetSideHtml() : geoQuizSideHtml();
  const topbar = mapState.mode === 'explore'
    ? `<button class="btn btn-outline btn-sm" data-action="map-toggle-labels">${mapState.labels ? 'Labels on' : 'Show labels'}</button><button class="btn btn-outline btn-sm" data-action="map-reset">Reset view</button>`
    : mapState.mode === 'worksheet'
      ? `<span class="small muted">Worksheet · click the map to place a dot</span><button class="btn btn-outline btn-sm" data-action="map-reset">Reset view</button>`
      : `<span class="small muted">Map quiz · click a dot</span>`;
  view.innerHTML = `<div class="page geomap-page">
    <div class="page-head geomap-head">
      <div><div class="eyebrow">Geography · official map tasks 51–70</div><h1>Geography Map Lab</h1>
      <p class="lead">Learn every place the geography map tasks ask you to locate — cities, islands, rivers, lagoons, lakes, bridges, regions and more. Explore, take the map quiz, or open a blank <strong>Map worksheet</strong> to place dots and write your answers.</p></div>
      <div class="geomap-head-stats"><div><strong>${GEO_MAP.entities.length}</strong><span>places</span></div><div><strong>20</strong><span>map tasks</span></div><div><strong>${mastered}</strong><span>mastered</span></div></div>
    </div>
    <div class="tabs geo-tabs">
      <button class="tab${mapState.mode === 'explore' ? ' active' : ''}" data-action="map-mode" data-mode="explore">Explore map</button>
      <button class="tab${mapState.mode === 'quiz' ? ' active' : ''}" data-action="map-mode" data-mode="quiz">Map quiz${mastered ? ' · ' + mastered : ''}</button>
      <button class="tab${mapState.mode === 'worksheet' ? ' active' : ''}" data-action="map-mode" data-mode="worksheet">Map worksheet</button>
    </div>
    <div class="geomap-layout">
      <aside class="geomap-side card card-pad">${side}</aside>
      <section class="card geomap-mapcard">
        <div class="geomap-mapbar"><span class="small muted">Offline map · pan & zoom</span><div class="btn-row">${topbar}</div></div>
        <div id="geoMap" class="geomap-canvas" role="application" aria-label="Interactive map of Greece"></div>
        <div class="geomap-mapfoot small muted">Boundaries: <a href="https://github.com/peterdsp/greece-prefectures-and-units" target="_blank" rel="noopener">Greek prefecture units GeoJSON</a> · coordinates: OpenStreetMap / Nominatim. Area, lake and river dots are representative points, not full outlines. <a href="#/theory/geo">Geography theory →</a></div>
      </section>
    </div>
  </div>`;
  bindGeoMapUI();
  initGeoMap();
}
function bindGeoMapUI() {
  const jump = document.getElementById('geoJump');
  if (jump) jump.addEventListener('change', e => { if (e.target.value) geoFocusEntity(e.target.value); });
  const qs = document.getElementById('geoQuizTask');
  if (qs) qs.addEventListener('change', e => geoSetQuizFilter(e.target.value));
  const wst = document.getElementById('geoWorksheetTask');
  if (wst) wst.addEventListener('change', e => geoSetWorksheetTask(e.target.value));
}

/* ---------- Leaflet map ---------- */
function geoDisposeMap() {
  if (geoMapInstance) { try { geoMapInstance.remove(); } catch (e) {} geoMapInstance = null; }
  geoMarkerById = {};
}
function disposeGeoMapOnNavigation(route) {
  if (route.name !== 'map') geoDisposeMap();
}
function geoInitError(msg) {
  const box = document.getElementById('geoMap');
  if (box) box.innerHTML = `<div class="geo-map-error"><strong>The map could not start.</strong><div class="small">${esc(msg)}</div></div>`;
}
function initGeoMap() {
  geoDisposeMap();
  const box = document.getElementById('geoMap');
  if (!box) return;
  if (!window.L) { geoInitError('The local Leaflet library did not load. Check vendor/leaflet/leaflet.js.'); return; }
  if (!GEO_UNITS) { geoInitError('The boundary data file could not load.'); return; }
  const map = L.map(box, { zoomControl: true, attributionControl: true, minZoom: 4, maxZoom: 12, zoomSnap: 0.25, worldCopyJump: false });
  geoMapInstance = map;
  const regionColoursOn = mapState.mode === 'explore' && mapState.regions !== false;
  const unitColoursOn = mapState.mode === 'explore' && !!mapState.units;
  const base = L.geoJSON(GEO_UNITS, {
    style: feature => {
      if (unitColoursOn) {
        const info = geoUnitInfo(feature.properties && feature.properties.id);
        return { color: '#716a55', weight: 0.65, opacity: 0.58, fillColor: info ? info.color : '#eae1c8', fillOpacity: 0.8 };
      }
      if (regionColoursOn) {
        const reg = geoRegionByPrefix(String(feature.properties && feature.properties.id || '').slice(0, 2));
        return { color: '#81785f', weight: 0.7, opacity: 0.62, fillColor: reg ? reg.color : '#eae1c8', fillOpacity: 0.76 };
      }
      return { color: '#a99c7c', weight: 0.65, opacity: 0.8, fillColor: '#eae1c8', fillOpacity: 0.86 };
    },
    onEachFeature: (feature, layer) => {
      const nm = feature.properties && (feature.properties.name_greek || feature.properties.name);
      if (nm && mapState.mode === 'explore') layer.bindTooltip(geoPrettyUnit(nm), { sticky: true, direction: 'center', className: 'geo-unit-tip' });
    }
  }).addTo(map);
  if (regionColoursOn) {
    const regionLabelLayer = L.layerGroup().addTo(map);
    for (const reg of GEO_REGIONS) {
      if (!reg.center) continue;
      const anchor = L.circleMarker(reg.center, { radius: 0, stroke: false, opacity: 0, fillOpacity: 0, interactive: false });
      anchor.addTo(regionLabelLayer);
      anchor.bindTooltip(`<span class="geo-region-name" style="border-color:${reg.color}">${esc(reg.el)}</span><span class="geo-region-name-en">${esc(reg.en)}</span>`, { permanent: true, direction: 'center', className: 'geo-region-tip', offset: [0, 0] });
    }
  }
  if (unitColoursOn) {
    const unitLabelLayer = L.layerGroup().addTo(map);
    for (const unit of GEO_UNIT_INFO) {
      if (!unit.center) continue;
      const anchor = L.circleMarker(unit.center, { radius: 0, stroke: false, opacity: 0, fillOpacity: 0, interactive: false });
      anchor.addTo(unitLabelLayer);
      anchor.bindTooltip(`<span class="geo-unit-label" style="border-color:${unit.color}">${esc(unit.el)}</span>`, { permanent: true, direction: 'center', className: 'geo-unit-label-tip', offset: [0, 0] });
    }
  }
  map.attributionControl.setPrefix(false);
  map.attributionControl.addAttribution('Boundaries: peterdsp / OpenStreetMap · study map');
  map.on('moveend', () => {
    if (geoMapInstance !== map) return;
    const view = { center: [map.getCenter().lat, map.getCenter().lng], zoom: map.getZoom() };
    if (mapState.mode === 'explore') mapState.view = view;
    else if (mapState.mode === 'worksheet') mapState.wsView = view;
  });
  const markerLayer = L.layerGroup().addTo(map);
  geoMarkerById = {};
  if (mapState.mode === 'explore') {
    if (mapState.view) map.setView(mapState.view.center, mapState.view.zoom, { animate: false });
    else map.fitBounds(base.getBounds(), { padding: [10, 10], maxZoom: 7 });
    const allowed = new Set(mapState.layers || []);
    for (const ent of GEO_MAP.entities) {
      if (!ent.groups.some(g => allowed.has(g))) continue;
      const meta = GEO_GROUPS[ent.groups[0]] || { color: '#3f6f75' };
      const selected = ent.id === mapState.selected;
      const m = L.circleMarker([ent.lat, ent.lng], {
        radius: selected ? 10 : geoBaseRadius(ent), color: selected ? '#163e47' : '#ffffff', weight: selected ? 3.4 : 1.5, opacity: 1,
        fillColor: meta.color, fillOpacity: 0.96
      });
      m.addTo(markerLayer);
      m.on('click', () => geoInfoUpdate(ent.id));
      if (mapState.labels) m.bindTooltip(ent.el, { permanent: true, direction: 'top', offset: [0, -3], className: 'geo-tip geo-tip-label' });
      else m.bindTooltip(ent.el, { direction: 'top', offset: [0, -3], className: 'geo-tip' });
      geoMarkerById[ent.id] = m;
    }
    if (!mapState.view) mapState.view = { center: [map.getCenter().lat, map.getCenter().lng], zoom: map.getZoom() };
  } else if (mapState.mode === 'quiz') {
    const q = mapState.quiz;
    if (q && !q.finished) {
      const it = q.items[q.i];
      if (it) {
        const target = geoEntity(it.target);
        for (const id of it.candidates) {
          const ent = geoEntity(id);
          if (!ent) continue;
          const meta = GEO_GROUPS[ent.groups[0]] || { color: '#3f6f75' };
          let fill = meta.color, radius = geoBaseRadius(ent), weight = 1.5, opacity = 1;
          if (q.answeredFlag) {
            if (id === it.target) { fill = '#2f8f5b'; radius = 9; weight = 3; }
            else if (id === q.chosen) { fill = '#c84938'; radius = 9; weight = 3; }
            else opacity = 0.42;
          }
          const m = L.circleMarker([ent.lat, ent.lng], { radius, color: '#ffffff', weight, opacity, fillColor: fill, fillOpacity: opacity });
          m.addTo(markerLayer);
          if (!q.answeredFlag) m.on('click', () => mapQuizPick(id));
          else m.bindTooltip(ent.el, { direction: 'top', offset: [0, -3], className: 'geo-tip' });
          geoMarkerById[id] = m;
        }
        const pts = it.candidates.map(id => geoEntity(id)).filter(Boolean).map(e => [e.lat, e.lng]);
        if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 8 });
      }
    } else {
      map.fitBounds(base.getBounds(), { padding: [10, 10], maxZoom: 7 });
    }
  } else if (mapState.mode === 'worksheet') {
    const ws = mapState.worksheet;
    if (!ws) {
      map.fitBounds(base.getBounds(), { padding: [10, 10], maxZoom: 7 });
    } else {
      if (mapState.wsView) map.setView(mapState.wsView.center, mapState.wsView.zoom, { animate: false });
      else map.fitBounds(base.getBounds(), { padding: [10, 10], maxZoom: 7 });
      ws.slots.forEach((dot, i) => {
        if (!dot) return;
        const pin = L.divIcon({ className: 'geo-ws-pin-wrap', html: `<span class="geo-ws-pin">${i + 1}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] });
        const marker = L.marker([dot.lat, dot.lng], { draggable: true, icon: pin, zIndexOffset: 1000, bubblingMouseEvents: false });
        marker.addTo(markerLayer);
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          ws.slots[i] = { lat: Math.round(pos.lat * 100000) / 100000, lng: Math.round(pos.lng * 100000) / 100000 };
          ws.checked = false; ws.result = null; ws.stale = false;
          renderAll({ keepScroll: true });
        });
        geoMarkerById['ws-' + i] = marker;
      });
      map.on('click', e => {
        const target = e.originalEvent && e.originalEvent.target;
        if (target && target.closest && target.closest('.leaflet-marker-icon')) return;
        geoWorksheetAddPoint(e.latlng.lat, e.latlng.lng);
      });
      if (ws.checked && ws.result) {
        const task = geoTask(ws.task);
        for (const id of task.entityIds) {
          const ent = geoEntity(id);
          if (!ent) continue;
          const ring = L.circleMarker([ent.lat, ent.lng], { radius: 11, color: '#2c7653', weight: 2.5, dashArray: '4 4', fillColor: '#2c7653', fillOpacity: 0.12, interactive: true, bubblingMouseEvents: false });
          ring.addTo(markerLayer);
          ring.bindTooltip(ent.el, { direction: 'top', offset: [0, -6], className: 'geo-tip' });
        }
      }
      if (!mapState.wsView) mapState.wsView = { center: [map.getCenter().lat, map.getCenter().lng], zoom: map.getZoom() };
    }
  }
  setTimeout(() => { if (geoMapInstance === map) map.invalidateSize(); }, 120);
}
