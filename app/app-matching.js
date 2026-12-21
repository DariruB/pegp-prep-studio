'use strict';
/* ============================================================
   Word-bank matching: drag or tap words/phrases into sentence gaps
   and check them automatically against the official answer key.
   ============================================================ */
let MATCHING = {};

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
