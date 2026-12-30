# El-Ogra GDLC and Building Philosophy

## Product philosophy

El-Ogra is a systems-driven Egyptian microbus game. The comedy comes from recognizable Egyptian situations, while the gameplay is built on readable decisions, consequences, and replayable mastery.

The project follows five principles.

1. **Identity before decoration**. Egyptian language, social behavior, fares, seating, driver reactions, and passenger etiquette shape the mechanics themselves.
2. **Systems before content volume**. New passengers, obstacles, power-ups, routes, and chapters are data and effects consumed by reusable systems.
3. **Readable pressure**. Patience, goodwill, wallet state, and passenger state always communicate why the player is winning or losing.
4. **Safe iteration**. Every migration preserves the current gameplay through characterization and integration tests before old code is removed.
5. **Online-ready foundations**. Deterministic simulation, event logs, server-authoritative scores, and versioned content are planned before daily challenges and leaderboards.

## Architecture philosophy

The controller owns game truth. React renders controller state and translates presentation metadata into platform audio and visual output.

```text
Commands → GameController → GameState + Events
                         ├→ Transaction reducer
                         ├→ Gameplay effects
                         └→ Presentation adapter
```

Transactions, meters, lifecycle, and effect events are separated from UI components. This makes new content composable and keeps online adapters independent from React.

## GDLC phases

### Phase One — Core foundation

Completed on the current branch. It establishes `GameController`, transaction state, wallet and fare reducer, patience and goodwill ownership, gameplay effects, presentation events, tests, and browser smoke validation.

### Phase Two — Deterministic content systems

Seed `tripGenerator`, formalize route/chapter content schemas, move obstacles and power-ups into definitions, and add replay fixtures. Every content item gets balance fields, effects, presentation, cooldown, and test cases.

### Phase Three — Vertical slice and UX polish

Build one complete chapter with final interaction flow, onboarding, accessibility, mobile layout, art direction, sound language, and controlled difficulty progression.

### Phase Four — Meta-game and retention

Add progression, kiosk economy, unlocks, daily challenge generation, streaks, missions, and post-trip summaries without turning rewards into random inflation.

### Phase Five — Online services

Add authentication, server-authoritative daily challenge seeds, score validation, leaderboard versioning, anti-cheat checks, and privacy-safe telemetry.

### Phase Six — Mobile production

Package the web vertical slice for mobile, add offline-safe local state, platform audio/input handling, performance budgets, crash reporting, store compliance, and release automation.

## Definition of done for every phase

- A written design contract exists.
- State ownership is explicit.
- Commands and events are typed.
- Unit, integration, and regression tests cover changed behavior.
- The build and smoke checks pass.
- Content can be added without editing unrelated systems.
- Known limitations are recorded before approval.

## Current approval status

Phase One is accepted for architectural continuation. The remaining planned risks are deterministic trip generation, full browser click-driven E2E, and online services. They are Phase Two and later work, not hidden requirements of the current foundation.
