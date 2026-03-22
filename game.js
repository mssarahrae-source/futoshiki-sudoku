'use strict';

const CELL_SIZE = 72;
const SQ_SIZE   = Math.round(CELL_SIZE * 0.78);  // square side (56 px)
const SQ_OFF    = (CELL_SIZE - SQ_SIZE) / 2;     // offset from cell edge
const SQ_RX     = 5;                              // corner radius

/* ─── State ───────────────────────────────────────────────────────────────── */
const STATE = {
  N:         4,
  solution:  null,
  givens:    null,
  hCons:     null,
  vCons:     null,
  userGrid:  null,
  selected:  -1,
  checking:  false,
  history:   [],
  notesMode: false,
  notes:     null,
  darkMode:  false,
  celebrationTimers: [],
};

/* ─── DOM refs ──────────────────────────────────────────────────────────────── */
const $svg          = document.getElementById('board');
const $status       = document.getElementById('status-msg');
const $winOverlay   = document.getElementById('win-overlay');
const $genOverlay   = document.getElementById('gen-overlay');
const $rulesOverlay = document.getElementById('rules-overlay');
const $sizeSelect   = document.getElementById('size-select');
const $diffSelect   = document.getElementById('diff-select');

/* ─── SVG helpers ─────────────────────────────────────────────────────────────── */
const SVG_NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs) {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}
function range(n) { return Array.from({ length: n }, (_, i) => i); }

/* ─── Geometry ───────────────────────────────────────────────────────────────── */
function geom(idx, N) {
  const col = idx % N, row = Math.floor(idx / N);
  return {
    x:  col * CELL_SIZE + SQ_OFF,
    y:  row * CELL_SIZE + SQ_OFF,
    cx: (col + 0.5) * CELL_SIZE,
    cy: (row + 0.5) * CELL_SIZE,
    sz: SQ_SIZE,
    fs: SQ_SIZE * 0.52,
  };
}
/* sign placement: centred in the gap between adjacent squares */
function hSignPos(r, c) { return { x: (c + 1) * CELL_SIZE,     y: (r + 0.5) * CELL_SIZE }; }
function vSignPos(r, c) { return { x: (c + 0.5) * CELL_SIZE,   y: (r + 1)   * CELL_SIZE }; }

/* ─── Build SVG board ────────────────────────────────────────────────────────────── */
function buildBoard() {
  const { N, hCons, vCons, givens } = STATE;
  $svg.innerHTML = '';
  const boardSize = N * CELL_SIZE;
  $svg.setAttribute('viewBox', `0 0 ${boardSize} ${boardSize}`);
  $svg.setAttribute('width',   boardSize);
  $svg.setAttribute('height',  boardSize);

  /* 1 — inequality signs (SVG path chevrons for uniform weight) */
  const ARM   = CELL_SIZE * 0.065;
  const gSigns = el('g', { class: 'signs' });
  for (const { r, c, lt } of hCons) {
    const { x, y } = hSignPos(r, c);
    const d = lt
      ? `M ${x+ARM} ${y-ARM} L ${x-ARM} ${y} L ${x+ARM} ${y+ARM}`
      : `M ${x-ARM} ${y-ARM} L ${x+ARM} ${y} L ${x-ARM} ${y+ARM}`;
    gSigns.appendChild(el('path', { d, class: 'ineq-sign', 'data-hcon': `${r},${c}` }));
  }
  for (const { r, c, lt } of vCons) {
    const { x, y } = vSignPos(r, c);
    const d = lt
      ? `M ${x-ARM} ${y+ARM} L ${x} ${y-ARM} L ${x+ARM} ${y+ARM}`
      : `M ${x-ARM} ${y-ARM} L ${x} ${y+ARM} L ${x+ARM} ${y-ARM}`;
    gSigns.appendChild(el('path', { d, class: 'ineq-sign', 'data-vcon': `${r},${c}` }));
  }
  $svg.appendChild(gSigns);

  /* 2 — squares + text */
  const gCells = el('g', { class: 'squares' });
  for (let idx = 0; idx < N * N; idx++) {
    const { x, y, cx, cy, sz, fs } = geom(idx, N);
    const isGiven = givens[idx] !== 0;
    const rect = el('rect', {
      x, y,
      width: sz, height: sz,
      rx: SQ_RX, ry: SQ_RX,
      class: 'cell-rect' + (isGiven ? ' given' : ''),
      'data-idx': idx,
    });
    if (!isGiven) rect.addEventListener('click', () => selectCell(idx));
    gCells.appendChild(rect);
    const txt = el('text', {
      x: cx, y: cy,
      class: 'cell-text' + (isGiven ? ' given-text' : ''),
      'font-size': fs,
      'data-txt': idx,
    });
    txt.textContent = isGiven ? givens[idx] : '';
    gCells.appendChild(txt);
  }
  $svg.appendChild(gCells);
}

/* ─── Numpad ──────────────────────────────────────────────────────────────────── */
function buildNumpad() {
  const numpad = document.getElementById('numpad');
  numpad.innerHTML = '';
  for (let v = 1; v <= STATE.N; v++) {
    const btn = document.createElement('button');
    btn.className = 'num-btn';
    btn.textContent = v;
    btn.addEventListener('click', () => enterValue(v));
    numpad.appendChild(btn);
  }
}

/* ─── Selection ───────────────────────────────────────────────────────────────── */
function selectCell(idx) {
  deselect();
  STATE.selected = idx;
  rectEl(idx).classList.add('selected');
  $status.textContent = '';
}
function deselect() {
  if (STATE.selected !== -1) {
    rectEl(STATE.selected).classList.remove('selected');
    STATE.selected = -1;
  }
}
function rectEl(idx)   { return $svg.querySelector(`[data-idx="${idx}"]`); }
function textEl(idx)   { return $svg.querySelector(`[data-txt="${idx}"]`); }
function hSignEl(r, c) { return $svg.querySelector(`[data-hcon="${r},${c}"]`); }
function vSignEl(r, c) { return $svg.querySelector(`[data-vcon="${r},${c}"]`); }

/* ─── Conflict detection ──────────────────────────────────────────────────────── */
function isConflicting(idx, v) {
  const { N, givens, userGrid } = STATE;
  const r = Math.floor(idx / N), c = idx % N;
  const combined = userGrid.map((val, i) => val || givens[i]);
  for (let cc = 0; cc < N; cc++) if (cc !== c && combined[r * N + cc] === v) return true;
  for (let rr = 0; rr < N; rr++) if (rr !== r && combined[rr * N + c] === v) return true;
  return false;
}

function findConflicts(grid) {
  const { N, hCons, vCons } = STATE;
  const bad = new Set();
  for (let r = 0; r < N; r++) {
    const seen = new Map();
    for (let c = 0; c < N; c++) {
      const v = grid[r * N + c]; if (!v) continue;
      if (seen.has(v)) { bad.add(r * N + c); bad.add(seen.get(v)); } else seen.set(v, r * N + c);
    }
  }
  for (let c = 0; c < N; c++) {
    const seen = new Map();
    for (let r = 0; r < N; r++) {
      const v = grid[r * N + c]; if (!v) continue;
      if (seen.has(v)) { bad.add(r * N + c); bad.add(seen.get(v)); } else seen.set(v, r * N + c);
    }
  }
  for (const { r, c, lt } of hCons) {
    const a = grid[r * N + c], b = grid[r * N + c + 1];
    if (a && b && ((lt && a >= b) || (!lt && a <= b))) { bad.add(r * N + c); bad.add(r * N + c + 1); }
  }
  for (const { r, c, lt } of vCons) {
    const a = grid[r * N + c], b = grid[(r + 1) * N + c];
    if (a && b && ((lt && a >= b) || (!lt && a <= b))) { bad.add(r * N + c); bad.add((r + 1) * N + c); }
  }
  return bad;
}

function updateSignHighlights(grid) {
  $svg.querySelectorAll('.ineq-sign').forEach(s => s.classList.remove('violated'));
  const { N, hCons, vCons } = STATE;
  for (const { r, c, lt } of hCons) {
    const a = grid[r * N + c], b = grid[r * N + c + 1];
    if (a && b && ((lt && a >= b) || (!lt && a <= b))) { const s = hSignEl(r, c); if (s) s.classList.add('violated'); }
  }
  for (const { r, c, lt } of vCons) {
    const a = grid[r * N + c], b = grid[(r + 1) * N + c];
    if (a && b && ((lt && a >= b) || (!lt && a <= b))) { const s = vSignEl(r, c); if (s) s.classList.add('violated'); }
  }
}

/* ─── Enter / clear value ────────────────────────────────────────────────────────── */
function enterValue(v) {
  const { selected, givens } = STATE;
  if (selected === -1) { $status.textContent = 'Select a cell first.'; return; }
  if (givens[selected] !== 0) return;

  if (STATE.notesMode) {
    if (v > 0 && !STATE.notes[selected].has(v) && isConflicting(selected, v)) {
      $status.textContent = `${v} already exists in this row or column.`;
      return;
    }
    $status.textContent = '';
    STATE.history.push({ idx: selected, prev: STATE.userGrid[selected], prevNotes: new Set(STATE.notes[selected]) });
    if (v > 0) {
      if (STATE.notes[selected].has(v)) STATE.notes[selected].delete(v);
      else STATE.notes[selected].add(v);
    } else {
      STATE.notes[selected].clear();
    }
    renderNotes(selected);
    return;
  }

  STATE.history.push({ idx: selected, prev: STATE.userGrid[selected], prevNotes: new Set(STATE.notes[selected]) });
  STATE.userGrid[selected] = v;
  const txt = textEl(selected);
  if (txt) txt.textContent = v > 0 ? v : '';
  STATE.notes[selected].clear();
  renderNotes(selected);

  const combined = STATE.userGrid.map((val, i) => val || STATE.givens[i]);
  if (v > 0 && findConflicts(combined).has(selected)) blinkCell(selected);

  rectEl(selected).classList.remove('error');
  if (STATE.checking) validateBoard(true);
  checkWin();
}

function clearCell() { enterValue(0); }

function undoMove() {
  if (!STATE.history.length) { $status.textContent = 'Nothing to undo.'; return; }
  const { idx, prev, prevNotes } = STATE.history.pop();
  STATE.userGrid[idx] = prev;
  const txt = textEl(idx);
  if (txt) txt.textContent = prev > 0 ? prev : '';
  if (prevNotes !== undefined) { STATE.notes[idx] = prevNotes; renderNotes(idx); }
  const rect = rectEl(idx);
  if (rect) rect.classList.remove('error');
  if (STATE.checking) validateBoard(true);
  $status.textContent = '';
  checkWin();
}

function blinkCell(idx) {
  const rect = rectEl(idx);
  if (!rect) return;
  const BLINKS = 4, INTERVAL = 160;
  let count = 0;
  const wasSelected = rect.classList.contains('selected');
  rect.classList.remove('selected');
  rect.classList.add('blink');
  const id = setInterval(() => {
    rect.classList.toggle('blink');
    count++;
    if (count >= BLINKS * 2) {
      clearInterval(id);
      rect.classList.remove('blink');
      if (wasSelected) rect.classList.add('selected');
    }
  }, INTERVAL);
}

/* ─── Validation ──────────────────────────────────────────────────────────────── */
function validateBoard(silent) {
  const { N, givens, userGrid } = STATE;
  const combined = userGrid.map((v, i) => v || givens[i]);
  const bad = findConflicts(combined);
  for (let i = 0; i < N * N; i++) {
    const r = rectEl(i); if (!r) continue;
    if (bad.has(i)) r.classList.add('error'); else r.classList.remove('error');
  }
  updateSignHighlights(combined);
  if (!silent) {
    $status.textContent = bad.size
      ? `${bad.size} conflict${bad.size > 1 ? 's' : ''} found.`
      : 'No conflicts \u2014 keep going!';
    $status.style.color = bad.size ? '#c0392b' : '#2c7a2c';
  }
}

/* ─── Win detection ────────────────────────────────────────────────────────────── */
function checkWin() {
  const { N, solution, givens, userGrid } = STATE;
  for (let i = 0; i < N * N; i++) {
    if ((userGrid[i] || givens[i]) !== solution[i]) return;
  }
  deselect();
  $status.textContent = '';
  celebrateWin();
}

/* ─── Win celebration ─────────────────────────────────────────────────────────── */
function celebrateWin() {
  const { N } = STATE;
  const isDark = STATE.darkMode;
  const L = isDark ? 30 : 75;
  const rainbowColor = (i, t) => `hsl(${Math.round((i / t) * 360)}, 70%, ${L}%)`;
  const groups = [
    ...Array.from({ length: N }, (_, r) => ({ cells: Array.from({ length: N }, (_, c) => r * N + c), color: rainbowColor(r, 2 * N) })),
    ...Array.from({ length: N }, (_, c) => ({ cells: Array.from({ length: N }, (_, r) => r * N + c), color: rainbowColor(N + c, 2 * N) })),
  ];
  const FLASH_MS = 220, GAP_MS = 80, STEP_MS = FLASH_MS + GAP_MS;
  STATE.celebrationTimers.forEach(t => clearTimeout(t));
  STATE.celebrationTimers = [];
  groups.forEach(({ cells, color }, gi) => {
    STATE.celebrationTimers.push(setTimeout(() => {
      cells.forEach(idx => { const r = rectEl(idx); if (r) { r.style.fill = color; r.style.transition = 'fill 0.15s ease'; } });
    }, gi * STEP_MS));
    STATE.celebrationTimers.push(setTimeout(() => {
      cells.forEach(idx => { const r = rectEl(idx); if (r) { r.style.fill = ''; r.style.transition = ''; } });
    }, gi * STEP_MS + FLASH_MS));
  });
  STATE.celebrationTimers.push(setTimeout(() => {
    $winOverlay.classList.remove('hidden');
  }, groups.length * STEP_MS + 400));
}

/* ─── Print puzzle ────────────────────────────────────────────────────────────── */
function buildPrintSVG(N, hCons, vCons, givens, displayGrid) {
  const CS = CELL_SIZE;
  const sq = SQ_SIZE, off = SQ_OFF, rx = SQ_RX;
  const boardSize = N * CS;
  const fs = sq * 0.52;
  const lines = [`<svg xmlns="http://www.w3.org/2000/svg" width="${boardSize}" height="${boardSize}" viewBox="0 0 ${boardSize} ${boardSize}">` ];
  const PARM = CS * 0.065;
  for (const { r: row, c: col, lt } of hCons) {
    const x = (col + 1) * CS, y = (row + 0.5) * CS;
    const pd = lt
      ? `M ${x+PARM} ${y-PARM} L ${x-PARM} ${y} L ${x+PARM} ${y+PARM}`
      : `M ${x-PARM} ${y-PARM} L ${x+PARM} ${y} L ${x-PARM} ${y+PARM}`;
    lines.push(`<path d="${pd}" fill="none" stroke="#444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  for (const { r: row, c: col, lt } of vCons) {
    const x = (col + 0.5) * CS, y = (row + 1) * CS;
    const pd = lt
      ? `M ${x-PARM} ${y+PARM} L ${x} ${y-PARM} L ${x+PARM} ${y+PARM}`
      : `M ${x-PARM} ${y-PARM} L ${x} ${y+PARM} L ${x+PARM} ${y-PARM}`;
    lines.push(`<path d="${pd}" fill="none" stroke="#444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  for (let idx = 0; idx < N * N; idx++) {
    const col = idx % N, row = Math.floor(idx / N);
    const x = col * CS + off, y = row * CS + off;
    const cx = (col + 0.5) * CS, cy = (row + 0.5) * CS;
    const isGiven = givens[idx] !== 0, val = displayGrid[idx];
    lines.push(`<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="${rx}" ry="${rx}" fill="${isGiven ? '#FFE600' : '#fff'}" stroke="#222" stroke-width="1.5"/>`);
    if (val) lines.push(`<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI,Arial,sans-serif" font-weight="700" font-size="${fs}" fill="#222">${val}</text>`);
  }
  lines.push('</svg>');
  return lines.join('');
}

function printPuzzle() {
  const { N, hCons, vCons, givens, solution } = STATE;
  if (!givens || !solution) { $status.textContent = 'No puzzle loaded yet.'; return; }
  const puzzleSVG = buildPrintSVG(N, hCons, vCons, givens, givens);
  const answerSVG = buildPrintSVG(N, hCons, vCons, givens, solution);
  const diff = $diffSelect.value;
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>Futoshiki \u2013 Print</title>
<style>
* { box-sizing:border-box; margin:0; padding:0; }
body { font-family:Segoe UI,Arial,sans-serif; background:#fff; color:#222; }
@page { margin:16mm; }
.print-page { display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:100vh; padding:24px; gap:20px; }
.print-page + .print-page { page-break-before:always; }
.board-label { font-size:26px; font-weight:700; letter-spacing:0.03em; text-align:center; }
.diff-label  { font-size:14px; color:#555; text-align:center; }
.svg-wrap { width:min(80vmin,560px); }
.svg-wrap svg { width:100%; height:auto; display:block; }
.no-print { text-align:center; padding:16px; }
@media print { .no-print{display:none;} .print-page{min-height:0;padding:0;justify-content:flex-start;padding-top:16px;} .svg-wrap{width:min(80vw,80vh);} }
</style></head><body>
<div class="no-print"><button onclick="window.print()" style="padding:10px 28px;font-size:16px;cursor:pointer;background:#5cb85c;color:#fff;border:none;border-radius:4px;">Print / Save as PDF</button></div>
<div class="print-page">
  <div class="board-label">Futoshiki \u2013 ${N}&times;${N}</div>
  <div class="diff-label">Difficulty: ${diff}</div>
  <div class="svg-wrap">${puzzleSVG}</div>
</div>
<div class="print-page">
  <div class="board-label">Answer Key</div>
  <div class="diff-label">Futoshiki \u2013 ${N}&times;${N} &bull; Difficulty: ${diff}</div>
  <div class="svg-wrap">${answerSVG}</div>
</div>
</body></html>`;
  const w = window.open('', '_blank');
  w.document.write(html);
  w.document.close();
}

/* ─── Notes ───────────────────────────────────────────────────────────────────── */
function renderNotes(idx) {
  const existing = $svg.querySelector(`[data-notes="${idx}"]`);
  if (existing) existing.remove();
  const { N, notes, userGrid, givens } = STATE;
  if (!notes || !notes[idx] || notes[idx].size === 0) return;
  if (userGrid[idx] !== 0 || givens[idx] !== 0) return;
  const { cx, cy, sz } = geom(idx, N);
  const half = sz / 2;
  const candidates = [...notes[idx]].sort((a, b) => a - b);
  const noteFs = Math.min(sz * 0.22, (sz * 0.85) / (candidates.length * 0.68));
  const spacing = noteFs * 0.72;
  const xStart = cx - ((candidates.length - 1) * spacing) / 2;
  const g = el('g', { 'data-notes': idx });
  candidates.forEach((v, i) => {
    const t = el('text', { x: xStart + i * spacing, y: cy, class: 'note-text', 'font-size': noteFs });
    t.textContent = v;
    g.appendChild(t);
  });
  $svg.appendChild(g);
}
function renderAllNotes() {
  if (!STATE.notes) return;
  for (let i = 0; i < STATE.N * STATE.N; i++) renderNotes(i);
}
function renderUserValues() {
  const { N, userGrid } = STATE;
  for (let i = 0; i < N * N; i++) {
    if (!userGrid[i]) continue;
    const txt = textEl(i); if (txt) txt.textContent = userGrid[i];
  }
  renderAllNotes();
}

/* ─── Keyboard ───────────────────────────────────────────────────────────────── */
document.addEventListener('keydown', e => {
  const { N, selected } = STATE;
  const v = parseInt(e.key, 10);
  if (v >= 1 && v <= N)                                        { enterValue(v); return; }
  if (['Backspace', 'Delete', '0'].includes(e.key))            { clearCell();   return; }
  if (e.key === 'Escape')                                       { deselect();    return; }
  if ((e.ctrlKey || e.metaKey) && e.key === 'z')               { e.preventDefault(); undoMove(); return; }
  if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey) { document.getElementById('notes-btn').click(); return; }
  if (selected === -1) return;
  const arrows = { ArrowRight:[0,1], ArrowLeft:[0,-1], ArrowDown:[1,0], ArrowUp:[-1,0] };
  if (arrows[e.key]) {
    e.preventDefault();
    const [dr, dc] = arrows[e.key];
    const r = Math.floor(selected / N), c = selected % N;
    selectCell(Math.max(0, Math.min(N-1, r+dr)) * N + Math.max(0, Math.min(N-1, c+dc)));
  }
});

/* ─── Puzzle bootstrap ─────────────────────────────────────────────────────────── */
let _activeWorker = null;

function applyPuzzle(N, puzzle) {
  $status.textContent = '';
  $status.style.color = '';
  Object.assign(STATE, {
    N,
    solution:  puzzle.solution,
    givens:    puzzle.givens,
    hCons:     puzzle.hCons,
    vCons:     puzzle.vCons,
    userGrid:  new Array(N * N).fill(0),
    selected:  -1,
    checking:  false,
    history:   [],
    notes:     Array.from({ length: N * N }, () => new Set()),
    notesMode: false,
  });
  document.getElementById('notes-btn').classList.remove('active');
  buildBoard();
  buildNumpad();
}

function startNewPuzzle(N, difficulty) {
  if (difficulty === undefined) difficulty = $diffSelect ? $diffSelect.value : 'medium';
  STATE.celebrationTimers.forEach(t => clearTimeout(t));
  STATE.celebrationTimers = [];
  $genOverlay.classList.remove('hidden');
  $winOverlay.classList.add('hidden');
  $status.textContent = '';
  $status.style.color = '';
  STATE.checking = false;

  /* Warn about slow generation for 7x7 Challenging */
  if (N >= 7 && difficulty === 'challenging') {
    $status.textContent = 'Generating 7×7 Challenging puzzle — this may take up to 30 seconds…';
    $status.style.color = '#b07800';
  }

  if (_activeWorker) { _activeWorker.terminate(); _activeWorker = null; }

  let workerFailed = false, worker;
  try { worker = new Worker('generator.js'); } catch (e) { workerFailed = true; }

  if (!workerFailed && worker) {
    _activeWorker = worker;
    worker.onmessage = function(e) {
      _activeWorker = null; worker.terminate();
      $genOverlay.classList.add('hidden');
      if (!e.data.ok) {
        $status.textContent = 'Generation failed \u2014 please try again.';
        $status.style.color = '#c0392b'; return;
      }
      applyPuzzle(N, e.data.puzzle);
    };
    worker.onerror = function() {
      _activeWorker = null; worker.terminate();
      mainThreadGenerate(N, difficulty);
    };
    worker.postMessage({ N, difficulty });
  } else {
    mainThreadGenerate(N, difficulty);
  }
}

async function mainThreadGenerate(N, difficulty) {
  await new Promise(res => setTimeout(res, 50));
  const MAX_TRIES = 600;
  for (let i = 0; i < MAX_TRIES; i++) {
    const puzzle = tryGeneratePuzzle(N, difficulty);
    if (puzzle) { $genOverlay.classList.add('hidden'); applyPuzzle(N, puzzle); return; }
    if (i % 3 === 2) await new Promise(res => setTimeout(res, 0));
  }
  $genOverlay.classList.add('hidden');
  $status.textContent = 'Generation failed \u2014 please try again.';
  $status.style.color = '#c0392b';
}

/* ─── Button wiring ────────────────────────────────────────────────────────────── */
document.getElementById('new-puzzle-btn').addEventListener('click', () =>
  startNewPuzzle(parseInt($sizeSelect.value, 10), $diffSelect.value));

document.getElementById('play-again-btn').addEventListener('click', () => {
  $winOverlay.classList.add('hidden');
  startNewPuzzle(STATE.N, $diffSelect.value);
});

document.getElementById('clear-btn').addEventListener('click', clearCell);
document.getElementById('undo-btn').addEventListener('click', undoMove);

document.getElementById('notes-btn').addEventListener('click', () => {
  STATE.notesMode = !STATE.notesMode;
  document.getElementById('notes-btn').classList.toggle('active', STATE.notesMode);
  $status.textContent = STATE.notesMode ? 'Notes mode \u2014 type to add or remove candidates.' : '';
});

document.getElementById('dark-mode-btn').addEventListener('click', () => {
  STATE.darkMode = !STATE.darkMode;
  document.body.classList.toggle('dark-mode', STATE.darkMode);
  document.getElementById('dark-mode-btn').classList.toggle('active', STATE.darkMode);
  buildBoard();
  renderUserValues();
  if (STATE.checking) validateBoard(true);
});

document.getElementById('help-btn').addEventListener('click', () =>
  $rulesOverlay.classList.remove('hidden'));
document.getElementById('close-rules-btn').addEventListener('click', () =>
  $rulesOverlay.classList.add('hidden'));
$rulesOverlay.addEventListener('click', e => {
  if (e.target === $rulesOverlay) $rulesOverlay.classList.add('hidden');
});

document.getElementById('print-btn').addEventListener('click', printPuzzle);

document.getElementById('check-btn').addEventListener('click', () => {
  STATE.checking = true;
  validateBoard(false);
});

/* ─── Bootstrap ─────────────────────────────────────────────────────────────────── */
startNewPuzzle(4, 'medium');
