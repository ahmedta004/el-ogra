# El-Ogra — Phase 2.0 gameplay contract freeze

**Baseline:** `main` at `99392440add57e5481369ef269639640375725b8` (Sprint 1.5 merge).
**Purpose:** characterize the running game before changing its internal architecture. This is not a new game design or a claim that every historical behavior is desirable. The test code observes the current application; no production code, assets, rules, timing, or save format is changed by this slice.

## 1. Protected route/content matrix

All currency within a trip uses integer half-pounds (`halves`); the kiosk and pocket/rewards use EGP. Source: `src/data/routes.ts`, `src/engine/tripGenerator.ts`, `src/engine/money.ts`. Exact route copy, labels, flags, seats, bills, dialogues, and generator RNG read count are stored in `src/characterization/__snapshots__/contentBaseline.test.ts.snap`.

| Route ID | Fare (EGP / halves) | Half-pound route | Torn chance | Sleepers | Max bumps | Patience drain/sec | Big bill weight | Arrival config (ms) | Base reward (EGP) | Starting wallet (halves) |
|---|---:|:---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `service-7` | 7 / 14 | No | 0.06 | 1 | 1 | 0.16 | 0.18 | 3600 | 25 | 208 |
| `balad-12-5` | 12.5 / 25 | Yes | 0.15 | 1 | 2 | 0.24 | 0.34 | 3300 | 35 | 212 |
| `ramses-9` | 9 / 18 | No | 0.16 | 1 | 2 | 0.32 | 0.48 | 3000 | 45 | 208 |
| `aqaleem-15-5` | 15.5 / 31 | Yes | 0.19 | 2 | 3 | 0.42 | 0.58 | 2800 | 55 | 212 |
| `vip-22-5` | 22.5 / 45 | Yes | 0.22 | 2 | 3 | 0.55 | 0.72 | 2500 | 75 | 212 |

| Route | Elderly generosity | Fare dispute | Cassette blast | Cash drop | Extra seat | Food gag |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Service | — | — | — | — | — | — |
| Balad | ✓ | ✓ | ✓ | ✓ | — | — |
| Ramses | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Aqaleem | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| VIP | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

- Unknown route ID currently resolves to Balad. The starting layout is 14 seats: `[1,2]`, `[3,4,5,6]`, `[7,8,9,10]`, `[11,12,13,14]`. Sami is always single seat #3; groups cannot cross rows or merge with Sami. Maximum group size is 3 in first two routes, 4 in others. Extra passenger is not part of initial generation.
- Generation partitions seats, splits groups as needed to reserve enough eligible singles, shuffles non-player groups, assigns sleeper/elderly/food roles without overlap, selects a half-change target and guaranteed torn candidate on routes 2–5, chooses one dispute where enabled. First three eligible active candidates start passing; other ordinary passengers start idle. Torn probability applies to eligible single-bill groups, not every rider. The first route can still generate torn notes at 6%; its description is not a guarantee of clean paper.
- Starting wallet in denominations `[1,2,10,20,40,100,200,400]`: `[2 or 6,8,5,3,2,0,0,0]`; whole-fare routes still have two half-pound coins. A group pays at least its fare; expected change = bill total − group fare, except self (zero change). Exact denomination breakdowns and clean replacement rules are snapshotted. A replacement keeps the total if it is a valid single bill; otherwise chooses the smallest qualifying clean note (or fallback 400 halves).

## 2. Timers, meters and terminal lifecycle

Current source: `App.tsx` arrival scheduler, 250 ms simulation tick, bump/cassette/extra-seat schedulers and `src/core/timing/`. Times here are **current schedule parameters, not guarantees of absolute wall-clock deadlines**; effects may be cancelled/rearmed when dependencies change. `GameController` controls phase and authoritative transactions/meters, not all scheduler state yet.

| Contract | Relaxed (default) | Fast |
|---|---:|---:|
| Concurrent arrival cap (passing/elderly/food; not held waiters) | 3 groups | 6 groups |
| Arrival when fewer than two active arrivals | 2000 ms | 1200 ms |
| Arrival otherwise, below cap | round(route interval × 1.45) | route interval |
| Initial reading grace | 4000 ms | 4000 ms |
| Arrival grace if no prior selection | 2400 ms | 2400 ms |
| Selection/next reading grace | 2600 ms | 1000 ms |
| Meter simulation tick | 250 ms | 250 ms |
| Drain after grace, if passing/waiting exists | route drain × 0.55 × 0.25 per tick | route drain × 1 × 0.25 per tick |
| Initial hold for change | 55000 ms | 36000 ms |
| First waiting shout | at half of original hold; once | same |
| Timeout | −5 patience per expired group; reset 35000 ms | −8; reset 25000 ms |
| Bump schedule | 23000 + floor(roll × 8000) ms | 17000 + floor(roll × 8000) ms |
| Bump animation | 1250 ms | 1250 ms |
| Cassette initial schedule | 36000 ms | 24000 ms |
| Cassette spacing | at least 12000 ms after last event when outer timer runs | same |
| Extra seat eligibility/delay | ≥5 settled seats; 5000 ms later | same |
| Peer change cooldown | 18 s on success, 10 s on failure | same |

- The waiting timeout resets remaining time, keeps `shoutedWaiting=true`; simultaneous penalties add, presentation uses the last message. Waiting/cooldowns/drain stop during pause/handoff; resume reinstates appropriate trip timers per Sprint 1.5 lifecycle behavior. Do not convert the rearm behavior into wall-clock catch-up accidentally.
- Initial patience 100; goodwill from saved profile. Independent clamps `[0,100]`; fractional drain retained internally (HUD rounds). No stale trip command/callback/notification can alter the next trip. Zero patience opens a single forced handoff; handoff stops cassette; replay resets trip-local state. Toast pause/hover and copy feedback lifetimes are UI behavior, tested by existing lifecycle suite.
- The current rules do not require kiosk purchases; complete Service and Ramses journeys were exercised without purchases. Offline play remains the current design. No seeded RNG, server clock, multiplayer or replay protocol is introduced here.

## 3. Named encounters/actions and observed resolutions

Names in the first column are **proposed canonical IDs for migration**, not runtime IDs registered now. Existing strings and reason keys are frozen at baseline. In the table P = patience, G = goodwill; values are deltas before clamping. All wallet changes use halves. See existing `src/core/gameplayEffects.integration.test.ts`, transaction/controller tests, new `e2e/characterization.spec.ts`, and existing `e2e/lifecycle.spec.ts` / `journey.spec.ts`. The current actual handler owners are in `src/App.tsx` unless noted.

| Canonical ID | Current trigger and decisions | Observed outcome / lifecycle | Key source / named evidence |
|---|---|---|---|
| `passenger.sleeping_rider` | Generated sleeper; tap twice | First tap increments wake counter, toast, preserves stage. Second wakes to passing, selects, clears stage; no cash or meter effect. Then normal fare. | selection handler; E2E `sleeper needs two taps...` |
| `fare.torn_bill` | Eligible torn note; reject/replace or accept via direct settle/hold | Replace recomputes bill/change/quote, clears staged change, +6 P/+4 G, no collected cash; unresolved acceptance −6 P and counts once, no second penalty on later held settlement. | `handleRejectTornBill`, `handleHoldForChange`, `handleSettleTransaction`, transaction reducer; E2E `torn replacement...`, `holding a torn bill...`; core effects |
| `fare.dispute_114` | Active unresolved dispute; click official fare sticker | Resolves first eligible passing/waiting dispute, restores normal payment quote, selects group, clears staged, +8 P; no wallet or G change. No available dispute → informational fare/114 toast only. | `handleResolveDispute`; E2E `torn replacement and fare dispute...` |
| `passenger.food_or_fare` | Generated singleton arrives in food gag state; accept joke | Becomes passing, real quote preceded by food punchline; +5 P/+5 G; no cash until ordinary settlement. | `handleResolveFoodGag`; E2E `food gag and free elderly...` and full Ramses; core effects |
| `passenger.elderly_free_ride` | Generated singleton arrives in elderly state; return fare | Settled as a free ride; wallet stays unchanged, stage clears; +12 P/+15 G; deducted from billable seats in handoff, not a shortage. | `handleReturnElderlyMoney`, transaction/handoff reducers; E2E `food gag and free elderly...` and full Ramses |
| `road.speed_bump_cash_drop` | Route bump cap and random delay; dropped-cash route, no currently lost cash, one 5 EGP note available | Bump alone animates/toasts, no meter/wallet change. Drop removes 10 halves and clears stage; one outstanding item. Flashlight recovery during live trip returns 10 halves, +10 G, clears item. Unrecovered cash contributes to real tally shortage; do not subtract twice. Pouch overrides drop when eligible. Replay clears runtime; no stale events. | bump scheduler / `handleRecoverDroppedCash`; E2E `cash drop invalidates...`, `bump animation and cash recovery...`, kiosk |
| `audio.cassette_mahraganat` | Enabled route; spacing rule above; once/trip | Muffles display quote even muted; stop blast costs −4 P with current floor 5; manual non-blast toggle has no meter cost, can unmute profile; handoff stops sound. Cancel outer and nested timers on pause/handoff. | cassette scheduler / `handleToggleCassette`; E2E `cassette muffles...`, `cancels nested cassette deadline...` |
| `passenger.extra_seat_15` | ≥5 settled seats (including own/free ride), enabled route, once after delay | Adds `grp-extra-15`, seat #15 immediately passing, one ordinary clean passenger at normal fare, increases billable seats by 1; no direct meter/cash change; capped to one instance; fresh replay starts 14. | extra scheduler, `createExtraPassengerGroup`; E2E threshold/replay, full Ramses and generation snapshots |
| `social.peer_change_request` | Breakable bill available, live/nonpaused, cooldown zero | Chance = `goodwill >= 40 ? 1 : min(.95, .55 + goodwill*.01)`. Inclusive roll `<= chance`; success breaks largest eligible bill, clears staged change, 18 s cooldown; failure no change, 10 s. Neither changes P/G nor total cash. No breakable bill is informational. Repeated attempts do **not** improve chance independently. | `handlePeerChangeCall`; E2E four named boundary cases, lifecycle pause/cooldown |
| `social.driver_change_request` | Breakable bill; driver request | Break largest bill as current `getBreakdownForDenom`; clears staged change, value conserved; −8 P; invalid break informational only. | `handleDriverBreakBill`; E2E torn/dispute path and denomination unit tests |
| `fare.waiting_change` | Hold outstanding change, then revisit/pay; timer rules §2 | Collects bill once, no duplicate collection on settlement, keeps unpaid obligation until settled. Underchange rejects (−3 relaxed / −5 fast, increments mistakes); overchange settles with warning, short cash in tally, no meter change unless torn-priority branch applies; correct settle +2 P/+2 G unless unresolved-torn branch. | transaction reducer; lifecycle, fast mode E2E, controller/effects tests |
| `fare.self_payment` | Sami pays own fare | Adds group fare once and marks settled, clears stage, no meter delta; missing own seat creates unpaid fare and jump-back prompt. | `COLLECT_FARE`, self handler; all five route E2Es and complete journey |

## 4. Kiosk and profile — current power-up baseline

| Proposed content ID | Legacy persisted key | Price (EGP) | Ownership and activation | Current consequence |
|---|---|---:|---|---|
| `tool.casio_calculator` | `casio_calculator` | 30 | Owned, passive | Shows exact due change on applicable tray; not automatic payment. |
| `tool.conductor_notebook` | `conductor_notebook` | 25 | Owned, optional suggestion | Uses current wallet bounded subset; click stages exact suggested denominations (no cash transferred); map reminds about self after ≥3 other settled groups (not seat count). |
| `tool.money_pouch` | `money_pouch` | 35 | Owned, passive | Prevents eligible 5 EGP drop, no reward/cash transfer; bump presentation still occurs. |
| `powerup.change_pack` | `kiosk_change_pack` (purchase ID), `hasNextRideChangePack` (save flag) | 15 | Repeatable across trips, one pending pack at a time | Next trip gets +6 half-pound, +8 one-pound, +3 five-pound = 52 halves, added to starting wallet (not earned fare), consumed at start. |

`KIOSK_TOOLS`, `createStartingWallet`, `handlePurchaseTool`, notebook suggestion and map selectors are the baseline. Owned/pending and unaffordable purchases disable buttons; persistent tools survive reload and replay. Default saved profile: `pocketEgp=45`, `goodwill=25`, empty owned/completed arrays, no pack, sound unmuted, relaxed. Key `el_ogra_profile_v2_0`; partial/malformed loads fall back as currently implemented. New E2E tests exercise purchase prices, ownership lock, reload, next-trip consumption, passive and manual tools; unit tests freeze full metadata/storage. Future coffee, bench-fare ability, repeat-request fatigue and genuine cooldown-based paid items are not part of the current baseline or implemented now.

## 5. Fare and handoff invariants

- `TransactionState` remains the authority for groups, wallet, staged change, selection, mistakes, transactions, torn-note count. Preserve acceptance/rejection semantics and no double collection. Staged denominations are non-owning selections bounded by actual wallet quantity. Successful break changes denominations, not monetary value.
- Driver tally: `billableSeats = totalSeats − settledFreeRideSeats`; `expectedTotal = billableSeats × fare`; `collectedPool = currentWallet − startingWallet` (unpaid change is reported separately, not deducted, by `calculateDriverHandoff`); `diff = collectedPool − expectedTotal`. Lost cash already absent from wallet; diagnostic dropped-cash amount is not charged again. This can yield zero diff despite pending obligations; see review item below. Self, extra and elderly seats use the same accounting path. Reward policy in `src/core/scoring/handoffReward.ts`: zero transactions → 0; terminal patience ≤0 → 5; perfect tally and no torn accepted → base +15 (no mistakes) or +5; otherwise absolute diff ≤ one fare → max(10, floor(base/2)); other diff → 8. Handoff credits only additional earned reward beyond prior claim in same trip; perfect route records completion once; goodwill persisted rounded/capped. Existing tests cover reward claim/failure and driver tally; new tests freeze exact reward bands for five routes and actual incomplete/complete UI paths.

## 6. Randomness inventory and characterization method

| Current RNG seam | Call site | What is frozen |
|---|---|---|
| Group size | `tripGenerator.partitionSeats` | Boundaries 0.16 / 0.34 / 0.66, row grouping; snapshots across low/mid/high/mixed random inputs |
| Big-note probability | `tripGenerator.chooseBillsForFare` | Route weights, candidates, payment/change from fixtures |
| Role order | `tripGenerator.generateTrip` shuffle | Actual roles, eligible singles, initial states and quote selection |
| Torn roll | `tripGenerator.generateTrip` | Guaranteed choice plus chance for eligible notes |
| Dialogue/candidates | `quotes.pickRandom` | floor(roll × length), direct branch boundaries, every exported encounter dialogue pool and both waiting templates; exact Arabic strings |
| Road event delay | `App` bump scheduler | random delay formula; actual timed browser path with 0.5 roll (27 s relaxed) |
| Peer outcome | `App.handlePeerChangeCall` | inclusive chance, goodwill 39 vs 40 threshold and cooldown |
| Audio noise (presentation) | `soundEngine` noise generation | Separate from domain RNG; no waveform/RNG-count parity promised for audio |

`withRandomTape` mocks `Math.random` for a single test only and restores it. Four tapes × five routes record actual groups and read counts; 32 deterministic **test-only** streams per route check structural and fiscal invariants (160 starts); 15 extra-seat fixtures and quote/denomination snapshots. Browser uses `addInitScript` controlled roll, real rendered app and Playwright clock — no controller injection or production test APIs. It intentionally tests muted audio via visible cues rather than recording protected or generated audio. This is not a statistical balance audit or a guarantee of identical output for every possible sequence. The RNG read count documents *old algorithm consumption*, not a permanent requirement to couple dialogue, audio and gameplay. Phase 2.1 must propose explicit stream/fixture migration where consumption changes, demonstrate invariant and content parity, and review any changed snapshots; never regenerate wholesale to hide differences.

## 7. Content identity policy (approved design proposal for later slices; no registry yet)

- Canonical definition IDs use stable lowercase ASCII namespaces with dot separation (`passenger.sleeping_rider`, `fare.dispute_114`, `tool.money_pouch`, `chapter.exam_week`). Use `[a-z][a-z0-9_]*` per segment. New IDs describe function, not label, rarity, route placement or transient balance values. Do not reuse removed IDs. Route IDs already shipped (`service-7`, etc.) and persisted keys in §4 remain valid compatibility IDs; explicit alias/migration mapping later, never silently rename saves. Version definitions independently of IDs and record a pack version/hash for replay/daily challenges; Arabic display text, localized assets and dialogue keys are separate.
- Definition IDs are not encounter instance IDs, seat/group IDs, or DOM selectors. Instance ID must be deterministic within trip/session scope; store trip ID + source definition ID + instance ID + activation identity/sequence for repeatable effects. Persist stable IDs, not UI labels, classes, or translated text. Separate content ownership (chapter/route references) from runtime target (group/seat/wallet/status).
- Each registry entry will declare trigger/eligibility/limits/options, effects, presentation references, tags/exclusions, optional cooldown/duration and version. Undefined references and duplicate IDs must fail preflight in Phase 2.2. Content data must not import React, browser APIs, timer handles, or mutate GameState. Unsupported conditions/effect types fail validation, never execute arbitrary strings.

## 8. Effect source and transition policy

Current API: `GameplayEffect { meter, reason, presentation? }`, `APPLY_METER_EFFECT`, `APPLY_GAMEPLAY_EFFECT` and presentation events in `src/core/`. Phase Two preserves current reason strings for debuggability (`speed_bump_dropped_cash`, `dropped_cash_recovered`, `torn_bill_replaced`, `fare_dispute_resolved`, `food_gag_resolved`, `elderly_free_ride_returned`, `peer_break_succeeded`, `peer_break_failed`, `cassette_stopped_after_blast`, `notebook_change_suggestion_applied`, etc.). New data-driven actions will explicitly map reason → content definition plus option/cause. Generic engine lifecycle/money sources should use a separate `system.*` namespace (`system.transaction`, `system.scheduler`, `system.handoff`), not masquerade as content IDs.

- Command = intent, effect operations = validated domain work, event = fact after accepted transition. Accepted operations apply atomically to authoritative state before publication. Rejected commands leave domain state unchanged unless an explicitly modeled rejection penalty is intentionally part of the rule; no success cue on rejection. Preserve existing observable order and one-time costs/rewards; a presentation event must not mutate gameplay or draw domain randomness.
- Every applied effect eventually has source identity, reason, trip/instance correlation, ordered operations and a timestamp/tick from the clock adapter. UI subscribes to committed events/derived selectors, not scheduler decisions; sound and toasts accompany successful/rejected outcomes as appropriate. Do not embed display copy or DOM IDs in domain effect conditions.
- Runtime adapters check trip lifecycle and cancellation; effect bundles do not create ad hoc browser timers. No hidden mutable closure as game authority. Duplicate activation/late events must be rejected or idempotently ignored. Keep `PATCH_TRANSACTION` transitional until exact behavior is covered and migration slice explicitly authorizes removal.

## 9. Evidence and known baseline limitations (not accepted new design)

| Observation | Evidence / decision |
|---|---|
| Existing profile parser accepts invalid numeric or enum fields (e.g. pocket −2, goodwill 150, unknown pace). | `profileAndAccountingBaseline.test.ts` documents observed result; plan future validation/save compatibility and explicit decision. Not fixed here. Never trust localStorage for a competitive score. |
| Cassette floor 5 can increase patience if it was 1–4 when stopped. | Direct meter test demonstrates 2 → 5. Preserved as current observation, not intended balance approval. Review with effects migration before modifying. |
| Route description of Service says clean notes, generator still uses torn chance 0.06. | Route definition and low tape; decide copy vs rules separately, not by refactor. |
| Raw handoff cash tally can show zero difference despite an unpaid seat and outstanding change; pure reward policy can then produce full reward. | New pure characterization of `calculateDriverHandoff` + `calculateHandoffReward` with outstanding change and unpaid seats. `App.openHandoffScreen` perfect/reward criteria do not check pending obligations; a real end-to-end exploit path has not been established here. Review completion/reward semantics before scoring work; do not silently change them during migration. |
| Domain and audio share global `Math.random`; current `Date.now` and scheduler/React coupling aren't suitable for deterministic replay yet. | RNG inventory above. Phase 2.1 is explicit next gate; no new RNG/clock here. Offline save integrity is not leaderboard security. |
| Scope of parity evidence | Existing complete Service route desktop/mobile plus complete Ramses desktop and start/self/partial-handoff/replay all five desktop; named obstacles, tools and timer paths covered. It does not exhaust all random combinations, all five full routes on every device, real audio or visual fidelity. Add targeted regression scenarios before changing a seam. |

## 10. Merge and implementation gate

`PHASE_TWO_STATUS.md` is the session ledger. At review, require unchanged production tree relative to baseline (test and docs only), local typecheck/core/build/smoke/browser success, PR CI green on Ubuntu, Windows, Chromium, all named scenarios traceable, reviewed observations, and no migration/new gameplay. Reject unexpected snapshot differences or failed assertions rather than weakening them. Do not start Phase 2.1 until the user reviews and approves Phase 2.0. Resume from the recorded exact HEAD and preserve all tests; each subsequent slice updates the ledger with evidence, test counts, decisions, risks and next action.
