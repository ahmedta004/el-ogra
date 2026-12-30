# El-Ogra — Sprint 1

## الهدف

تثبيت أول حدود معمارية للعبة من غير إعادة كتابة `App.tsx` دفعة واحدة ومن غير تغيير تجربة اللعب الأساسية. هذا السبرنت يفصل دورة حياة الرحلة عن تفاصيل واجهة cockpit والمعاملات النقدية، ويجعل الانتقال بين الحالات قابلًا للاختبار وإعادة الاستخدام.

## النطاق المعتمد

### داخل Sprint 1

1. إنشاء `GameState` محدد المسؤولية لدورة حياة التطبيق والرحلة وtransaction snapshot.
2. تعريف `GameCommand` كمدخل وحيد للانتقالات lifecycle.
3. تعريف `GameEvent` و`EventEnvelope` لتسجيل الأحداث وإتاحة الاشتراك بها.
4. إنشاء `GameController` deterministic بلا `Date.now()` أو `Math.random()` داخله.
5. ربط lifecycle الحالي في `App.tsx` عبر compatibility bridge.
6. إضافة typecheck واختبارات unit باستخدام Vitest.
7. إضافة regression guard يمنع مكافأة رحلة خرجت قبل إتمام أول معاملة.
8. مزامنة `groups`, `wallet`, `stagedChange`, وtransaction counters مع الـcore عبر command typed.
9. تثبيت baseline build قبل التعديل وبعده.

### خارج Sprint 1

- نقل كل state الخاص بالركاب والفكة إلى reducer واحد.
- إعادة بناء `tripGenerator` ليصبح seeded بالكامل.
- تحويل كل power-ups والعقبات إلى data-driven definitions.
- online score أو daily challenge أو backend.
- تغيير UI أو art direction.
- تغيير قواعد الأجرة أو توازن المكافآت عدا early-handoff exploit المذكور في regression guard.

## baseline قبل التنفيذ

- الفرع الأصلي `main` كان نظيفًا عند commit `7c7c891`.
- `npm ci` نجح.
- `npm run build` نجح.
- لم يكن هناك test runner أو `test` script.
- `App.tsx` يحتوي state والـtimers ومنطق دورة الرحلة في ملف واحد.

## التصميم المعماري

```text
UI / App.tsx
   │  dispatch commands
   ▼
GameController
   │  validates transition
   ├── updates GameState
   └── emits EventEnvelope
          │
          ├── event log
          └── future analytics / save / online adapters
```

### GameState

يمتلك فقط lifecycle metadata في هذه المرحلة:

- `phase` وهي `routes | playing | paused | handoff`.
- `trip` وتشمل `tripId`, `chapterId`, `routeId`, `seed`, `startedAtMs`.
- `sequence` لترتيب الأحداث.
- `eventLog` محدود بآخر 100 حدث.
- `lastRejectedCommand` للتشخيص من غير كسر الواجهة.

الـwallet والـseat groups ما زالت تُدار في `App.tsx` كـrender source أثناء هذه المرحلة، لكن يوجد لها transaction snapshot داخل `GameState` يتم تحديثه عبر `SYNC_TRANSACTION_STATE` ويصدر `TRANSACTION_STATE_SYNCED`. هذا هو compatibility migration الذي يثبت عقد البيانات قبل تحويل الأزرار نفسها إلى intent commands.

### Commands

| Command | مسموح من | النتيجة |
|---|---|---|
| `START_TRIP` | `routes`, `handoff` | يبدأ رحلة جديدة ويصدر `TRIP_STARTED` |
| `PAUSE_GAME` | `playing` | يحول الرحلة إلى `paused` |
| `RESUME_GAME` | `paused` | يعيدها إلى `playing` |
| `RETURN_TO_TRIP` | `handoff` | يرجع للـcockpit بنفس `tripId` |
| `OPEN_HANDOFF` | `playing`, `paused` | يفتح شاشة التسليم |
| `RETURN_TO_ROUTES` | أي phase | ينهي lifecycle الحالي ويرجع للخطوط |
| `RESET_SESSION` | أي phase | يعيد core إلى حالة البداية |

كل command يحمل `atMs` من caller. هذا يمنع إدخال clock غير قابل للتحكم داخل domain core.

### Events

الأحداث الحالية هي `TRIP_STARTED`, `GAME_PAUSED`, `GAME_RESUMED`, `TRIP_RESUMED_FROM_HANDOFF`, `HANDOFF_OPENED`, `RETURNED_TO_ROUTES`, و`SESSION_RESET`.

كل حدث داخل `EventEnvelope` يحتوي `sequence` و`atMs` وpayload typed. الـcontroller يرجع الأحداث من `dispatch` ويتيح `subscribe` من غير singleton. هذا يفتح لاحقًا مسارات analytics وreplay وonline sync من غير ربطها بمكونات React.

## خطة التنفيذ التفصيلية

### Day 1 — Contract and baseline

- تثبيت branch مستقل.
- تشغيل `npm ci`, `npm run typecheck`, `npm run build`.
- كتابة قائمة state الحالية ونقاط انتقال الشاشة.
- تحديد ما سيبقى في legacy bridge وما سينتقل للـcore.

### Day 2 — Core contracts

- إضافة `src/core/commands/gameCommands.ts`.
- إضافة `src/core/events/gameEvents.ts`.
- إضافة `src/core/state/gameState.ts`.
- منع أي import من React أو sound أو storage داخل هذه الملفات.

### Day 3 — Controller

- تنفيذ transition validation في `GameController`.
- تسجيل rejected commands بدل إسقاطها بصمت.
- إضافة bounded event log وsubscription API.
- الحفاظ على immutability في state الناتج من كل dispatch.

### Day 4 — Compatibility bridge

- بدء الرحلة يرسل `START_TRIP` قبل تشغيل legacy reset sequence.
- pause/resume يرسلان commands بعد نجاح transition.
- handoff والرجوع للـbus والرجوع للخطوط يرسلون commands.
- عدم نقل seat, wallet, quote, timer, أو sound logic في هذه المرحلة.

### Day 5 — Tests and regression

- unit tests لكل transition صحيح.
- tests للانتقالات المرفوضة وعدم تغيير trip identity.
- test للـevent subscriber وunsubscribe.
- test لـreturn-from-handoff.
- test للـreset sequence.
- build نهائي وsmoke review.

## الاختبارات ومعايير القبول

### Required commands

```bash
npm run typecheck
npm test
npm run build
```

### Acceptance criteria

- كل الأوامر الحالية تمر من `GameController` قبل تغيير lifecycle في `App`.
- لا يمكن بدء رحلة ثانية فوق رحلة active.
- pause لا يعمل من `routes` أو `handoff`.
- return from handoff يحافظ على `tripId`.
- rejected command لا يضيف event إلى `eventLog`.
- transaction snapshot يحتوي آخر groups وwallet وstaged change والعدادات.
- `TRANSACTION_STATE_SYNCED` يلخص wallet total وstaged change وtransaction count.
- event sequence يزيد بترتيب deterministic.
- `npm test`, `npm run typecheck`, و`npm run build` تنجح معًا.
- فتح handoff قبل أول transaction لا يمنح reward.
- لا يوجد تغيير مقصود في حساب الأجرة أو ترتيب الركاب أو واجهة cockpit.

## استراتيجية عدم كسر النسخة الحالية

1. الـlegacy state ما زال render source للتفاصيل التي لم تُنقل بالكامل.
2. الـcore لا يرسم UI ولا يغير storage ولا يشغل audio.
3. bridge موجود في `App.tsx` ويمكن تعطيله في commit واحد إذا ظهرت مشكلة.
4. كل transition جديد يحافظ على handlers القديمة بعد نجاح dispatch.
5. أي migration لاحقة تبدأ characterization test للمنطق القديم قبل نقل مصدر الحقيقة.

## مخاطر ومراقبة

| الخطر | علامة مبكرة | طريقة التعامل |
|---|---|---|
| اختلاف lifecycle بين core وReact screen | زر لا يستجيب أو transition مرفوض | log `lastRejectedCommand` وإضافة test للحالة |
| إعادة تشغيل رحلة من handoff | `START_TRIP` مرفوض | السماح به من `handoff` مع trip جديد |
| duplicate reward | reward يتغير بعد فتح handoff مرتين | guard موجود في `rewardClaimedThisTrip` مع اختبار لاحق |
| clock غير deterministic | tests flaky | كل command يحمل `atMs` من caller |
| نقل مبكر للمنطق النقدي | اختلاف totals | تأجيل النقل حتى characterization suite كاملة |

## Definition of Done

- الكود موجود في branch `refactor/sprint-1-state-commands-events-testing`.
- core modules لا تعتمد على React.
- tests خضراء.
- build خضراء.
- `App.tsx` يستخدم bridge lifecycle مع بقاء gameplay legacy.
- التغييرات موثقة في هذا الملف.
- لا يتم push إلى GitHub قبل مراجعة الفريق واعتماد الدمج.

## Sprint 2 المقترح

1. تحويل `SYNC_TRANSACTION_STATE` إلى intent commands مثل `COLLECT_FARE`, `STAGE_CHANGE`, `SETTLE_TRANSACTION`.
2. جعل `GameState.transaction` مصدر الحقيقة الوحيد بعد characterization tests.
3. إضافة characterization tests لحساب الفكة وdriver handoff.
4. جعل `tripGenerator` يقبل RNG interface مع seed محفوظ في `GameState`.
5. إضافة command trace في development mode فقط.
