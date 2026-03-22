'use strict';

/* ─── Utilities ─────────────────────────────────────────────────────────── */
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function range(n) {
  return Array.from({ length: n }, (_, i) => i);
}

/* ─── Solver ────────────────────────────────────────────────────────────── */
/**
 * Backtracking solver for Futoshiki (Latin square + inequality constraints).
 * hCons: [{r, c, lt}]  lt=true => grid[r][c] < grid[r][c+1]
 * vCons: [{r, c, lt}]  lt=true => grid[r][c] < grid[r+1][c]
 */
function solvePuzzle(N, grid, hCons, vCons, maxSols, randVals, maxNodes) {
  maxSols  = (maxSols  === undefined) ? 1       : maxSols;
  randVals = (randVals === undefined) ? false    : randVals;
  maxNodes = (maxNodes === undefined) ? Infinity : maxNodes;

  const total = N * N;
  const work  = grid.slice();

  /* consMap[idx] = [{other, mustBeLess}] */
  const consMap = Array.from({ length: total }, () => []);
  for (const { r, c, lt } of hCons) {
    const a = r * N + c, b = r * N + c + 1;
    consMap[a].push({ other: b, mustBeLess: lt });
    consMap[b].push({ other: a, mustBeLess: !lt });
  }
  for (const { r, c, lt } of vCons) {
    const a = r * N + c, b = (r + 1) * N + c;
    consMap[a].push({ other: b, mustBeLess: lt });
    consMap[b].push({ other: a, mustBeLess: !lt });
  }

  /* precompute row+col peers */
  const peers = Array.from({ length: total }, (_, idx) => {
    const r = Math.floor(idx / N), col = idx % N;
    const s = [];
    for (let cc = 0; cc < N; cc++) if (cc !== col) s.push(r * N + cc);
    for (let rr = 0; rr < N; rr++) if (rr !== r)   s.push(rr * N + col);
    return s;
  });

  const sols     = [];
  let   nodes    = 0;
  let   hitLimit = false;

  function getLegal(idx) {
    let used = 0;
    for (const p of peers[idx]) if (work[p]) used |= (1 << work[p]);
    const base  = range(N).map(i => i + 1);
    const order = randVals ? shuffle(base) : base;
    const vals  = [];
    outer: for (const v of order) {
      if (used & (1 << v)) continue;
      for (const { other, mustBeLess } of consMap[idx]) {
        const ov = work[other];
        if (ov !== 0) {
          if ( mustBeLess && v >= ov) continue outer;
          if (!mustBeLess && v <= ov) continue outer;
        } else {
          if ( mustBeLess && v === N) continue outer;
          if (!mustBeLess && v === 1) continue outer;
        }
      }
      vals.push(v);
    }
    return vals;
  }

  function bt() {
    if (sols.length >= maxSols || hitLimit) return;
    let bestIdx = -1, bestCount = N + 2, bestLegal = null;
    for (let i = 0; i < total; i++) {
      if (work[i] !== 0) continue;
      const legal = getLegal(i);
      if (legal.length === 0) return;
      if (legal.length < bestCount) {
        bestCount = legal.length;
        bestIdx   = i;
        bestLegal = legal;
        if (bestCount === 1) break;
      }
    }
    if (bestIdx === -1) { sols.push(work.slice()); return; }
    for (const v of bestLegal) {
      if (++nodes > maxNodes) { hitLimit = true; return; }
      work[bestIdx] = v;
      bt();
      work[bestIdx] = 0;
      if (sols.length >= maxSols || hitLimit) return;
    }
  }

  bt();
  return { solutions: sols, count: sols.length, limitHit: hitLimit };
}

/* ─── Puzzle generation ──────────────────────────────────────────────────── */
function tryGeneratePuzzle(N, difficulty) {
  /* 1 ─ Generate a complete random Latin square */
  const empty = new Array(N * N).fill(0);
  const res   = solvePuzzle(N, empty, [], [], 1, true, 60000);
  if (!res.count || res.limitHit) return null;
  const solution = res.solutions[0];

  /* 2 ─ Compute all adjacent inequality constraints */
  const allHCons = [];
  const allVCons = [];
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N - 1; c++)
      allHCons.push({ r, c, lt: solution[r * N + c] < solution[r * N + c + 1] });
  for (let r = 0; r < N - 1; r++)
    for (let c = 0; c < N; c++)
      allVCons.push({ r, c, lt: solution[r * N + c] < solution[(r + 1) * N + c] });

  const givens    = solution.slice();
  let   hCons     = allHCons.slice();
  let   vCons     = allVCons.slice();

  const totalCells = N * N;
  const totalCons  = allHCons.length + allVCons.length;

  /* Targets: how many cells / constraints to remove
     Challenging: remove ALL cells if possible; keep ~40% of constraints */
  const cellTarget = difficulty === 'easy'        ? Math.floor(totalCells * 0.35) :
                     difficulty === 'medium'      ? Math.floor(totalCells * 0.65) :
                     difficulty === 'hard'        ? Math.floor(totalCells * 0.78) :
                     /* challenging */               totalCells;

  const conTarget  = difficulty === 'easy'        ? Math.floor(totalCons * 0.15) :
                     difficulty === 'medium'      ? Math.floor(totalCons * 0.45) :
                     difficulty === 'hard'        ? Math.floor(totalCons * 0.68) :
                     /* challenging */               Math.floor(totalCons * 0.60);

  /* Node limit for uniqueness checks — higher for challenging */
  const checkNodes = (difficulty === 'challenging') ? 60000 : 12000;

  /* 3 ─ Remove cells while maintaining unique solvability */
  let cellsRemoved = 0;
  for (const idx of shuffle(range(totalCells))) {
    if (cellsRemoved >= cellTarget) break;
    const saved  = givens[idx];
    givens[idx]  = 0;
    const check  = solvePuzzle(N, givens.slice(), hCons, vCons, 2, false, checkNodes);
    if (check.count !== 1 || check.limitHit) givens[idx] = saved;
    else cellsRemoved++;
  }

  /* For 'challenging', require that ALL cells were successfully removed */
  if (difficulty === 'challenging' && givens.some(v => v !== 0)) return null;

  /* 4 ─ Remove constraints while maintaining unique solvability */
  let consRemoved = 0;
  const allCons   = shuffle([
    ...allHCons.map(c => ({ ...c, type: 'h' })),
    ...allVCons.map(c => ({ ...c, type: 'v' })),
  ]);

  for (const con of allCons) {
    if (consRemoved >= conTarget) break;
    if (con.type === 'h') {
      const newH  = hCons.filter(c => !(c.r === con.r && c.c === con.c));
      const check = solvePuzzle(N, givens.slice(), newH, vCons, 2, false, checkNodes);
      if (check.count === 1 && !check.limitHit) { hCons = newH; consRemoved++; }
    } else {
      const newV  = vCons.filter(c => !(c.r === con.r && c.c === con.c));
      const check = solvePuzzle(N, givens.slice(), hCons, newV, 2, false, checkNodes);
      if (check.count === 1 && !check.limitHit) { vCons = newV; consRemoved++; }
    }
  }

  return { N, solution, givens, hCons, vCons };
}

function generatePuzzle(N, difficulty) {
  if (difficulty === undefined) difficulty = 'medium';
  const MAX_TRIES = difficulty === 'challenging' ? 600 : 300;
  for (let i = 0; i < MAX_TRIES; i++) {
    const p = tryGeneratePuzzle(N, difficulty);
    if (p) return p;
  }
  throw new Error('generatePuzzle: gave up after ' + MAX_TRIES + ' tries (N=' + N + ', diff=' + difficulty + ')');
}

/* ─── Web Worker interface ──────────────────────────────────────────────── */
if (typeof window === 'undefined') {
  self.onmessage = function(e) {
    const { N, difficulty } = e.data;
    try {
      const puzzle = generatePuzzle(N, difficulty);
      self.postMessage({ ok: true, puzzle });
    } catch (err) {
      self.postMessage({ ok: false, error: err.message });
    }
  };
}
