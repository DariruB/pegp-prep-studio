'use strict';
/* ============================================================
   Word-bank matching: drag or tap words/phrases into sentence gaps
   and check them automatically against the official answer key.
   ============================================================ */
let MATCHING = {};
let COLUMN_SORT = {};

function matchBlankNumbers(data) {
  const nums = [...String(data.body || '').matchAll(/\{(\d+)\}/g)].map(m => Number(m[1]));
  return [...new Set(nums)].sort((a, b) => a - b);
}
function matchNorm(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/ς/g, 'σ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}
function matchStateFor(q) {
  if (!session || !MATCHING || !MATCHING[q.id]) return null;
  if (!session.match || session.match.qid !== q.id) {
    session.match = { qid: q.id, selectedToken: null, slots: {} };
  }
  return session.match;
}
function matchUsedTokenSet(m) {
  return new Set(Object.values(m.slots || {}).filter(x => x !== null && x !== undefined));
}
function matchPlace(n, tokenId) {
  if (!session || session.kind !== 'practice' || session.result) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  const data = MATCHING[q.id];
  if (!data || !Array.isArray(data.bank) || tokenId < 0 || tokenId >= data.bank.length || isNaN(tokenId)) return;
  const m = matchStateFor(q);
  for (const k of Object.keys(m.slots)) if (Number(k) !== Number(n) && m.slots[k] === tokenId) delete m.slots[k];
  m.slots[n] = tokenId;
  m.selectedToken = null;
  renderAll({ keepScroll: true });
}
function matchSelectToken(tokenId) {
  if (!session || session.kind !== 'practice' || session.result) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  const data = MATCHING[q.id];
  if (!data || isNaN(tokenId) || tokenId < 0 || tokenId >= data.bank.length) return;
  const m = matchStateFor(q);
  if (matchUsedTokenSet(m).has(tokenId)) return;
  m.selectedToken = m.selectedToken === tokenId ? null : tokenId;
  renderAll({ keepScroll: true });
}
function matchClickBlank(n) {
  if (!session || session.kind !== 'practice' || session.result) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  if (!MATCHING[q.id]) return;
  const m = matchStateFor(q);
  if (m.selectedToken !== null && m.selectedToken !== undefined) {
    const tokenId = m.selectedToken;
    m.selectedToken = null;
    matchPlace(n, tokenId);
    return;
  }
  if (m.slots[n] !== undefined && m.slots[n] !== null) {
    delete m.slots[n];
    renderAll({ keepScroll: true });
    return;
  }
  toast('Tap or drag a word first, then tap its gap.');
}
function matchClear() {
  if (!session || session.kind !== 'practice' || session.result) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  const m = matchStateFor(q);
  if (!m) return;
  m.slots = {}; m.selectedToken = null;
  renderAll({ keepScroll: true });
}
function matchCheck() {
  if (!session || session.kind !== 'practice' || session.result) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  const data = MATCHING[q.id];
  if (!data) return;
  const m = matchStateFor(q);
  const nums = matchBlankNumbers(data);
  if (nums.some(n => m.slots[n] === undefined || m.slots[n] === null)) { toast('Fill every gap first.'); return; }
  const details = {};
  let right = 0;
  for (const n of nums) {
    const tokenId = m.slots[n];
    const ok = matchNorm(data.bank[tokenId]) === matchNorm(data.answers[String(n)]);
    details[n] = ok;
    if (ok) right++;
  }
  const allCorrect = right === nums.length;
  session.result = { correct: allCorrect, user: 'match', details, right, total: nums.length };
  recordTheory(q.id, allCorrect);
  session.log.push({ id: q.id, correct: allCorrect });
  saveSession();
  renderAll({ keepScroll: true });
}
function renderMatchingPractice(q, data, tr) {
  const m = matchStateFor(q);
  const res = session.result;
  const nums = matchBlankNumbers(data);
  const used = matchUsedTokenSet(m);
  const selected = m.selectedToken;
  const bankHtml = data.bank.map((text, i) => {
    const isUsed = used.has(i);
    const isSelected = selected === i;
    return `<button class="match-chip${isUsed ? ' used' : ''}${isSelected ? ' selected' : ''}" data-action="match-token" data-match-token="${i}" draggable="${isUsed || res ? 'false' : 'true'}" ${isUsed || res ? 'disabled' : ''} aria-pressed="${isSelected}">${esc(text)}</button>`;
  }).join('');
  const bodyHtml = String(data.body).split('\n').map(line => {
    const parts = line.split(/(\{\d+\})/g).map(part => {
      const mm = /^\{(\d+)\}$/.exec(part);
      if (!mm) return esc(part);
      const n = Number(mm[1]);
      const tid = m.slots[n];
      const filled = tid !== undefined && tid !== null;
      let cls = 'match-blank';
      if (filled) cls += ' filled';
      if (selected !== null && selected !== undefined) cls += ' armed';
      if (res && res.details) cls += res.details[n] ? ' right' : ' wrong';
      const draggable = filled && !res ? 'true' : 'false';
      return `<button class="${cls}" data-action="match-blank" data-match-blank="${n}" data-n="${n}" data-match-token="${filled && !res ? tid : ''}" draggable="${draggable}" ${res ? 'disabled' : ''} aria-label="Gap ${n}">${filled ? esc(data.bank[tid]) : n}</button>`;
    }).join('');
    return `<p class="match-line">${parts}</p>`;
  }).join('');
  let status = '';
  if (res) {
    status = `<div class="feedback ${res.correct ? 'ok' : 'bad'}"><div class="fb-title">${res.correct ? 'Σωστά! ✓' : 'Some gaps need another look'}</div><div>${res.right} of ${res.total} gaps correct.</div></div>
      <div class="official-box"><div class="ob-label">Official answer</div>${nums.map(n => `(${n}) ${esc(data.answers[String(n)])}`).join(' · ')}</div>
      <div class="q-actions"><span></span><button class="btn btn-primary btn-lg" data-action="next">${session.index + 1 >= session.queue.length ? 'Finish session →' : 'Next question →'}</button></div>`;
  } else {
    status = `<div class="btn-row match-actions"><button class="btn btn-primary btn-sm" data-action="match-check">Check answers</button><button class="btn btn-outline btn-sm" data-action="match-clear">Reset gaps</button><span class="small muted">${selected !== null && selected !== undefined ? 'Now tap the gap where it belongs.' : 'Drag a word to a gap — or tap a word, then tap a gap.'}</span></div>`;
  }
  return `<div class="q-instructions">Drag each word or phrase into the correct gap${data.note ? ' · ' + esc(data.note) : ''}.</div>
    <div class="match-board">
      <div class="match-sentences">${bodyHtml}</div>
      <div class="match-bank-wrap"><div class="eyebrow">Word bank</div><div class="match-chips">${bankHtml}</div></div>
    </div>
    ${enBlock(tr && tr.text)}
    ${status}`;
}

/* ---------- Two-column classification (drag a name into a column) ---------- */
function columnSortStateFor(q) {
  if (!session || !COLUMN_SORT || !COLUMN_SORT[q.id]) return null;
  if (!session.sortState || session.sortState.qid !== q.id) {
    session.sortState = { qid: q.id, selected: null, placements: {} };
  }
  return session.sortState;
}
function sortSelectItem(i) {
  if (!session || session.kind !== 'practice' || session.result) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  const data = COLUMN_SORT[q.id];
  if (!data || isNaN(i) || i < 0 || i >= data.items.length) return;
  const s = columnSortStateFor(q);
  if (s.placements[i] !== undefined) {
    delete s.placements[i];
    s.selected = null;
    renderAll({ keepScroll: true });
    return;
  }
  s.selected = s.selected === i ? null : i;
  renderAll({ keepScroll: true });
}
function sortPlaceItem(i, col) {
  if (!session || session.kind !== 'practice' || session.result) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  const data = COLUMN_SORT[q.id];
  if (!data || isNaN(i) || i < 0 || i >= data.items.length) return;
  if (!data.columns.some(c => c.id === col)) return;
  const s = columnSortStateFor(q);
  s.placements[i] = col;
  s.selected = null;
  renderAll({ keepScroll: true });
}
function sortClickColumn(col) {
  if (!session || session.kind !== 'practice' || session.result) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  if (!COLUMN_SORT[q.id]) return;
  const s = columnSortStateFor(q);
  if (s.selected !== null && s.selected !== undefined) {
    const i = s.selected;
    sortPlaceItem(i, col);
    return;
  }
  toast('Tap or drag a name first, then tap its column.');
}
function sortClear() {
  if (!session || session.kind !== 'practice' || session.result) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  const s = columnSortStateFor(q);
  if (!s) return;
  s.placements = {}; s.selected = null;
  renderAll({ keepScroll: true });
}
function sortCheck() {
  if (!session || session.kind !== 'practice' || session.result) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  const data = COLUMN_SORT[q.id];
  if (!data) return;
  const s = columnSortStateFor(q);
  if (data.items.some((_, i) => s.placements[i] === undefined)) { toast('Place every name in one of the two columns first.'); return; }
  const details = {};
  let right = 0;
  data.items.forEach((it, i) => {
    const ok = s.placements[i] === it.col;
    details[i] = ok;
    if (ok) right++;
  });
  const allCorrect = right === data.items.length;
  session.result = { correct: allCorrect, user: 'sort', details, right, total: data.items.length };
  recordTheory(q.id, allCorrect);
  session.log.push({ id: q.id, correct: allCorrect });
  saveSession();
  renderAll({ keepScroll: true });
}
function renderColumnSortPractice(q, data, tr) {
  const s = columnSortStateFor(q);
  const res = session.result;
  const selected = s.selected;
  const itemButton = (it, i, placed) => {
    let cls = 'sort-chip';
    if (placed) cls += ' placed';
    if (selected === i) cls += ' selected';
    if (res && res.details) cls += res.details[i] ? ' right' : ' wrong';
    return `<button class="${cls}" data-action="sort-item" data-sort-item="${i}" draggable="${res ? 'false' : 'true'}" ${res ? 'disabled' : ''} aria-pressed="${selected === i}">${esc(it.text)}</button>`;
  };
  const cols = data.columns.map((col, ci) => {
    const items = data.items.map((it, i) => ({ it, i })).filter(x => s.placements[x.i] === col.id);
    const chips = items.length
      ? items.map(x => itemButton(x.it, x.i, true)).join('')
      : '<span class="sort-empty">Drop names here</span>';
    return `<div class="sort-col${selected !== null && selected !== undefined ? ' armed' : ''}" data-action="sort-column" data-sort-col="${esc(col.id)}">
      <div class="sort-col-head"><span class="sort-col-title">${esc(col.label)}</span><span class="sort-col-count">${items.length} / ${data.items.length}</span></div>
      <div class="sort-dropzone">${chips}</div>
    </div>`;
  }).join('');
  const unplaced = data.items.map((it, i) => ({ it, i })).filter(x => s.placements[x.i] === undefined);
  const bank = unplaced.length ? unplaced.map(x => itemButton(x.it, x.i, false)).join('') : '<span class="sort-empty">All names placed</span>';
  let status = '';
  if (res) {
    const official = data.columns.map(col => `${esc(col.label)}: ${esc(data.items.filter(it => it.col === col.id).map(it => it.text).join(', '))}`).join('<br>');
    status = `<div class="feedback ${res.correct ? 'ok' : 'bad'}"><div class="fb-title">${res.correct ? 'Σωστά! ✓' : 'Some names are in the wrong column'}</div><div>${res.right} of ${res.total} names in the correct column.</div></div>
      <div class="official-box"><div class="ob-label">Official answer</div>${official}</div>
      <div class="q-actions"><span></span><button class="btn btn-primary btn-lg" data-action="next">${session.index + 1 >= session.queue.length ? 'Finish session →' : 'Next question →'}</button></div>`;
  } else {
    status = `<div class="btn-row match-actions"><button class="btn btn-primary btn-sm" data-action="sort-check">Check answers</button><button class="btn btn-outline btn-sm" data-action="sort-clear">Reset</button><span class="small muted">${selected !== null && selected !== undefined ? 'Now tap the column where it belongs.' : 'Drag a name into a column — or tap a name, then tap a column.'}</span></div>`;
  }
  return `<div class="q-instructions">Sort all eight names into the two correct columns.</div>
    <div class="sort-board">${cols}</div>
    <div class="sort-bank-wrap"><div class="eyebrow">Names to sort</div><div class="sort-bank">${bank}</div></div>
    ${enBlock(tr && tr.text)}
    ${status}`;
}
