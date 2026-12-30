'use strict';
/* ============================================================
   Π.Ε.Γ.Π. Prep Studio — core: data, state, chrome, dashboard, theory
   ============================================================ */

const SUBJECTS = {
  geo: { el: 'Γεωγραφία', en: 'Geography', icon: '🗺️', cls: 'subject-geo', accent: '#2c7a6a', soft: '#e2f0e9' },
  his: { el: 'Ιστορία', en: 'History', icon: '🏛️', cls: 'subject-his', accent: '#a65f40', soft: '#f3e7dd' },
  cul: { el: 'Πολιτισμός', en: 'Culture', icon: '🎭', cls: 'subject-cul', accent: '#815795', soft: '#f0e7f2' },
  ins: { el: 'Θεσμοί του Πολιτεύματος', en: 'Institutions', icon: '⚖️', cls: 'subject-ins', accent: '#3f68a8', soft: '#e6edf7' }
};
const SUBJECT_ORDER = ['geo', 'his', 'cul', 'ins'];
const SRS_DAYS = [0, 1, 3, 7, 16, 35];

let THEORY = [];
let WRITTEN = [];
let LISTENING = [];
let SPEAKING = { intro: [], topics: [] };
let META = {};
let TRANSLATIONS = { theory: {}, listening: {}, writing: {}, speaking: { intro: [], topics: {} } };
let THEORY_BY_ID = {};
let WRITTEN_BY_N = {};
let LISTENING_BY_N = {};
let SPEAKING_BY_N = {};

const STORAGE_KEY = 'pegp_studio_v1';
const view = document.getElementById('view');
const sidebar = document.getElementById('sidebar');
const bottomNav = document.getElementById('bottomNav');
const mobileHead = document.getElementById('mobileHead');
const toastEl = document.getElementById('toast');

/* ---------- tiny helpers ---------- */
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }
function translationOn() { return state.settings.showTranslation !== false; }
function enBlock(text, extraClass = '') {
  if (!translationOn() || !text) return '';
  return `<div class="translation-block ${extraClass}" lang="en"><div class="tr-label">EN · machine translation</div><div class="translation-text">${esc(text)}</div></div>`;
}
function pad2(n) { return String(n).padStart(2, '0'); }
function todayStr(d = new Date()) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function formatDuration(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60), s = total % 60;
  if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return m ? `${m}m ${pad2(s)}s` : `${s}s`;
}
function formatClock(sec) {
  sec = Math.max(0, Math.floor(sec));
  return pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60);
}
function timeAgo(ts) {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  return Math.floor(s / 86400) + ' d ago';
}
function shuffle(a) {
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}
function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
function percent(a, b) { return b ? Math.round(a / b * 100) : 0; }
function wordCount(text) { return (String(text || '').trim().match(/[\p{L}\p{N}’'-]+/gu) || []).length; }
function ordinal(n) { return n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'); }
function subjectOf(code) { return SUBJECTS[code] || { el: code, en: code, icon: '📘', cls: '', accent: '#0e6671', soft: '#e4f1ef' }; }

let toastTimer = null;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
}

/* ---------- persisted state ---------- */
function defaultState() {
  return {
    version: 1,
    settings: { apiKey: '', model: 'deepseek-chat', dailyGoal: 20, showTranslation: true },
    progress: {}, days: {}, exams: [], history: [],
    listening: {}, essays: {}, essayDrafts: {},
    speaking: {}, speakingDrafts: {}, geoQuiz: {},
    languageStatus: { listening: {}, writing: {} }
  };
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    const merged = { ...base, ...parsed };
    merged.settings = { ...base.settings, ...(parsed.settings || {}) };
    merged.progress = parsed.progress || {};
    merged.days = parsed.days || {};
    merged.exams = parsed.exams || [];
    merged.history = parsed.history || [];
    merged.listening = parsed.listening || {};
    merged.essays = parsed.essays || {};
    merged.essayDrafts = parsed.essayDrafts || {};
    merged.speaking = parsed.speaking || {};
    merged.speakingDrafts = parsed.speakingDrafts || {};
    merged.geoQuiz = parsed.geoQuiz || {};
    const ls = parsed.languageStatus || {};
    merged.languageStatus = { listening: ls.listening || {}, writing: ls.writing || {} };
    return merged;
  } catch (e) {
    console.warn('Could not read saved state', e);
    return defaultState();
  }
}
let state = loadState();
function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch (e) { console.warn('Could not save state', e); toast('Could not save progress — storage may be full.'); }
}
function dayEntry() {
  const key = todayStr();
  if (!state.days[key]) state.days[key] = { answered: 0, correct: 0, theory: 0, listening: 0, writing: 0, speaking: 0, minutes: 0 };
  const d = state.days[key];
  for (const k of ['answered', 'correct', 'theory', 'listening', 'writing', 'speaking', 'minutes']) d[k] = d[k] || 0;
  return d;
}
function bumpDay(patch = {}) {
  const d = dayEntry();
  for (const k of ['answered', 'correct', 'theory', 'listening', 'writing', 'speaking', 'minutes']) {
    if (patch[k]) d[k] += patch[k];
  }
  const key = todayStr();
  state.days[key] = d;
  saveState();
}
function logActivity(type, text, detail = '') {
  state.history.unshift({ ts: Date.now(), type, text, detail });
  state.history = state.history.slice(0, 40);
  saveState();
}
function getProgress(id) { return state.progress[id] || null; }
function isMastered(p) { return !!p && (p.box || 0) >= 3; }
function recordTheory(id, correct) {
  const q = THEORY_BY_ID[id];
  const p = state.progress[id] || { seen: 0, correct: 0, wrong: 0, box: 0, due: 0, last: 0, starred: false };
  p.seen = (p.seen || 0) + 1;
  p.last = Date.now();
  if (correct) { p.correct = (p.correct || 0) + 1; p.box = Math.min(5, (p.box || 0) + 1); }
  else { p.wrong = (p.wrong || 0) + 1; p.box = 0; }
  p.due = Date.now() + SRS_DAYS[p.box] * 86400000;
  state.progress[id] = p;
  const patch = { answered: 1, correct: correct ? 1 : 0, theory: 1 };
  bumpDay(patch);
  return p;
}
function theoryStats(list = THEORY) {
  let seen = 0, mastered = 0, correct = 0, answered = 0, due = 0, starred = 0;
  const now = Date.now();
  for (const q of list) {
    const p = state.progress[q.id];
    if (!p) continue;
    if (p.starred) starred++;
    if (!(p.seen || 0)) continue;
    seen++; correct += p.correct || 0; answered += (p.correct || 0) + (p.wrong || 0);
    if (isMastered(p)) mastered++;
    if ((p.due || 0) <= now && (p.box || 0) < 5) due++;
  }
  return { total: list.length, seen, mastered, correct, answered, due, starred, accuracy: answered ? Math.round(correct / answered * 100) : 0, mastery: percent(mastered, list.length) };
}
function subjectStats(code) { return theoryStats(THEORY.filter(q => q.code === code)); }
function dueQuestions() {
  const now = Date.now();
  return THEORY.filter(q => { const p = state.progress[q.id]; return p && (p.seen || 0) > 0 && (p.due || 0) <= now && (p.box || 0) < 5; });
}
function streakDays() {
  let n = 0;
  const d = new Date();
  const has = (dt) => { const row = state.days[todayStr(dt)]; return row && ((row.answered || 0) > 0 || (row.writing || 0) > 0 || (row.speaking || 0) > 0); };
  if (!has(d)) d.setDate(d.getDate() - 1);
  while (has(d)) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function daysToExam() {
  const target = new Date((META.nextExam || '2027-04-18') + 'T00:00:00');
  const diff = target - new Date();
  return diff > 0 ? Math.ceil(diff / 86400000) : 0;
}
function renderRing(pct) {
  const r = 58, c = 2 * Math.PI * r, off = c * (1 - clamp(pct, 0, 100) / 100);
  return `<div class="ring-wrap">
    <svg class="ring" viewBox="0 0 132 132" aria-hidden="true">
      <circle class="ring-bg" cx="66" cy="66" r="${r}"></circle>
      <circle class="ring-fg" cx="66" cy="66" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"></circle>
    </svg>
    <div class="ring-label"><div class="big">${pct}%</div><div class="small">Theory mastery</div></div>
  </div>`;
}

/* ---------- chrome / navigation ---------- */
function currentRoute() {
  const raw = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
  const parts = raw.split('/').filter(Boolean).map(p => { try { return decodeURIComponent(p); } catch (e) { return p; } });
  return { name: parts[0] || 'home', parts };
}
function isActiveNav(name, routeName) {
  if (name === routeName) return true;
  if (name === 'language' && ['language', 'listening', 'writing', 'speaking'].includes(routeName)) return true;
  return false;
}
function navLink(name, icon, label, count, activeName) {
  const active = isActiveNav(name, activeName) ? ' active' : '';
  const href = name === 'home' ? '#/' : '#/' + name;
  return `<a class="nav-item${active}" href="${href}"><span class="nav-ic">${icon}</span><span class="nav-text">${label}</span>${count ? `<span class="nav-count">${count}</span>` : ''}</a>`;
}
function renderChrome(route) {
  const activeName = route.name === 'session' && typeof session !== 'undefined' && session && session.kind === 'exam' ? 'mock' : route.name;
  sidebar.innerHTML = `
    <a class="side-brand" href="#/" style="text-decoration:none">
      <span class="brand-mark">Π</span>
      <span><span class="brand-title">Π.Ε.Γ.Π.</span><div class="brand-sub">Prep Studio</div></span>
    </a>
    <div class="side-section">
      <div class="nav-label">Study</div>
      ${navLink('home', '◈', 'Dashboard', '', activeName)}
      ${navLink('theory', '▤', 'Theory bank', String(THEORY.length), activeName)}
      ${navLink('map', '⌖', 'Geography map', String((GEO_MAP.tasks || []).length), activeName)}
      ${navLink('mock', '◷', 'Mock exam', '', activeName)}
      ${navLink('review', '↻', 'Review', '', activeName)}
    </div>
    <div class="side-section">
      <div class="nav-label">Language</div>
      ${navLink('language', '✦', 'Language lab', '', activeName)}
      ${navLink('listening', '♫', 'Listening', String(LISTENING.length), activeName)}
      ${navLink('writing', '✎', 'Writing', String(WRITTEN.length), activeName)}
      ${navLink('speaking', '◉', 'Speaking', String((SPEAKING.topics || []).length), activeName)}
    </div>
    <div class="side-section">
      <div class="nav-label">System</div>
      ${navLink('settings', '⚙', 'Settings', '', activeName)}
    </div>
    <div class="side-foot">
      <strong>${esc(META.bankTitle || 'Π.Ε.Γ.Π. — Νοέμβριος 2026')}</strong><br>
      ${esc(META.counts ? META.counts.total : 475)} official items · ${esc(META.examPeriod || '2026/11')}<br>
      Next sitting · 18 April 2027
      <div class="side-shortcuts">
        <a class="side-shortcut" href="#/writing">AI essay check</a>
        <a class="side-shortcut" href="#/speaking">AI speaking</a>
      </div>
    </div>`;
  mobileHead.innerHTML = `
    <a class="mobile-brand" href="#/" style="text-decoration:none"><span class="brand-mark">Π</span> Π.Ε.Γ.Π. Prep</a>
    <a class="btn btn-icon" href="#/settings" aria-label="Settings" style="width:34px;height:34px;font-size:15px">⚙</a>`;
  const tabs = [
    ['home', '⌂', 'Home'], ['theory', '▤', 'Theory'], ['map', '⌖', 'Map'], ['mock', '◷', 'Mock'], ['language', '✦', 'Language'], ['settings', '⚙', 'Settings']
  ];
  bottomNav.innerHTML = tabs.map(([name, ic, label]) => {
    const active = isActiveNav(name, activeName) ? ' active' : '';
    return `<a class="bn-item${active}" href="${name === 'home' ? '#/' : '#/' + name}"><span class="bn-ic">${ic}</span>${label}</a>`;
  }).join('');
}
function go(hash) {
  if (location.hash === hash) renderAll(); else location.hash = hash;
}
function clearExamTimer() { if (typeof examTimerId !== 'undefined' && examTimerId) { clearInterval(examTimerId); examTimerId = null; } }
function renderAll(opts = {}) {
  const y = window.scrollY;
  clearExamTimer();
  const oldAudio = document.querySelector('#view audio');
  const audioState = oldAudio && !oldAudio.paused ? {
    src: oldAudio.currentSrc || oldAudio.src,
    time: oldAudio.currentTime,
    volume: oldAudio.volume,
    rate: oldAudio.playbackRate
  } : null;
  const route = currentRoute();
  renderChrome(route);
  if (typeof disposeGeoMapOnNavigation === 'function') disposeGeoMapOnNavigation(route);
  try {
    switch (route.name) {
      case 'home': renderDashboard(); break;
      case 'theory': route.parts[1] ? renderSubject(route.parts[1]) : renderTheoryHome(); break;
      case 'review': renderReview(); break;
      case 'map': renderMapLab(); break;
      case 'mock': renderMock(); break;
      case 'session': renderSessionPage(); break;
      case 'language': renderLanguageHome(); break;
      case 'listening': route.parts[1] ? renderListeningTopic(parseInt(route.parts[1], 10)) : renderListeningHome(); break;
      case 'writing': route.parts[1] ? renderWritingTopic(parseInt(route.parts[1], 10)) : renderWritingHome(); break;
      case 'speaking': route.parts[1] ? renderSpeakingTopic(parseInt(route.parts[1], 10)) : renderSpeakingHome(); break;
      case 'settings': renderSettings(); break;
      default: renderDashboard();
    }
  } catch (err) {
    console.error(err);
    view.innerHTML = `<div class="card card-pad"><div class="eyebrow">Something went wrong</div><h1>This page hit an error</h1><p class="lead" style="margin-top:8px">${esc(err && err.message ? err.message : err)}</p><p style="margin-top:14px"><a class="btn btn-primary" href="#/">Back to dashboard</a></p></div>`;
  }
  if (opts.keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
  if (audioState) restoreAudioState(audioState);
  if (typeof afterRenderHooks === 'function') afterRenderHooks(route);
}
function restoreAudioState(st) {
  if (!st) return;
  const a = document.querySelector('#view audio');
  if (!a) return;
  if ((a.currentSrc || a.src) !== st.src) return;
  const apply = () => {
    try {
      a.currentTime = st.time || 0;
      a.volume = st.volume;
      a.playbackRate = st.rate || 1;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  };
  if (a.readyState >= 1) apply();
  else a.addEventListener('loadedmetadata', apply, { once: true });
}

/* ---------- dashboard ---------- */
function renderDashboard() {
  const stats = theoryStats();
  const today = state.days[todayStr()] || { answered: 0, correct: 0, writing: 0, speaking: 0 };
  const goal = Math.max(1, Number(state.settings.dailyGoal) || 20);
  const done = today.answered || 0;
  const pctGoal = clamp(Math.round(done / goal * 100), 0, 100);
  const days = daysToExam();
  const streak = streakDays();
  const lastExams = state.exams.slice(0, 3);
  const recent = state.history.slice(0, 5);
  const due = stats.due;

  view.innerHTML = `
    <div class="page">
      <div class="page-head">
        <div><div class="eyebrow">Your study space</div><h1>Καλησπέρα 👋</h1><p class="lead">A little each day goes a long way. Here is where you stand today.</p></div>
        <a class="btn btn-outline btn-sm" href="#/settings">⚙ Settings</a>
      </div>

      <section class="hero">
        <div class="hero-top">
          <span class="pill on-dark">Next Π.Ε.Γ.Π. sitting · Sunday 18 April 2027</span>
          <span class="pill on-dark">Bank · Νοέμβριος 2026</span>
        </div>
        <div class="hero-grid">
          <div>
            <h1 class="hero-title"><span class="num">${days}</span> days to go</h1>
            <p class="hero-sub">Theory beats are waiting. Master the 300 official questions, feed your listening and speaking, and walk in ready.</p>
            <div class="hero-actions">
              <button class="btn btn-primary btn-lg" data-action="start-smart">Start smart practice →</button>
              <a class="btn btn-outline btn-lg" href="#/mock">Mock exam</a>
              <a class="btn btn-outline btn-lg" href="#/writing">Writing AI</a>
            </div>
          </div>
          ${renderRing(stats.mastery)}
        </div>
        <div class="hero-stats">
          <div class="hero-stat"><div class="n">${done}/${goal}</div><div class="l">today's goal</div></div>
          <div class="hero-stat"><div class="n">${stats.seen}<span style="font-size:12px;font-weight:400;color:#b6cdce"> / ${stats.total}</span></div><div class="l">theory seen</div></div>
          <div class="hero-stat"><div class="n">${stats.accuracy}%</div><div class="l">accuracy</div></div>
          <div class="hero-stat"><div class="n">${due}</div><div class="l">due for review</div></div>
        </div>
      </section>

      <div class="quick-grid">
        <a class="quick" href="#/theory"><div class="qi">▤</div><div class="qt">Theory bank</div><div class="qs">300 questions · 4 subjects</div></a>
        <a class="quick" href="#/map"><div class="qi">⌖</div><div class="qt">Geography map lab</div><div class="qs">20 official map tasks · interactive map</div></a>
        <a class="quick" href="#/language"><div class="qi">✦</div><div class="qt">Language lab</div><div class="qs">Listening · Writing · Speaking</div></a>
        <a class="quick" href="#/mock"><div class="qi">◷</div><div class="qt">Mock exam</div><div class="qs">Begin in 5 minutes</div></a>
        <a class="quick" href="#/review"><div class="qi">↻</div><div class="qt">Review</div><div class="qs">${due ? `${due} question${due === 1 ? '' : 's'} due today` : 'Nothing due — free practice'}</div></a>
      </div>

      <div class="dash-columns">
        <div class="card card-pad">
          <div class="panel-title"><h3>Theory mastery</h3><a class="more" href="#/theory">Open theory →</a></div>
          <div class="subj-bars">
            ${SUBJECT_ORDER.map(code => { const s = subjectStats(code); const m = SUBJECTS[code]; return `<div class="subj-row"><div class="nm"><span class="dot ${code}"></span>${esc(m.el)}</div><div class="bar ${code}"><span style="width:${s.mastery}%"></span></div><div class="subj-val">${s.mastered}/${s.total}</div></div>`; }).join('')}
          </div>
          <div style="margin-top:17px; display:flex; gap:18px; flex-wrap:wrap; font-size:12px; color:var(--muted)">
            <span><strong style="color:var(--ink)">${stats.seen}</strong> seen</span>
            <span><strong style="color:var(--ink)">${stats.mastered}</strong> mastered</span>
            <span><strong style="color:var(--ink)">${stats.answered}</strong> answers</span>
            <span><strong style="color:var(--ink)">${stats.starred}</strong> bookmarked</span>
          </div>
          <div class="rule-card" style="margin-top:20px">
            <h4>Official pass thresholds</h4>
            <p class="small" style="color:#705a36">Three limits must all be reached.</p>
            <div class="rule-grid">
              <div class="r"><div class="rn">70 / 100</div><div class="rl">overall score</div></div>
              <div class="r"><div class="rn">20 / 40</div><div class="rl">theory · Θεματικές Ενότητες</div></div>
              <div class="r"><div class="rn">40 / 60</div><div class="rl">language · Γλώσσα</div></div>
            </div>
          </div>
        </div>
        <div class="card card-pad">
          <div class="panel-title"><h3>Today</h3><span class="pill pill-gold">🔥 ${streak} day${streak === 1 ? '' : 's'}</span></div>
          <div class="streak-line"><div class="streak-num">${done}</div><div class="streak-sub">answers done of a <strong>${goal}</strong> goal</div></div>
          <div class="day-goal"><div class="between"><span class="small muted">Daily progress</span><span class="small strong">${pctGoal}%</span></div><div class="bar"><span style="width:${pctGoal}%"></span></div></div>
          <div class="btn-row" style="margin-top:15px"><button class="btn btn-primary btn-sm" data-action="start-smart">Practice now</button><a class="btn btn-outline btn-sm" href="#/review">Review due</a></div>
          <h3 style="font-family:var(--serif);font-size:18px;margin:21px 0 6px">Recent activity</h3>
          ${recent.length ? `<div class="activity-list">${recent.map(a => `<div class="activity-row"><div class="activity-ic">${a.type === 'exam' ? '◷' : a.type === 'listening' ? '♫' : a.type === 'writing' ? '✎' : a.type === 'speaking' ? '◉' : '▤'}</div><div class="grow"><div>${esc(a.text)}</div><div class="when">${esc(a.detail || '')}${a.detail ? ' · ' : ''}${timeAgo(a.ts)}</div></div></div>`).join('')}</div>` : `<div class="empty" style="padding:16px 4px;text-align:left"><div class="small">Your practice sessions will appear here. Start with one short round today.</div></div>`}
        </div>
      </div>

      ${lastExams.length ? `<div class="section-top"><h2>Recent mock exams</h2><a class="link" href="#/mock">All attempts →</a></div><div class="grid g3">${lastExams.map(x => `<div class="stat-mini"><div class="sn">${x.score} <span style="font-size:13px;font-weight:400;color:var(--muted)">/ 40</span></div><div class="sl">${x.passed ? 'passed' : 'below pass mark'} · ${new Date(x.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</div></div>`).join('')}</div>` : ''}
    </div>`;
}

/* ---------- theory home ---------- */
function renderTheoryHome() {
  const stats = theoryStats();
  view.innerHTML = `
    <div class="page">
      <div class="page-head">
        <div><div class="eyebrow">Θεματικές Ενότητες</div><h1>Theory bank</h1><p class="lead">All 300 official questions from the November 2026 Τράπεζα Θεμάτων — 20 of them appear in the theory part of the real exam.</p></div>
        <button class="btn btn-primary" data-action="start-smart">Smart practice →</button>
      </div>
      <div class="subject-grid">
        ${SUBJECT_ORDER.map(code => { const m = SUBJECTS[code], s = subjectStats(code); return `<a class="subject-card ${m.cls}" href="#/theory/${code}"><div class="si">${m.icon}</div><div><h3>${esc(m.el)}</h3><div class="en">${esc(m.en)}</div></div><div class="sb"><span style="width:${s.mastery}%"></span></div><div class="cnt"><strong style="color:var(--ink)">${s.mastered}</strong> mastered · ${s.seen}/${s.total} seen</div></a>`; }).join('')}
      </div>
      <div class="grid g2" style="margin-top:20px">
        <div class="card card-pad">
          <div class="eyebrow">How it works</div>
          <h2 class="section-title">Practice that remembers your weak spots</h2>
          <p class="lead" style="margin-top:7px;font-size:13px">Every question is scheduled with simple spaced repetition. Answer correctly three times in a row and it becomes mastered. Mistakes come back first.</p>
          <div class="btn-row" style="margin-top:15px"><button class="btn btn-primary btn-sm" data-action="start-smart">Mixed smart · 20</button><button class="btn btn-outline btn-sm" data-action="start-all-theory">All 300 in order</button></div>
        </div>
        <div class="card card-pad">
          <div class="eyebrow">Question formats</div>
          <h2 class="section-title">The real theory part is a mix</h2>
          <p class="lead" style="margin-top:7px;font-size:13px">Multiple-choice, true/false sets, fill-the-blanks, matching and open written answers. In this studio, multiple-choice and true/false are auto-marked; written formats show the official answer for an honest self-check.</p>
          <div class="btn-row" style="margin-top:15px"><span class="pill pill-blue">${THEORY.filter(q => q.type === 'mc').length} multiple choice</span><span class="pill pill-blue">${THEORY.filter(q => q.type === 'tf').length} true / false</span><span class="pill">${THEORY.filter(q => q.type === 'open').length} written / open</span></div>
        </div>
      </div>
    </div>`;
}

function renderSubject(code) {
  const m = SUBJECTS[code];
  if (!m) { view.innerHTML = `<div class="card card-pad"><h1>Unknown subject</h1><p><a href="#/theory">Back to theory</a></p></div>`; return; }
  const list = THEORY.filter(q => q.code === code).sort((a, b) => a.num - b.num);
  const s = theoryStats(list);
  const counts = { mc: list.filter(q => q.type === 'mc').length, tf: list.filter(q => q.type === 'tf').length, open: list.filter(q => q.type === 'open').length };
  view.innerHTML = `
    <div class="page">
      <div class="session-head"><a class="back" href="#/theory">← All subjects</a><span class="pill">${esc(m.en)} · ${list.length} questions</span></div>
      <div class="page-head">
        <div class="subject-title-row"><div class="subject-icon-big ${m.cls}">${m.icon}</div><div><div class="eyebrow">Theory bank</div><h1 style="font-size:clamp(26px,3vw,36px)">${esc(m.el)}</h1><p class="lead" style="font-size:13px;margin-top:3px">${esc(m.en)} · official November 2026 bank</p></div></div>
        <div class="btn-row" style="margin:0"><button class="btn btn-primary" data-action="start-subject" data-scope="${code}">Practice smart →</button>${code === 'geo' ? '<a class="btn btn-outline" href="#/map">⌖ Map lab</a>' : ''}</div>
      </div>
      <div class="grid g4" style="margin-bottom:18px">
        <div class="stat-mini"><div class="sn">${s.total}</div><div class="sl">questions</div></div>
        <div class="stat-mini"><div class="sn">${s.seen}</div><div class="sl">seen</div></div>
        <div class="stat-mini"><div class="sn">${s.mastered}</div><div class="sl">mastered</div></div>
        <div class="stat-mini"><div class="sn">${s.accuracy}%</div><div class="sl">accuracy</div></div>
      </div>
      <div class="card card-pad">
        <div class="panel-title"><h3>Question map</h3><span class="small muted">click any number to practise it alone</span></div>
        <div class="qmap">
          ${list.map(q => { const p = state.progress[q.id]; const cls = p ? (isMastered(p) ? ' mastered' : ' seen') : ''; const star = p && p.starred ? ' star' : ''; return `<button class="qchip${cls}${star}" data-action="practice-one" data-id="${esc(q.id)}" title="Θέμα ${q.num}">${q.num}</button>`; }).join('')}
        </div>
        <div class="row wrap" style="margin-top:16px;gap:16px;font-size:11.5px;color:var(--muted)"><span><span class="dot" style="background:#e4d1a7"></span> seen</span><span><span class="dot" style="background:#b7d8c3"></span> mastered</span><span>★ bookmarked</span></div>
      </div>
      <div class="grid g2" style="margin-top:16px">
        <div class="card card-pad"><div class="eyebrow">Modes</div><h3 style="font-family:var(--serif);font-size:20px">Choose your pace</h3><div class="btn-row" style="margin-top:12px"><button class="btn btn-outline btn-sm" data-action="start-subject" data-scope="${code}" data-count="10">10 fresh</button><button class="btn btn-outline btn-sm" data-action="start-subject" data-scope="${code}" data-count="20">20 fresh</button><button class="btn btn-outline btn-sm" data-action="start-subject" data-scope="${code}" data-count="all">All ${list.length} in order</button></div></div>
        <div class="card card-pad"><div class="eyebrow">Formats in this subject</div><div class="row wrap" style="margin-top:10px"><span class="pill pill-blue">${counts.mc} multiple choice</span><span class="pill pill-blue">${counts.tf} true / false</span><span class="pill">${counts.open} written</span></div><p class="hint" style="margin-top:10px">Written formats are open-answer: reveal the official text and mark yourself honestly.</p></div>
      </div>
    </div>`;
}

/* ---------- review ---------- */
function renderReview() {
  const s = theoryStats();
  const due = dueQuestions();
  const bookmarks = THEORY.filter(q => state.progress[q.id] && state.progress[q.id].starred);
  const weak = THEORY.filter(q => { const p = state.progress[q.id]; return p && (p.box || 0) < 3; });
  view.innerHTML = `
    <div class="page">
      <div class="page-head"><div><div class="eyebrow">Spaced repetition</div><h1>Review</h1><p class="lead">Questions return when your memory needs them. Clear the due queue, or drill your bookmarks.</p></div></div>
      <div class="grid g3" style="margin-bottom:18px">
        <div class="stat-mini"><div class="sn">${due.length}</div><div class="sl">due now</div></div>
        <div class="stat-mini"><div class="sn">${bookmarks.length}</div><div class="sl">bookmarked</div></div>
        <div class="stat-mini"><div class="sn">${weak.length}</div><div class="sl">still learning</div></div>
      </div>
      <div class="grid g2">
        <div class="card card-pad">
          <div class="panel-title"><h3>Due today</h3>${due.length ? '<span class="pill pill-gold">ready</span>' : '<span class="pill pill-green">caught up</span>'}</div>
          <p class="lead" style="font-size:13px">${due.length ? 'These are questions you have seen before and are scheduled to revisit.' : 'Nothing is scheduled right now. Try a smart mixed session instead.'}</p>
          <div class="btn-row" style="margin-top:14px">${due.length ? '<button class="btn btn-primary" data-action="start-review-due">Review due →</button>' : '<button class="btn btn-primary" data-action="start-smart">Smart practice →</button>'}</div>
          ${due.length ? `<div class="qmap" style="margin-top:16px">${due.slice(0, 80).map(q => `<button class="qchip seen" data-action="practice-one" data-id="${esc(q.id)}" title="${esc(SUBJECTS[q.code].el)} · Θέμα ${q.num}">${q.num}</button>`).join('')}</div>` : ''}
        </div>
        <div class="card card-pad">
          <div class="panel-title"><h3>Bookmarked questions</h3>${bookmarks.length ? `<span class="pill pill-gold">${bookmarks.length}</span>` : ''}</div>
          ${bookmarks.length ? `<p class="lead" style="font-size:13px">Everything you marked with the star. Review these by subject when you want.</p><div class="btn-row" style="margin-top:14px"><button class="btn btn-primary" data-action="start-bookmarks">Practice bookmarks →</button></div>` : `<div class="empty" style="padding:18px 4px"><div class="em">☆</div><div class="small">Use the star on any question to keep it here.</div></div>`}
          <h3 style="font-family:var(--serif);font-size:19px;margin-top:22px">How the schedule works</h3>
          <p class="small muted" style="margin-top:4px">A correct answer moves a question along intervals of 1 → 3 → 7 → 16 → 35 days. Three correct answers in a row makes it <strong>mastered</strong>. A wrong answer resets it to “due now”.</p>
        </div>
      </div>
    </div>`;
}

/* ---------- mock exam landing ---------- */
function renderMock() {
  const recent = state.exams.slice(0, 6);
  view.innerHTML = `
    <div class="page">
      <div class="page-head"><div><div class="eyebrow">Exam simulation</div><h1>Mock exam</h1><p class="lead">A timed 20-question theory paper in the official distribution — 4 Geography, 6 History, 4 Culture, 6 Institutions of the State. Each answer is worth 2 points.</p></div></div>
      <div class="grid g2" style="align-items:start">
        <div class="card card-pad">
          <div class="eyebrow">Theory paper · 40 points</div>
          <h2 class="section-title" style="margin-top:4px">Θεματικές Ενότητες</h2>
          <p class="lead" style="font-size:13px;margin-top:8px">Pass mark for this section in the real exam: <strong>20 / 40</strong>. Overall, the exam also needs 40 / 60 in the language part and 70 / 100 total.</p>
          <div class="field" style="margin-top:16px"><label for="examTime">Timer</label><select id="examTime"><option value="1800">30 minutes — suggested pace</option><option value="1500">25 minutes — quick pace</option><option value="2700">45 minutes — comfortable</option><option value="0">No timer</option></select></div>
          <div class="btn-row"><button class="btn btn-primary btn-lg" data-action="start-mock">Start mock exam →</button>${session && session.kind === 'exam' && !session.finished ? '<a class="btn btn-outline btn-lg" href="#/session">Resume active exam →</a>' : ''}</div>
          <p class="hint" style="margin-top:12px">Auto-marked question types: multiple choice and true/false. The language sections (reading, essay, listening, speaking) are practised separately in the Language lab.</p>
        </div>
        <div class="card card-pad">
          <div class="panel-title"><h3>Exam structure</h3></div>
          <div class="subj-bars">
            ${SUBJECT_ORDER.map(code => { const n = code === 'geo' || code === 'cul' ? 4 : 6; return `<div class="row between" style="padding:7px 0;border-bottom:1px dashed var(--line);font-size:13px"><span><span class="dot ${code}"></span> ${esc(SUBJECTS[code].el)}</span><span><strong>${n}</strong> questions</span></div>`; }).join('')}
          </div>
          <div style="margin-top:14px;font-size:12.5px;color:var(--muted)">Total: 20 questions · 2 points each · 40 points. Answer everything before you submit; you can move between questions.</div>
          ${recent.length ? `<h3 style="font-family:var(--serif);font-size:19px;margin:22px 0 7px">Recent attempts</h3>${recent.map(x => `<div class="row between" style="padding:6px 0;font-size:12.5px"><span>${new Date(x.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · ${formatDuration((x.durationSec || 0) * 1000)}</span><strong style="color:${x.passed ? 'var(--success)' : 'var(--danger)'}">${x.score} / 40</strong></div>`).join('')}` : ''}
        </div>
      </div>
    </div>`;
}

/* ---------- language hub ---------- */
function renderLanguageHome() {
  view.innerHTML = `
    <div class="page">
      <div class="page-head"><div><div class="eyebrow">Γλώσσα · 60 points</div><h1>Language lab</h1><p class="lead">The language part is where most marks are won and lost. Train all four skills from the official November 2026 Τράπεζα Θεμάτων.</p></div></div>
      <div class="language-hero">
        <a class="lang-card" href="#/listening"><div class="li">♫</div><h3>Listening</h3><div class="en">Κατανόηση Προφορικού Λόγου</div><p>50 recorded topics with the official audio, 5 multiple-choice and 5 true/false items each. 15 points in the exam.</p><div class="foot">Open listening →</div></a>
        <a class="lang-card" href="#/writing"><div class="li">✎</div><h3>Writing</h3><div class="en">Κατανόηση &amp; Παραγωγή Γραπτού Λόγου</div><p>100 full reading-and-writing topics. Read the text, work the tasks, then submit an 80–100 word essay for AI feedback.</p><div class="foot">Open writing →</div></a>
        <a class="lang-card" href="#/speaking"><div class="li">◉</div><h3>Speaking</h3><div class="en">Παραγωγή Προφορικού Λόγου</div><p>25 photo-based speaking topics. Record yourself, transcribe with speech-to-text, and get AI feedback on your Greek.</p><div class="foot">Open speaking →</div></a>
      </div>
      <div class="card card-pad" style="margin-top:20px">
        <div class="eyebrow">Scoring map</div>
        <div class="summary-grid" style="margin:10px 0 0;max-width:820px">
          <div class="summary-cell"><div class="n">18</div><div class="l">reading · 18 questions</div></div>
          <div class="summary-cell"><div class="n">12</div><div class="l">written production · 1 essay</div></div>
          <div class="summary-cell"><div class="n">15</div><div class="l">listening · 10 questions</div></div>
          <div class="summary-cell"><div class="n">15</div><div class="l">speaking · oral production</div></div>
        </div>
        <p class="hint" style="margin-top:12px">AI marking is a study aid, not an official Π.Ε.Γ.Π. score. For speaking, pronunciation is not assessed from a transcript.</p>
      </div>
    </div>`;
}

/* ---------- startup data ---------- */
async function loadData() {
  const emptyGeo = { tasks: [], entities: [] };
  const [theory, written, listening, speaking, meta, translations, geomap, geounits, georegions, unitsInfo, matching, sorting, columnPairs] = await Promise.all([
    fetch('data/theory.json').then(r => { if (!r.ok) throw new Error('theory.json missing'); return r.json(); }),
    fetch('data/written.json').then(r => { if (!r.ok) throw new Error('written.json missing'); return r.json(); }),
    fetch('data/listening.json').then(r => { if (!r.ok) throw new Error('listening.json missing'); return r.json(); }),
    fetch('data/speaking.json').then(r => { if (!r.ok) throw new Error('speaking.json missing'); return r.json(); }),
    fetch('data/meta.json').then(r => { if (!r.ok) throw new Error('meta.json missing'); return r.json(); }),
    fetch('data/translations.json').then(r => r.ok ? r.json() : ({ theory: {}, listening: {}, writing: {}, speaking: { intro: [], topics: {} } })).catch(() => ({ theory: {}, listening: {}, writing: {}, speaking: { intro: [], topics: {} } })),
    fetch('data/geo-map.json').then(r => r.ok ? r.json() : emptyGeo).catch(() => emptyGeo),
    fetch('data/greece-units.geojson').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch('data/regions.json').then(r => r.ok ? r.json() : []).catch(() => []),
    fetch('data/units.json').then(r => r.ok ? r.json() : []).catch(() => []),
    fetch('data/matching.json').then(r => r.ok ? r.json() : {}).catch(() => ({})),
    fetch('data/column-sort.json').then(r => r.ok ? r.json() : {}).catch(() => ({})),
    fetch('data/column-pairs.json').then(r => r.ok ? r.json() : {}).catch(() => ({}))
  ]);
  THEORY = theory; WRITTEN = written; LISTENING = listening; SPEAKING = speaking; META = meta;
  TRANSLATIONS = translations || { theory: {}, listening: {}, writing: {}, speaking: { intro: [], topics: {} } };
  TRANSLATIONS.speaking = TRANSLATIONS.speaking || { intro: [], topics: {} };
  GEO_MAP = geomap || emptyGeo;
  GEO_UNITS = geounits || null;
  GEO_REGIONS = georegions || [];
  GEO_UNIT_INFO = unitsInfo || [];
  MATCHING = matching || {};
  COLUMN_SORT = sorting || {};
  COLUMN_PAIRS = columnPairs || {};
  THEORY_BY_ID = Object.fromEntries(THEORY.map(q => [q.id, q]));
  WRITTEN_BY_N = Object.fromEntries(WRITTEN.map(w => [w.n, w]));
  LISTENING_BY_N = Object.fromEntries(LISTENING.map(t => [t.n, t]));
  SPEAKING_BY_N = Object.fromEntries((SPEAKING.topics || []).map(t => [t.n, t]));
}
