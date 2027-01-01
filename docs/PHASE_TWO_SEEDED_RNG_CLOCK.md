# El-Ogra — Phase 2.1 seeded randomness and engine clock

**Scope:** Phase 2.1 only. Base = reviewed Phase 2.0 head `972d0159b3e132545043186794d829f6d69773db`. Phase 2.0 draft PR #3 remains unmerged; this branch is stacked on that exact head for review, not a replacement or a mutation of `main`. The user reviewed the baseline and authorized continuing Phase 2.1; an explicit merge instruction is still required.

## 1. Implemented architecture

| Owner | Contract |
|---|---|
| `src/engine/rng/seededRng.ts` | Versioned Mulberry32 (32-bit arithmetic), FNV-1a namespace seed derivation over all digits of the safe-integer trip seed. Half-open output [0, 1), serializable `{algorithm,state,draws}`, validation, golden vector and restoration. Not cryptographic. |
| `src/core/state/gameState.ts` | Core-state version 3: `randomness` holds generation, encounter and dialogue snapshots; separate from the immutable `CoreTripState` object so each sample does not rearm trip timers. No PlayerProfile/save-format change. |
| `src/core/gameController.ts` | START_TRIP derives fresh cursors from seed; synchronous internal sampling commits changed cursors once, publishes state without inventing gameplay events/sequence increments, rejects stale trip, non-playing phase, nested/async samples and dispatch inside samples. Invalid seed rejected. Reset/routes clears cursors; pause/resume and handoff/handback retain them; replay starts fresh. A sample failure commits no cursor. |
| `src/engine/tripGenerator.ts` | Explicit structural source for partition/shuffle/bills/torn and explicit dialogue source for initial and extra rider quotes. No ambient RNG. |
| `src/data/quotes.ts` | Explicit source for choice; deterministic formatting and existing pools unchanged. New dialogue draws cannot alter seat structure, bills, obstacles or later encounter-roll stream. |
| `src/App.tsx` | Real start seeds from injected clock's existing millisecond timestamp. Controller-owned encounter source drives bump delay and peer success; dialogue drives toasts/quotes; generation and dialogue sampled together atomically for a batch. Scope is captured by immutable trip identity. Stable dependencies prevent RNG snapshot updates from restarting schedulers. No migration of obstacles/effects. |
| `src/components/DriverHandoff.tsx` | Torn rant uses a derived presentation-only seed from trip seed + torn count, so React render/remount cannot consume domain cursors. Copy timer uses same clock adapter. |
| `src/engine/clock/gameClock.ts` | One interface: `now()`, `after(ms,fn)`, `every(ms,fn)`; production adapter delegates at call time to existing Date.now and host timers. Returns cancellation functions; virtual clock supported. |
| `src/core/timing/timerScope.ts` | Clock dependency injectable, preserves existing cancellation/guard semantics; idempotent cancel and inert queued callbacks. Trip/Toast/Handoff scopes use injected clock. |
| Audio | Existing sound noise uses platform Math.random for waveform only. It cannot advance any seeded gameplay stream. Audio synthesis/playback and content unchanged. |

The plan sketched an unrestricted `fork()`/snapshot interface; Phase 2.1 uses a narrow `RandomSource.next()` port and declared, versioned controller-owned streams instead. Snapshot/restore lives in the seeded implementation and core state, not every consumer; avoids hidden forks and ensures draw state is inspectable. Commands still represent player intent and lifecycle; entropy is an internal synchronous service, not a fabricated player command or a meter/transaction mutation.

## 2. Gameplay compatibility

- All original route weights, partition boundaries, role selection, denomination candidates, torn thresholds, peer probability formula / inclusive boundary, delay expressions, patience, goodwill, payment, handoff, prices, tool ownership, pause/return/replay rules unchanged.
- All 57 Phase 2.0 snapshot entries are **byte-for-byte unchanged**. The characterization test no longer mocks ambient Math.random: it injects the same frozen tape into both structural and dialogue sources, preserving the old call ordering and read counts exactly. The browser characterization harness injects the same original fixed roll through normal composition, not a global override or direct state mutations.
- This is the intentional change: ordinary production play now samples seeded streams with independent namespaces; there is no promise that a timestamp from a historical unseeded release reproduces its old randomly generated bus. The underlying rules/distributions are unchanged. Initial and extra-rider dialogue draws do not influence structural or encounter roll state.
- The Playwright-only entry `e2e/fixture-entry.tsx` is reached only when Playwright intercepts the main module. Production `src/main.tsx` is untouched and has no fixture imports, URL/random overrides, storage overrides, or window hooks. New production browser cases use actual main and no injected random source.
- Existing time semantics are preserved: same wall-clock timestamps, delays, ticks, grace, cancellation and elapsed-time calculation. Pausing cancels scopes, then resume schedules the existing new deadlines rather than introducing a new catch-up policy. The clock port is not a complete simulation-tick system.
- No route flags/content, obstacle activation rules, effect values, transaction math, profile data, assets, dependencies, score balance or UI redesign was migrated.

## 3. Tests and evidence

| Evidence | Coverage |
|---|---|
| `src/engine/rng/seededRng.test.ts` | Known integer vector, exact JSON snapshot restoration, stream namespace/high timestamp distinction, no ambient RNG, range and invalid seed/snapshot tests. |
| `src/core/randomness.integration.test.ts` | Same seed layout/roles/bills/quotes, state notification/identity independent of domain events, all stream restoration, dialogue isolation (including before generation and extra seat), fresh restart, pause/handoff/handback, stale source even same trip ID, atomic rollback/reentrancy/invalid source, RNG draws do not reset deadlines. |
| `src/engine/clock/gameClock.test.ts` | Virtual host time and ordering/interval cancellation; injected adapter and already-queued callback protection. |
| `src/characterization/contentBaseline.test.ts` | Original tape outputs intact, original 160 varied fixture streams, 640 additional production seeded route generations (128 per route, each generated twice), structural invariants and exact restoration/repetition. |
| `e2e/characterization.spec.ts`, existing lifecycle/journey/touch | Same assertions as Phase 2.0; all 30 scenarios through actual UI and injected test-only fixed roll. |
| `e2e/seeded.spec.ts` | Actual production module: same timestamp seed reproduces visible group/role/quote; different seed differs; complete seeded Service journey through ordinary wallet controls to zero difference and replay. |

Final Node 22 validation and GitHub CI evidence recorded in the execution ledger / review PR. Do not regenerate the frozen snapshots to hide a difference.

## 4. What this does NOT implement

- Full deterministic replay across arbitrary wall-clock schedules/render cadence; the current React encounter runtime still controls when draws occur. Same seed + same sequence/stream of draws is deterministic; later phases must unify scheduled actions and tick ordering.
- Save/resume of an active trip across app restart, challenge manifests, content/version hashes, server-validated scores, authoritative multiplayer, cryptographic randomness, or anti-cheat. Core random snapshots are serializable/restorable, not persisted to the profile.
- A production daily challenge seed selector. Ordinary seed is still trip start timestamp. Future challenge adapters must supply a validated seed and gameplay input log.
- Fixes to P2-OBS-001 through 004 (invalid profile, cassette floor, copy mismatch, cash tally completion risk). No movement of conditions or new mechanics.

## 5. Acceptance gate

- Pass local typecheck, tests, build, browser smoke, all desktop/mobile E2E and repeated production seeded cases; preserve the 57 frozen snapshot entries.
- Check the runtime search: direct Date.now only in clock adapter; direct Math.random only in existing audio waveform generation. No direct calls in App/domain/generator/quotes.
- Phase 2.1 stacked PR CI must pass Ubuntu, Windows, Chromium; no merge of either PR and no start of Phase 2.2 without authorization/review.
- Before Phase 2.2, reconcile reviewed/merged PR base and preserve the complete test and content behavior contracts.
