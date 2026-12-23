'use strict';
/* ============================================================
   Practice sessions + timed theory mock exam
   ============================================================ */

let session = null;
let examTimerId = null;
const SESSION_KEY = 'pegp_studio_session_v1';

function saveSession() {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch (e) {}
}
function loadSavedSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) { session = JSON.parse(raw); return true; }
  } catch (e) {}
  return false;
}
function clearSession() { session = null; try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {} }
function weightedScore(p) { return p ? Math.max(0, (p.correct || 0) - (p.wrong || 0)) : 0; }

function getPool(scope) {
  if (scope === 'review') return dueQuestions();
  if (scope === 'bookmarks') return THEORY.filter(q => state.progress[q.id] && state.progress[q.id].starred);
  if (SUBJECTS[scope]) return THEORY.filter(q => q.code === scope);
  return THEORY.slice();
}
function orderSmart(pool) {
  const now = Date.now();
  return pool.map(q => {
    const p = state.progress[q.id];
    let rank;
    if (!p || !(p.seen || 0)) rank = 1;            // unseen
    else if ((p.box || 0) < 3) rank = 0;            // learning / due
    else if ((p.due || 0) <= now) rank = 0.4;      // mastered but due
    else rank = 2;                                 // mastered, not due
    return { q, rank, wrong: p ? (p.wrong || 0) : 0, r: Math.random() };
  }).sort((a, b) => a.rank - b.rank || b.wrong - a.wrong || a.r - b.r).map(x => x.q);
}
function startTheorySession(opts = {}) {
  const scope = opts.scope || 'all';
  const mode = opts.mode || 'smart';
  let pool = getPool(scope);
  if (opts.startId) {
    const q = THEORY_BY_ID[opts.startId];
    if (!q) { toast('Question not found'); return; }
    pool = [q];
  }
  if (!pool.length) {
    if (scope === 'review') toast('Nothing is due right now — try a smart mixed session.');
    else if (scope === 'bookmarks') toast('No bookmarked questions yet — tap ☆ on a question to save it.');
    else toast('No questions found.');
    return;
  }
  let queue;
  if (mode === 'all') {
    queue = pool.slice().sort((a, b) => SUBJECT_ORDER.indexOf(a.code) - SUBJECT_ORDER.indexOf(b.code) || a.num - b.num);
  } else if (mode === 'random') {
    queue = shuffle(pool);
  } else {
    queue = orderSmart(pool);
  }
  let count = opts.count === 'all' ? queue.length : parseInt(opts.count, 10);
  if (!count || count < 1) count = 20;
  queue = queue.slice(0, count);
  session = {
    kind: 'practice', scope, mode,
    config: { scope, mode, count: opts.count || count },
    queue: queue.map(q => q.id), index: 0,
    pick: null, picks: {}, revealed: false, result: null,
    log: [], startedAt: Date.now(), finished: false, summary: null
  };
  saveSession();
  go('#/session');
}

/* ---------- exam ---------- */
function autoPool(code) { return THEORY.filter(q => q.code === code && (q.type === 'mc' || q.type === 'tf')); }
function chooseExamQuestions() {
  const need = { geo: 4, his: 6, cul: 4, ins: 6 };
  const items = [];
  for (const code of SUBJECT_ORDER) {
    const pool = autoPool(code);
    if (pool.length < need[code]) { console.warn('Not enough auto questions for', code, pool.length); }
    items.push(...shuffle(pool).slice(0, need[code]));
  }
  return shuffle(items);
}
function startMockSession(timeLimitSec) {
  const qs = chooseExamQuestions();
  if (qs.length !== 20) { toast('Could not build a complete mock exam.'); return; }
  const now = Date.now();
  session = {
    kind: 'exam', queue: qs.map(q => q.id), index: 0, answers: {},
    startedAt: now, timeLimitSec: timeLimitSec || 0,
    endsAt: timeLimitSec ? now + timeLimitSec * 1000 : null,
    finished: false, summary: null
  };
  saveSession();
  go('#/session');
}
function examRemaining() {
  if (!session || !session.timeLimitSec) return Infinity;
  return Math.max(0, Math.round(((session.endsAt || 0) - Date.now()) / 1000));
}
function startExamTimer() {
  clearExamTimer();
  if (!session || session.kind !== 'exam' || session.finished || !session.timeLimitSec) return;
  const tick = () => {
    const el = document.getElementById('examTimer');
    const rem = examRemaining();
    if (el) {
      el.textContent = formatClock(rem);
      el.classList.toggle('low', rem <= 300);
    }
    if (rem <= 0) {
      clearExamTimer();
      submitExam();
    }
  };
  tick();
  examTimerId = setInterval(tick, 1000);
}

function isAnsweredValue(v) {
  if (v === undefined || v === null) return false;
  if (typeof v === 'string') return v.length > 0;
  if (typeof v === 'object') return Object.keys(v).length > 0;
  return false;
}
function gradeQuestion(q, user) {
  if (q.type === 'mc') {
    if (q.multiple) {
      if (!Array.isArray(user)) return false;
      const need = q.answerLetters || [];
      const picked = [...new Set(user)];
      return picked.length === need.length && need.every(k => picked.includes(k));
    }
    return user === q.answerLetter;
  }
  if (q.type === 'tf') {
    if (!user) return false;
    const keys = Object.keys(q.answerMap || {});
    if (!keys.length) return false;
    return keys.every(k => user[k] === q.answerMap[k]);
  }
  return false;
}
function userAnswerText(q, user) {
  if (q.type === 'mc') {
    if (q.multiple) {
      if (!Array.isArray(user) || !user.length) return '—';
      return user.map(k => {
        const o = (q.options || []).find(x => x.key === k);
        return o ? `${k}. ${o.text}` : k;
      }).join(' · ');
    }
    const o = (q.options || []).find(x => x.key === user);
    return o ? `${user}. ${o.text}` : (user || '—');
  }
  if (q.type === 'tf') {
    if (!user) return '—';
    return (q.statements || []).map(s => `${s.n}: ${user[s.n] || '—'}`).join(' · ');
  }
  return user || '—';
}
function correctAnswerText(q) {
  if (q.type === 'mc') {
    if (q.multiple) {
      return (q.answerLetters || []).map(k => {
        const o = (q.options || []).find(x => x.key === k);
        return o ? `${k}. ${o.text}` : k;
      }).join(' · ');
    }
    const o = (q.options || []).find(x => x.key === q.answerLetter);
    return o ? `${q.answerLetter}. ${o.text}` : (q.answer || '—');
  }
  if (q.type === 'tf') return (q.statements || []).map(s => `${s.n}: ${q.answerMap[s.n]}`).join(' · ');
  return q.answer || '—';
}

function submitExam() {
  if (!session || session.kind !== 'exam' || session.finished) return;
  clearExamTimer();
  const details = session.queue.map(id => {
    const q = THEORY_BY_ID[id];
    const user = session.answers[id];
    const answered = isAnsweredValue(user);
    const correct = gradeQuestion(q, user);
    return { id, q, user, answered, correct };
  });
  const correctCount = details.filter(d => d.correct).length;
  const score = correctCount * 2;
  const byCode = {};
  for (const code of SUBJECT_ORDER) {
    const rows = details.filter(d => d.q.code === code);
    byCode[code] = { correct: rows.filter(d => d.correct).length, total: rows.length };
  }
  const durationSec = Math.max(1, Math.round((Date.now() - session.startedAt) / 1000));
  const passed = score >= 20;
  session.finished = true;
  session.finishedAt = Date.now();
  session.summary = { correctCount, score, total: 40, byCode, details, durationSec, passed, auto: examRemaining() <= 0 };
  for (const d of details) {
    if (d.answered) recordTheory(d.id, d.correct);
  }
  state.exams.unshift({ date: Date.now(), score, total: 40, correct: correctCount, answered: details.filter(d => d.answered).length, passed, durationSec, byCode });
  state.exams = state.exams.slice(0, 60);
  logActivity('exam', `Theory mock exam — ${score} / 40 · ${passed ? 'passed' : 'below pass mark'}`, `${correctCount} of 20 correct · ${formatDuration(durationSec * 1000)}`);
  saveState();
  saveSession();
  renderAll();
}

/* ---------- exam interactions ---------- */
function examPick(key) {
  if (!session || session.kind !== 'exam' || session.finished) return;
  const q = session.queue[session.index] ? THEORY_BY_ID[session.queue[session.index]] : null;
  if (!q) return;
  if (q.type === 'mc' && q.multiple) {
    const cur = Array.isArray(session.answers[q.id]) ? session.answers[q.id].slice() : [];
    const at = cur.indexOf(key);
    if (at >= 0) cur.splice(at, 1); else cur.push(key);
    session.answers[q.id] = cur;
  } else {
    session.answers[q.id] = key;
  }
  saveSession();
  renderAll({ keepScroll: true });
}
function examTf(n, val) {
  if (!session || session.kind !== 'exam' || session.finished) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  if (!q) return;
  const cur = { ...(session.answers[q.id] || {}) };
  cur[n] = val;
  session.answers[q.id] = cur;
  saveSession();
  renderAll({ keepScroll: true });
}
function examGoto(i) {
  if (!session || session.kind !== 'exam' || session.finished) return;
  if (i < 0 || i >= session.queue.length) return;
  session.index = i;
  saveSession();
  renderAll({ keepScroll: true });
}
function examNext() { if (session && session.kind === 'exam' && session.index < session.queue.length - 1) { session.index++; saveSession(); } renderAll({ keepScroll: true }); }
function examPrev() { if (session && session.kind === 'exam' && session.index > 0) { session.index--; saveSession(); } renderAll({ keepScroll: true }); }

/* ---------- practice interaction ---------- */
function pickOption(key) {
  if (!session || session.kind !== 'practice' || session.result) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  if (q && q.type === 'mc' && q.multiple) {
    const cur = Array.isArray(session.pick) ? session.pick.slice() : [];
    const at = cur.indexOf(key);
    if (at >= 0) cur.splice(at, 1); else cur.push(key);
    session.pick = cur.length ? cur : null;
  } else {
    session.pick = key;
  }
  renderAll({ keepScroll: true });
}
function tfPick(n, val) {
  if (!session || session.kind !== 'practice' || session.result) return;
  if (!session.picks) session.picks = {};
  session.picks[n] = val;
  renderAll({ keepScroll: true });
}
function showOpenAnswer() {
  if (!session || session.kind !== 'practice') return;
  session.revealed = true;
  renderAll({ keepScroll: true });
}
function checkPractice() {
  if (!session || session.kind !== 'practice' || session.result) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  if (q.type === 'mc') {
    if (q.multiple) {
      if (!Array.isArray(session.pick) || !session.pick.length) { toast('Select at least one answer first.'); return; }
      const correct = gradeQuestion(q, session.pick);
      session.result = { correct, user: session.pick.slice() };
    } else {
      if (!session.pick) { toast('Choose an answer first.'); return; }
      const correct = session.pick === q.answerLetter;
      session.result = { correct, user: session.pick };
    }
  } else if (q.type === 'tf') {
    const keys = Object.keys(q.answerMap || {});
    if (!keys.every(k => session.picks && session.picks[k])) { toast('Answer every statement with Σ or Λ first.'); return; }
    const correct = keys.every(k => session.picks[k] === q.answerMap[k]);
    session.result = { correct, user: { ...session.picks } };
  } else {
    return;
  }
  recordTheory(q.id, session.result.correct);
  session.log.push({ id: q.id, correct: session.result.correct });
  saveSession();
  renderAll({ keepScroll: true });
}
function selfGrade(known) {
  if (!session || session.kind !== 'practice' || session.result) return;
  const q = THEORY_BY_ID[session.queue[session.index]];
  session.result = { correct: !!known, user: 'self' };
  recordTheory(q.id, !!known);
  session.log.push({ id: q.id, correct: !!known });
  saveSession();
  renderAll({ keepScroll: true });
}
function nextPractice() {
  if (!session || session.kind !== 'practice' || !session.result) return;
  session.pick = null; session.picks = {}; session.result = null; session.revealed = false; session.match = null; session.sortState = null; session.pairState = null;
  if (session.index + 1 >= session.queue.length) {
    const correct = session.log.filter(x => x.correct).length;
    const answered = session.log.length;
    session.finished = true;
    session.summary = { correct, answered, queued: session.queue.length, accuracy: percent(correct, answered), durationMs: Date.now() - session.startedAt };
    logActivity('practice', `Theory practice — ${correct} / ${answered} correct (${percent(correct, answered)}%)`, `${session.queue.length} question${session.queue.length === 1 ? '' : 's'} · ${formatDuration(Date.now() - session.startedAt)}`);
    saveState();
  } else {
    session.index++;
  }
  saveSession();
  renderAll();
}
function retakeCurrentSession() {
  if (!session) return;
  if (session.kind === 'practice') {
    startTheorySession({ scope: session.scope, mode: session.mode, count: session.config ? session.config.count : 20 });
  } else {
    startMockSession(session.timeLimitSec || 0);
  }
}
function exitSession() {
  if (session && session.kind === 'exam' && !session.finished) {
    if (!confirm('Leave the mock exam? Your answers will be lost.')) return;
  }
  clearSession();
  clearExamTimer();
  if (session && session.kind === 'exam') go('#/mock'); else go('#/theory');
}
function toggleBookmark(id) {
  const p = state.progress[id] || { seen: 0, correct: 0, wrong: 0, box: 0, due: 0, last: 0, starred: false };
  p.starred = !p.starred;
  state.progress[id] = p;
  saveState();
  renderAll({ keepScroll: true });
  toast(p.starred ? 'Bookmarked ☆→★' : 'Bookmark removed');
}

/* ---------- session pages ---------- */
function renderSessionPage() {
  if (!session) {
    view.innerHTML = `<div class="page"><div class="card card-pad empty"><div class="em">◷</div><h1 style="font-family:var(--serif);font-size:28px">No active session</h1><p style="margin:8px 0 18px">Start from theory or a mock exam.</p><a class="btn btn-primary" href="#/theory">Open theory bank</a></div></div>`;
    return;
  }
  if (session.finished) { renderSessionSummary(); return; }
  if (session.kind === 'exam') renderExamPage(); else renderPracticePage();
}

function questionMeta(q) {
  const m = SUBJECTS[q.code];
  const p = state.progress[q.id];
  const starred = p && p.starred;
  return `<div class="q-meta">
    <span class="q-subject ${m.cls}">${m.icon} ${esc(m.el)}</span>
    <span class="qid">Θέμα ${q.num} · ${q.type === 'mc' ? (q.multiple ? 'multiple answers' : 'multiple choice') : q.type === 'tf' ? 'true / false' : 'written answer'}</span>
    <span class="spacer"></span>
    ${session.kind === 'practice' ? `<button class="bookmark-btn${starred ? ' on' : ''}" data-action="toggle-bookmark" data-id="${esc(q.id)}" title="Bookmark this question" aria-label="Bookmark">${starred ? '★' : '☆'}</button>` : ''}
    <button class="en-toggle${translationOn() ? ' on' : ''}" data-action="toggle-translation" title="Show or hide the English translation" aria-pressed="${translationOn()}">${translationOn() ? 'EN on' : 'EN off'}</button>
  </div>`;
}
function sourceDetails(q) {
  return `<details class="source-details"><summary>Official source page · ${esc(q.code.toUpperCase())} p. ${q.page}</summary><a class="source-page-link" href="pages/${q.code}-${q.page}.jpg" target="_blank" rel="noopener">Open the original scanned page ↗</a></details>`;
}

function renderPracticePage() {
  const q = THEORY_BY_ID[session.queue[session.index]];
  const m = SUBJECTS[q.code];
  const total = session.queue.length, idx = session.index;
  const res = session.result;
  const tr = (translationOn() && TRANSLATIONS.theory) ? (TRANSLATIONS.theory[q.id] || null) : null;
  const matchData = (typeof MATCHING !== 'undefined' && MATCHING[q.id]) ? MATCHING[q.id] : null;
  const sortData = (typeof COLUMN_SORT !== 'undefined' && COLUMN_SORT[q.id]) ? COLUMN_SORT[q.id] : null;
  const pairData = (typeof COLUMN_PAIRS !== 'undefined' && COLUMN_PAIRS[q.id]) ? COLUMN_PAIRS[q.id] : null;
  let body = '';

  if (pairData) {
    body = renderColumnPairPractice(q, pairData, tr);
  } else if (sortData) {
    body = renderColumnSortPractice(q, sortData, tr);
  } else if (matchData) {
    body = renderMatchingPractice(q, matchData, tr);
  } else if (q.type === 'mc') {
    const sel = session.pick;
    const isMulti = !!q.multiple;
    const picked = isMulti ? (Array.isArray(sel) ? sel : []) : [];
    const correctKeys = isMulti ? (q.answerLetters || []) : [q.answerLetter];
    const isPicked = key => isMulti ? picked.includes(key) : sel === key;
    const hasPick = isMulti ? picked.length > 0 : !!sel;
    const opts = (q.options || []).map((o, oi) => {
      let cls = 'option';
      if (res) { if (correctKeys.includes(o.key)) cls += ' correct'; else if (isPicked(o.key)) cls += ' wrong'; }
      else if (isPicked(o.key)) cls += ' selected';
      const en = tr && tr.options ? tr.options[oi] : '';
      return `<button class="${cls}" data-action="pick" data-key="${esc(o.key)}" ${res ? 'disabled' : ''}><span class="opt-key">${esc(o.key)}</span><span class="opt-text"><span class="opt-el">${esc(o.text)}</span>${en ? `<span class="opt-en" lang="en">${esc(en)}</span>` : ''}</span></button>`;
    }).join('');
    body = `<div class="q-instructions">${isMulti ? 'Select every correct answer, then check it.' : 'Choose the correct answer, then check it.'}</div>
      <div class="q-text">${esc(q.questionText || q.prompt)}</div>
      ${enBlock(tr && tr.text)}
      <div class="options">${opts}</div>
      ${res ? feedbackHtml(q, res) : `<div class="q-actions"><span></span><button class="btn btn-primary btn-lg" data-action="check" ${hasPick ? '' : 'disabled'}>Check answer</button></div>`}
      ${res ? `<div class="q-actions"><span></span><button class="btn btn-primary btn-lg" data-action="next">${idx + 1 >= total ? 'Finish session →' : 'Next question →'}</button></div>` : ''}`;
  } else if (q.type === 'tf') {
    const selections = session.picks || {};
    const rows = (q.statements || []).map(s => {
      const user = selections[s.n];
      const right = q.answerMap[s.n];
      let rowCls = 'tf-row';
      if (res) rowCls += (user === right ? ' right' : ' wrong');
      const btns = ['Σ', 'Λ'].map(v => {
        let cls = 'tf-btn';
        if (res) { if (v === right) cls += ' right'; if (user === v && v !== right) cls += ' wrong'; }
        else if (user === v) cls += ' active';
        return `<button class="${cls}" data-action="tf-pick" data-n="${s.n}" data-val="${v}" ${res ? 'disabled' : ''}>${v}</button>`;
      }).join('');
      const en = tr && tr.statements ? tr.statements[s.n] : '';
      return `<div class="${rowCls}"><div class="tf-stmt"><span class="tf-num">${s.n}</span><span><span>${esc(s.text)}</span>${en ? `<span class="translation-line" lang="en">${esc(en)}</span>` : ''}</span></div><div class="tf-btns">${btns}</div></div>`;
    }).join('');
    body = `<div class="q-instructions">${esc(q.tfContext || 'Read each statement. Is it true (Σ) or false (Λ)?')}</div>
      ${enBlock(tr && tr.context)}
      <div class="tf-list">${rows}</div>
      ${res ? feedbackHtml(q, res) : `<div class="q-actions"><span></span><button class="btn btn-primary btn-lg" data-action="check">Check answer</button></div>`}
      ${res ? `<div class="q-actions"><span></span><button class="btn btn-primary btn-lg" data-action="next">${idx + 1 >= total ? 'Finish session →' : 'Next question →'}</button></div>` : ''}`;
  } else {
    body = `<div class="q-instructions">Work it out on paper or in your head, then reveal the official answer and judge yourself honestly.</div>
      <div class="open-prompt">${esc(q.prompt || q.questionText || '')}</div>
      ${enBlock(tr && tr.text)}
      ${!session.revealed ? `<div class="q-actions"><span></span><button class="btn btn-primary btn-lg" data-action="show-answer">Show official answer →</button></div>` : ''}
      ${session.revealed ? `<div class="official-box"><div class="ob-label">Official answer</div>${esc(q.answer || 'See the source page.')}</div>` : ''}
      ${session.revealed && !res ? `<div class="q-actions"><span class="small muted">Did you know it?</span><div class="btn-row"><button class="btn btn-outline" data-action="self-grade" data-known="0">Needs review</button><button class="btn btn-primary" data-action="self-grade" data-known="1">I knew it ✓</button></div></div>` : ''}
      ${res ? feedbackHtml(q, res) : ''}
      ${res ? `<div class="q-actions"><span></span><button class="btn btn-primary btn-lg" data-action="next">${idx + 1 >= total ? 'Finish session →' : 'Next question →'}</button></div>` : ''}`;
  }

  view.innerHTML = `
    <div class="page">
      <div class="session-head">
        <button class="btn btn-ghost btn-sm" data-action="exit-session">← Exit</button>
        <div class="session-progress"><span>${idx + 1} / ${total}</span><div class="bar"><span style="width:${Math.round((idx) / total * 100)}%"></span></div></div>
      </div>
      <article class="card q-card ${m.cls}">
        ${questionMeta(q)}
        ${body}
        ${typeof geoWorksheetButtonForQuestion === 'function' ? geoWorksheetButtonForQuestion(q) : ''}
        ${sourceDetails(q)}
      </article>
    </div>`;
}
function feedbackHtml(q, res) {
  const ok = res.correct;
  let answerPart = '';
  if (q.type === 'mc') answerPart = `<div class="ans"><b>Official answer:</b> ${esc(correctAnswerText(q))}</div>`;
  else if (q.type === 'tf') answerPart = `<div class="ans"><b>Official answer:</b> ${esc(q.answer || correctAnswerText(q))}</div>`;
  return `<div class="feedback ${ok ? 'ok' : 'bad'}"><div class="fb-title">${ok ? 'Σωστά! ✓' : 'Not quite — review this one'}</div><div>${ok ? (res.user === 'self' ? 'You knew it.' : 'Correct answer recorded.') : 'A wrong answer brings this question back to your review queue.'}</div>${answerPart}</div>`;
}

function renderExamPage() {
  const q = THEORY_BY_ID[session.queue[session.index]];
  const m = SUBJECTS[q.code];
  const total = session.queue.length, idx = session.index;
  const ans = session.answers[q.id];
  const tr = (translationOn() && TRANSLATIONS.theory) ? (TRANSLATIONS.theory[q.id] || null) : null;
  let body = '';
  if (q.type === 'mc') {
    const picked = q.multiple && Array.isArray(ans) ? ans : [];
    const opts = (q.options || []).map((o, oi) => {
      const chosen = q.multiple ? picked.includes(o.key) : ans === o.key;
      const cls = 'option' + (chosen ? ' selected' : '');
      const en = tr && tr.options ? tr.options[oi] : '';
      return `<button class="${cls}" data-action="exam-pick" data-key="${esc(o.key)}"><span class="opt-key">${esc(o.key)}</span><span class="opt-text"><span class="opt-el">${esc(o.text)}</span>${en ? `<span class="opt-en" lang="en">${esc(en)}</span>` : ''}</span></button>`;
    }).join('');
    body = `<div class="q-text">${esc(q.questionText || q.prompt)}</div>${enBlock(tr && tr.text)}<div class="options">${opts}</div>`;
  } else {
    const selections = ans || {};
    const rows = (q.statements || []).map(s => {
      const user = selections[s.n];
      const btns = ['Σ', 'Λ'].map(v => `<button class="tf-btn${user === v ? ' active' : ''}" data-action="exam-tf" data-n="${s.n}" data-val="${v}">${v}</button>`).join('');
      const en = tr && tr.statements ? tr.statements[s.n] : '';
      return `<div class="tf-row"><div class="tf-stmt"><span class="tf-num">${s.n}</span><span><span>${esc(s.text)}</span>${en ? `<span class="translation-line" lang="en">${esc(en)}</span>` : ''}</span></div><div class="tf-btns">${btns}</div></div>`;
    }).join('');
    body = `<div class="q-instructions">${esc(q.tfContext || 'Read each statement. Is it true (Σ) or false (Λ)?')}</div>${enBlock(tr && tr.context)}<div class="tf-list">${rows}</div>`;
  }
  const dots = session.queue.map((id, i) => `<button class="exam-dot${isAnsweredValue(session.answers[id]) ? ' answered' : ''}${i === idx ? ' current' : ''}" data-action="exam-goto" data-index="${i}" title="Question ${i + 1}">${i + 1}</button>`).join('');
  view.innerHTML = `
    <div class="page">
      <div class="exam-bar">
        <div class="row"><span class="pill pill-gold">Theory mock</span><span>Question <strong>${idx + 1}</strong> / ${total}</span></div>
        <div class="row"><span class="small muted">Time left</span><span class="exam-timer" id="examTimer">${session.timeLimitSec ? formatClock(examRemaining()) : 'untimed'}</span></div>
      </div>
      <div class="exam-dots">${dots}</div>
      <article class="card q-card ${m.cls}">
        ${questionMeta(q)}
        ${body}
        <div class="q-actions">
          <div class="btn-row">${idx > 0 ? '<button class="btn btn-outline" data-action="exam-prev">← Previous</button>' : ''}<button class="btn btn-ghost" data-action="exit-exam">Exit exam</button></div>
          <div class="btn-row">${idx < total - 1 ? '<button class="btn btn-primary" data-action="exam-next">Next →</button>' : ''}<button class="btn btn-gold" data-action="exam-submit">Submit exam</button></div>
        </div>
        ${sourceDetails(q)}
      </article>
    </div>`;
  startExamTimer();
}

function renderSessionSummary() {
  if (!session || !session.summary) { view.innerHTML = '<div class="card card-pad">No summary.</div>'; return; }
  if (session.kind === 'exam') {
    const s = session.summary;
    const review = s.details.map((d, i) => {
      const q = d.q;
      const prompt = (q.questionText || q.prompt || '').replace(/\s+/g, ' ').slice(0, 180);
      return `<div class="er ${d.correct ? 'correct' : 'wrong'}">
        <div class="row between"><span><strong>${i + 1}.</strong> ${esc(prompt)}${(q.questionText || q.prompt || '').length > 180 ? '…' : ''}</span><span class="pill ${d.correct ? 'pill-green' : 'pill-red'}">${d.correct ? '✓ correct' : '✗ wrong'}</span></div>
        <div class="small" style="margin-top:5px"><strong>Your answer:</strong> ${esc(d.answered ? userAnswerText(q, d.user) : '— unanswered')} ${d.correct ? '' : ' · <strong>Correct:</strong> ' + esc(correctAnswerText(q))}</div>
      </div>`;
    }).join('');
    const byCodeHtml = SUBJECT_ORDER.map(code => `<div class="row between" style="padding:4px 0;font-size:12.5px"><span><span class="dot ${code}"></span> ${esc(SUBJECTS[code].el)}</span><span><strong>${s.byCode[code].correct}</strong> / ${s.byCode[code].total}</span></div>`).join('');
    view.innerHTML = `
      <div class="page">
        <div class="card summary-card">
          <div class="eyebrow">Theory mock · submitted</div>
          <div class="score-big">${s.score}<span> / 40</span></div>
          <div class="summary-title" style="color:${s.passed ? 'var(--success)' : 'var(--danger)'}">${s.passed ? 'Πέρασες το θεωρητικό όριο ✓' : 'Below the 20 / 40 threshold'}</div>
          <div class="summary-sub">${s.correctCount} of 20 correct · ${formatDuration(s.durationSec * 1000)} ${s.auto ? '· time expired' : ''}</div>
          <div class="summary-grid">
            <div class="summary-cell"><div class="n">${s.score}</div><div class="l">score / 40</div></div>
            <div class="summary-cell"><div class="n">${s.correctCount}</div><div class="l">correct answers</div></div>
            <div class="summary-cell"><div class="n">${s.details.filter(d => d.answered).length}</div><div class="l">answered</div></div>
            <div class="summary-cell"><div class="n">${s.durationSec ? Math.floor(s.durationSec / 60) + 'm ' + pad2(s.durationSec % 60) + 's' : '—'}</div><div class="l">time used</div></div>
          </div>
          <div style="max-width:360px;margin:15px auto 0">${byCodeHtml}</div>
          <div class="btn-row" style="justify-content:center;margin-top:19px"><button class="btn btn-primary" data-action="retake-session">Try again</button><a class="btn btn-outline" href="#/mock">Back to mock home</a><a class="btn btn-ghost" href="#/">Dashboard</a></div>
        </div>
        <div class="card card-pad exam-review" style="margin-top:16px">
          <div class="panel-title"><h3>Answer review</h3><span class="small muted">theory section only</span></div>
          ${review}
        </div>
      </div>`;
  } else {
    const s = session.summary;
    view.innerHTML = `
      <div class="page">
        <div class="card summary-card">
          <div class="eyebrow">Practice complete</div>
          <div class="score-big">${s.accuracy}<span>%</span></div>
          <div class="summary-title">${s.correct} / ${s.answered} correct</div>
          <div class="summary-sub">${s.queued} question${s.queued === 1 ? '' : 's'} · ${formatDuration(s.durationMs || 0)}</div>
          <div class="btn-row" style="justify-content:center;margin-top:19px"><button class="btn btn-primary" data-action="retake-session">Practise again</button><a class="btn btn-outline" href="#/theory">Theory home</a><a class="btn btn-ghost" href="#/">Dashboard</a></div>
        </div>
      </div>`;
  }
}
