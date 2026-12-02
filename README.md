# Rubik's Cube Solver — make.fun entry

[![make.fun](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/ccc2710/makefun-rubiks-cube-entry/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/ccc2710/makefun-rubiks-cube-entry/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)

A Kociemba-style two-phase solver for the [make.fun Rubik's Cube solver bounty](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129) (29 November 2026 run, $175 over 50 places).

## How it works

`main.ts` reads the ten scrambled cubes from `/input/<id>/cube.txt` (54-letter
facelet strings, Kociemba order) and writes a move string to
`/output/<id>/solution.txt` for each.

The solver (`solver.mjs`, `cube.mjs`) is a two-phase search written from
scratch for this entry:

- **Phase 1** drives the cube into the subgroup H (corners and edges oriented,
  the four UD-slice edges inside the slice) by iterative deepening, guided by
  combined pruning tables — slice positions × corner twist and slice positions
  × edge flip — which give a much stronger lower bound than any single
  coordinate.
- **Phase 2** finishes inside H with an IDA* guided by combined tables of
  corner permutation × slice order and edge permutation × slice order.
- It keeps the shortest total it finds, so a solution at or under par scores
  full points on that cube.

The search is deterministic: it is budgeted by node counts, never by the wall
clock, so two runs on the same cubes give byte-identical outputs.

## Practice-set result

On the competition's practice set (10 cubes, par 14–16), scored with the
kit's own checker:

| cube | par | moves | points |
|------|-----|-------|--------|
| i001 | 14 | 16 | 812.5 |
| i002 | 15 | 21 | 608.2 |
| i003 | 14 | 20 | 592.0 |
| i004 | 14 | 21 | 555.6 |
| i005 | 16 | 19 | 767.3 |
| i006 | 14 | 20 | 592.0 |
| i007 | 14 | 20 | 592.0 |
| i008 | 15 | 19 | 698.6 |
| i009 | 16 | 20 | 712.0 |
| i010 | 15 | 21 | 608.2 |

**Total 653,831 / 1,000,000**, all 10 instances solved and in format. The
house two-phase baseline scores about 565,000 on the same set. A full run
takes about 8 seconds on one CPU, well inside the 60 s wall.

## Run it

```sh
node main.ts   # reads /input/<id>/cube.txt, writes /output/<id>/solution.txt
```

Node 22 (native type-stripping; the entry point is TypeScript, the solver is
plain JavaScript). No dependencies, no network, no clock reads.
