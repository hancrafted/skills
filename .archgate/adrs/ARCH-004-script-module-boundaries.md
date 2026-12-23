---
type: adr
id: ARCH-004
title: 'Script Module Boundaries'
domain: architecture
rules: true
files: ['{skills/*/scripts,tools,evals}/**/*.ts']
paths: ['{skills/*/scripts,tools,evals}/**/*.ts']
description: 'Import boundaries fallow does not cover here: no skill script imports another skill, a drive module folder is imported through its index.ts, a .pure.ts file does no Node I/O, and only verdict.pure.ts builds a Verdict.'
---

# Script Module Boundaries

## Context

Fallow keeps each skill in its own zone, so one skill cannot import another (HDEP-003 §2). It lets a test file import any zone, and it says nothing about a new skill folder that has no zone yet. It also does not see three narrower boundaries. Drive's `scripts/` is split into module folders, and an import that reaches past a folder's `index.ts` ties the caller to internals. A `.pure.ts` file that touches the disk or a process needs a fake to be tested. A grader that asserts `as Verdict` skips the constructors that keep `pass`, `score` and the not-graded outcome consistent.

## Decision

### 1. Drive modules (📜 Rule: `module-through-index`)

1. A folder directly under `skills/drive/scripts/` is a module. Code outside it MUST import only its `index.ts`.

### 2. Pure files (📜 Rule: `pure-no-node-io`)

1. A `*.pure.ts` file MUST NOT import a Node builtin that does I/O or reads ambient state: `fs`, `child_process`, `net`, `http`, `https`, `http2`, `dns`, `dgram`, `tls`, `worker_threads`, `cluster`, `readline`, `process`, `os`, `perf_hooks` or `crypto`.
2. A process adapter MUST read the value and pass it in.

### 3. Verdicts (📜 Rule: `verdict-by-constructor`)

1. Only `evals/harness/graders/verdict.pure.ts` MAY assert `as Verdict`. A grader MUST return the result of `verdict()` or `notGraded()`.

### 4. Skills (📜 Rule: `no-cross-skill-scripts`)

1. A file under `skills/<skill>/scripts/`, tests included, MUST NOT import from another skill's `scripts/`.

## Do's and Don'ts

### Do's

1. **DO** export what another module needs from the folder's `index.ts`. (Decision 1, 📜 Rule: `module-through-index`)
2. **DO** pass file contents, clocks and process results into a pure file as arguments. (Decision 2, 📜 Rule: `pure-no-node-io`)
3. **DO** build a result with `verdict()` or `notGraded()`. (Decision 3, 📜 Rule: `verdict-by-constructor`)
4. **DO** move code two skills need out of `skills/`, or copy it into each. (Decision 4, 📜 Rule: `no-cross-skill-scripts`)

### Don'ts

1. **DON'T** import `../core/binding.pure.ts` from another drive module. (Decision 1)
2. **DON'T** import `node:fs` in a pure file, not even for a type. (Decision 2)
3. **DON'T** write `{ pass, score, reason } as Verdict` in a grader. (Decision 3)
4. **DON'T** import another skill's helper into a test: each skill installs alone. (Decision 4)

## Consequences

**Positive:**

1. **Modules can change inside:** a drive folder's internals have no outside caller.
2. **Pure tests need no fake:** the input is an argument.

**Negative:**

1. **One more export line:** a new shared function needs an entry in `index.ts`.

**Risks:**

1. **A computed import path is not seen.** **Mitigation:** the rules read import text; review rejects a path built at run time.

## Compliance and Enforcement

1. **Rule** `module-through-index` (archgate, error): imports in `skills/drive/scripts/`.
2. **Rule** `pure-no-node-io` (archgate, error): `*.pure.ts` files under `skills/*/scripts/`, `skills/*/evals/`, `tools/` and `evals/`.
3. **Rule** `verdict-by-constructor` (archgate, error): TypeScript files under `evals/`.
4. **Rule** `no-cross-skill-scripts` (archgate, error): TypeScript files under `skills/*/scripts/`.

**Exceptions:** raise a separate ADR; human approval required.

## References

- [HDEP-003 Dependency Graph Base](HDEP-003-dependency-graph-base.md): cycles, orphans and zones.
- [HTEST-001 Test Determinism](HTEST-001-test-determinism.md): why a pure file is easier to prove.
