# Sprint 1.5 — Integration hardening and verification

Base: `7f9fcd5` (Phase One follow-up fix). The sprint preserves the current routes, fare denominations, reward formula, obstacle content, and pacing settings. Phase Two content definitions, seeded generation and online features are deliberately outside this change.

## Architecture decisions

- GameController is authoritative for trip phase, route identity, pause, transaction state, and patience/goodwill. React subscribes through `useSyncExternalStore`. State subscriptions and domain-event subscriptions are separate.
- `COLLECT_FARE`, `HOLD_FOR_CHANGE`, `SETTLE_TRANSACTION`, `STAGE_CHANGE`, `CLEAR_STAGED_CHANGE`, `REPLACE_STAGED_CHANGE` and `BREAK_BILL` execute against the live controller snapshot. Each successful transaction commits once through the reducer. The settled event follows the real transition. An insufficient-change attempt records one mistake and emits a rejected-settlement event without moving money.
- Transaction initialization is allowed once per trip. Passenger/obstacle patches cannot overwrite transaction counters through their typed contract. Selected-change value is derived from staged denominations; invalid or unavailable denominations are rejected. Commands cannot mutate transactions and meters outside active gameplay or revive a zero-patience trip.
- State and event contract version is now 2. No v1 event log was persisted; player profile storage stays compatible. Replay format will be designed in Phase Two.
- The kiosk is a UI overlay. Presentation, profile persistence, and current obstacle scheduler configuration remain in the application adapter. This sprint does not claim deterministic replay or a fully data-driven content system.
- Handoff tally and reward calculations read the latest controller transaction. Route exit, pause, resume, handoff and replay invalidate the active timer lifetime synchronously. Resume restarts scheduled obstacle delays according to the existing phase-one behavior; simulation counters preserve their remaining values. Wall-clock elapsed time retains its existing semantics (including pauses).
- The browser tests control randomness in page initialization and use Playwright's virtual clock. Production generation still uses Math.random. No hidden gameplay test endpoint is exposed.

## Findings from Phase One and regressions addressed

| Finding | Repair / regression evidence |
|---|---|
| Hold torn bill counted incorrectly in initial Phase One | Existing fix retained; direct controller sequence tests hold, break, settle, self-fare and checks that torn/mistake accounting is not duplicated. |
| Stale wallet closure in sequential money operations | Reducer is invoked by the controller against current state for actual commands. Browser journey and money conservation tests exercise sequential operations. |
| Arrival could indefinitely restart whenever a waiting group was updated on the 250 ms tick | Scheduling depends on the next idle ID, active count and route pace, and verifies eligibility when firing. Browser asserts a new arrival while another group is waiting for change. |
| Short game-over, bump-clear and nested cassette timers could outlive a playing visit | Scoped cancellation bound to controller lifecycle, including zero patience; one forced handoff deadline; browser checks pause, jump-back, handoff and replay. |
| Fare dispute or handback could keep staged change from another passenger | Clear staged denominations atomically with selection. |
| Pause overlay did not prevent focus/input on underlying controls | Gameplay container is inert while paused. |
| Touch toast overlay intercepted wallet clicks and could retain hover state | Touch notifications pass through taps except the close control; genuine mouse hover keeps desktop reading behavior. Add a real touch-tap regression. |
| Copy result timer could outlive handoff or reset a newer copy | Scoped lifetime and request identity protect async clipboard completion, repeated copies, and unmount. |
| Browser smoke could cancel Vite dependency scanning during shutdown | Disable unnecessary scanning for the HTTP smoke and await server closure, preserving the Windows-friendly Vite API path. |
| No PR CI or actual click-driven browser suite | Separate core and browser jobs, real Playwright desktop/mobile journey and timer scenarios, report/trace artifacts. |

## Timer coverage

| Timer / scheduled work | Evidence |
|---|---|
| Arrival | Browser waiting-change + arrival and pause/resume test; scope transition tests. |
| 250 ms simulation tick: patience, reading grace, waiting shout/timeout, peer cooldown | Browser pauses, advances clock, verifies frozen counters and resumed progression; zero-patience terminal test. |
| Speed bump scheduling, dropped cash, 1250 ms animation clear | Browser checks deduction, recovery, visual reset, pause/replay and next bump. |
| Cassette outer and inner deadlines | Browser advances through outer deadline, pauses before nested deadline, checks blast once after resume and fresh replay; scope tests cancel nested callbacks directly. |
| Extra seat 15 | Browser checks threshold, pause/resume, uniqueness and replay. |
| Deferred forced handoff | Browser forces patience to zero, verifies a single receipt and clean replay; core rejects late rewards and handback. |
| Toast age interval | Browser checks hover/pause, expiry and clearing on new trip. |
| Cassette audio interval | Fake-clock test verifies exactly one interval, stop, mute and restart. Browser tests use muted profiles to avoid audio playback dependencies. |
| Copy result timeout | Browser checks repeated copy extends the display lifetime; navigation cancels the old timeout. |
| Unmount and route/replay transitions | TimerScope unit tests plus GameController-bound lifetime tests exercise actual lifecycle commands; browser scenarios verify visible outcomes. |

## Commands and CI

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run test:browser-smoke
npx playwright install chromium
npm run test:e2e
git diff --check
```

The GitHub workflow runs on pull requests, main pushes and manual dispatch. Core jobs use Node 22 on Ubuntu and Windows; the Browser E2E job uses Chromium on Ubuntu and uploads the HTML report and failure traces. The workflow has read-only repository permissions. Branch protection is an owner-level repository setting; when the workflow has run once, require all three checks for main.

## Acceptance and remaining boundaries

- Full desktop and emulated-mobile route: select a route, pay self fare, wake sleeper, serve all 14 seats, return change through wallet UI, reconcile exact receipt, persist earned reward and replay with a clean wallet.
- Lifecycle scenarios run through the real application with virtual time. Each verifies visible state and reports uncaught browser errors.
- Actual mobile hardware, iOS Safari, seeded random/replay, a single engine-owned simulation clock, data-driven obstacle definitions, network scoring and online services remain later-phase work.
- The original Phase One report is retained as historical evidence. CI branches must pass before the Sprint 1.5 PR is merged; local results alone do not certify Windows or GitHub-hosted runners.

## Final local verification

Executed against the Sprint 1.5 implementation on Linux (Node 24.24.0 and Node 22.24.0, npm 11.21.3), including a clean `npm ci` and local CI-shaped runs:

| Check | Result |
|---|---|
| Clean npm install (`npm ci`) | PASS |
| TypeScript typecheck (application, tools, browser tests) | PASS |
| Vitest core/unit/integration suite | 47/47 passed (9 files) |
| Production Vite build | PASS |
| HTTP browser smoke | PASS |
| Playwright real Chromium E2E | 11/11 passed, including full desktop and mobile-emulated journeys |
| Node 22 CI-shaped browser repeat, 2 parallel workers, no retries | 22/22 passed (2 executions per test) |
| Direct timer API audit | `setTimeout` and `setInterval` appear only in `TimerScope` within `src` and `scripts` |
| Patch whitespace check | PASS |

The standard Playwright Chromium download was blocked by the local network, so the local browser run used a temporary Chromium executable obtained from the npm registry via `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. The repository does not depend on that workaround; CI installs its standard Playwright browser. A parallel run uncovered a race in the test locator when the actual game-over screen replaced the settlement button; the test now explicitly controls virtual time until forced handoff. The repeat run passed without retries. GitHub-hosted CI (particularly Windows and standard browser installation) and actual mobile hardware are independent acceptance evidence, not inferred from this local run.
