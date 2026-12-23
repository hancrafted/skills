/// <reference path="../rules.d.ts" />

// decision: ARCH-004 §1
const DRIVE_SCRIPTS = 'skills/drive/scripts/';
const DRIVE_GLOB = `${DRIVE_SCRIPTS}**/*.ts`;
const PURE_GLOBS = [
  'skills/*/scripts/**/*.pure.ts',
  'skills/*/evals/**/*.pure.ts',
  'tools/**/*.pure.ts',
  'evals/**/*.pure.ts',
];
const SKILL_SCRIPT_GLOB = 'skills/*/scripts/**/*.ts';
const EVAL_GLOB = 'evals/**/*.ts';
const VERDICT_FILE = 'evals/harness/graders/verdict.pure.ts';

const RELATIVE_IMPORT_RE = /(?:\bfrom|\bimport)\s*\(?\s*['"](\.[^'"]+)['"]/;
const NODE_IO_RE =
  /(?:\bfrom|\bimport|\brequire)\s*\(?\s*['"](?:node:)?(?:fs|child_process|net|http|https|http2|dns|dgram|tls|worker_threads|cluster|readline|process|os|perf_hooks|crypto)(?:\/[^'"]*)?['"]/;
const VERDICT_ASSERTION_RE = /\bas\s+Verdict\b/;

function resolveFrom(file: string, specifier: string): string {
  const folder = file.split('/').slice(0, -1);
  const steps = specifier.split('/').filter((step) => step !== '.');
  const up = steps.filter((step) => step === '..').length;
  return [...folder.slice(0, folder.length - up), ...steps.slice(up)].join('/');
}

const skillOf = (file: string): string | undefined => /^skills\/([^/]+)\/scripts\//.exec(file)?.[1];

function moduleOf(file: string): string | undefined {
  if (!file.startsWith(DRIVE_SCRIPTS)) return undefined;
  const parts = file.slice(DRIVE_SCRIPTS.length).split('/');
  return parts.length > 1 ? parts[0] : undefined;
}

function reachesInside(file: string, target: string): boolean {
  const owner = moduleOf(target);
  if (owner === undefined || owner === moduleOf(file)) return false;
  return target !== `${DRIVE_SCRIPTS}${owner}/index.ts`;
}

export default {
  rules: {
    'module-through-index': {
      description: 'Code outside a drive module folder imports only the index.ts of that folder.',
      severity: 'error',
      async check(ctx) {
        for (const { file, line, content } of await ctx.grepFiles(RELATIVE_IMPORT_RE, DRIVE_GLOB)) {
          const target = resolveFrom(file, RELATIVE_IMPORT_RE.exec(content)?.[1] ?? '');
          if (!reachesInside(file, target)) continue;
          ctx.report.violation({
            message: `Import of ${target} reaches past the module's index.ts: export the name there (ARCH-004 [module-through-index]).`,
            file,
            line,
          });
        }
      },
    },
    'no-cross-skill-scripts': {
      description: "A skill's scripts, tests included, import nothing from another skill's scripts.",
      severity: 'error',
      async check(ctx) {
        for (const { file, line, content } of await ctx.grepFiles(RELATIVE_IMPORT_RE, SKILL_SCRIPT_GLOB)) {
          const target = resolveFrom(file, RELATIVE_IMPORT_RE.exec(content)?.[1] ?? '');
          if ((skillOf(target) ?? skillOf(file)) === skillOf(file)) continue;
          ctx.report.violation({
            message: `Import of ${target}: each skill installs alone, so its scripts import no other skill (ARCH-004 [no-cross-skill-scripts]).`,
            file,
            line,
          });
        }
      },
    },
    'pure-no-node-io': {
      description: 'A .pure.ts file imports no Node builtin that does I/O or reads ambient state.',
      severity: 'error',
      async check(ctx) {
        const hits = await Promise.all(PURE_GLOBS.map((glob) => ctx.grepFiles(NODE_IO_RE, glob)));
        for (const { file, line } of hits.flat()) {
          ctx.report.violation({
            message: `A pure file does no Node I/O: read the value in a process adapter and pass it in (ARCH-004 [pure-no-node-io]).`,
            file,
            line,
          });
        }
      },
    },
    'verdict-by-constructor': {
      description: 'Only verdict.pure.ts asserts a Verdict; graders call verdict() or notGraded().',
      severity: 'error',
      async check(ctx) {
        for (const { file, line } of await ctx.grepFiles(VERDICT_ASSERTION_RE, EVAL_GLOB)) {
          if (file === VERDICT_FILE) continue;
          ctx.report.violation({
            message: `Build a Verdict with verdict() or notGraded(), never by assertion (ARCH-004 [verdict-by-constructor]).`,
            file,
            line,
          });
        }
      },
    },
  },
} satisfies RuleSet;
