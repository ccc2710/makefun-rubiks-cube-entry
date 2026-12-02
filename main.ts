// main.ts — entry point. Reads /input/<id>/cube.txt for i001..i010 and writes
// /output/<id>/solution.txt for each. Deterministic: the search is budgeted by
// node counts only, never by the wall clock, so two runs give byte-identical
// outputs.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fromFacelets } from './cube.mjs';
import { solveCube, movesToString } from './solver.mjs';

const IDS = ['i001', 'i002', 'i003', 'i004', 'i005', 'i006', 'i007', 'i008', 'i009', 'i010'];
// Global node budget across all ten cubes. At the measured search speed this
// keeps a full run well inside the 60 s wall.
for (const id of IDS) {
  const facelets = readFileSync(`/input/${id}/cube.txt`, 'utf8').trim();
  const cube = fromFacelets(facelets);
  if (cube === null) throw new Error(`bad cube ${id}`);
  // Each cube gets its own node budget, so one hard cube cannot starve the
  // rest. 10M nodes is about a second of search per cube on this machine.
  const counter = { nodes: 0, limit: 10000000, done: false };
  const moves = solveCube(cube, counter);
  mkdirSync(`/output/${id}`, { recursive: true });
  writeFileSync(`/output/${id}/solution.txt`, movesToString(moves) + '\n', 'utf8');
  console.log(`${id}: ${moves.length} moves, ${counter.nodes} nodes`);
}
console.log('done');

// Rubik's Cube solver — make.fun entry, Kociemba two-phase.
