// cube.mjs — 3x3x3 cubie model, coordinates, move tables and pruning tables
// for a Kociemba-style two-phase solver. Written from scratch for this entry.
//
// Corner order: URF UFL ULB UBR DFR DLF DBL DRB (0..7)
// Edge order:   UR UF UL UB DR DF DL DB FR FL BL BR (0..11)
// A quarter turn of face f (0=U,1=R,2=F,3=D,4=L,5=B) moves the cubie at
// position CP[f][to] to position `to`, adding CO[f][to] to its orientation
// (corners, mod 3) and EO[f][to] to its orientation (edges, mod 2).
// A move number m is face*3 + power (power 0 = quarter, 1 = half, 2 = counter).

export const FACES = 'URFDLB';
export const N_MOVES = 18;
// Phase-2 moves (subgroup H): U,U2,U',D,D2,D',R2,L2,F2,B2 as move numbers.
export const PHASE2_MOVES = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16];
export const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];
export const moveFace = (m) => (m / 3) | 0;
export const oppositeFace = (f) => (f + 3) % 6;

const CP = [
  [3, 0, 1, 2, 4, 5, 6, 7], // U
  [4, 1, 2, 0, 7, 5, 6, 3], // R
  [1, 5, 2, 3, 0, 4, 6, 7], // F
  [0, 1, 2, 3, 5, 6, 7, 4], // D
  [0, 2, 6, 3, 4, 1, 5, 7], // L
  [0, 1, 3, 7, 4, 5, 2, 6], // B
];
const CO = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [2, 0, 0, 1, 1, 0, 0, 2],
  [1, 2, 0, 0, 2, 1, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1, 2, 0, 0, 2, 1, 0],
  [0, 0, 1, 2, 0, 0, 2, 1],
];
const EP = [
  [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], // U
  [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], // R
  [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], // F
  [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], // D
  [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], // L
  [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], // B
];
const EO = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
];
// Inverse position maps: INV_CP[f][p] = the position a corner at p moves to.
const INV_CP = CP.map((p) => { const q = new Array(8); for (let to = 0; to < 8; to++) q[p[to]] = to; return q; });
const INV_EP = EP.map((p) => { const q = new Array(12); for (let to = 0; to < 12; to++) q[p[to]] = to; return q; });

/** A cube as four arrays. */
export class Cube {
  constructor(cp, co, ep, eo) {
    this.cp = cp || [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = co || [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = ep || [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = eo || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }
  clone() { return new Cube(this.cp.slice(), this.co.slice(), this.ep.slice(), this.eo.slice()); }
  /** Apply one quarter turn of face f, in place. */
  turnFace(f) {
    const cp = this.cp, co = this.co, ep = this.ep, eo = this.eo;
    const ncp = new Array(8), nco = new Array(8), nep = new Array(12), neo = new Array(12);
    for (let to = 0; to < 8; to++) { ncp[to] = cp[CP[f][to]]; nco[to] = (co[CP[f][to]] + CO[f][to]) % 3; }
    for (let to = 0; to < 12; to++) { nep[to] = ep[EP[f][to]]; neo[to] = (eo[EP[f][to]] + EO[f][to]) % 2; }
    this.cp = ncp; this.co = nco; this.ep = nep; this.eo = neo;
    return this;
  }
  /** Apply move number m (face*3+power), in place. */
  turn(m) { const f = (m / 3) | 0; const n = (m % 3) + 1; for (let k = 0; k < n; k++) this.turnFace(f); return this; }
  /** Apply a list of move numbers, in place. */
  apply(moves) { for (const m of moves) this.turn(m); return this; }
  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }
}

const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
const fidx = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CF = [
  [fidx('U', 9), fidx('R', 1), fidx('F', 3)], [fidx('U', 7), fidx('F', 1), fidx('L', 3)],
  [fidx('U', 1), fidx('L', 1), fidx('B', 3)], [fidx('U', 3), fidx('B', 1), fidx('R', 3)],
  [fidx('D', 3), fidx('F', 9), fidx('R', 7)], [fidx('D', 1), fidx('L', 9), fidx('F', 7)],
  [fidx('D', 7), fidx('B', 9), fidx('L', 7)], [fidx('D', 9), fidx('R', 9), fidx('B', 7)],
];
const EF = [
  [fidx('U', 6), fidx('R', 2)], [fidx('U', 8), fidx('F', 2)], [fidx('U', 4), fidx('L', 2)], [fidx('U', 2), fidx('B', 2)],
  [fidx('D', 6), fidx('R', 8)], [fidx('D', 2), fidx('F', 8)], [fidx('D', 4), fidx('L', 8)], [fidx('D', 8), fidx('B', 8)],
  [fidx('F', 6), fidx('R', 4)], [fidx('F', 4), fidx('L', 6)], [fidx('B', 6), fidx('L', 4)], [fidx('B', 4), fidx('R', 6)],
];

/** The facelet string of a cube (Kociemba order U,R,F,D,L,B). */
export function toFacelets(c) {
  const out = new Array(54);
  for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
  for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) out[CF[i][(n + c.co[i]) % 3]] = CORNER_COLOR[c.cp[i]][n];
  for (let i = 0; i < 12; i++) for (let n = 0; n < 2; n++) out[EF[i][(n + c.eo[i]) % 2]] = EDGE_COLOR[c.ep[i]][n];
  return out.join('');
}

/** The cube a 54-letter facelet string names, or null when it names none. */
export function fromFacelets(s) {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
  const c = new Cube();
  const seenC = new Set();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CF[i][ori]] !== 'U' && s[CF[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const col1 = s[CF[i][(ori + 1) % 3]];
    const col2 = s[CF[i][(ori + 2) % 3]];
    const j = CORNER_COLOR.findIndex((cc) => cc[0] === s[CF[i][ori]] && cc[1] === col1 && cc[2] === col2);
    if (j < 0 || seenC.has(j)) return null;
    seenC.add(j);
    c.cp[i] = j; c.co[i] = ori;
  }
  const seenE = new Set();
  for (let i = 0; i < 12; i++) {
    const a = s[EF[i][0]], b = s[EF[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
    let o = 0;
    if (j < 0) { j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a); o = 1; }
    if (j < 0 || seenE.has(j)) return null;
    seenE.add(j);
    c.ep[i] = j; c.eo[i] = o;
  }
  if (toFacelets(c) !== s) return null;
  return c;
}

/** A move string as move numbers, or null when a token is no move. */
export function parseMoves(text) {
  const out = [];
  for (const tok of String(text).split(/\s+/)) {
    if (tok === '') continue;
    const m = /^([URFDLB])([2']?)$/.exec(tok);
    if (m === null) return null;
    out.push(FACES.indexOf(m[1]) * 3 + (m[2] === '' ? 0 : m[2] === '2' ? 1 : 2));
  }
  return out;
}

// ---------- small combinatorics ----------

function binom(n, k) {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
}
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800, 39916800, 479001600];
/** Factorial (Lehmer) index of a permutation of 0..n-1. */
export function permIndex(p) {
  let idx = 0;
  for (let i = 0; i < p.length; i++) {
    let smaller = 0;
    for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) smaller++;
    idx += smaller * FACT[p.length - 1 - i];
  }
  return idx;
}
/** The permutation of 0..n-1 with factorial index idx. */
export function indexToPerm(idx, n) {
  const pool = [];
  for (let i = 0; i < n; i++) pool.push(i);
  const out = [];
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const k = Math.floor(idx / f);
    idx %= f;
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}
/** Colex rank of a sorted 4-subset of 0..11. */
export function combIndex4(a, b, c, d) {
  return binom(a, 1) + binom(b, 2) + binom(c, 3) + binom(d, 4);
}
/** The sorted 4-subset of 0..11 with colex rank r. */
export function indexToComb4(r) {
  let d = 3;
  while (binom(d + 1, 4) <= r) d++;
  r -= binom(d, 4);
  let c = 2;
  while (binom(c + 1, 3) <= r) c++;
  r -= binom(c, 3);
  let b = 1;
  while (binom(b + 1, 2) <= r) b++;
  r -= binom(b, 2);
  const a = r; // binom(a,1) = a
  return [a, b, c, d];
}

// ---------- coordinates ----------

// twist: corner orientations of the first 7 corners, base 3 (0..2186).
export function twistOf(c) {
  let v = 0;
  for (let i = 0; i < 7; i++) v = v * 3 + c.co[i];
  return v;
}
// flip: edge orientations of the first 11 edges, base 2 (0..2047).
export function flipOf(c) {
  let v = 0;
  for (let i = 0; i < 11; i++) v = v * 2 + c.eo[i];
  return v;
}
// slice: positions of the 4 UD-slice edges (FR,FL,BL,BR = edges 8..11) among the
// 12 edge positions, plus their permutation. The positions are stored as
// (494 - colex rank), so the solved positions [8,9,10,11] — colex rank 494 —
// give slice 0, like every other coordinate. Range 0..11879.
export function sliceOf(c) {
  const pos = [];
  for (let p = 0; p < 12; p++) if (c.ep[p] >= 8) pos.push(p);
  const order = pos.map((p) => c.ep[p] - 8);
  return (494 - combIndex4(pos[0], pos[1], pos[2], pos[3])) * 24 + permIndex(order);
}
// cornerPerm: factorial index of the corner permutation (0..40319).
export function cornerPermOf(c) { return permIndex(c.cp); }
// edgePerm: factorial index of the 8 non-slice edges' permutation (0..40319).
export function edgePermOf(c) { return permIndex(c.ep.slice(0, 8)); }
// slicePerm: factorial index of the 4 slice edges' order at positions 8..11 (0..23).
export function slicePermOf(c) { return permIndex(c.ep.slice(8, 12).map((e) => e - 8)); }

// ---------- full-move permutations ----------
// For each move m, CPM[m]/COM[m] and EPM[m]/EOM[m] are the move's full
// permutation and orientation delta: after the move, new[to] = old[P[to]] + D[to].
// Composing turn A then turn B: P[to] = PA[PB[to]], D[to] = DA[PB[to]] + DB[to].
function composeMove(pa, da, pb, db, mod) {
  const P = new Array(pa.length), D = new Array(pa.length);
  for (let to = 0; to < pa.length; to++) { P[to] = pa[pb[to]]; D[to] = (da[pb[to]] + db[to]) % mod; }
  return [P, D];
}
const CPM = [], COM = [], EPM = [], EOM = [];
for (let m = 0; m < 18; m++) {
  const f = (m / 3) | 0;
  const n = (m % 3) + 1;
  let cp = [0, 1, 2, 3, 4, 5, 6, 7], co = [0, 0, 0, 0, 0, 0, 0, 0];
  let ep = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let k = 0; k < n; k++) {
    [cp, co] = composeMove(cp, co, CP[f], CO[f], 3);
    [ep, eo] = composeMove(ep, eo, EP[f], EO[f], 2);
  }
  CPM.push(cp); COM.push(co); EPM.push(ep); EOM.push(eo);
}
const INV_EPM = EPM.map((p) => { const q = new Array(12); for (let to = 0; to < 12; to++) q[p[to]] = to; return q; });

// ---------- coordinate move tables ----------
// Each transition applies a whole move m to a coordinate value.
// A move table holds: table[mi * nStates + v] = value after moves[mi].

// twist: decode to co[8], permute with the orientation delta, re-encode.
function twistMoveOne(v, m) {
  const co = new Array(8);
  let x = v, sum = 0;
  for (let i = 6; i >= 0; i--) { co[i] = x % 3; x = (x / 3) | 0; sum += co[i]; }
  co[7] = (3 - (sum % 3)) % 3;
  let out = 0;
  for (let i = 0; i < 7; i++) out = out * 3 + (co[CPM[m][i]] + COM[m][i]) % 3;
  return out;
}
// flip: decode to eo[12], permute with the orientation delta, re-encode.
function flipMoveOne(v, m) {
  const eo = new Array(12);
  let x = v, sum = 0;
  for (let i = 10; i >= 0; i--) { eo[i] = x % 2; x = (x / 2) | 0; sum += eo[i]; }
  eo[11] = sum % 2;
  let out = 0;
  for (let i = 0; i < 11; i++) out = out * 2 + (eo[EPM[m][i]] + EOM[m][i]) % 2;
  return out;
}
// slice: decode to (positions, edges), move each slice edge, re-encode.
// The stored combination is (494 - colex rank), so decode with 494 - (v/24).
function sliceMoveOne(v, m) {
  const comb = 494 - ((v / 24) | 0);
  const order = indexToPerm(v % 24, 4);
  const pos = indexToComb4(comb);
  const edgeAt = new Map();
  for (let i = 0; i < 4; i++) edgeAt.set(pos[i], 8 + order[i]);
  const npos = pos.map((p) => INV_EPM[m][p]).sort((a, b) => a - b);
  const nedge = npos.map((q) => edgeAt.get(EPM[m][q]) - 8);
  return (494 - combIndex4(npos[0], npos[1], npos[2], npos[3])) * 24 + permIndex(nedge);
}
// cornerPerm: decode to cp[8], permute, re-encode.
function cornerPermMoveOne(v, m) {
  const cp = indexToPerm(v, 8);
  const ncp = new Array(8);
  for (let to = 0; to < 8; to++) ncp[to] = cp[CPM[m][to]];
  return permIndex(ncp);
}
// edgePerm: decode to ep[0..7], permute within the 8 non-slice positions, re-encode.
// (Only meaningful for phase-2 moves, which keep the slice edges in the slice.)
function edgePermMoveOne(v, m) {
  const ep = indexToPerm(v, 8);
  const nep = new Array(8);
  for (let to = 0; to < 8; to++) nep[to] = ep[EPM[m][to]];
  return permIndex(nep);
}
// slicePerm: decode to the 4 slice edges' order at positions 8..11, permute, re-encode.
function slicePermMoveOne(v, m) {
  const ep = indexToPerm(v, 4).map((e) => e + 8);
  const nep = new Array(4);
  for (let k = 0; k < 4; k++) nep[k] = ep[EPM[m][8 + k] - 8];
  return permIndex(nep.map((e) => e - 8));
}

function buildMoveTable(one, nStates, moves) {
  const table = new Uint16Array(moves.length * nStates);
  for (let mi = 0; mi < moves.length; mi++) {
    for (let v = 0; v < nStates; v++) table[mi * nStates + v] = one(v, moves[mi]);
  }
  return table;
}

const ALL_MOVES = [];
for (let m = 0; m < 18; m++) ALL_MOVES.push(m);

export const N_TWIST = 2187, N_FLIP = 2048, N_SLICE = 11880;
export const N_CPERM = 40320, N_EPERM = 40320, N_SPERM = 24;
export const twistMove = buildMoveTable(twistMoveOne, N_TWIST, ALL_MOVES);
export const flipMove = buildMoveTable(flipMoveOne, N_FLIP, ALL_MOVES);
export const sliceMove = buildMoveTable(sliceMoveOne, N_SLICE, ALL_MOVES);
export const cornerPermMove = buildMoveTable(cornerPermMoveOne, N_CPERM, PHASE2_MOVES);
export const edgePermMove = buildMoveTable(edgePermMoveOne, N_EPERM, PHASE2_MOVES);
export const slicePermMove = buildMoveTable(slicePermMoveOne, N_SPERM, PHASE2_MOVES);

// ---------- pruning tables (BFS from the solved coordinate) ----------

function bfsPrune(table, nStates, nMoves) {
  const dist = new Int8Array(nStates).fill(-1);
  dist[0] = 0;
  const queue = [0];
  for (let head = 0; head < queue.length; head++) {
    const s = queue[head];
    const d = dist[s] + 1;
    for (let mi = 0; mi < nMoves; mi++) {
      const t = table[mi * nStates + s];
      if (dist[t] < 0) { dist[t] = d; queue.push(t); }
    }
  }
  return dist;
}

export const twistPrune = bfsPrune(twistMove, N_TWIST, 18);
export const flipPrune = bfsPrune(flipMove, N_FLIP, 18);
export const slicePrune = bfsPrune(sliceMove, N_SLICE, 18);
export const cornerPermPrune = bfsPrune(cornerPermMove, N_CPERM, 10);
export const edgePermPrune = bfsPrune(edgePermMove, N_EPERM, 10);
export const slicePermPrune = bfsPrune(slicePermMove, N_SPERM, 10);

// slicePos: the positions of the 4 UD-slice edges only, as a colex rank (0..494).
// Being in the subgroup H means twist == 0, flip == 0 and slicePos == 0; the
// order of the slice edges inside the slice is a phase-2 matter.
export function slicePosOf(c) { return (sliceOf(c) / 24) | 0; }
export const N_SLICEPOS = 495;
// slicePosMove: the positions-only transition, derived from sliceMove (the new
// positions depend only on the old positions, not on the edges' order).
export const slicePosMove = (() => {
  const t = new Uint16Array(18 * N_SLICEPOS);
  for (let m = 0; m < 18; m++) for (let sp = 0; sp < N_SLICEPOS; sp++) t[m * N_SLICEPOS + sp] = (sliceMove[m * N_SLICE + sp * 24] / 24) | 0;
  return t;
})();

// ---------- combined pruning tables ----------
// A single coordinate is a weak lower bound; combining the slice positions
// with the orientation (phase 1) and the permutations with the slice order
// (phase 2) gives the strong bounds this search needs. Each is a BFS over
// the combined coordinate, so every entry is the exact minimum number of
// moves of the matching phase to solve that pair.
function bfsCombined(nA, nB, nMoves, next) {
  const n = nA * nB;
  const dist = new Uint8Array(n).fill(255);
  dist[0] = 0;
  const queue = new Int32Array(n);
  let head = 0, tail = 0;
  queue[tail++] = 0;
  while (head < tail) {
    const s = queue[head++];
    const d = dist[s] + 1;
    const a = (s / nB) | 0, b = s % nB;
    for (let mi = 0; mi < nMoves; mi++) {
      const t = next(a, b, mi);
      if (dist[t] === 255) { dist[t] = d; queue[tail++] = t; }
    }
  }
  return dist;
}

// Phase 1: (slicePos, twist) and (slicePos, flip), 18 moves.
export const slicePosTwistPrune = bfsCombined(N_SLICEPOS, N_TWIST, 18, (sp, tw, m) =>
  slicePosMove[m * N_SLICEPOS + sp] * N_TWIST + twistMove[m * N_TWIST + tw]);
export const slicePosFlipPrune = bfsCombined(N_SLICEPOS, N_FLIP, 18, (sp, fl, m) =>
  slicePosMove[m * N_SLICEPOS + sp] * N_FLIP + flipMove[m * N_FLIP + fl]);
// Phase 2: (cornerPerm, slicePerm) and (edgePerm, slicePerm), 10 phase-2 moves.
export const cpermSpermPrune = bfsCombined(N_CPERM, N_SPERM, 10, (cp, sp, mi) =>
  cornerPermMove[mi * N_CPERM + cp] * N_SPERM + slicePermMove[mi * N_SPERM + sp]);
export const epermSpermPrune = bfsCombined(N_EPERM, N_SPERM, 10, (ep, sp, mi) =>
  edgePermMove[mi * N_EPERM + ep] * N_SPERM + slicePermMove[mi * N_SPERM + sp]);

// Phase-1 distance to the subgroup H (0 exactly when in H).
export function dist1(tw, fl, sp) {
  const a = slicePosFlipPrune[sp * N_FLIP + fl];
  const b = slicePosTwistPrune[sp * N_TWIST + tw];
  return a > b ? a : b;
}
// Phase-2 distance to solved, for a cube already in H.
export function dist2(cp, ep, sp) {
  const a = cpermSpermPrune[cp * N_SPERM + sp];
  const b = epermSpermPrune[ep * N_SPERM + sp];
  return a > b ? a : b;
}
// Verifies every coordinate move table against the cubie model on random cubes.
export function selfTest() {
  let rnd = 123456789;
  const next = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff);
  const bad = [];
  for (let trial = 0; trial < 400; trial++) {
    const c = new Cube();
    const len = 5 + (next() % 15);
    for (let k = 0; k < len; k++) c.turn(next() % 18);
    const tw = twistOf(c), fl = flipOf(c), sl = sliceOf(c);
    const cp = cornerPermOf(c), ep = edgePermOf(c), sp = slicePermOf(c);
    for (let m = 0; m < 18; m++) {
      const d = c.clone().turn(m);
      if (twistMove[m * N_TWIST + tw] !== twistOf(d)) bad.push(`twist m${m} trial${trial}`);
      if (flipMove[m * N_FLIP + fl] !== flipOf(d)) bad.push(`flip m${m} trial${trial}`);
      if (sliceMove[m * N_SLICE + sl] !== sliceOf(d)) bad.push(`slice m${m} trial${trial}`);
      if (m % 3 === 1 && (m === 4 || m === 7 || m === 13 || m === 16)) {
        const mi = PHASE2_MOVES.indexOf(m);
        if (cornerPermMove[mi * N_CPERM + cp] !== cornerPermOf(d)) bad.push(`cperm m${m} trial${trial}`);
        if (edgePermMove[mi * N_EPERM + ep] !== edgePermOf(d)) bad.push(`eperm m${m} trial${trial}`);
        if (slicePermMove[mi * N_SPERM + sp] !== slicePermOf(d)) bad.push(`sperm m${m} trial${trial}`);
      }
    }
    // U/D quarter and half turns are also phase-2 moves.
    for (const m of [0, 1, 2, 9, 10, 11]) {
      const d = c.clone().turn(m);
      const mi = PHASE2_MOVES.indexOf(m);
      if (cornerPermMove[mi * N_CPERM + cp] !== cornerPermOf(d)) bad.push(`cperm m${m} trial${trial}`);
      if (edgePermMove[mi * N_EPERM + ep] !== edgePermOf(d)) bad.push(`eperm m${m} trial${trial}`);
      if (slicePermMove[mi * N_SPERM + sp] !== slicePermOf(d)) bad.push(`sperm m${m} trial${trial}`);
    }
  }
  // Facelet round trip.
  for (let trial = 0; trial < 200; trial++) {
    const c = new Cube();
    const len = 5 + (next() % 15);
    for (let k = 0; k < len; k++) c.turn(next() % 18);
    const s = toFacelets(c);
    const d = fromFacelets(s);
    if (d === null || toFacelets(d) !== s) bad.push(`facelet trial${trial}`);
  }
  // Pruning tables must cover every value (no -1) and give 0 at solved.
  for (const [name, t] of [['twist', twistPrune], ['flip', flipPrune], ['slice', slicePrune],
    ['cperm', cornerPermPrune], ['eperm', edgePermPrune], ['sperm', slicePermPrune]]) {
    for (let i = 0; i < t.length; i++) if (t[i] < 0) { bad.push(`prune ${name}[${i}]`); break; }
  }
  return bad;
}
