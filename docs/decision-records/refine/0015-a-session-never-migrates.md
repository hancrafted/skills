---
type: decision-record
title: A Session never migrates
status: accepted
---

# A Session never migrates

The Refiner approved this on 2026-12-15, in the refine Session for epic #242. It amends the Home migration trigger in `docs/decision-records/refine/0003-state-lives-in-three-homes.md`. In RIB's hands-on session a Refiner on a newer refine got the migrate prompt, which rewrites committed files: individuals would create uncommitted changes the Maintainer owns. Terms: [Refine glossary](../../../skills/refine/GLOSSARY.md).

## Decisions

1. **Migration has its own entry.** Home migration runs only as `/refine migrate`, by the Maintainer.
2. **A Session runs on the home as it is.** When the home's version differs and the path check passes, the Session continues and prints one line naming `/refine migrate`.
3. **An unusable home stops the Session.** When the path check fails, the Session stops with the same line and writes nothing.
4. **A Refiner writes only gitignored paths.** `local/`, `.scratch/` and `.worktrees/`; committed home files change only through Project setup or `/refine migrate`.
5. **The saved profile follows refine.** `local/calibration.md` records the refine version and a hash per Calibration question; a new or changed question is asked like a missing one, and the Calibration close offers to save.

## Considered options

- **Gate migration on the Maintainer's git email.** Rejected: people use several emails, and CI runs as a bot.
- **Keep migrating from a Session after a yes.** Rejected: the Refiner is not the one who may say yes.

## Consequences

- An outdated home keeps working until the Maintainer migrates it.
- `scripts/home.sh` no longer sends a Session into migration.
- A profile without a version is read with every question treated as changed.
