'use strict';
/* ============================================================
   Language lab: listening, writing, speaking, AI feedback, settings
   ============================================================ */

/* ================= LISTENING ================= */
let listenState = null;

/* ---------- Manual study status for Listening and Writing topics ---------- */
function languageStatusMap(kind) {
  if (!state.languageStatus || typeof state.languageStatus !== 'object') state.languageStatus = {};
  if (!state.languageStatus[kind] || typeof state.languageStatus[kind] !== 'object') state.languageStatus[kind] = {};
  return state.languageStatus[kind];
}
function languageStatusFor(kind, n) {
  const v = languageStatusMap(kind)[n];
  return v === 'done' || v === 'review' ? v : null;
}
function languageStatusLabel(kind, status) {
  if (status === 'done') return kind === 'listening' ? '✓ Listened' : '✓ Done';
  if (status === 'review') return '⚑ Needs review';
  return '';
}
function languageStatusCounts(kind, list) {
  const map = languageStatusMap(kind), out = { done: 0, review: 0 };
  for (const t of list) { if (map[t.n] === 'done') out.done++; else if (map[t.n] === 'review') out.review++; }
  return out;
}
function setLanguageStatus(kind, n, status) {
  if ((kind !== 'listening' && kind !== 'writing') || (status !== 'done' && status !== 'review')) return;
  const map = languageStatusMap(kind);
  const was = map[n];
  if (was === status) delete map[n]; else map[n] = status;
  saveState();
  renderAll({ keepScroll: true });
  if (was === status) toast('Study status cleared.');
  else toast(status === 'done' ? (kind === 'listening' ? 'Marked as listened ✓' : 'Marked as done ✓') : 'Marked as needs review');
}
function languageStatusBar(kind, n) {
  const cur = languageStatusFor(kind, n);
  return `<div class="study-status-bar" data-study-status="${kind}-${n}">
    <span class="study-status-label">Study status</span>
    <button class="study-status-btn done${cur === 'done' ? ' active' : ''}" data-action="language-status" data-kind="${kind}" data-n="${n}" data-status="done" aria-pressed="${cur === 'done'}">${kind === 'listening' ? '✓ Listened' : '✓ Done'}</button>
    <button class="study-status-btn review${cur === 'review' ? ' active' : ''}" data-action="language-status" data-kind="${kind}" data-n="${n}" data-status="review" aria-pressed="${cur === 'review'}">⚑ Needs review</button>
    <span class="small muted">${cur ? 'Click the active button again to clear.' : 'Green: done · Yellow: needs more attention.'}</span>
  </div>`;
}
function languageStatusLegend(kind) {
  return `<div class="status-legend"><span><i class="status-dot done"></i>${kind === 'listening' ? 'Listened' : 'Done / passed'}</span><span><i class="status-dot review"></i>Needs review</span><span><i class="status-dot"></i>Unmarked</span><span class="small muted">Mark a topic from its page; click the active button again to clear.</span></div>`;
}

function renderListeningHome() {
  const attempted = LISTENING.filter(t => state.listening[t.n]);
  const marks = languageStatusCounts('listening', LISTENING);
  view.innerHTML = `
    <div class="page">
      <div class="page-head"><div><div class="eyebrow">Κατανόηση Προφορικού Λόγου</div><h1>Listening</h1><p class="lead">50 official recorded topics · 15 points in the exam. Each topic has two parts: 5 multiple-choice questions and 5 true/false statements.</p></div><a class="btn btn-outline" href="#/language">← Language lab</a></div>
      <div class="card card-pad" style="margin-bottom:17px">
        <div class="row wrap" style="gap:22px">
          <div><div class="small muted">Topics</div><div style="font-family:var(--serif);font-size:23px;font-weight:700">${LISTENING.length}</div></div>
          <div><div class="small muted">Attempted</div><div style="font-family:var(--serif);font-size:23px;font-weight:700">${attempted.length}</div></div>
          <div><div class="small muted">✓ Listened</div><div style="font-family:var(--serif);font-size:23px;font-weight:700;color:var(--success)">${marks.done}</div></div>
          <div><div class="small muted">⚑ Needs review</div><div style="font-family:var(--serif);font-size:23px;font-weight:700;color:#9a7528">${marks.review}</div></div>
          <div><div class="small muted">Best scores so far</div><div style="font-family:var(--serif);font-size:23px;font-weight:700">${attempted.filter(t => (state.listening[t.n].best || 0) >= 10).length} <span style="font-size:12px;font-weight:400;color:var(--muted)">passing 10/15</span></div></div>
        </div>
        <p class="hint" style="margin-top:9px">Each topic gives 10 items × 1.5 points = 15 points. The audio for each topic is the official Ministry recording.</p>
        ${languageStatusLegend('listening')}
      </div>
      <div class="topic-grid">
        ${LISTENING.map(t => { const st = state.listening[t.n]; const mark = languageStatusFor('listening', t.n); const tb = mark ? `${languageStatusLabel('listening', mark)}${st ? ` · best ${st.best} / 15` : ''}` : (st ? `best ${st.best} / 15` : 'start →'); return `<a class="topic-tile${mark ? ' ' + mark : ''}" href="#/listening/${t.n}"><div class="tn">Topic ${t.n}</div><div class="ts">${t.partA.length} multiple choice · ${t.partB.length} true / false</div><div class="tb">${tb}</div></a>`; }).join('')}
      </div>
    </div>`;
}

function renderListeningTopic(n) {
  const t = LISTENING_BY_N[n];
  if (!t) { view.innerHTML = '<div class="card card-pad"><h1>Topic not found</h1><p><a href="#/listening">Back to listening</a></p></div>'; return; }
  if (!listenState || listenState.n !== n) listenState = { n, answers: {}, checked: false, score: null, correct: null };
  const st = listenState;
  const ans = st.answers;
  const tr = (translationOn() && TRANSLATIONS.listening) ? (TRANSLATIONS.listening[String(n)] || null) : null;
  const audioSrc = t.audioUrl || `audio/listening-${pad2(n)}.mp3`;
  const aHtml = t.partA.map(q => {
    const trq = tr && tr.partA ? tr.partA[q.n - 1] : null;
    const opts = q.options.map((o, oi) => {
      let cls = 'lchoice';
      const chosen = ans['a' + q.n] === o.key;
      if (st.checked) { if (o.key === q.answer) cls += ' right'; else if (chosen) cls += ' wrong'; }
      else if (chosen) cls += ' selected';
      const en = trq && trq.options ? trq.options[oi] : '';
      return `<button class="${cls}" data-action="listen-pick" data-key="a${q.n}" data-val="${esc(o.key)}" aria-pressed="${chosen}" ${st.checked ? 'disabled' : ''}><span class="ltag">${esc(o.key)}</span><span>${esc(o.text)}${en ? `<span class="opt-en" lang="en">${esc(en)}</span>` : ''}</span></button>`;
    }).join('');
    return `<div class="listen-q"><div class="lq-head"><span class="lq-num">${q.n}.</span><span><span>${esc(q.text)}</span>${trq && trq.text ? `<span class="translation-line" lang="en">${esc(trq.text)}</span>` : ''}</span></div><div style="display:flex;flex-direction:column;gap:2px">${opts}</div></div>`;
  }).join('');
  const bHtml = t.partB.map(s => {
    const user = ans['b' + s.n];
    const en = tr && tr.partB ? tr.partB[s.n] : '';
    let stCls = '';
    if (st.checked) stCls = user === s.answer ? 'right' : 'wrong';
    const btns = ['Σ', 'Λ'].map(v => {
      let cls = 'tf-btn';
      if (st.checked) { if (v === s.answer) cls += ' right'; else if (user === v) cls += ' wrong'; }
      else if (user === v) cls += ' active';
      return `<button class="${cls}" data-action="listen-pick" data-key="b${s.n}" data-val="${v}" aria-pressed="${user === v}" ${st.checked ? 'disabled' : ''}>${v}</button>`;
    }).join('');
    return `<div class="tf-row ${stCls}"><div class="tf-stmt"><span class="tf-num">${s.n}</span><span><span>${esc(s.text)}</span>${en ? `<span class="translation-line" lang="en">${esc(en)}</span>` : ''}</span></div><div class="tf-btns">${btns}</div></div>`;
  }).join('');
  const answered = Object.keys(ans).length;
  view.innerHTML = `
    <div class="page">
      <div class="session-head"><a class="back" href="#/listening">← All listening topics</a><span class="pill pill-blue">Σελίδα · Topic ${n} / 50</span></div>
      <div class="page-head"><div><div class="eyebrow">Κατανόηση Προφορικού Λόγου</div><h1>Listening · Topic ${n}</h1><p class="lead">Listen to the recording as many times as you like in practice. Then answer all 10 items.</p></div></div>
      ${languageStatusBar('listening', n)}
      <div class="card audio-card">
        <audio controls preload="metadata" src="${esc(audioSrc)}"></audio>
        <div class="audio-note">Official Ministry audio · streamed directly from <a href="${esc(audioSrc)}" target="_blank" rel="noopener">exetaseis-ithageneia.ypes.gr ↗</a></div>
      </div>
      <div class="listen-part-title">Μέρος Α · multiple choice</div>
      <div class="small muted" style="margin-bottom:10px">Choose the correct answer, α / β / γ.</div>
      ${aHtml}
      <div class="listen-part-title">Μέρος Β · Σωστό (Σ) ή Λάθος (Λ)</div>
      <div class="small muted" style="margin-bottom:10px">Mark each statement true (Σ) or false (Λ).</div>
      <div class="tf-list">${bHtml}</div>
      ${st.checked ? `<div class="listen-score"><div class="sc">${st.score} / 15</div><div>${st.correct} of 10 items correct${answered < 10 ? ` · ${10 - answered} unanswered` : ''}</div><div class="btn-row" style="margin-top:9px"><button class="btn btn-outline btn-sm" data-action="listen-retry">Try again</button><a class="btn btn-ghost btn-sm" href="#/listening">Next topic →</a></div></div>` : `<div class="q-actions" style="margin-top:18px"><span class="small muted" id="listenAnsweredCount">${answered} / 10 answered</span><button class="btn btn-primary btn-lg" data-action="listen-check" data-n="${n}">Check answers</button></div>`}
    </div>`;
}
function listenPick(key, val) {
  if (!listenState || listenState.checked) return;
  listenState.answers[key] = val;
  // Update just the affected controls without re-rendering the page:
  // replacing the page would also destroy the <audio> element and stop playback.
  const part = key[0], num = key.slice(1);
  document.querySelectorAll('[data-action="listen-pick"]').forEach(btn => {
    const k = btn.dataset.key || '';
    if (k[0] !== part || k.slice(1) !== num) return;
    const on = btn.dataset.val === val;
    if (part === 'a') btn.classList.toggle('selected', on);
    else btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  const countEl = document.getElementById('listenAnsweredCount');
  if (countEl) countEl.textContent = `${Object.keys(listenState.answers).length} / 10 answered`;
}
function listenCheck(n) {
  if (!listenState || listenState.n !== n || listenState.checked) return;
  const t = LISTENING_BY_N[n];
  if (!t) return;
  const answered = Object.keys(listenState.answers).length;
  if (!answered) { toast('Answer at least one item first.'); return; }
  let correct = 0;
  for (const q of t.partA) if (listenState.answers['a' + q.n] === q.answer) correct++;
  for (const s of t.partB) if (listenState.answers['b' + s.n] === s.answer) correct++;
  const score = Math.round(correct * 1.5 * 10) / 10;
  listenState.checked = true; listenState.correct = correct; listenState.score = score;
  const old = state.listening[n] || { attempts: 0, best: 0 };
  old.attempts = (old.attempts || 0) + 1;
  old.best = Math.max(old.best || 0, score);
  old.last = score; old.correct = correct; old.date = Date.now();
  state.listening[n] = old;
  bumpDay({ answered: 10, correct, listening: 10 });
  logActivity('listening', `Listening topic ${n} — ${score} / 15`, `${correct} of 10 correct`);
  saveState();
  renderAll({ keepScroll: true });
}

/* ================= WRITING ================= */
let writingState = { n: null, tab: 'prompt' };
let draftSaveTimer = null;

function writingWordClass(wc) { return wc >= 80 && wc <= 100 ? 'ok' : 'low'; }

function renderWritingHome() {
  const graded = Object.keys(state.essays).length;
  const marks = languageStatusCounts('writing', WRITTEN);
  view.innerHTML = `
    <div class="page">
      <div class="page-head"><div><div class="eyebrow">Κατανόηση και Παραγωγή Γραπτού Λόγου</div><h1>Writing</h1><p class="lead">100 official reading-and-writing topics. Each gives you a text, a set of language tasks, and an 80–100 word writing prompt.</p></div><a class="btn btn-outline" href="#/language">← Language lab</a></div>
      <div class="card card-pad" style="margin-bottom:17px">
        <div class="row wrap" style="gap:22px"><div><div class="small muted">Topics</div><div style="font-family:var(--serif);font-size:23px;font-weight:700">${WRITTEN.length}</div></div><div><div class="small muted">AI-graded essays</div><div style="font-family:var(--serif);font-size:23px;font-weight:700">${graded}</div></div><div><div class="small muted">✓ Done</div><div style="font-family:var(--serif);font-size:23px;font-weight:700;color:var(--success)">${marks.done}</div></div><div><div class="small muted">⚑ Needs review</div><div style="font-family:var(--serif);font-size:23px;font-weight:700;color:#9a7528">${marks.review}</div></div><div><div class="small muted">Exam weight</div><div style="font-family:var(--serif);font-size:23px;font-weight:700">12 <span style="font-size:12px;font-weight:400;color:var(--muted)">/ 60 language</span></div></div></div>
        <div class="row wrap" style="margin-top:13px;gap:8px"><input id="writingSearch" placeholder="Search by topic number or title…" style="flex:1;min-width:180px;padding:10px 12px;border:1px solid var(--line-2);border-radius:10px;background:#fffefb;font-size:13px" /></div>
        ${languageStatusLegend('writing')}
      </div>
      <div class="topic-grid" id="writingGrid">
        ${WRITTEN.map(w => { const rec = state.essays[w.n]; const last = rec && rec.last; const mark = languageStatusFor('writing', w.n); const tb = mark ? `${languageStatusLabel('writing', mark)}${last ? ` · AI ${last.result.score} / 12` : ''}` : (last ? `AI ${last.result.score} / 12` : 'open →'); return `<a class="topic-tile${mark ? ' ' + mark : ''}" data-search="${esc((w.n + ' ' + w.title).toLowerCase())}" href="#/writing/${w.n}"><div class="tn">Θέμα ${w.n}</div><div class="ts">${esc((w.title || '').slice(0, 52))}${(w.title || '').length > 52 ? '…' : ''}</div><div class="tb">${tb}</div></a>`; }).join('')}
      </div>
    </div>`;
  const search = document.getElementById('writingSearch');
  if (search) search.addEventListener('input', () => { const q = search.value.trim().toLowerCase(); document.querySelectorAll('#writingGrid .topic-tile').forEach(el => { el.style.display = !q || (el.dataset.search || '').includes(q) ? '' : 'none'; }); });
}

function renderWritingTopic(n) {
  const w = WRITTEN_BY_N[n];
  if (!w) { view.innerHTML = '<div class="card card-pad"><h1>Topic not found</h1><p><a href="#/writing">Back to writing</a></p></div>'; return; }
  if (writingState.n !== n) writingState = { n, tab: 'prompt' };
  const tab = writingState.tab || 'prompt';
  const draft = state.essayDrafts[n] || '';
  const rec = state.essays[n];
  const last = rec && rec.last;
  const tr = (translationOn() && TRANSLATIONS.writing) ? (TRANSLATIONS.writing[String(n)] || null) : null;
  let body = '';
  if (tab === 'reading') body = `${tr && tr.title ? `<div class="translation-title" lang="en">${esc(tr.title)}</div>` : ''}<div class="passage">${esc(w.reading)}</div>`;
  else if (tab === 'partA') body = `<div class="official-text">${esc(w.partA)}</div>${enBlock(tr && tr.partA)}`;
  else if (tab === 'partB') body = `<div class="official-text">${esc(w.partB)}</div>${enBlock(tr && tr.partB)}`;
  else if (tab === 'answers') body = `<p class="small muted" style="margin-bottom:10px">Official answer key for the reading and language tasks (Μέρη Α & Β).</p><div class="official-text">${esc(w.answerKey || '')}</div>`;
  else {
    const wc = wordCount(draft);
    body = `<div class="eyebrow" style="margin-top:0">Παραγωγή Γραπτού Λόγου · 12 points</div>
      <div class="official-text" style="font-size:14px;margin-bottom:15px">${esc(w.partC)}</div>
      ${enBlock(tr && tr.partC)}
      <div class="writer">
        <textarea id="essayInput" placeholder="Γράψε εδώ το κείμενό σου στα ελληνικά… (80–100 λέξεις)" spellcheck="false">${esc(draft)}</textarea>
        <div class="writer-foot"><span class="wordcount ${writingWordClass(wc)}" id="essayWordCount">${wc} words <span class="muted">· target 80–100</span></span><span class="small muted">Your draft is saved in this browser.</span></div>
      </div>
      <div class="btn-row" style="margin-top:11px">
        <button class="btn btn-primary" data-action="grade-essay" data-n="${n}">✦ Grade with AI</button>
        <button class="btn btn-outline btn-sm" data-action="clear-essay" data-n="${n}">Clear draft</button>
        ${state.settings.apiKey ? '' : '<span class="small" style="color:var(--gold)">Add a DeepSeek API key in <a href="#/settings">Settings</a> first.</span>'}
      </div>
      <div id="aiResultSlot">${last && last.result ? renderAIResult('essay', last.result, last.date) : ''}</div>`;
  }
  view.innerHTML = `
    <div class="page">
      <div class="session-head"><a class="back" href="#/writing">← All writing topics</a><span class="pill pill-blue">Θέμα ${n} / 100</span></div>
      <div class="page-head"><div><div class="eyebrow">Writing · ${esc(w.title || 'Θέμα ' + n)}</div><h1 style="font-size:clamp(25px,3vw,36px)">Θέμα ${n}</h1></div><div class="btn-row">${n > 1 ? `<a class="btn btn-outline btn-sm" href="#/writing/${n - 1}">← ${n - 1}</a>` : ''}${n < 100 ? `<a class="btn btn-outline btn-sm" href="#/writing/${n + 1}">${n + 1} →</a>` : ''}</div></div>
      ${languageStatusBar('writing', n)}
      <div class="tabs" role="tablist">
        <button class="tab${tab === 'prompt' ? ' active' : ''}" data-action="writing-tab" data-tab="prompt">Writing task</button>
        <button class="tab${tab === 'reading' ? ' active' : ''}" data-action="writing-tab" data-tab="reading">Reading text</button>
        <button class="tab${tab === 'partA' ? ' active' : ''}" data-action="writing-tab" data-tab="partA">Part A</button>
        <button class="tab${tab === 'partB' ? ' active' : ''}" data-action="writing-tab" data-tab="partB">Part B</button>
        <button class="tab${tab === 'answers' ? ' active' : ''}" data-action="writing-tab" data-tab="answers">Answer key</button>
      </div>
      <article class="card card-pad">${body}</article>
    </div>`;
}
function setWritingTab(tab) { writingState.tab = tab; renderAll({ keepScroll: true }); }
function saveWritingDraft(n, text) {
  state.essayDrafts[n] = text;
  clearTimeout(draftSaveTimer);
  draftSaveTimer = setTimeout(() => saveState(), 300);
}
function clearEssayDraft(n) {
  if (!confirm('Clear this draft?')) return;
  state.essayDrafts[n] = ''; saveState(); renderAll({ keepScroll: true });
}

/* ================= AI HELPERS ================= */
const ESSAY_SYSTEM = [
  'You are a careful Greek-language examiner preparing an adult candidate for the Π.Ε.Γ.Π. examination (Certificate of Knowledge Adequacy for Naturalisation) in Greece.',
  'You assess ONLY the writing production task (Παραγωγή Γραπτού Λόγου), worth 12 points in the language section. The candidate should write 80–100 words in Greek, complete the communicative task, and show roughly CEFR B1 Greek: simple connected text, adequate vocabulary, basic grammar. Be realistic but constructive.',
  'Return ONLY one valid JSON object (no markdown fences, no extra text) with exactly these keys:',
  '{',
  ' "score": number from 0 to 12 (0.5 increments allowed),',
  ' "maxScore": 12,',
  ' "cefr": one of "A1","A2","B1","B1+","B2","C1","C2",',
  ' "breakdown": [ {"criterion":"Task & content","score":number,"max":3,"comment":"..."}, {"criterion":"Organisation & coherence","score":number,"max":3,"comment":"..."}, {"criterion":"Vocabulary & range","score":number,"max":3,"comment":"..."}, {"criterion":"Grammar & accuracy","score":number,"max":3,"comment":"..."} ],',
  ' "strengths": ["...", "..."],',
  ' "improvements": ["...", "..."],',
  ' "correctedVersion": "your corrected Greek version of the candidate text",',
  ' "feedback": "a short overall comment in English"',
  '}',
  'All comments, strengths, improvements and feedback should be in English; correctedVersion must be in Greek. Make the four breakdown scores add up to the total score. If the answer is too short, off-topic, or not in Greek, reflect that in the score. Do not invent a different task.'
].join('\n');

const SPEAK_SYSTEM = [
  'You are a practice examiner for the Π.Ε.Γ.Π. oral production section (Παραγωγή Προφορικού Λόγου), worth up to 15 points for a B1-level adult candidate in Greece.',
  'You receive the topic and a transcript of the candidate\'s spoken Greek answer. Judge ONLY what the transcript shows: task fulfilment, coherence and fluency of organisation, vocabulary range, and grammar accuracy. Do NOT judge pronunciation, intonation or accent — you have no audio. Say briefly in the feedback that this is a transcript-based assessment.',
  'The target is roughly CEFR B1: answer the questions in connected speech, give reasons and examples, speak in paragraphs.',
  'Return ONLY one valid JSON object (no markdown fences, no extra text) with exactly these keys:',
  '{',
  ' "score": number from 0 to 15 (0.5 increments allowed),',
  ' "maxScore": 15,',
  ' "cefr": one of "A1","A2","B1","B1+","B2","C1","C2",',
  ' "breakdown": [ {"criterion":"Task fulfilment","score":number,"max":4,"comment":"..."}, {"criterion":"Coherence & fluency","score":number,"max":4,"comment":"..."}, {"criterion":"Vocabulary","score":number,"max":3,"comment":"..."}, {"criterion":"Grammar","score":number,"max":4,"comment":"..."} ],',
  ' "strengths": ["...", "..."],',
  ' "improvements": ["...", "..."],',
  ' "suggestedAnswer": "a model spoken answer in Greek, around 100–140 words",',
  ' "feedback": "a short overall comment in English"',
  '}',
  'All comments, strengths, improvements and feedback should be in English; suggestedAnswer must be in Greek. Make the four breakdown scores add up to the total score.'
].join('\n');

function buildEssayMessages(w, text) {
  return [
    { role: 'system', content: ESSAY_SYSTEM },
    { role: 'user', content: 'OFFICIAL WRITING TASK (Παραγωγή Γραπτού Λόγου, 80–100 words):\n\n' + w.partC + '\n\nCANDIDATE\'S ESSAY (' + wordCount(text) + ' words):\n\n' + text }
  ];
}
function buildSpeakingMessages(topic, transcript) {
  return [
    { role: 'system', content: SPEAK_SYSTEM },
    { role: 'user', content: 'ORAL EXAM TOPIC (Παραγωγή Προφορικού Λόγου):\n\n' + topic.prompt + '\n\nCANDIDATE\'S SPOKEN ANSWER — AUTOMATIC TRANSCRIPT (' + wordCount(transcript) + ' words):\n\n' + transcript + '\n\nRemember: assess only what the transcript shows; do not judge pronunciation.' }
  ];
}
async function directDeepSeek(messages) {
  const apiKey = String(state.settings.apiKey || '').trim();
  if (!apiKey) throw new Error('No DeepSeek API key was provided. Add your key in Settings.');
  const model = state.settings.model || 'deepseek-chat';
  const payload = { model, messages, stream: false, max_tokens: model.includes('reasoner') ? 4096 : 1800 };
  if (!model.includes('reasoner')) payload.temperature = 0.3;
  let res;
  try {
    res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
      body: JSON.stringify(payload)
    });
  } catch (e) { throw new Error('Could not reach DeepSeek. Check your internet connection.'); }
  let data = null;
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) {
    const err = data && data.error;
    const msg = err && (err.message || err);
    throw new Error(typeof msg === 'string' ? msg : `DeepSeek request failed (HTTP ${res.status}).`);
  }
  const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (typeof text !== 'string') throw new Error('Unexpected response from DeepSeek.');
  return text;
}
async function callAI(messages) {
  let res = null;
  let proxyMissing = false;
  try {
    res = await fetch('api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apiKey: state.settings.apiKey, model: state.settings.model, messages }) });
  } catch (e) { proxyMissing = true; }
  // GitHub Pages is static: there is no Node proxy. DeepSeek's API allows browser CORS, so call it directly.
  if (!proxyMissing && res && [404, 405, 501].includes(res.status)) proxyMissing = true;
  if (proxyMissing) return await directDeepSeek(messages);
  let data = null;
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) {
    const msg = data && data.error ? data.error : `AI request failed (${res.status})`;
    throw new Error(msg);
  }
  if (!data || typeof data.text !== 'string') throw new Error('Unexpected response from the AI proxy.');
  return data.text;
}
function parseAIJson(text) {
  let s = String(text || '').trim();
  if (!s) throw new Error('The AI returned an empty response.');
  if (s.startsWith('```')) s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try { return JSON.parse(s); } catch (e) {}
  const first = s.indexOf('{'), last = s.lastIndexOf('}');
  if (first >= 0 && last > first) {
    try { return JSON.parse(s.slice(first, last + 1)); } catch (e) {}
  }
  throw new Error('The AI response was not valid JSON. Please try again.');
}
function normalizeAIResult(kind, obj) {
  const max = kind === 'essay' ? 12 : 15;
  const r = obj && typeof obj === 'object' ? obj : {};
  let score = Number(r.score);
  if (!isFinite(score)) score = 0;
  score = clamp(Math.round(score * 2) / 2, 0, max);
  const arr = (x) => Array.isArray(x) ? x.filter(v => v != null).map(v => String(v)).slice(0, 8) : (x ? [String(x)] : []);
  const breakdown = Array.isArray(r.breakdown) ? r.breakdown.slice(0, 6).map(b => ({ criterion: String(b.criterion || b.name || 'Criterion'), score: Number(b.score) || 0, max: Number(b.max) || 0, comment: String(b.comment || '') })) : [];
  return {
    score, maxScore: max, cefr: String(r.cefr || ''),
    breakdown, strengths: arr(r.strengths), improvements: arr(r.improvements),
    correctedVersion: String(r.correctedVersion || ''), suggestedAnswer: String(r.suggestedAnswer || ''),
    feedback: String(r.feedback || '')
  };
}
function renderAIResult(kind, r, date) {
  if (!r) return '';
  const max = r.maxScore || (kind === 'essay' ? 12 : 15);
  const breakdown = (r.breakdown || []).map(b => `<div class="ai-bd"><div class="bl"><span>${esc(b.criterion)}</span><span class="bv">${esc(b.score)} / ${esc(b.max)}</span></div><div class="bc">${esc(b.comment || '')}</div></div>`).join('');
  const strengths = (r.strengths || []).length ? `<div style="margin-top:13px"><div class="eyebrow" style="margin:0 0 3px">What works</div><ul class="ai-list">${r.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
  const improvements = (r.improvements || []).length ? `<div style="margin-top:13px"><div class="eyebrow" style="margin:0 0 3px">What to improve</div><ul class="ai-list">${r.improvements.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
  const corrected = kind === 'essay' && r.correctedVersion ? `<div class="ai-corrected"><strong>Corrected version (Greek)</strong><br>${esc(r.correctedVersion)}</div>` : '';
  const model = kind === 'speaking' && r.suggestedAnswer ? `<div class="ai-corrected"><strong>Model spoken answer (Greek)</strong><br>${esc(r.suggestedAnswer)}</div>` : '';
  return `<div class="ai-result">
    <h3>${kind === 'essay' ? 'AI essay feedback' : 'AI speaking feedback'} <span class="ai-score"><b>${esc(r.score)}</b> / ${esc(max)}</span>${r.cefr ? `<span class="pill pill-blue">CEFR ${esc(r.cefr)}</span>` : ''}</h3>
    ${r.feedback ? `<div class="ai-feedback">${esc(r.feedback)}</div>` : ''}
    ${breakdown ? `<div class="ai-breakdown">${breakdown}</div>` : ''}
    ${strengths}${improvements}${corrected}${model}
    <div class="ai-note">${esc(date ? 'Saved ' + new Date(date).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' · ' : '')}AI practice estimate only — not an official Π.Ε.Γ.Π. score.${kind === 'speaking' ? ' Pronunciation was not assessed.' : ''}</div>
  </div>`;
}

function aiLoadingHtml(text) { return `<div class="card-soft" style="padding:14px;margin-top:14px"><span class="ai-loading"><span class="spinner"></span>${esc(text)}</span></div>`; }
function aiErrorHtml(err) { return `<div class="feedback bad" style="margin-top:14px"><div class="fb-title">Could not get AI feedback</div><div>${esc(err && err.message ? err.message : String(err))}</div><div class="small" style="margin-top:7px">Check your <a href="#/settings">DeepSeek API key in Settings</a>, your connection, and that the local server is running.</div></div>`; }

async function gradeEssay(n, btn) {
  const w = WRITTEN_BY_N[n]; if (!w) return;
  const ta = document.getElementById('essayInput');
  const text = (ta && ta.value || '').trim();
  if (wordCount(text) < 15) { toast('Write at least a few sentences before grading.'); return; }
  if (!state.settings.apiKey) { toast('Add your DeepSeek API key in Settings first.'); go('#/settings'); return; }
  state.essayDrafts[n] = text; saveState();
  const slot = document.getElementById('aiResultSlot');
  if (slot) slot.innerHTML = aiLoadingHtml('DeepSeek is reading your essay…');
  if (btn) btn.disabled = true;
  try {
    const raw = await callAI(buildEssayMessages(w, text));
    const result = normalizeAIResult('essay', parseAIJson(raw));
    const rec = state.essays[n] || { last: null, history: [] };
    rec.last = { date: Date.now(), text, result };
    rec.history = [{ date: Date.now(), score: result.score, cefr: result.cefr }, ...(rec.history || [])].slice(0, 12);
    state.essays[n] = rec;
    bumpDay({ writing: 1 });
    logActivity('writing', `Writing Θέμα ${n} — AI ${result.score} / 12`, result.cefr ? `CEFR ${result.cefr}` : 'essay feedback');
    saveState();
    renderAll({ keepScroll: true });
    toast('AI feedback saved.');
  } catch (err) {
    if (slot) slot.innerHTML = aiErrorHtml(err);
    if (btn) btn.disabled = false;
  }
}

/* ================= SPEAKING ================= */
let recorderState = { active: false, topic: null, rec: null, stream: null, chunks: [], timer: null, recognition: null, startedAt: 0 };
let recAudioUrl = null, recAudioTopic = null;

function renderSpeakingHome() {
  view.innerHTML = `
    <div class="page">
      <div class="page-head"><div><div class="eyebrow">Παραγωγή Προφορικού Λόγου</div><h1>Speaking</h1><p class="lead">25 official photo-based speaking topics · 15 points. Record your answer, turn speech into text, and get AI feedback on the transcript.</p></div><a class="btn btn-outline" href="#/language">← Language lab</a></div>
      <div class="card card-pad" style="margin-bottom:17px">
        <div class="eyebrow">Warm-up questions used by examiners</div>
        <div class="row wrap" style="gap:7px;margin-top:8px">${(SPEAKING.intro || []).map(q => `<span class="pill" style="font-weight:500;letter-spacing:0;font-size:12px">${esc(q)}</span>`).join('')}</div>
        <p class="hint" style="margin-top:10px">The oral exam lasts up to 15 minutes: a short introductory chat, then you speak about the topic for a few minutes, answering the examiner's questions.</p>
      </div>
      <div class="topic-grid">
        ${(SPEAKING.topics || []).map(t => { const rec = state.speaking[t.n]; const last = rec && rec.last; return `<a class="topic-tile${last ? ' done' : ''}" href="#/speaking/${t.n}"><div class="tn">Topic ${t.n}</div><div class="ts">${esc((t.prompt || '').slice(0, 52))}${(t.prompt || '').length > 52 ? '…' : ''}</div><div class="tb">${last ? `AI ${last.result.score} / 15` : 'open →'}</div></a>`; }).join('')}
      </div>
      <p class="hint" style="margin-top:14px">Speech-to-text uses your browser's built-in recognition (Chrome or Edge, Greek language). Always review the transcript before grading — it is not perfect.</p>
    </div>`;
}

function renderSpeakingTopic(n) {
  const t = SPEAKING_BY_N[n];
  if (!t) { view.innerHTML = '<div class="card card-pad"><h1>Topic not found</h1><p><a href="#/speaking">Back to speaking</a></p></div>'; return; }
  const rec = state.speaking[n];
  const last = rec && rec.last;
  const draft = state.speakingDrafts[n] || '';
  const active = recorderState.active && recorderState.topic === n;
  const elapsed = active ? (Date.now() - recorderState.startedAt) / 1000 : 0;
  const hasAudio = recAudioTopic === n && recAudioUrl;
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const tr = (translationOn() && TRANSLATIONS.speaking && TRANSLATIONS.speaking.topics) ? (TRANSLATIONS.speaking.topics[String(n)] || '') : '';
  const introsTr = (translationOn() && TRANSLATIONS.speaking && TRANSLATIONS.speaking.intro) ? TRANSLATIONS.speaking.intro : [];
  view.innerHTML = `
    <div class="page">
      <div class="session-head"><a class="back" href="#/speaking">← All speaking topics</a><span class="pill pill-blue">Topic ${n} / 25</span></div>
      <div class="page-head"><div><div class="eyebrow">Παραγωγή Προφορικού Λόγου</div><h1>Speaking · Topic ${n}</h1></div><div class="btn-row">${n > 1 ? `<a class="btn btn-outline btn-sm" href="#/speaking/${n - 1}">← ${n - 1}</a>` : ''}${n < 25 ? `<a class="btn btn-outline btn-sm" href="#/speaking/${n + 1}">${n + 1} →</a>` : ''}</div></div>
      <div class="speak-grid">
        <div class="card card-pad">
          <div class="eyebrow" style="margin-bottom:10px">Look at the picture</div>
          <a href="pages/speaking-${t.page}.jpg" target="_blank" rel="noopener"><img class="prompt-page-img" src="pages/speaking-${t.page}.jpg" alt="Official speaking topic ${n} page" loading="lazy"></a>
          <p class="small muted" style="margin-top:8px">Official topic page · click to open full size</p>
        </div>
        <div class="card card-pad">
          <div class="eyebrow" style="margin-bottom:7px">Your task</div>
          <div class="speak-prompt">${esc(t.prompt)}</div>
          ${enBlock(tr)}
          <div class="record-bar">
            ${active ? `<button class="btn btn-danger" data-action="speak-stop">■ Stop recording</button><span class="rec-dot"></span><span class="rec-timer" id="recTimer">${formatClock(elapsed)}</span>` : `<button class="btn btn-primary" data-action="speak-start" data-n="${n}">● Record answer</button>`}
            <span class="small muted">${SR ? 'Speech-to-text will run in Greek while you record.' : 'Speech-to-text is not available in this browser — record audio and type your transcript.'}</span>
          </div>
          ${hasAudio ? `<div style="margin-top:13px"><div class="small muted" style="margin-bottom:5px">Your last recording</div><audio controls src="${recAudioUrl}" style="width:100%"></audio></div>` : ''}
          <div class="field" style="margin-top:15px">
            <label for="transcriptInput">Transcript of your answer (Greek)</label>
            <textarea id="transcriptInput" class="transcript-area" placeholder="Ηχεία/ηχογράφηση ή πληκτρολόγησε την απάντησή σου στα ελληνικά…">${esc(draft)}</textarea>
            <div class="hint">You can edit the transcript. The AI judges only the text — not your accent or pronunciation.</div>
          </div>
          <div class="btn-row"><button class="btn btn-primary" data-action="grade-speaking" data-n="${n}">✦ Grade with AI</button><button class="btn btn-outline btn-sm" data-action="clear-transcript" data-n="${n}">Clear transcript</button>${state.settings.apiKey ? '' : '<span class="small" style="color:var(--gold)">Add an API key in <a href="#/settings">Settings</a>.</span>'}</div>
          <div id="speakResultSlot">${last && last.result ? renderAIResult('speaking', last.result, last.date) : ''}</div>
        </div>
      </div>
      ${(SPEAKING.intro || []).length ? `<details class="card card-pad" style="margin-top:16px"><summary style="cursor:pointer;font-weight:650">Warm-up questions the examiner may ask</summary><ul class="ai-list" style="margin-top:10px">${SPEAKING.intro.map((q, qi) => `<li>${esc(q)}${introsTr[qi] ? `<span class="translation-line" lang="en">${esc(introsTr[qi])}</span>` : ''}</li>`).join('')}</ul></details>` : ''}
    </div>`;
  if (active) {
    const el = document.getElementById('recTimer');
    if (el) el.textContent = formatClock(elapsed);
  }
}

async function startSpeakingRecording(n) {
  if (recorderState.active) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    toast('Audio recording is not supported in this browser. Type your transcript instead.');
    return;
  }
  const ta = document.getElementById('transcriptInput');
  if (ta) { state.speakingDrafts[n] = ta.value; saveState(); }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const chunks = [];
    const rec = new MediaRecorder(stream);
    const st = { active: true, topic: n, rec, stream, chunks, timer: null, recognition: null, startedAt: Date.now() };
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      try { stream.getTracks().forEach(t => t.stop()); } catch (e) {}
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      if (recAudioUrl) { try { URL.revokeObjectURL(recAudioUrl); } catch (e) {} }
      recAudioUrl = URL.createObjectURL(blob);
      recAudioTopic = n;
      renderAll({ keepScroll: true });
    };
    recorderState = st;
    rec.start();
    clearIntervalIfAny(st.timer);
    st.timer = setInterval(() => {
      const el = document.getElementById('recTimer');
      if (el && recorderState === st) el.textContent = formatClock((Date.now() - st.startedAt) / 1000);
    }, 500);
    startBrowserRecognition(st, n);
    renderAll({ keepScroll: true });
  } catch (err) {
    console.warn('Recording error', err);
    toast('Microphone permission was denied or unavailable.');
  }
}
function clearIntervalIfAny(id) { if (id) clearInterval(id); }
function startBrowserRecognition(st, n) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  try {
    const r = new SR();
    r.lang = 'el-GR'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
    r.onresult = (ev) => {
      let interim = '', finalTxt = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) finalTxt += res[0].transcript + ' '; else interim += res[0].transcript;
      }
      if (finalTxt.trim()) {
        state.speakingDrafts[n] = ((state.speakingDrafts[n] || '') + (state.speakingDrafts[n] ? ' ' : '') + finalTxt.trim()).trim();
        saveState();
      }
      const ta = document.getElementById('transcriptInput');
      if (ta) {
        ta.value = ((state.speakingDrafts[n] || '') + (interim ? (state.speakingDrafts[n] ? ' ' : '') + interim : '')).trim();
      }
    };
    r.onerror = (ev) => { if (!['no-speech', 'aborted', 'network'].includes(ev.error)) console.warn('Speech recognition:', ev.error); };
    r.onend = () => {
      if (recorderState === st && st.active) { try { r.start(); } catch (e) {} }
    };
    r.start();
    st.recognition = r;
  } catch (e) { console.warn('Speech recognition unavailable', e); }
}
function stopSpeakingRecording() {
  if (!recorderState.active) return;
  const st = recorderState;
  st.active = false;
  if (st.timer) { clearInterval(st.timer); st.timer = null; }
  if (st.recognition) { try { st.recognition.onend = null; st.recognition.stop(); } catch (e) {} st.recognition = null; }
  const ta = document.getElementById('transcriptInput');
  if (ta) { state.speakingDrafts[st.topic] = ta.value; saveState(); }
  try { st.rec.stop(); } catch (e) {}
  renderAll({ keepScroll: true });
}
function cleanupSpeechForNavigation(route) {
  if (!recorderState.active) return;
  const same = route.name === 'speaking' && Number(route.parts[1]) === recorderState.topic;
  if (same) return;
  const st = recorderState;
  st.active = false;
  if (st.timer) { clearInterval(st.timer); st.timer = null; }
  if (st.recognition) { try { st.recognition.onend = null; st.recognition.stop(); } catch (e) {} st.recognition = null; }
  try { st.rec.stop(); } catch (e) {}
}
function clearTranscript(n) {
  if (!confirm('Clear the transcript?')) return;
  state.speakingDrafts[n] = ''; saveState(); renderAll({ keepScroll: true });
}
async function gradeSpeaking(n, btn) {
  const t = SPEAKING_BY_N[n]; if (!t) return;
  const ta = document.getElementById('transcriptInput');
  const text = (ta && ta.value || '').trim();
  if (wordCount(text) < 15) { toast('Record or type at least a few Greek sentences first.'); return; }
  if (!state.settings.apiKey) { toast('Add your DeepSeek API key in Settings first.'); go('#/settings'); return; }
  state.speakingDrafts[n] = text; saveState();
  const slot = document.getElementById('speakResultSlot');
  if (slot) slot.innerHTML = aiLoadingHtml('DeepSeek is reading your transcript…');
  if (btn) btn.disabled = true;
  try {
    const raw = await callAI(buildSpeakingMessages(t, text));
    const result = normalizeAIResult('speaking', parseAIJson(raw));
    const rec = state.speaking[n] || { last: null, history: [] };
    rec.last = { date: Date.now(), text, result };
    rec.history = [{ date: Date.now(), score: result.score, cefr: result.cefr }, ...(rec.history || [])].slice(0, 12);
    state.speaking[n] = rec;
    bumpDay({ speaking: 1 });
    logActivity('speaking', `Speaking topic ${n} — AI ${result.score} / 15`, result.cefr ? `CEFR ${result.cefr}` : 'transcript feedback');
    saveState();
    renderAll({ keepScroll: true });
    toast('Speaking feedback saved.');
  } catch (err) {
    if (slot) slot.innerHTML = aiErrorHtml(err);
    if (btn) btn.disabled = false;
  }
}

/* ================= SETTINGS ================= */
function renderSettings() {
  const s = state.settings;
  view.innerHTML = `
    <div class="page">
      <div class="page-head"><div><div class="eyebrow">Personal setup</div><h1>Settings</h1><p class="lead">Your DeepSeek key, daily goal, data export and official-bank update check.</p></div></div>
      <div class="settings-grid">
        <div class="stack" style="display:flex;flex-direction:column;gap:16px">
          <div class="card card-pad">
            <div class="panel-title"><h3>DeepSeek API</h3><span class="key-status ${s.apiKey ? 'ok' : 'no'}">${s.apiKey ? '● key saved in this browser' : '○ no key yet'}</span></div>
            <div class="field"><label for="settingsApiKey">API key</label><input id="settingsApiKey" type="password" autocomplete="off" spellcheck="false" placeholder="sk-…" value="${esc(s.apiKey)}"><div class="hint">Stored only in this browser's local storage. It is sent only to your local app server when you ask for AI feedback, and forwarded to api.deepseek.com. The server never saves it.</div></div>
            <div class="field"><label for="settingsModel">Model</label><select id="settingsModel"><option value="deepseek-chat" ${s.model !== 'deepseek-reasoner' ? 'selected' : ''}>deepseek-chat — recommended</option><option value="deepseek-reasoner" ${s.model === 'deepseek-reasoner' ? 'selected' : ''}>deepseek-reasoner — slower, deeper</option></select></div>
            <div class="setting-row" style="border-top:1px dashed var(--line);border-bottom:1px dashed var(--line);margin:2px 0 15px;padding:11px 0">
              <div><div class="st">English translations</div><div class="ss">Show a machine translation under Greek questions (theory, listening, writing tasks and speaking).</div></div>
              <input id="settingsTranslation" type="checkbox" style="width:20px;height:20px;accent-color:var(--primary)" ${s.showTranslation !== false ? 'checked' : ''}>
            </div>
            <div class="field"><label for="settingsGoal">Daily answer goal</label><input id="settingsGoal" type="number" min="5" max="200" step="5" value="${esc(s.dailyGoal || 20)}"></div>
            <div class="btn-row"><button class="btn btn-primary" data-action="save-settings">Save settings</button><button class="btn btn-outline btn-sm" data-action="test-ai">Test AI connection</button></div>
            <div id="aiTestResult" style="margin-top:10px"></div>
          </div>
          <div class="card card-pad">
            <div class="panel-title"><h3>Your data</h3></div>
            <div class="setting-row"><div><div class="st">Export progress</div><div class="ss">A JSON backup of your progress, essays drafts and stats. API key is not included.</div></div><button class="btn btn-outline btn-sm" data-action="export-data">Export</button></div>
            <div class="setting-row"><div><div class="st">Import progress</div><div class="ss">Replaces your current progress with a previously exported file.</div></div><div><input id="importFile" type="file" accept="application/json,.json" class="file-input" style="max-width:190px"></div></div>
            <div class="setting-row"><div><div class="st">Reset progress</div><div class="ss">Clears progress, exams, essays, speaking feedback and history. Keeps your API key.</div></div><button class="btn btn-danger btn-sm" data-action="reset-progress">Reset</button></div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:16px">
          <div class="card card-pad">
            <div class="panel-title"><h3>Official question bank</h3><span class="pill pill-green">${esc(META.examPeriod || '2026/11')}</span></div>
            <p class="small" style="color:var(--ink-2);font-weight:650">${esc(META.bankTitle || 'Τράπεζα Θεμάτων Π.Ε.Γ.Π. — Νοέμβριος 2026')}</p>
            <p class="hint" style="margin-top:4px">Snapshot taken ${esc(META.snapshotDate || '18 December 2026')}. ${esc((META.counts && META.counts.total) || 475)} official items: ${esc((META.counts && META.counts.theory) || 300)} theory, ${esc((META.counts && META.counts.written) || 100)} written, ${esc((META.counts && META.counts.listening) || 50)} listening, ${esc((META.counts && META.counts.speaking) || 25)} speaking.</p>
            <div class="btn-row" style="margin-top:12px"><button class="btn btn-outline btn-sm" data-action="check-bank">Check Ministry for updates</button><a class="btn btn-ghost btn-sm" href="https://exetaseis-ithageneia.ypes.gr/" target="_blank" rel="noopener">Open official site ↗</a></div>
            <div id="bankCheckResult" style="margin-top:10px"></div>
            <p class="hint" style="margin-top:10px">Scheduled updates: the question-bank refresh is checked every 3 days starting 15 January 2027, until a new edition is found. In the app, this button tells you whether the Ministry has posted a newer edition.</p>
          </div>
          <div class="card card-pad">
            <div class="panel-title"><h3>About</h3></div>
            <p class="small muted">Π.Ε.Γ.Π. Prep Studio is your personal, offline-capable study app built from the official public Τράπεζα Θεμάτων of the Ministry of Interior (Greece). It is not affiliated with the Ministry or with exetaseis-ithageneia.gr.</p>
            <p class="small muted" style="margin-top:9px">Bank edition: Νοέμβριος 2026. Next Π.Ε.Γ.Π. sitting: Sunday 18 April 2027. The Π.Ε.Γ.Π. certificate is valid for citizenship applications; the B1 language certificate is a separate exam.</p>
          </div>
        </div>
      </div>
    </div>`;
}
function saveSettings() {
  const key = document.getElementById('settingsApiKey');
  const model = document.getElementById('settingsModel');
  const goal = document.getElementById('settingsGoal');
  const trCb = document.getElementById('settingsTranslation');
  state.settings.apiKey = key ? key.value.trim() : state.settings.apiKey;
  state.settings.model = model ? model.value : state.settings.model;
  if (trCb) state.settings.showTranslation = trCb.checked;
  const g = goal ? parseInt(goal.value, 10) : 20;
  state.settings.dailyGoal = isFinite(g) && g > 0 ? clamp(g, 5, 500) : 20;
  saveState();
  toast('Settings saved.');
  renderAll({ keepScroll: true });
}
async function testAI() {
  const el = document.getElementById('aiTestResult');
  if (!state.settings.apiKey) { if (el) el.innerHTML = '<span class="small" style="color:var(--danger)">Enter and save an API key first.</span>'; return; }
  if (el) el.innerHTML = aiLoadingHtml('Testing DeepSeek…');
  try {
    const txt = await callAI([{ role: 'user', content: 'Reply with exactly: OK' }]);
    if (el) el.innerHTML = `<span class="key-status ok">✓ Connection works. Reply: ${esc(String(txt).trim().slice(0, 40))}</span>`;
  } catch (e) {
    if (el) el.innerHTML = `<span class="small" style="color:var(--danger)">${esc(e.message)}</span>`;
  }
}
function exportData() {
  const copy = JSON.parse(JSON.stringify(state));
  if (copy.settings) delete copy.settings.apiKey;
  copy._exportedAt = new Date().toISOString();
  copy._app = 'Π.Ε.Γ.Π. Prep Studio';
  const blob = new Blob([JSON.stringify(copy, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'pegp-progress-' + todayStr() + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Progress exported.');
}
function importDataFromFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed || typeof parsed !== 'object' || !parsed.progress) throw new Error('Not a valid progress file.');
      if (!confirm('Replace your current progress with this backup?')) return;
      const key = state.settings.apiKey;
      const merged = { ...defaultState(), ...parsed };
      merged.settings = { ...defaultState().settings, ...(parsed.settings || {}), apiKey: key };
      const ls = merged.languageStatus || {};
      merged.languageStatus = { listening: ls.listening || {}, writing: ls.writing || {} };
      state = merged;
      saveState();
      toast('Progress imported.');
      renderAll({ keepScroll: true });
    } catch (e) { toast('Import failed: ' + (e.message || 'invalid file')); }
  };
  reader.readAsText(file);
}
function resetProgress() {
  if (!confirm('Reset all progress? Your exam attempts, practice history and essays will be cleared.')) return;
  if (!confirm('This cannot be undone. Continue?')) return;
  const settings = { ...state.settings };
  state = defaultState(); state.settings = settings;
  try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
  session = null;
  saveState();
  toast('Progress reset.');
  renderAll({ keepScroll: true });
}
async function checkBankUpdate() {
  const el = document.getElementById('bankCheckResult');
  if (el) el.innerHTML = aiLoadingHtml('Checking the Ministry site…');
  try {
    const res = await fetch('api/bank-update');
    if (res.status === 404 || res.status === 405) {
      if (el) el.innerHTML = `<div class="feedback warn">The live bank check needs the local app server. On the GitHub Pages version, the scheduled update checker still covers new Ministry editions.</div>`;
      return;
    }
    let data = null; try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw new Error((data && data.error) || `Update check failed (${res.status})`);
    if (el) {
      if (data.updated) {
        el.innerHTML = `<div class="feedback ok"><div class="fb-title">New question bank detected</div><div>Stored edition: <strong>${esc(data.storedPeriod || META.examPeriod)}</strong> · Ministry latest: <strong>${esc(data.latestPeriod || '?')}</strong></div>${data.changes && data.changes.length ? `<ul class="ai-list">${data.changes.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}<div class="small" style="margin-top:6px">Tell your study assistant (or wait for the scheduled check) to ingest the new edition into this app.</div></div>`;
      } else {
        el.innerHTML = `<div class="feedback ok"><div class="fb-title">You are on the latest posted bank</div><div>The Ministry latest period is <strong>${esc(data.latestPeriod || META.examPeriod)}</strong> — the same edition stored in this app. Checked ${esc(new Date(data.checkedAt || Date.now()).toLocaleString('en-GB'))}.</div></div>`;
      }
    }
  } catch (e) {
    if (el) el.innerHTML = aiErrorHtml(e);
  }
}
