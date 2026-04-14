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

/* --- Human-style Logical Solver -------------------------------------- */
/**
 * Logical solver that uses deduction techniques humans would use.
 * Returns { solved, deductions: [{idx, value, technique, reason}] }
 * If solved is false, puzzle requires guessing.
 */
function solveLogically(N, givens, hCons, vCons, maxIterations) {
  maxIterations = maxIterations || 200;
  const total = N * N;

  // Build constraint map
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

  // Precompute peers (same row or column)
  const peers = Array.from({ length: total }, (_, idx) => {
    const row = Math.floor(idx / N), col = idx % N;
    const p = [];
    for (let c = 0; c < N; c++) if (c !== col) p.push(row * N + c);
    for (let r = 0; r < N; r++) if (r !== row) p.push(r * N + col);
    return p;
  });

  // Initialize grid and candidates
  const grid = givens.slice();
  const candidates = Array.from({ length: total }, (_, idx) => {
    if (grid[idx] !== 0) return new Set();
    return new Set(range(N).map(i => i + 1));
  });

  // Remove candidates based on given values
  for (let idx = 0; idx < total; idx++) {
    if (grid[idx] !== 0) {
      for (const p of peers[idx]) candidates[p].delete(grid[idx]);
    }
  }

  const deductions = [];

  // Place a value and propagate to peers
  function placeValue(idx, val, technique, reason) {
    grid[idx] = val;
    candidates[idx].clear();
    deductions.push({ idx, value: val, technique, reason });
    for (const p of peers[idx]) candidates[p].delete(val);
  }

  // Full arc consistency for inequality constraints (both directions)
  function applyInequalityConstraints() {
    let changed = false;
    for (let idx = 0; idx < total; idx++) {
      for (const { other, mustBeLess } of consMap[idx]) {
        if (grid[idx] !== 0) {
          // idx is filled — prune other's candidates
          const v = grid[idx];
          for (const w of [...candidates[other]]) {
            if (mustBeLess ? w <= v : w >= v) { candidates[other].delete(w); changed = true; }
          }
        } else if (grid[other] !== 0) {
          // other is filled — prune idx's candidates
          const w = grid[other];
          for (const v of [...candidates[idx]]) {
            if (mustBeLess ? v >= w : v <= w) { candidates[idx].delete(v); changed = true; }
          }
        } else if (candidates[idx].size > 0 && candidates[other].size > 0) {
          // Both empty — arc consistency:
          // mustBeLess = (idx < other)
          //   remove v from idx if v >= max(other)  [no other value could be > v]
          //   remove w from other if w <= min(idx)   [no idx value could be < w]
          // !mustBeLess = (idx > other)
          //   remove v from idx if v <= min(other)   [no other value could be < v]
          //   remove w from other if w >= max(idx)   [no idx value could be > w]
          if (mustBeLess) {
            const otherMax = Math.max(...candidates[other]);
            for (const v of [...candidates[idx]]) {
              if (v >= otherMax) { candidates[idx].delete(v); changed = true; }
            }
            if (candidates[idx].size > 0) {
              const idxMin = Math.min(...candidates[idx]);
              for (const w of [...candidates[other]]) {
                if (w <= idxMin) { candidates[other].delete(w); changed = true; }
              }
            }
          } else {
            const otherMin = Math.min(...candidates[other]);
            for (const v of [...candidates[idx]]) {
              if (v <= otherMin) { candidates[idx].delete(v); changed = true; }
            }
            if (candidates[idx].size > 0) {
              const idxMax = Math.max(...candidates[idx]);
              for (const w of [...candidates[other]]) {
                if (w >= idxMax) { candidates[other].delete(w); changed = true; }
              }
            }
          }
        }
      }
    }
    return changed;
  }

  // Naked pairs: if two cells in same row/col share exactly the same 2 candidates,
  // eliminate those values from all other cells in that row/col
  function applyNakedPairs() {
    let changed = false;
    for (let unit = 0; unit < N; unit++) {
      for (const unitCells of [
        range(N).map(c => unit * N + c).filter(i => grid[i] === 0),
        range(N).map(r => r * N + unit).filter(i => grid[i] === 0)
      ]) {
        for (let i = 0; i < unitCells.length; i++) {
          const a = unitCells[i];
          if (candidates[a].size !== 2) continue;
          for (let j = i + 1; j < unitCells.length; j++) {
            const b = unitCells[j];
            if (candidates[b].size !== 2) continue;
            const ca = [...candidates[a]], cb = [...candidates[b]];
            if (ca[0] === cb[0] && ca[1] === cb[1]) {
              for (const c of unitCells) {
                if (c === a || c === b) continue;
                for (const v of ca) {
                  if (candidates[c].has(v)) { candidates[c].delete(v); changed = true; }
                }
              }
            }
          }
        }
      }
    }
    return changed;
  }

  let iterations = 0;
  while (iterations < maxIterations) {
    iterations++;
    let progress = false;

    // Step 1: Arc consistency for inequality constraints
    if (applyInequalityConstraints()) progress = true;

    // Step 2: Naked singles (only one candidate left in cell)
    for (let idx = 0; idx < total; idx++) {
      if (grid[idx] !== 0) continue;
      if (candidates[idx].size === 1) {
        const val = [...candidates[idx]][0];
        placeValue(idx, val, 'naked-single', `Only candidate in cell`);
        progress = true;
      }
    }

    // Step 3: Hidden singles (value can only go in one place in row/col)
    for (let val = 1; val <= N; val++) {
      for (let unit = 0; unit < N; unit++) {
        // Row
        const rowCells = [];
        let inRow = false;
        for (let c = 0; c < N; c++) {
          const idx = unit * N + c;
          if (grid[idx] === val) { inRow = true; break; }
          if (candidates[idx].has(val)) rowCells.push(idx);
        }
        if (!inRow && rowCells.length === 1) {
          placeValue(rowCells[0], val, 'hidden-single', `Only place for ${val} in row ${unit + 1}`);
          progress = true;
        }
        // Column
        const colCells = [];
        let inCol = false;
        for (let r = 0; r < N; r++) {
          const idx = r * N + unit;
          if (grid[idx] === val) { inCol = true; break; }
          if (candidates[idx].has(val)) colCells.push(idx);
        }
        if (!inCol && colCells.length === 1) {
          placeValue(colCells[0], val, 'hidden-single', `Only place for ${val} in column ${unit + 1}`);
          progress = true;
        }
      }
    }

    // Step 4: Naked pairs
    if (applyNakedPairs()) progress = true;

    if (!progress) break;
  }

  const solved = grid.every(v => v !== 0);
  return { solved, grid, candidates, deductions };
}

/**
 * Find a hint - a cell that can be logically deduced.
 * Returns { idx, value, technique, reason } or null.
 */
function findHint(N, givens, hCons, vCons, userGrid) {
  // Combine givens and user entries
  const grid = givens.slice();
  for (let i = 0; i < grid.length; i++) {
    if (userGrid[i] !== 0) grid[i] = userGrid[i];
  }
  
  const result = solveLogically(N, grid, hCons, vCons, 1);
  
  // Find first deduction for an empty cell
  for (const d of result.deductions) {
    if (userGrid[d.idx] === 0 && givens[d.idx] === 0) {
      return d;
    }
  }
  
  return null;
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

  /* How many constraints to remove:
     We greedily remove signs, checking logical solvability at each step.
     Floors ensure minimum sign density so puzzles feel like Futoshiki.
     Challenging uses a fixed 35% removal; its logical check is at step 5. */
  const minKeepFrac = difficulty === 'easy'        ? 0.22 :  // keep at least 22%
                      difficulty === 'medium'      ? 0.12 :  // keep at least 12%
                      difficulty === 'hard'        ? 0.06 :  // keep at least 6%
                      /* challenging */               0.65;  // keep ~65% (needed for logic)
  const minKeep    = Math.ceil(totalCons * minKeepFrac);
  const conTarget  = difficulty === 'challenging'
    ? Math.floor(totalCons * 0.35)   // fixed removal
    : totalCons - minKeep;            // greedy up to the floor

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

  /* 4 ─ Remove constraints while maintaining unique solvability.
     For non-challenging: also verify logical solvability after each removal,
     so we end up with the minimum number of signs the solver actually needs. */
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
      if (check.count === 1 && !check.limitHit) {
        if (difficulty !== 'challenging') {
          const logical = solveLogically(N, givens.slice(), newH, vCons);
          if (!logical.solved) continue;  // sign is needed — keep it
        }
        hCons = newH; consRemoved++;
      }
    } else {
      const newV  = vCons.filter(c => !(c.r === con.r && c.c === con.c));
      const check = solvePuzzle(N, givens.slice(), hCons, newV, 2, false, checkNodes);
      if (check.count === 1 && !check.limitHit) {
        if (difficulty !== 'challenging') {
          const logical = solveLogically(N, givens.slice(), hCons, newV);
          if (!logical.solved) continue;  // sign is needed — keep it
        }
        vCons = newV; consRemoved++;
      }
    }
  }

  /* 5 ─ Verify puzzle can be solved using logical deduction (no guessing) */
  const logical = solveLogically(N, givens.slice(), hCons, vCons);
  if (!logical.solved) return null;  // Reject puzzles that require guessing

  return { N, solution, givens, hCons, vCons };
}

function generatePuzzle(N, difficulty) {
  if (difficulty === undefined) difficulty = 'medium';
  const MAX_TRIES = difficulty === 'challenging' ? 800 : 300;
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
