// solver.mjs — Kociemba-style two-phase search for short solutions.
//
// Phase 1 drives the cube into the subgroup H (corners and edges oriented,
// the four UD-slice edges inside the slice) by iterative deepening; each
// phase-1 solution is then finished inside H by a phase-2 IDA*. The search
// keeps the shortest total it finds and stops when its node budget is spent.
// It is deterministic: it is budgeted by node counts, never by the wall
// clock, so the same input always gives the same output.

import {
  Cube, PHASE2_MOVES, N_TWIST, N_FLIP, N_SLICEPOS, N_CPERM, N_EPERM, N_SPERM,
  twistMove, flipMove, slicePosMove, cornerPermMove, edgePermMove, slicePermMove,
  twistOf, flipOf, slicePosOf, cornerPermOf, edgePermOf, slicePermOf,
  dist1, dist2, moveName, moveFace,
} from './cube.mjs';

// The moves allowed after a move of face `last` (6 = no previous move): never
// the same face twice, and opposite faces only in the order U D, R L, F B —
// opposite-face moves commute, so one order covers every sequence.
function allowedMoves(moves, last) {
  if (last === 6) return moves.slice();
  return moves.filter((m) => {
    const f = moveFace(m);
    return f !== last && f !== last - 3;
  });
}
const NEXT1 = Array.from({ length: 7 }, (_, last) =>
  allowedMoves(Array.from({ length: 18 }, (__, m) => m), last));
const NEXT2 = Array.from({ length: 7 }, (_, last) => allowedMoves(PHASE2_MOVES, last));
const PHASE2_INDEX = new Map(PHASE2_MOVES.map((m, i) => [m, i]));
const IS_PHASE2_MOVE = new Uint8Array(18);
for (const m of PHASE2_MOVES) IS_PHASE2_MOVE[m] = 1;

// Solve one cube. counter is a shared {nodes, limit, done} node budget.
// Returns the move numbers of the shortest solution found. When `first` is
// set it stops at the first solution of length at most 22 (the fallback).
export function solveCube(cube, counter, first = false) {
  if (cube.isSolved()) return [];
  const tw0 = twistOf(cube), fl0 = flipOf(cube), sp0 = slicePosOf(cube);
  const path = new Array(64);
  let best = null;
  let bestLen = 23;
  let stop = false;

  function startPhase2(d1, cp, ep, sp, last) {
    const d2min = dist2(cp, ep, sp);
    for (let d2 = d2min; d1 + d2 < bestLen; d2++) {
      if (dfs2(d1, d1 + d2, cp, ep, sp, last)) return;
      if (stop) return;
    }
  }

  function dfs2(depth, bound, cp, ep, sp, last) {
    if (stop) return false;
    counter.nodes++;
    if (counter.nodes >= counter.limit) { stop = true; return false; }
    if (cp === 0 && ep === 0 && sp === 0) {
      best = Array.from(path.slice(0, depth));
      bestLen = depth;
      if (first) stop = true;
      return true;
    }
    if (dist2(cp, ep, sp) > bound - depth) return false;
    if (depth === bound) return false;
    for (const m of NEXT2[last]) {
      path[depth] = m;
      const mi = PHASE2_INDEX.get(m);
      if (dfs2(depth + 1, bound,
        cornerPermMove[mi * N_CPERM + cp],
        edgePermMove[mi * N_EPERM + ep],
        slicePermMove[mi * N_SPERM + sp],
        moveFace(m))) return true;
      if (stop) return false;
    }
    return false;
  }

  function dfs1(depth, togo, tw, fl, sp, last) {
    if (stop) return;
    counter.nodes++;
    if (counter.nodes >= counter.limit) { stop = true; return; }
    if (togo === 0) {
      // In H exactly when the phase-1 distance is 0. Skip the case where the
      // last phase-1 move is itself a phase-2 move: that move belongs to
      // phase 2 instead, and the shorter phase-1 prefix is tried separately.
      if (dist1(tw, fl, sp) === 0 && (depth === 0 || !IS_PHASE2_MOVE[path[depth - 1]])) {
        const cubeH = cube.clone();
        for (let i = 0; i < depth; i++) cubeH.turn(path[i]);
        startPhase2(depth, cornerPermOf(cubeH), edgePermOf(cubeH), slicePermOf(cubeH), last);
      }
      return;
    }
    if (dist1(tw, fl, sp) > togo) return;
    // No improvement is possible from here: even the shortest way into H
    // from this node, plus a zero-length phase 2, is no shorter than the
    // best solution already found.
    if (depth + dist1(tw, fl, sp) >= bestLen) return;
    for (const m of NEXT1[last]) {
      path[depth] = m;
      dfs1(depth + 1, togo - 1,
        twistMove[m * N_TWIST + tw],
        flipMove[m * N_FLIP + fl],
        slicePosMove[m * N_SLICEPOS + sp],
        moveFace(m));
      if (stop) return;
    }
  }

  for (let d1 = 0; d1 < bestLen && !stop; d1++) dfs1(0, d1, tw0, fl0, sp0, 6);
  if (best) return best;
  // Fallback: a first-solution search on a fresh budget, so the entry always
  // has a valid answer even if the main budget ran out.
  const fresh = { nodes: 0, limit: 4000000, done: false };
  const again = solveCubeFirst(cube, fresh);
  return again || [];
}

// A first-solution search (phase 1 to depth 12, phase 2 inside), used only as
// the fallback when the main search's budget ran out before finding anything.
function solveCubeFirst(cube, counter) {
  const tw0 = twistOf(cube), fl0 = flipOf(cube), sp0 = slicePosOf(cube);
  const path = new Array(64);
  let best = null;
  let stop = false;
  function dfs2(depth, bound, cp, ep, sp, last) {
    if (stop) return false;
    counter.nodes++;
    if (counter.nodes >= counter.limit) { stop = true; return false; }
    if (cp === 0 && ep === 0 && sp === 0) { best = Array.from(path.slice(0, depth)); stop = true; return true; }
    if (dist2(cp, ep, sp) > bound - depth) return false;
    if (depth === bound) return false;
    for (const m of NEXT2[last]) {
      path[depth] = m;
      const mi = PHASE2_INDEX.get(m);
      if (dfs2(depth + 1, bound, cornerPermMove[mi * N_CPERM + cp], edgePermMove[mi * N_EPERM + ep], slicePermMove[mi * N_SPERM + sp], moveFace(m))) return true;
      if (stop) return false;
    }
    return false;
  }
  function startPhase2(d1, cp, ep, sp, last) {
    for (let d2 = dist2(cp, ep, sp); d1 + d2 <= 22; d2++) {
      if (dfs2(d1, d1 + d2, cp, ep, sp, last)) return;
      if (stop) return;
    }
  }
  function dfs1(depth, togo, tw, fl, sp, last) {
    if (stop) return;
    counter.nodes++;
    if (counter.nodes >= counter.limit) { stop = true; return; }
    if (togo === 0) {
      if (dist1(tw, fl, sp) === 0 && (depth === 0 || !IS_PHASE2_MOVE[path[depth - 1]])) {
        const cubeH = cube.clone();
        for (let i = 0; i < depth; i++) cubeH.turn(path[i]);
        startPhase2(depth, cornerPermOf(cubeH), edgePermOf(cubeH), slicePermOf(cubeH), last);
      }
      return;
    }
    if (dist1(tw, fl, sp) > togo) return;
    for (const m of NEXT1[last]) {
      path[depth] = m;
      dfs1(depth + 1, togo - 1, twistMove[m * N_TWIST + tw], flipMove[m * N_FLIP + fl], slicePosMove[m * N_SLICEPOS + sp], moveFace(m));
      if (stop) return;
    }
  }
  for (let d1 = 0; d1 <= 12 && !stop; d1++) dfs1(0, d1, tw0, fl0, sp0, 6);
  return best;
}

export function movesToString(moves) { return moves.map(moveName).join(' '); }
