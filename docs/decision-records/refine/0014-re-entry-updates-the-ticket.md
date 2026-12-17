---
type: decision-record
title: Re-entry updates the ticket
status: accepted
---

# Re-entry updates the ticket

The Refiner approved this on 2026-12-15, in the refine Session for epic #242. It amends `docs/decision-records/refine/0004-spec-picks-the-template-and-publishes-through-the-tracker-contract.md`, where Spec only creates a ticket. RIB's hands-on session showed most Sources are tickets that already exist, often in development, and refining one created a duplicate or lost agreed content. Terms: [Refine glossary](../../../skills/refine/GLOSSARY.md).

## Decisions

1. **Spec asks update or new.** When the Source is an existing ticket, Spec's first round asks whether to update it or create a new one.
2. **Each section is a choice.** On an update, every section of the current description is offered as keep, replace or move to Previous refinement; sections the change does not touch are recommended keep.
3. **Moved text stays verbatim.** It lands in a Previous refinement section at the end of the ticket. A project's Template may render it collapsed.
4. **Publish updates.** The preview shows before and after; "approved" publishes through the Tracker contract's Update an issue, and no new ticket is created.
5. **The Source is the ticket as it stands.** Comments are read with author and time; a comment that contradicts the description becomes a question with a recommendation. No keyword in a comment settles it.
6. **The Tracker contract names the means.** Refine reads Read an issue, Update an issue and an optional Linked branch by heading, and the path check names a missing one.

## Considered options

- **A new linked ticket per change.** Rejected: the ticket is the documentation, and links scatter it.
- **A comment only.** Rejected: the description, which developers read, would stay stale.
- **A keyword that lets a comment win.** Rejected: it works only when every commenter learns it, and a missed keyword silently loses.
- **Search branches by ticket key.** Rejected: the branch comes from the tracker's link or from the Refiner.

## Consequences

- Each project's Tracker contract gains an update entry; RIB adds its Jira calls.
- Spec's preview grows a before-and-after view.
- A Re-entry never loses text: what leaves the description is in Previous refinement.
