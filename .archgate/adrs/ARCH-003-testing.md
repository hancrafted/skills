---
type: adr
id: ARCH-003
title: 'Browser and Disk-Bound Tests'
domain: architecture
rules: false
files: ['{skills/*/scripts,tools,evals,tests}/**/*.test.ts', 'vitest.slow.config.ts']
paths: ['{skills/*/scripts,tools,evals,tests}/**/*.test.ts', 'vitest.slow.config.ts']
description: 'What the shipped HTEST ADRs leave to this repo: a browser test waits on the page and never sleeps, and a slow test names the files it reads from disk as rerun triggers.'
---

# Browser and Disk-Bound Tests

## Context

HTEST-001, HTEST-002 and HTEST-003 set how every test is written and which lane it runs in. This repo has two needs they do not cover. Its to-review skill is graded in a real browser, where a fixed sleep is either too short or wasted. Many of its slow tests read Markdown, fixtures and scripts from disk, which Vitest cannot see in the import graph, so a changed file would not rerun them at push.

## Decision

### 1. Browser tests wait on the page

1. A browser test MUST sit in the slow lane and use its long timeout, retrying assertions and observable page readiness.
2. A browser test MUST NOT sleep or assert a one-shot read: no `waitForTimeout`, `setTimeout` or `delay`.

### 2. Rerun triggers

1. A slow test that reads a file from disk or spawns a script MUST have that path in `TRIGGERS` in `vitest.slow.config.ts`.

## Do's and Don'ts

### Do's

1. **DO** wait for a page condition with a retrying assertion. (Decision 1)
2. **DO** add a trigger in the change that adds the disk read. (Decision 2)

### Don'ts

1. **DON'T** assert `expect(await el.isVisible())`. (Decision 1)
2. **DON'T** rely on the nightly run to catch a missing trigger. (Decision 2)

## Consequences

**Positive:**

1. **Browser tests run as fast as the page:** no sleep pads a run, and a timeout names the element that never arrived.
2. **A changed fixture reruns its tests at push.**

**Negative:**

1. **A trigger reruns the whole slow lane**, not only the test that reads the file.

**Risks:**

1. **A sleep hides behind a helper.** **Mitigation:** review reads browser helpers and checks each wait against a page condition.

## Compliance and Enforcement

1. **Nightly CI** runs the whole slow lane, so a missing trigger is found the next night.
2. **Review:** waits in browser tests (§1) and a trigger for each new disk read (§2).

**Exceptions:** raise a separate ADR; human approval required.

## References

- [HTEST-003 Test Lanes](HTEST-003-test-lanes.md): the lanes and their budget.
- [Playwright: auto-waiting](https://playwright.dev/docs/actionability) and [web-first assertions](https://playwright.dev/docs/test-assertions): the waits §1 asks for.
