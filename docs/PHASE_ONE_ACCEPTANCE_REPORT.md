# El-Ogra Phase One Acceptance Report

## Scope

Phase One establishes the controller-owned gameplay core for lifecycle, transactions, meters, and presentation effects. React renders the state and performs platform-specific audio playback through the presentation adapter.

## Acceptance criteria

| Criterion | Result | Evidence |
|---|---|---|
| Controller owns groups, wallet, staged change, and transaction counters | Pass | `transactionAdapter.integration.test.ts` |
| Controller owns patience and goodwill | Pass | `gameController.test.ts` |
| Fare calculations are reducer-based | Pass | `transactionReducer.test.ts` |
| Obstacle and reward effects are typed and evented | Pass | `gameplayEffects.integration.test.ts` |
| Handoff lifecycle is evented | Pass | lifecycle tests and gameplay effects integration |
| Legacy wallet feedback is routed through effects | Pass | wallet control effects and integration matrix |
| Handoff, scheduler, and kiosk feedback is routed through effects | Pass | generic presentation effects and integration matrix |
| Typecheck succeeds | Pass | `npm run typecheck` |
| Unit and integration suites succeed | Pass | `npm test`, 25 tests |
| Production build succeeds | Pass | `npm run build` |
| Browser-compatible shell smoke succeeds | Pass | `npm run test:browser-smoke` |

## Final review findings

### Resolved before this report

- Direct handoff outcome sounds were routed through presentation effects.
- Scheduler passenger-arrival sound was routed through presentation effects.
- Kiosk purchase success and failure feedback were routed through presentation effects.
- Direct passenger selection and cassette informational feedback were routed through effects.
- Wallet denomination and bill-breaking feedback were routed through effects.

### Remaining issues

1. The browser smoke is an HTTP fallback. It verifies Vite startup, the Arabic RTL shell, title, and JavaScript module delivery. Full click-driven browser E2E remains unavailable because the environment Chromium wrapper cannot launch its underlying binary.
2. `tripGenerator.ts` still uses `Math.random()`. Seeded replay and deterministic daily challenges belong to the next phase.
3. Online leaderboard, accounts, anti-cheat, and multiplayer are outside Phase One.
4. A few low-level sound calls remain inside non-gameplay platform controls such as mute/cassette stop and the effect adapter itself. They do not bypass gameplay state or toast decisions.

## Commands used for approval

```bash
npm run typecheck
npm test
npm run build
npm run test:browser-smoke
```

## Decision

Phase One is accepted for architectural continuation. The remaining items are documented scope or environment limitations. Seeded simulation and full browser E2E are required before a production gameplay release.

## Follow-up

This report records the original Phase One baseline. See
[SPRINT_1_5_ACCEPTANCE.md](SPRINT_1_5_ACCEPTANCE.md) for the subsequent reducer,
browser and lifecycle verification. The former transaction adapter suite is now
`transactionCommands.integration.test.ts`.
