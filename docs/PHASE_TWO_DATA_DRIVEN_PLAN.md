# El-Ogra Phase Two — Data-Driven Content Systems Plan

**Architecture plan and phased execution baseline**

- Baseline branch: `main`
- Baseline merge commit: `99392440add57e5481369ef269639640375725b8`
- Sprint One and Sprint 1.5 are merged and their CI checks passed on Ubuntu, Windows, and Chromium.
- This document is a design and execution contract. Track implementation and review in [PHASE_TWO_STATUS.md](PHASE_TWO_STATUS.md); Phase 2.0 freezes behavior with tests/docs only.
- The current gameplay behavior, route pacing, fare math, reward formula, and Egyptian dialogue are protected by characterization tests before each migration.

## Current status

| Slice | Status | Evidence |
|---|---|---|
| Phase Two analysis and architecture | Complete | Repository reviewed at the merged Phase One baseline |
| Phase 2.0 contract freeze | Implemented, verified, reviewed; merge pending | [Contract freeze](PHASE_TWO_CONTRACT_FREEZE.md), [execution ledger](PHASE_TWO_STATUS.md) |
| Phase 2.1 seeded randomness and clock | Implemented; local and remote CI gates passed, review pending | [Seeded RNG and clock contract](PHASE_TWO_SEEDED_RNG_CLOCK.md) |
| Phase 2.2 content registry and validation | Not started | Not authorized or implemented in Phase 2.0 |
| Phase 2.3 typed effect bundles | Not started | Not authorized or implemented in Phase 2.0 |
| Phase 2.4 encounter runtime | Not started | Not authorized or implemented in Phase 2.0 |
| Phase 2.5 power-up system | Not started | Not authorized or implemented in Phase 2.0 |
| Phase 2.6 chapter content pack | Not started | Not authorized or implemented in Phase 2.0 |
| Phase 2.7 selectors and cleanup | Not started | Not authorized or implemented in Phase 2.0 |

## 1. Phase Two objective

Phase Two will turn obstacles, power-ups, effects, encounters, and chapter content into reusable data-driven systems. Adding a new Egyptian microbus situation should become a content operation supported by a stable runtime system. It should not require a new branch of conditionals in `App.tsx`, a new timer family, or a new custom UI path unless the situation introduces a genuinely new interaction type.

The target is a modular content runtime with these boundaries.

| Layer | Responsibility | Must not do |
|---|---|---|
| Content definitions | Describe routes, obstacles, power-ups, dialogue, triggers, tags, costs, and effects | Mutate state or call React/audio APIs |
| Domain systems | Evaluate triggers, resolve player actions, apply rules, manage cooldowns and statuses | Read the DOM or localStorage |
| GameController | Own authoritative runtime state and command/event transitions | Contain one-off content-specific branches |
| Presentation adapters | Render state and consume presentation effects | Calculate fare, decide outcomes, or own gameplay timers |
| Infrastructure | Provide clock, seeded randomness, storage, audio, and future network adapters | Define gameplay rules |

## 2. Current repository map and exact migration seams

### Existing authoritative pieces

- `src/core/gameController.ts` owns lifecycle, transaction reduction, meters, domain events, and state subscriptions.
- `src/core/state/gameState.ts` owns the current core snapshot, trip identity, transaction state, meters, and event log.
- `src/core/commands/gameCommands.ts` contains lifecycle and transaction intents. `PATCH_TRANSACTION` is still an intentional transitional adapter for passenger and obstacle updates.
- `src/core/events/gameEvents.ts` contains lifecycle, transaction, meter, and presentation events.
- `src/core/transactions/transactionReducer.ts` is the source of truth for money operations.
- `src/core/effects/gameplayEffects.ts` currently combines meter changes with optional toast and sound presentation.
- `src/core/effects/meterEffects.ts` applies patience and goodwill changes.
- `src/core/timing/` owns cancellable timer lifetimes.
- `src/engine/tripGenerator.ts` creates seat groups and assigns sleepers, elderly passengers, torn bills, disputes, food gags, and the extra passenger.
- `src/data/routes.ts` contains route configuration and feature flags.
- `src/data/quotes.ts` contains dialogue and random quote selection.
- `src/data/upgrades.ts` contains kiosk tools.
- `src/engine/money.ts` contains denomination, subset-sum, break-bill, and handoff accounting rules.
- `src/engine/storage.ts` persists the player profile.
- `src/App.tsx` still contains the obstacle scheduler, local obstacle flags, interaction handlers, toast adapter, sound dispatch, reward handoff, and profile side effects.

### Current local state that must be classified before migration

| Current value | Classification in Phase Two | Planned owner |
|---|---|---|
| `speedBumpActive` | presentation/runtime status | encounter runtime state plus selector |
| `speedBumpsTriggered` | encounter progress | encounter runtime state |
| `droppedCash` | obstacle instance state | encounter runtime state and effect result |
| `cassetteBlasting` | presentation status derived from cassette encounter | encounter status plus presentation selector |
| `cassetteBlastDone` | one-shot encounter progress | encounter runtime state |
| `extraSeatAdded` | one-shot encounter progress | encounter runtime state |
| `peerCallCooldownSec` | ability cooldown | power-up/ability runtime state |
| `readingGraceMsRef` | simulation status | engine-owned simulation state |
| `lastEventAtMsRef` | scheduler history | encounter scheduler state |
| `toasts`, `toastRemainingRef` | UI-only presentation | presentation adapter, with lifecycle scope |
| `jokeHistory` | UI history | presentation adapter until a meta-progression use exists |
| `startingWalletTotalHalves` | trip accounting snapshot | trip state |
| `rewardClaimedThisTrip` | trip reward claim guard | trip progression state |
| `shiftMode`, `shiftIndex` | chapter/route progression | chapter session state |

No migration should move a value without first deciding whether it is authoritative gameplay state, derived state, or UI-only state.

## 3. Target domain model

The implementation will use plain TypeScript definitions first. Runtime validation and content linting will be added before content is loaded from external JSON. A schema library is not required for the first migration and should not be introduced until a real external content workflow justifies it.

### 3.1 Content identity

Every definition gets a stable ID and versionable metadata.

```ts
export type ContentId = string;
export type ChapterId = string;
export type Tag = string;

export interface ContentMeta {
  id: ContentId;
  version: 1;
  chapterId: ChapterId;
  tags: Tag[];
  enabled: boolean;
}
```

IDs are stable across code changes. Display text, balancing values, and art/audio references can change through a content version. Runtime state stores IDs and resolved snapshots where replay or daily challenge integrity requires them.

### 3.2 Effect model

The current `GameplayEffect` is useful for Phase One but combines domain effects and presentation. Phase Two will preserve it as a compatibility type and introduce a typed effect bundle.

```ts
export type GameplayOperation =
  | { type: 'METER_DELTA'; patience?: number; goodwill?: number; floor?: number }
  | { type: 'WALLET_ADD'; denoms: DenomHalves[]; source: string }
  | { type: 'WALLET_REMOVE'; denoms: DenomHalves[]; source: string }
  | { type: 'WALLET_BREAK'; denom?: DenomHalves; includeHalfCoins: boolean }
  | { type: 'SET_STAGED_CHANGE'; denoms: DenomHalves[] }
  | { type: 'PASSENGER_PATCH'; groupId: string; patch: PassengerRuntimePatch }
  | { type: 'ADD_PASSENGER_GROUP'; group: SeatGroup }
  | { type: 'REMOVE_PASSENGER_GROUP'; groupId: string }
  | { type: 'ADD_STATUS'; status: StatusInstance }
  | { type: 'REMOVE_STATUS'; statusId: string }
  | { type: 'COOLDOWN_SET'; key: string; durationMs: number }
  | { type: 'SCORE_DELTA'; amount: number; reason: string };

export interface EffectBundle {
  id: string;
  operations: GameplayOperation[];
  presentation?: PresentationEffect;
  tags?: Tag[];
}
```

Rules for effect bundles are strict.

- Domain operations are validated and applied atomically.
- Presentation is emitted after the accepted domain transition.
- A failed operation does not partially mutate the wallet, transaction, or meters.
- Effects carry a source ID and reason for debugging and future telemetry.
- Effects never call `setState`, `soundEngine`, `localStorage`, or browser APIs.

### 3.3 Obstacle definition

An obstacle is a reusable content definition. Its trigger, eligibility, resolution options, effects, cooldown, and presentation are data.

```ts
export interface ObstacleDefinition {
  meta: ContentMeta;
  kind: 'passenger' | 'road' | 'fare' | 'social' | 'audio' | 'vehicle';
  trigger: TriggerDefinition;
  eligibility?: ConditionDefinition[];
  durationMs?: number;
  cooldownMs?: number;
  maxActivationsPerTrip?: number;
  options: ObstacleOption[];
  tags: Tag[];
  weight?: number;
}

export interface ObstacleOption {
  id: string;
  labelKey: string;
  requirements?: ConditionDefinition[];
  effects: EffectBundle[];
  nextState?: string;
  dialogueKey?: string;
  presentation?: PresentationEffect;
}
```

Examples in the first content pack will include the current situations.

- `road.speed_bump_cash_drop`
- `audio.cassette_mahraganat`
- `passenger.extra_seat_15`
- `passenger.sleeping_rider`
- `fare.torn_bill`
- `fare.dispute_114`
- `social.peer_change_request`
- `passenger.food_or_fare`
- `passenger.elderly_free_ride`

Each ID must reproduce the current behavior before any new balance is introduced.

### 3.4 Power-up definition

Power-ups are diegetic tools and temporary abilities. Existing kiosk tools become the first implementation of the definition system.

```ts
export type PowerUpMode = 'owned' | 'consumable' | 'charged' | 'cooldown';

export interface PowerUpDefinition {
  meta: ContentMeta;
  nameKey: string;
  descriptionKey: string;
  icon: string;
  mode: PowerUpMode;
  priceEgp?: number;
  maxCharges?: number;
  cooldownMs?: number;
  requirements?: ConditionDefinition[];
  activation: ActivationDefinition;
  effects: EffectBundle[];
  tags: Tag[];
}
```

The first power-ups will be represented without changing player behavior.

- `tool.casio_calculator` reveals the exact expected change.
- `tool.conductor_notebook` suggests an available subset and warns about Sami's seat.
- `tool.money_pouch` prevents the current speed-bump cash drop.
- `powerup.change_pack` grants the existing one-trip denomination pack.
- A later content slice can add coffee as a timed focus status, group-fare collection as a transaction action, and peer change as a probabilistic social action.

Coffee and any new ability must not be added until the generic activation, cooldown, cost, and effect contracts are tested.

### 3.5 Encounter runtime state

```ts
export interface EncounterInstance {
  instanceId: string;
  definitionId: ContentId;
  status: 'scheduled' | 'active' | 'resolved' | 'expired' | 'cancelled';
  startedAtMs?: number;
  expiresAtMs?: number;
  activationCount: number;
  selectedOptionId?: string;
  localState: Record<string, unknown>;
}

export interface EncounterRuntimeState {
  active: EncounterInstance[];
  history: EncounterInstance[];
  cooldowns: Record<string, number>;
  activationsByDefinition: Record<string, number>;
  schedulerCursor: number;
}
```

The state stores encounter identity and progress. Visual details such as a CSS shake class remain derived from the active encounter and are not saved as independent gameplay truth.

### 3.6 Simulation, randomness, and chapter state

Phase Two introduces a seed service and an engine clock interface.

```ts
export interface RandomSource {
  next(): number;
}

export interface GameClock {
  now(): number;
  after(delayMs: number, callback: () => void): () => void;
  every(intervalMs: number, callback: () => void): () => void;
}
```

`generateTrip`, quote selection, event selection, and probability checks receive a `RandomSource`. `Math.random()` remains only in existing audio waveform generation and never feeds domain randomness. Phase 2.1 uses declared versioned generation/encounter/dialogue streams derived from `CoreTripState.seed`, controller-owned serializable cursors, and a narrow `RandomSource.next()` consumer port. See [implementation contract](PHASE_TWO_SEEDED_RNG_CLOCK.md).

## 4. Content registry and chapter model

### 4.1 Registry

Add a registry that resolves definitions by ID and validates duplicates at startup and in tests.

```text
src/content/
├── types/
│   ├── content.ts
│   ├── obstacles.ts
│   ├── powerUps.ts
│   ├── effects.ts
│   └── chapters.ts
├── registry/
│   ├── contentRegistry.ts
│   └── contentRegistry.test.ts
├── validation/
│   ├── validateContent.ts
│   └── validateContent.test.ts
└── chapters/
    └── chapter-01-exam-week/
        ├── manifest.ts
        ├── obstacles.ts
        ├── powerUps.ts
        ├── routes.ts
        ├── dialogue.ts
        └── theme.ts
```

The existing `src/data/routes.ts`, `src/data/quotes.ts`, and `src/data/upgrades.ts` remain readable during the migration. Registry adapters can import them first, then content moves into chapter files one family at a time.

### 4.2 Route migration

`RouteConfig` currently uses feature flags such as `cassetteComboEnabled` and `extraPassengerEnabled`. These flags remain supported during the first compatibility stage. The target route definition references content IDs and policy values.

```ts
interface RouteContentPolicy {
  obstaclePools: string[];
  powerUpPool: string[];
  maxConcurrentEncounters: number;
  pacingProfile: string;
}
```

The adapter maps old flags to the first obstacle pool. No route should be silently changed during this mapping. A route snapshot test will compare the active obstacle set, counts, fare, timing, and reward before and after migration.

## 5. Runtime systems and responsibilities

### 5.1 Encounter system

The encounter system owns eligibility, scheduling, activation, resolution, cooldowns, one-shot limits, and cancellation. It receives a route policy, trip state, current transaction selectors, and seeded randomness. It emits commands or effect bundles. It does not render or play audio.

Planned files include:

```text
src/core/encounters/
├── encounterTypes.ts
├── encounterSystem.ts
├── encounterScheduler.ts
├── encounterReducer.ts
├── encounterSelectors.ts
├── encounterAdapter.ts
└── *.test.ts
```

The first adapter wraps the current speed-bump, cassette, and extra-seat code. After each family is covered by integration tests, its `useEffect` block is removed from `App.tsx`.

### 5.2 Power-up system

The power-up system owns availability, purchase, activation, charges, cooldowns, requirements, and effect application. Kiosk UI asks selectors for availability and dispatches `BUY_POWER_UP` or `USE_POWER_UP`. It does not mutate `PlayerProfile` directly.

```text
src/core/powerups/
├── powerUpTypes.ts
├── powerUpSystem.ts
├── powerUpReducer.ts
├── powerUpSelectors.ts
└── *.test.ts
```

`PlayerProfile` will eventually contain a versioned inventory and unlock state. Existing fields such as `ownedTools` and `hasNextRideChangePack` are migrated through a profile adapter first. The old fields remain readable until the migration is complete.

### 5.3 Effect system

The effect system validates an `EffectBundle`, applies operations through domain reducers, emits domain events, and sends presentation effects to the UI adapter. It replaces direct calls to `dispatchGameplayEffect` for migrated encounters.

```text
src/core/effects/
├── effectTypes.ts
├── effectReducer.ts
├── effectValidator.ts
├── effectQueue.ts
└── *.test.ts
```

The existing `GameplayEffect` is retained as `legacyMeterPresentationEffect` during the transition. New content must use typed operations. A compatibility converter can translate a legacy meter plus presentation object into an `EffectBundle` with a single meter operation.

### 5.4 Presentation effect adapter

The UI adapter remains responsible for toasts, sounds, CSS status, and animation. It subscribes to presentation events. It should not receive a domain effect and decide whether the effect is valid. Domain validation happens first.

Later, `ToastMessage`, `cassettePlaying`, and animation flags can be selected from events and encounter state. No UI migration occurs until the corresponding domain state has an integration test.

## 6. Command and event contract additions

Additive command names will be introduced before removing old paths.

```text
START_ENCOUNTER
RESOLVE_ENCOUNTER
CANCEL_ENCOUNTER
USE_POWER_UP
BUY_POWER_UP
APPLY_EFFECT_BUNDLE
ADVANCE_SIMULATION
SET_ENCOUNTER_COOLDOWN
```

Additive events will include:

```text
ENCOUNTER_SCHEDULED
ENCOUNTER_STARTED
ENCOUNTER_OPTION_SELECTED
ENCOUNTER_RESOLVED
ENCOUNTER_EXPIRED
ENCOUNTER_CANCELLED
POWER_UP_BOUGHT
POWER_UP_USED
EFFECT_BUNDLE_APPLIED
EFFECT_BUNDLE_REJECTED
STATUS_ADDED
STATUS_EXPIRED
```

Event payloads must include stable IDs, trip ID, sequence, timestamp, source definition ID, and the resulting state-relevant values. Presentation-only details belong in a presentation event or an effect payload and are not used to reconstruct money or meters.

## 7. Incremental execution sequence

### Phase 2.0 — Contract freeze and characterization

Deliverables

- Freeze the merged baseline at `9939244`.
- Add a route behavior matrix for all five routes.
- Record current outcomes for every existing obstacle and power-up.
- Add tests for the current `Math.random()` call sites and quote branches.
- Add a content ID naming policy and effect source policy.
- Add a `PHASE_TWO_STATUS.md` ledger with one checkbox per slice.

Exit criteria

- Current local and GitHub CI stay green.
- No runtime behavior changes.
- Every current obstacle has a named characterization scenario.

### Phase 2.1 — Seeded randomness and engine clock

Files

- `src/engine/rng/seededRng.ts`
- `src/engine/rng/seededRng.test.ts`
- `src/engine/clock/gameClock.ts`
- `src/engine/tripGenerator.ts`
- `src/data/quotes.ts`
- `src/core/state/gameState.ts`

Work

- Implement a deterministic, serializable RNG.
- Pass RNG into trip generation and quote selection.
- Replace `Math.random()` in the migrated paths.
- Introduce a clock interface while preserving the current `Date.now()` adapter.
- Store RNG snapshot or deterministic cursor in trip runtime state when required by replay.

Exit criteria

- Same seed produces the same route groups, bills, roles, and selected quotes.
- Different seeds produce valid trips.
- Existing route behavior remains within the characterization contract.
- No new domain code calls `Math.random()` or `Date.now()` directly.

### Phase 2.2 — Content types, registry, and validation

Files

- `src/content/types/*`
- `src/content/registry/*`
- `src/content/validation/*`
- `src/content/chapters/chapter-01-exam-week/*`

Work

- Define obstacle, power-up, effect, trigger, condition, dialogue, and chapter contracts.
- Register the current route content through adapters.
- Validate duplicate IDs, missing references, unsupported effect operations, invalid duration or cooldown values, and impossible power-up costs.
- Add content tests that fail before the registry is usable.

Exit criteria

- All current content resolves through the registry.
- A content definition can be added without editing `App.tsx`.
- Invalid content fails at test time with a useful source ID and field path.

### Phase 2.3 — Typed effect bundles

Files

- `src/core/effects/effectTypes.ts`
- `src/core/effects/effectReducer.ts`
- `src/core/effects/effectValidator.ts`
- `src/core/effects/effectQueue.ts`
- `src/core/commands/gameCommands.ts`
- `src/core/events/gameEvents.ts`

Work

- Add atomic effect operations for meters, wallet changes, passenger patches, statuses, cooldowns, and score deltas.
- Add `APPLY_EFFECT_BUNDLE` with validation and rejection events.
- Keep transaction money operations in `transactionReducer`. The effect system calls that reducer through a domain command instead of duplicating money math.
- Convert the current meter-plus-presentation effects to compatibility bundles.

Exit criteria

- Effects are atomic.
- Rejected effects do not partially modify state.
- Effects are traceable by source ID and reason.
- Existing fare and reward tests remain unchanged and green.

### Phase 2.4 — Encounter runtime and scheduler

Files

- `src/core/encounters/*`
- `src/core/state/gameState.ts`
- `src/core/timing/*`
- `src/App.tsx`

Migration order

1. Speed bump and dropped cash
2. Cassette blast and nested deadline
3. Extra passenger #15
4. Waiting-change timeout and shout
5. Passenger-specific interactions
6. Dispute and food gag resolution

For each family, follow the same sequence.

1. Define its content ID and options.
2. Build an adapter that reproduces the current behavior.
3. Add reducer and controller integration tests.
4. Add browser E2E for visible behavior and lifecycle cancellation.
5. Route the existing UI action through the new command.
6. Remove only that family’s `App.tsx` scheduler and local flag.
7. Run the full suite and update the status ledger.

Exit criteria

- `App.tsx` no longer schedules migrated obstacle timers.
- Encounter cancellation works on pause, handoff, route exit, replay, and unmount.
- One-shot and cooldown rules are owned by encounter state.
- Existing obstacle outcomes, quotes, meter changes, sounds, and pacing remain unchanged.

### Phase 2.5 — Power-up and kiosk system

Migration order

1. Move `KIOSK_TOOLS` into registry definitions.
2. Add inventory selectors and purchase commands.
3. Migrate the change pack.
4. Migrate Casio calculator.
5. Migrate conductor notebook.
6. Migrate money pouch.
7. Add generic cooldown and charge handling.
8. Add the first new coffee power-up only after the generic path is stable.

Coffee design constraints

- It is a timed status with a clear duration and a visible remaining-time selector.
- It affects a named simulation rule such as reading grace or event pacing.
- It does not mutate browser timer speed directly.
- Pause behavior is specified and tested.
- Replay and handoff clear it correctly.
- The purchase price and route balance are content data.

Exit criteria

- Kiosk UI dispatches commands and reads selectors.
- No purchase mutates profile state from a component callback.
- Existing tool behavior is unchanged.
- Repeated activation, insufficient funds, duplicate ownership, cooldown, and route exit are tested.

### Phase 2.6 — Chapter and route content pack

Work

- Create `chapter-01-exam-week/manifest.ts`.
- Move route metadata, obstacle pools, power-up pools, dialogue keys, and pacing profiles into the chapter pack.
- Keep `ROUTES` as a compatibility export until all consumers use the registry.
- Add a chapter selector and route content resolver.
- Add chapter completion data without adding online services.

Exit criteria

- A second test chapter can be registered using content definitions and a manifest.
- Chapter-specific dialogue, audio, theme, and encounter pools do not require conditionals in core systems.
- The current five routes remain identical in the browser journey.

### Phase 2.7 — UI selectors, observability, and cleanup

Work

- Add selectors for active encounters, available options, power-up availability, cooldowns, statuses, and presentation state.
- Move derived values out of repeated `App.tsx` calculations.
- Add a debug-only event/effect trace that can be enabled in tests and development.
- Remove compatibility flags only after a repository-wide search and full test pass.
- Split `App.tsx` into `TripScreen` orchestration, command hooks, and presentation adapters only after domain migration is complete.

Exit criteria

- `App.tsx` contains route selection and composition rather than obstacle rules.
- No direct content-specific timer or random branch remains in React.
- No legacy state field is authoritative.
- All public exports have tests or are intentionally internal.

## 8. Testing strategy

### Unit tests

- Seeded RNG reproducibility and fork isolation.
- Content validation and registry lookup.
- Trigger and condition evaluation.
- Effect validation and atomic reduction.
- Power-up ownership, charges, cost, cooldown, and requirements.
- Encounter scheduler eligibility, one-shot limits, and cancellation.
- Status expiration and pause semantics.

### Integration tests

- Controller command to reducer to event sequence.
- Obstacle resolution with wallet and transaction state.
- Power-up activation affecting the expected rule.
- Encounter plus timer lifecycle across pause, handoff, replay, and route exit.
- Handoff reward using the latest authoritative snapshot.
- Profile migration from the current storage format.

### Content tests

- All referenced IDs exist.
- All routes have valid obstacle pools.
- Every obstacle option has at least one valid outcome.
- Every power-up has a valid cost or acquisition rule.
- No impossible change or impossible route is introduced.
- Dialogue keys resolve in the active chapter.

### Browser E2E

Keep the current full route and lifecycle tests as regression tests. Add browser cases for:

- Activating a power-up from the kiosk and using it in a trip.
- Cooldown visibility and reactivation.
- Obstacle option selection and visible result.
- Pause during an active encounter.
- Handoff during an active encounter.
- Replay with clean encounter and power-up state.
- Mobile touch interaction with an active obstacle overlay.

### CI gates

The existing Ubuntu, Windows, and Browser E2E checks remain required. Add content validation and deterministic scenario tests to the core job before calling Phase Two complete.

## 9. No-break protocol for every implementation slice

Before coding a slice

1. Read this plan and `docs/PHASE_TWO_STATUS.md`.
2. Inspect the current branch and confirm the previous slice is green.
3. Write a characterization test for the old behavior if coverage is missing.
4. Define the new contract and migration boundary.

During coding

1. Add the new path beside the old path.
2. Route one content family through an adapter.
3. Keep old fields readable until the adapter is proven.
4. Avoid changing balance, text, timing, or random selection in the same commit as a structural migration.
5. Keep domain code independent of React, Web Audio, and localStorage.

Before marking a slice complete

1. Run typecheck, unit/integration tests, build, browser smoke, and E2E.
2. Run content validation and deterministic seed tests.
3. Search for the old field or branch that was supposed to be removed.
4. Inspect the event sequence for accepted and rejected actions.
5. Verify the working tree and commit only the intended files.
6. Update the status ledger with the exact commit and test results.

## 10. Phase Two acceptance criteria

Phase Two is complete when all of the following are true.

- Obstacles are registry definitions with reusable triggers, options, effects, cooldowns, and lifecycle rules.
- Power-ups are registry definitions with acquisition, inventory, activation, requirements, charges, and cooldowns.
- Effects are typed, validated, atomic, traceable, and separated from presentation.
- The GameController remains the only authoritative runtime state owner.
- A chapter manifest can select routes, content pools, dialogue, theme, and audio without editing core systems.
- The current five-route gameplay remains behaviorally compatible unless a deliberate balance decision is documented separately.
- The current full browser journey and lifecycle suite remain green.
- Seeded runs can reproduce the same generated trip and encounter decisions.
- Save data has a version and migration path.
- `App.tsx` no longer contains content-specific obstacle scheduling or power-up business rules.
- CI validates application code, content definitions, deterministic scenarios, and browser behavior on the existing three environments.
- No online score, multiplayer service, or mobile packaging is required for this phase. Their interfaces may be reserved, but their implementation belongs to a later phase after the local simulation contract is stable.

## 11. Decisions intentionally deferred

- Backend leaderboard and account identity.
- Daily challenge service and server-authoritative seed distribution.
- Multiplayer synchronization.
- Cloud save.
- Native mobile packaging.
- Final art asset pipeline and chapter-specific visual renderer.
- External JSON authoring tools.
- Runtime mod support.

These are deferred because they depend on a stable deterministic content and simulation contract. Building them earlier would make the online layer depend on transitional obstacle and power-up state.

## 12. Session startup checklist

Every future Phase Two work session should begin by checking the following.

- Current branch and commit.
- `docs/PHASE_TWO_DATA_DRIVEN_PLAN.md`.
- `docs/PHASE_TWO_STATUS.md` (Phase 2.0 execution ledger; read on each session).
- Latest CI result on `main`.
- The first unchecked slice and its acceptance criteria.
- Existing tests that protect the affected behavior.

The session should end with one of three states.

- The slice is implemented, tested, documented, and committed.
- The slice is intentionally blocked with a reproducible technical reason and no partial migration left active.
- The analysis found a better boundary, and this document is updated before implementation begins.
