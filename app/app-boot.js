'use strict';
/* ============================================================
   Boot, global event wiring, service worker
   ============================================================ */

const ACTIONS = {
  'start-smart': () => startTheorySession({ scope: 'all', mode: 'smart', count: 20 }),
  'start-all-theory': () => startTheorySession({ scope: 'all', mode: 'all', count: 'all' }),
  'start-subject': (el) => {
    const scope = el.dataset.scope;
    const c = el.dataset.count || '20';
    if (c === 'all') startTheorySession({ scope, mode: 'all', count: 'all' });
    else startTheorySession({ scope, mode: 'smart', count: parseInt(c, 10) || 20 });
  },
  'practice-one': (el) => startTheorySession({ scope: 'all', startId: el.dataset.id }),
  'start-review-due': () => startTheorySession({ scope: 'review', mode: 'smart', count: 'all' }),
  'start-bookmarks': () => startTheorySession({ scope: 'bookmarks', mode: 'random', count: 'all' }),
  'toggle-bookmark': (el) => toggleBookmark(el.dataset.id),
  'toggle-translation': () => { state.settings.showTranslation = !translationOn(); saveState(); renderAll({ keepScroll: true }); toast(state.settings.showTranslation ? 'English translations shown.' : 'English translations hidden.'); },
  'map-mode': (el) => mapModeSet(el.dataset.mode),
  'map-toggle-layer': (el) => mapToggleLayer(el.dataset.group),
  'map-layer-all': () => mapLayerSet(true),
  'map-layer-none': () => mapLayerSet(false),
  'map-toggle-labels': () => mapToggleLabels(),
  'map-toggle-regions': () => mapToggleRegions(),
  'map-toggle-units': () => mapToggleUnits(),
  'map-reset': () => mapResetView(),
  'map-worksheet-open': (el) => geoWorksheetOpen(parseInt(el.dataset.task, 10)),
  'map-ws-check': () => mapWorksheetCheck(),
  'map-ws-clear': () => mapWorksheetClear(),
  'map-ws-remove': (el) => mapWorksheetRemove(parseInt(el.dataset.i, 10)),
  'match-token': (el) => matchSelectToken(parseInt(el.dataset.matchToken, 10)),
  'match-blank': (el) => matchClickBlank(parseInt(el.dataset.n, 10)),
  'match-check': () => matchCheck(),
  'match-clear': () => matchClear(),
  'sort-item': (el) => sortSelectItem(parseInt(el.dataset.sortItem, 10)),
  'sort-column': (el) => sortClickColumn(el.dataset.sortCol),
  'sort-check': () => sortCheck(),
  'sort-clear': () => sortClear(),
  'pair-right': (el) => pairSelectRight(el.dataset.pairRight),
  'pair-left': (el) => pairClickLeft(parseInt(el.dataset.n, 10)),
  'pair-check': () => pairCheck(),
  'pair-clear': () => pairClear(),
  'map-quiz-next': () => mapQuizNext(),
  'map-quiz-reveal': () => mapQuizReveal(),
  'map-quiz-restart': () => mapQuizRestart(),
  'pick': (el) => pickOption(el.dataset.key),
  'tf-pick': (el) => tfPick(parseInt(el.dataset.n, 10), el.dataset.val),
  'check': () => checkPractice(),
  'next': () => nextPractice(),
  'show-answer': () => showOpenAnswer(),
  'self-grade': (el) => selfGrade(el.dataset.known === '1'),
  'exit-session': () => exitSession(),
  'exit-exam': () => exitSession(),
  'retake-session': () => retakeCurrentSession(),
  'start-mock': () => {
    const sel = document.getElementById('examTime');
    startMockSession(sel ? parseInt(sel.value, 10) : 1800);
  },
  'exam-pick': (el) => examPick(el.dataset.key),
  'exam-tf': (el) => examTf(parseInt(el.dataset.n, 10), el.dataset.val),
  'exam-goto': (el) => examGoto(parseInt(el.dataset.index, 10)),
  'exam-next': () => examNext(),
  'exam-prev': () => examPrev(),
  'exam-submit': () => { if (confirm('Submit the mock exam now?')) submitExam(); },
  'listen-pick': (el) => listenPick(el.dataset.key, el.dataset.val),
  'listen-check': (el) => listenCheck(parseInt(el.dataset.n, 10)),
  'listen-retry': () => { listenState = null; renderAll({ keepScroll: true }); },
  'language-status': (el) => setLanguageStatus(el.dataset.kind, parseInt(el.dataset.n, 10), el.dataset.status),
  'writing-tab': (el) => setWritingTab(el.dataset.tab),
  'grade-essay': (el) => gradeEssay(parseInt(el.dataset.n, 10), el),
  'clear-essay': (el) => clearEssayDraft(parseInt(el.dataset.n, 10)),
  'speak-start': (el) => startSpeakingRecording(parseInt(el.dataset.n, 10)),
  'speak-stop': () => stopSpeakingRecording(),
  'grade-speaking': (el) => gradeSpeaking(parseInt(el.dataset.n, 10), el),
  'clear-transcript': (el) => clearTranscript(parseInt(el.dataset.n, 10)),
  'save-settings': () => saveSettings(),
  'test-ai': () => testAI(),
  'export-data': () => exportData(),
  'reset-progress': () => resetProgress(),
  'check-bank': () => checkBankUpdate()
};

view.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (!action || !ACTIONS[action]) return;
  e.preventDefault();
  try {
    await ACTIONS[action](el, e);
  } catch (err) {
    console.error('Action failed:', action, err);
    toast(err && err.message ? err.message : 'Something went wrong.');
  }
});

/* ---------- drag & drop for word-bank matching ---------- */
view.addEventListener('dragstart', (e) => {
  const el = e.target && e.target.closest ? e.target.closest('[data-match-token]') : null;
  if (!el || el.disabled) return;
  const val = el.getAttribute('data-match-token');
  if (val === null || val === '') return;
  if (e.dataTransfer) { e.dataTransfer.setData('text/plain', val); e.dataTransfer.effectAllowed = 'move'; }
  el.classList.add('dragging');
});
view.addEventListener('dragover', (e) => {
  const b = e.target && e.target.closest ? e.target.closest('[data-match-blank]') : null;
  if (!b || b.disabled) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  view.querySelectorAll('.match-blank.drag-over').forEach(x => { if (x !== b) x.classList.remove('drag-over'); });
  b.classList.add('drag-over');
});
view.addEventListener('dragleave', (e) => {
  const b = e.target && e.target.closest ? e.target.closest('[data-match-blank]') : null;
  if (b) b.classList.remove('drag-over');
});
view.addEventListener('drop', (e) => {
  const b = e.target && e.target.closest ? e.target.closest('[data-match-blank]') : null;
  if (!b || b.disabled) return;
  e.preventDefault();
  const raw = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
  const id = parseInt(raw, 10);
  if (isNaN(id)) return;
  const n = parseInt(b.getAttribute('data-match-blank'), 10);
  b.classList.remove('drag-over');
  matchPlace(n, id);
});
view.addEventListener('dragend', () => {
  view.querySelectorAll('.dragging, .drag-over').forEach(x => x.classList.remove('dragging', 'drag-over'));
});

/* ---------- drag & drop for two-column classification ---------- */
view.addEventListener('dragstart', (e) => {
  const el = e.target && e.target.closest ? e.target.closest('[data-sort-item]') : null;
  if (!el || el.disabled) return;
  const val = el.getAttribute('data-sort-item');
  if (e.dataTransfer) { e.dataTransfer.setData('text/plain', val); e.dataTransfer.effectAllowed = 'move'; }
  el.classList.add('dragging');
});
view.addEventListener('dragover', (e) => {
  const col = e.target && e.target.closest ? e.target.closest('[data-sort-col]') : null;
  if (!col) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  view.querySelectorAll('.sort-col.drag-over').forEach(x => { if (x !== col) x.classList.remove('drag-over'); });
  col.classList.add('drag-over');
});
view.addEventListener('dragleave', (e) => {
  const col = e.target && e.target.closest ? e.target.closest('[data-sort-col]') : null;
  if (col) col.classList.remove('drag-over');
});
view.addEventListener('drop', (e) => {
  const col = e.target && e.target.closest ? e.target.closest('[data-sort-col]') : null;
  if (!col) return;
  e.preventDefault();
  const raw = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
  const i = parseInt(raw, 10);
  if (!isNaN(i)) sortPlaceItem(i, col.getAttribute('data-sort-col'));
});

/* ---------- drag & drop for Στήλη Ι ↔ Στήλη ΙΙ matching ---------- */
view.addEventListener('dragstart', (e) => {
  const el = e.target && e.target.closest ? e.target.closest('[data-pair-right]') : null;
  if (!el || el.disabled) return;
  if (e.dataTransfer) { e.dataTransfer.setData('text/plain', el.getAttribute('data-pair-right')); e.dataTransfer.effectAllowed = 'move'; }
  el.classList.add('dragging');
});
view.addEventListener('dragover', (e) => {
  const row = e.target && e.target.closest ? e.target.closest('[data-pair-left]') : null;
  if (!row) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  view.querySelectorAll('.pair-row.drag-over').forEach(x => { if (x !== row) x.classList.remove('drag-over'); });
  row.classList.add('drag-over');
});
view.addEventListener('dragleave', (e) => {
  const row = e.target && e.target.closest ? e.target.closest('[data-pair-left]') : null;
  if (row) row.classList.remove('drag-over');
});
view.addEventListener('drop', (e) => {
  const row = e.target && e.target.closest ? e.target.closest('[data-pair-left]') : null;
  if (!row) return;
  e.preventDefault();
  const raw = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
  if (!raw) return;
  pairPlace(parseInt(row.getAttribute('data-pair-left'), 10), raw);
});

let speakingDraftSaveTimer = null;
view.addEventListener('input', (e) => {
  const id = e.target && e.target.id;
  const wsIdx = e.target && e.target.getAttribute ? e.target.getAttribute('data-geo-ws-i') : null;
  if (wsIdx !== null && wsIdx !== undefined && mapState.worksheet) {
    const i = parseInt(wsIdx, 10);
    mapState.worksheet.names[i] = e.target.value;
    if (mapState.worksheet.checked || mapState.worksheet.result) {
      mapState.worksheet.stale = true;
      const stale = document.getElementById('geoWsStale');
      if (stale) stale.hidden = false;
    }
  } else if (id === 'essayInput') {
    const val = e.target.value;
    const wc = wordCount(val);
    const wcEl = document.getElementById('essayWordCount');
    if (wcEl) { wcEl.className = 'wordcount ' + writingWordClass(wc); wcEl.innerHTML = `${wc} words <span class="muted">· target 80–100</span>`; }
    saveWritingDraft(writingState.n, val);
  } else if (id === 'transcriptInput') {
    const route = currentRoute();
    const n = parseInt(route.parts[1], 10);
    if (!isNaN(n)) {
      state.speakingDrafts[n] = e.target.value;
      clearTimeout(speakingDraftSaveTimer);
      speakingDraftSaveTimer = setTimeout(() => saveState(), 300);
    }
  }
});

view.addEventListener('change', (e) => {
  if (e.target && e.target.id === 'importFile' && e.target.files && e.target.files[0]) {
    importDataFromFile(e.target.files[0]);
    e.target.value = '';
  }
});

window.addEventListener('hashchange', () => {
  const route = currentRoute();
  if (typeof cleanupSpeechForNavigation === 'function') cleanupSpeechForNavigation(route);
  renderAll();
});

async function boot() {
  try {
    await loadData();
  } catch (err) {
    console.error(err);
    view.innerHTML = `<div class="page"><div class="card card-pad"><div class="eyebrow">Could not load the question bank</div><h1>Start the local app server</h1><p class="lead" style="margin-top:8px">This app loads its question data with <code>fetch()</code>. Open it through the local server (for example <strong>http://127.0.0.1:4173</strong>) rather than directly as a file.</p><p class="small" style="margin-top:10px">${esc(err && err.message ? err.message : err)}</p></div></div>`;
    return;
  }
  loadSavedSession();
  renderAll();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker registration failed', err));
    });
  }
}
boot();
