#!/usr/bin/env node
/* Π.Ε.Γ.Π. Prep Studio — tiny local server (static files + DeepSeek proxy + bank check)
   Run:  node server.mjs     (defaults to http://127.0.0.1:4173) */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.join(__dirname, 'app');
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8'
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}
function readBody(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('Request body too large')); req.destroy(); return; } chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
async function readJsonBody(req) {
  const txt = await readBody(req);
  try { return JSON.parse(txt || '{}'); } catch (e) { throw new Error('Invalid JSON body'); }
}

function serveStatic(req, res, pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname); } catch (e) { res.writeHead(400); res.end('Bad path'); return; }
  rel = rel.replace(/^\/+/, '');
  if (!rel) rel = 'index.html';
  const filePath = path.resolve(APP_ROOT, rel);
  if (filePath !== APP_ROOT && !filePath.startsWith(APP_ROOT + path.sep)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found: ' + rel); return; }
    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (m) {
        let start = m[1] ? parseInt(m[1], 10) : 0;
        let end = m[2] ? parseInt(m[2], 10) : st.size - 1;
        if (isNaN(start) || start < 0) start = 0;
        if (isNaN(end) || end >= st.size) end = st.size - 1;
        if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); res.end(); return; }
        res.writeHead(206, { 'Content-Type': type, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Accept-Ranges': 'bytes', 'Cache-Control': ext === '.mp3' || ext === '.jpg' ? 'public, max-age=3600' : 'no-cache' });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(filePath).pipe(res);
  });
}

const OFFICIAL = 'https://exetaseis-ithageneia.ypes.gr/PAPYROS/services/CustomServices/';
const OFFICIAL_HEADERS = {
  'Accept': 'application/json, text/javascript, */*; q=0.01',
  'Accept-Language': 'el-GR',
  'Authorization': 'Bearer null',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
  'Referer': 'https://exetaseis-ithageneia.ypes.gr/'
};
async function officialJson(name) {
  const r = await fetch(OFFICIAL + name, { headers: OFFICIAL_HEADERS, signal: AbortSignal.timeout(35000) });
  if (!r.ok) throw new Error(`Ministry API ${name} returned HTTP ${r.status}`);
  return r.json();
}
async function checkBank() {
  const meta = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'data', 'meta.json'), 'utf8'));
  const [periods, topics] = await Promise.all([officialJson('examPeriods'), officialJson('ypesExamTopics')]);
  const pData = Array.isArray(periods.data) ? periods.data : [];
  const latest = pData.slice().sort((a, b) => Number(b.id) - Number(a.id))[0] || {};
  const latestId = Number(latest.id) || 0;
  const latestLabel = latest.item || String(latestId);
  const tData = Array.isArray(topics.data) ? topics.data : [];
  const general = tData.filter(x => x.allTopics === 1 && Number(x.over67) === 0 && Number(x.difficulties) === 0)
    .map(x => ({ docId: x.docId, category: x.category, title: x.title }));
  const oldDocs = meta.generalDocs || [];
  const oldMap = new Map(oldDocs.map(d => [d.docId, d]));
  const newMap = new Map(general.map(d => [d.docId, d]));
  const changes = [];
  if (latestId && latestId !== Number(meta.examPeriodId)) changes.push(`Ministry exam period moved: ${meta.examPeriod || meta.examPeriodId} → ${latestLabel} (id ${latestId}).`);
  for (const d of general) {
    const old = oldMap.get(d.docId);
    if (!old) changes.push(`New document: doc ${d.docId} — ${d.title}`);
    else if (old.title !== d.title) changes.push(`Title changed: doc ${d.docId} — “${old.title}” → “${d.title}”`);
  }
  for (const d of oldDocs) if (!newMap.has(d.docId)) changes.push(`Document removed/replaced: doc ${d.docId} — ${d.title}`);
  return { updated: changes.length > 0, storedPeriod: meta.examPeriod, storedPeriodId: meta.examPeriodId, latestPeriod: latestLabel, latestPeriodId: latestId, changes, checkedAt: new Date().toISOString() };
}

async function handleChat(req, res) {
  let body;
  try { body = await readJsonBody(req); } catch (e) { sendJson(res, 400, { error: e.message }); return; }
  const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  if (!apiKey) { sendJson(res, 400, { error: 'No DeepSeek API key was provided. Add your key in Settings.' }); return; }
  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (!messages.length || messages.some(m => !m || typeof m.content !== 'string')) { sendJson(res, 400, { error: 'Invalid messages.' }); return; }
  const model = (typeof body.model === 'string' && /^[a-zA-Z0-9._:-]+$/.test(body.model)) ? body.model : 'deepseek-chat';
  const payload = { model, messages, stream: false, max_tokens: model.includes('reasoner') ? 4096 : 1800 };
  if (!model.includes('reasoner')) payload.temperature = 0.3;
  try {
    const r = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(120000)
    });
    const text = await r.text();
    let data = null; try { data = JSON.parse(text); } catch (e) {}
    if (!r.ok) {
      const msg = (data && data.error && (data.error.message || data.error)) || text.slice(0, 300) || `HTTP ${r.status}`;
      const status = r.status === 401 || r.status === 402 || r.status === 429 ? r.status : 502;
      sendJson(res, status, { error: typeof msg === 'string' ? msg : JSON.stringify(msg) });
      return;
    }
    const content = data && data.choices && data.choices[0] && data.choices[0].message ? (data.choices[0].message.content || '') : '';
    sendJson(res, 200, { text: content, usage: data && data.usage ? data.usage : null, model: data && data.model ? data.model : model });
  } catch (e) {
    const aborted = e && (e.name === 'TimeoutError' || e.name === 'AbortError');
    sendJson(res, 504, { error: aborted ? 'DeepSeek took too long to answer. Please try again.' : 'Could not reach DeepSeek: ' + (e.message || e) });
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost');
    const pathname = u.pathname;
    if (pathname === '/api/health') { sendJson(res, 200, { ok: true, app: 'pepp-prep-studio', bank: '2026/11' }); return; }
    if (pathname === '/api/bank-update') {
      try { sendJson(res, 200, await checkBank()); }
      catch (e) { sendJson(res, 502, { error: 'Could not check the Ministry site: ' + (e.message || e) }); }
      return;
    }
    if (pathname === '/api/chat') {
      if (req.method !== 'POST') { sendJson(res, 405, { error: 'POST required' }); return; }
      await handleChat(req, res);
      return;
    }
    if (pathname.startsWith('/api/')) { sendJson(res, 404, { error: 'Unknown API route' }); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end('Method not allowed'); return; }
    serveStatic(req, res, pathname);
  } catch (e) {
    console.error('Server error:', e);
    try { sendJson(res, 500, { error: 'Server error' }); } catch (e2) {}
  }
});
server.listen(PORT, HOST, () => {
  console.log(`\nΠ.Ε.Γ.Π. Prep Studio is running at http://${HOST}:${PORT}/\n`);
  console.log('Leave this window open while you study. Press Ctrl+C to stop.\n');
});
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`Port ${PORT} is already in use. Open http://127.0.0.1:${PORT}/ or set PORT=4174.`);
  else console.error(e);
  process.exit(1);
});
