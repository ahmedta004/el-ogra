# El-Ogra
## Game Architecture and Game Development Life Cycle Blueprint

**حالة الوثيقة**

هذه وثيقة تأسيسية لإعادة بناء اللعبة على أساس قابل للتوسع. الهدف منها تثبيت طريقة التفكير، حدود الأنظمة، طريقة إضافة المحتوى، وخطة العمل قبل الاستمرار في إضافة مواقف أو Power-ups بشكل منفصل.

---

## 1. القرار المعماري الأساسي

سنستخدم **Data-driven Modular Layered Architecture** داخل مشروع React + TypeScript الحالي.

هذا يعني أن اللعبة لن تعتمد على كود خاص لكل موقف أو Power-up. كل نظام عام سيستقبل تعريفًا للعنصر ويطبّق القواعد نفسها على أي محتوى جديد.

لن نبدأ الآن بـ ECS كامل، ولا بـ microservices، ولا بتحويل المشروع إلى Engine مختلف. اللعبة الحالية صغيرة و2D وتعمل على الويب، لذلك نحتاج فصلًا واضحًا بين البيانات والمنطق والواجهة مع أقل تعقيد ضروري.

### لماذا هذا القرار؟

- اللعبة تعتمد على مواقف كثيرة تتفاعل مع نفس الموارد والقواعد.
- إضافة Chapter جديد يجب أن تكون أساسًا إضافة Content Pack، وليس نسخ منطق اللعبة.
- React يجب أن يعرض الحالة ويتلقى أوامر اللاعب، وليس أن يكون هو محرك اللعبة.
- الحسابات والوقت والـrandomness يجب أن تكون قابلة للاختبار بدون تشغيل المتصفح.
- نحتاج أن يستطيع المصمم أو كاتب المحتوى إضافة موقف أو حوار أو Theme بدون تعديل عدة ملفات برمجية.

---

## 2. تشخيص النسخة الحالية

### ما هو جيد ويمكن الحفاظ عليه

- استخدام TypeScript.
- فصل نسبي بين `components`, `data`, `engine`, `types`.
- وجود نظام نقود بوحدات نصف الجنيه، وهو قرار صحيح.
- وجود تعريفات للخطوط والترقيات والحورات بدل كتابة كل شيء داخل JSX.
- وجود `tripGenerator` منفصل عن أغلب واجهات العرض.
- وجود مكونات UI منفصلة مثل الكابينة، درج الفكة، الكشك، شاشة الجرد، ورسائل الأحداث.
- نجاح Production Build حاليًا.

### ما يجب تغييره قبل التوسع

#### 2.1 `App.tsx` أصبح God Object

الملف يجمع داخل مكان واحد:

- إدارة الشاشات.
- حالة المشوار.
- توليد الركاب.
- وصول الركاب بالتوقيت.
- خصم الصبر.
- التعامل مع الفكة.
- الأحداث العشوائية.
- الكاسيت.
- المطبات.
- الفلاش.
- الراكب الإضافي.
- دفع أجرة اللاعب.
- الجرد والمكافآت.
- الحفظ.
- تشغيل الصوت.
- رسائل الـtoast.

هذا يجعل أي تعديل في نظام واحد قادرًا على كسر أنظمة أخرى.

#### 2.2 الـfeatures ممثلة كـflags خاصة

مثل:

- `cassetteBlastDone`
- `speedBumpActive`
- `extraSeatAdded`
- `droppedCash`
- `foodGagEnabled`
- `fareDisputeEnabled`

هذه الطريقة مناسبة للـprototype، لكنها ستصبح مشكلة عندما نضيف عشرات العقبات والـpower-ups. المطلوب نظام عام للـencounters والـeffects والـstatuses.

#### 2.3 المحتوى والـruntime state مختلطان

تعريف الخط يحتوي على قواعد ثابتة، بينما حالة المشوار الحالية موجودة في React state. يجب فصل:

- **Definition** وهي ما كتبه المصمم.
- **Runtime State** وهي ما يحدث في مشوار معين.
- **Progression State** وهي ما حفظه اللاعب عبر اللعبة.

#### 2.4 الـrandomness غير قابلة لإعادة التشغيل

النسخة الحالية تستخدم `Math.random()` في توليد الركاب والحوارات وبعض الأحداث. هذا يجعل إعادة إنتاج bug أو اختبار نفس المشوار صعبًا.

سنستخدم Seeded RNG لكل مشوار، مع حفظ seed داخل نتيجة المشوار وإمكانية تشغيل Replay أو Debug Run بنفس الأحداث.

#### 2.5 لا يوجد test pipeline

`package.json` يحتوي حاليًا على `dev`, `build`, و`preview` فقط. نحتاج إضافة typecheck، lint، unit tests، scenario tests، content lint، وPlaywright smoke tests.

#### 2.6 التخزين غير versioned

الحفظ الحالي يعتمد على localStorage ومفتاح واحد. عند تغيير شكل `PlayerProfile` قد تتكسر ملفات اللاعبين القديمة. نحتاج Save Schema Version وMigrations.

#### 2.7 لا يوجد نظام Chapters أو Themes

الخطوط الحالية هي قائمة `RouteConfig`. هذا لا يكفي لإضافة Chapter كامل له:

- قصة.
- Theme بصري.
- Audio Pack.
- شخصيات جديدة.
- قواعد جديدة.
- progression.
- أحداث حصرية.
- نهاية Chapter.

---

## 3. الشكل المستهدف للمعمارية

```text
Presentation Layer
React Screens + UI Components + Theme Renderer
                |
Application Layer
Commands + Use Cases + Selectors + Game Controller
                |
Domain Layer
Game State + Rules + Systems + Events + Value Objects
                |
Content Layer
Chapter Manifests + Routes + Passengers + Obstacles + Power-ups + Combos
                |
Infrastructure Layer
Storage + Audio + Clock + Seeded RNG + Analytics + Browser APIs
```

### قاعدة الاعتماد

- `domain` لا يعرف React أو localStorage أو DOM.
- `application` يعرف domain ويحوّل أوامر اللاعب إلى تغييرات منظمة.
- `presentation` لا يحسب الأجرة ولا يقرر نتيجة obstacle.
- `content` لا ينفذ المنطق بنفسه، بل يصفه للنظم العامة.
- `infrastructure` يوفر الخدمات الخارجية خلف interfaces.

---

## 4. بنية الملفات المقترحة

```text
src/
├── core/
│   ├── domain/
│   │   ├── gameState.ts
│   │   ├── tripState.ts
│   │   ├── playerState.ts
│   │   ├── passengerGroup.ts
│   │   ├── transaction.ts
│   │   ├── encounter.ts
│   │   ├── ability.ts
│   │   ├── effect.ts
│   │   └── progression.ts
│   ├── systems/
│   │   ├── transactionSystem.ts
│   │   ├── walletSystem.ts
│   │   ├── passengerSystem.ts
│   │   ├── encounterSystem.ts
│   │   ├── abilitySystem.ts
│   │   ├── effectSystem.ts
│   │   ├── comboSystem.ts
│   │   ├── progressionSystem.ts
│   │   ├── rewardSystem.ts
│   │   └── chapterSystem.ts
│   ├── rules/
│   │   ├── fareRules.ts
│   │   ├── patienceRules.ts
│   │   ├── economyRules.ts
│   │   └── unlockRules.ts
│   ├── events/
│   │   ├── gameEvents.ts
│   │   └── eventBus.ts
│   └── valueObjects/
│       ├── money.ts
│       ├── duration.ts
│       ├── ids.ts
│       └── tags.ts
│
├── application/
│   ├── commands/
│   │   ├── startChapter.ts
│   │   ├── startTrip.ts
│   │   ├── selectPassengerGroup.ts
│   │   ├── collectPayment.ts
│   │   ├── stageChange.ts
│   │   ├── submitChange.ts
│   │   ├── useAbility.ts
│   │   ├── resolveEncounter.ts
│   │   ├── paySelfFare.ts
│   │   ├── handoffTrip.ts
│   │   ├── pauseGame.ts
│   │   └── buyUpgrade.ts
│   ├── gameController.ts
│   ├── commandProcessor.ts
│   └── selectors/
│       ├── hudSelectors.ts
│       ├── transactionSelectors.ts
│       ├── passengerSelectors.ts
│       └── progressionSelectors.ts
│
├── content/
│   ├── schemas/
│   ├── registry/
│   ├── shared/
│   │   ├── currency/
│   │   ├── passengerArchetypes/
│   │   ├── dialogue/
│   │   ├── audio/
│   │   └── themes/
│   └── chapters/
│       └── chapter-01-exam-week/
│           ├── chapter.manifest.ts
│           ├── routes/
│           ├── encounters/
│           ├── abilities/
│           ├── combos/
│           ├── rewards/
│           ├── dialogue/
│           └── theme/
│
├── presentation/
│   ├── screens/
│   │   ├── MainMenuScreen.tsx
│   │   ├── ChapterHubScreen.tsx
│   │   ├── BriefingScreen.tsx
│   │   ├── TripScreen.tsx
│   │   ├── HandoffScreen.tsx
│   │   ├── ShopScreen.tsx
│   │   └── ChapterSummaryScreen.tsx
│   ├── components/
│   ├── hooks/
│   ├── selectors/
│   └── theme/
│
├── infrastructure/
│   ├── storage/
│   │   ├── profileRepository.ts
│   │   ├── saveMigrations.ts
│   │   └── localStorageAdapter.ts
│   ├── audio/
│   │   └── webAudioAdapter.ts
│   ├── rng/
│   │   └── seededRng.ts
│   ├── clock/
│   │   └── gameClock.ts
│   └── analytics/
│       └── localTelemetry.ts
│
└── tests/
    ├── unit/
    ├── integration/
    ├── scenarios/
    ├── content/
    └── e2e/
```

هذه ليست دعوة لإنشاء عشرات الملفات بلا سبب. التقسيم يبدأ عند حدود المسؤوليات، وليس عند كل function صغيرة.

---

## 5. نموذج الحالة الرئيسي

يجب أن يصبح هناك مصدر واحد للحقيقة اسمه `GameState`.

```ts
interface GameState {
  app: AppState;
  profile: PlayerProgressionState;
  chapter: ChapterRuntimeState | null;
  trip: TripRuntimeState | null;
  ui: UiState;
}
```

### App State

```ts
type AppState =
  | 'main_menu'
  | 'chapter_hub'
  | 'briefing'
  | 'trip'
  | 'handoff'
  | 'shop'
  | 'chapter_summary'
  | 'settings';
```

### Trip Runtime State

```ts
interface TripRuntimeState {
  tripId: string;
  chapterId: string;
  routeId: string;
  seed: number;
  phase: 'boarding' | 'collecting' | 'encounter' | 'handoff' | 'complete' | 'failed';
  elapsedMs: number;
  patience: number;
  driverMood: number;
  goodwill: number;
  wallet: WalletState;
  passengerGroups: PassengerGroupRuntime[];
  activeTransaction: TransactionRuntime | null;
  activeEncounter: EncounterRuntime | null;
  activeEffects: RuntimeEffect[];
  cooldowns: CooldownState;
  comboHistory: ComboTrace[];
  metrics: TripMetrics;
}
```

### لماذا هذا مهم؟

الواجهة تستطيع إعادة الرسم من `GameState`، ويمكننا تشغيل نفس الحالة في:

- المتصفح.
- اختبار آلي.
- Replay.
- Debug panel.
- نسخة موبايل لاحقًا.

---

## 6. نظام الأوامر والأحداث

بدل أن تستدعي كل مكونات الواجهة functions خاصة داخل `App`, سنستخدم Commands.

### Commands

```ts
type GameCommand =
  | { type: 'START_TRIP'; routeId: string; seed?: number }
  | { type: 'SELECT_GROUP'; groupId: string }
  | { type: 'COLLECT_PAYMENT'; groupId: string }
  | { type: 'STAGE_DENOMINATION'; denomination: DenomId }
  | { type: 'CLEAR_STAGED_CHANGE' }
  | { type: 'SUBMIT_CHANGE' }
  | { type: 'USE_ABILITY'; abilityId: string; targetId?: string }
  | { type: 'RESOLVE_ENCOUNTER'; choiceId: string }
  | { type: 'PAY_SELF_FARE' }
  | { type: 'HANDOFF_TRIP' }
  | { type: 'PAUSE_GAME' }
  | { type: 'RESUME_GAME' };
```

### Domain Events

```ts
type GameEvent =
  | { type: 'TRIP_STARTED'; tripId: string }
  | { type: 'PASSENGER_GROUP_ARRIVED'; groupId: string }
  | { type: 'PAYMENT_COLLECTED'; groupId: string; amount: number }
  | { type: 'CHANGE_SUBMITTED'; groupId: string; amount: number }
  | { type: 'ABILITY_USED'; abilityId: string; targetId?: string }
  | { type: 'ENCOUNTER_STARTED'; encounterId: string }
  | { type: 'ENCOUNTER_RESOLVED'; encounterId: string; choiceId: string }
  | { type: 'COMBO_TRIGGERED'; comboId: string }
  | { type: 'PATIENCE_CHANGED'; delta: number }
  | { type: 'TRIP_HANDED_OFF'; result: HandoffResult }
  | { type: 'REWARD_GRANTED'; reward: Reward }
  | { type: 'TRIP_FAILED'; reason: string };
```

### الفائدة

- الـUI يرسل Command فقط.
- النظام يطبق القاعدة.
- النظام يصدر Event.
- الواجهة والصوت والـanalytics تستمع للـEvent.
- إضافة مؤثر صوتي أو animation لا تتطلب تعديل منطق الأجرة.

---

## 7. نظام Power-ups عام

الـPower-up يجب ألا يكون function خاصة داخل `App`. هو Ability Definition يمر عبر `AbilitySystem`.

### تعريف Power-up

```ts
interface AbilityDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: 'tool' | 'social' | 'temporary' | 'strategic';
  cost?: CostSpec;
  charges?: number;
  cooldownMs?: number;
  target: 'self' | 'transaction' | 'passenger_group' | 'encounter' | 'trip';
  prerequisites?: ConditionSpec[];
  conflicts?: string[];
  effects: EffectSpec[];
  tags: string[];
  audioCue?: string;
  visualCue?: string;
}
```

### Effect Definition

```ts
type EffectSpec =
  | { type: 'MODIFY_PATIENCE'; amount: number }
  | { type: 'MODIFY_TIME_SCALE'; multiplier: number; durationMs: number }
  | { type: 'ADD_MONEY'; amount: Money }
  | { type: 'ADD_DENOMINATIONS'; denominations: DenomId[] }
  | { type: 'REVEAL_HINT'; hint: HintSpec }
  | { type: 'BATCH_TRANSACTION'; scope: 'current_group' | 'same_seat_row' }
  | { type: 'ADD_STATUS'; statusId: string; durationMs?: number }
  | { type: 'REMOVE_STATUS'; statusId: string }
  | { type: 'MODIFY_GOODWILL'; amount: number }
  | { type: 'SCHEDULE_ENCOUNTER'; encounterId: string }
  | { type: 'CHANGE_RULE'; ruleId: string; durationMs?: number };
```

### أمثلة على نفس النظام

#### القهوة

```ts
{
  id: 'coffee-alertness',
  category: 'temporary',
  target: 'self',
  cost: { resource: 'pocket_egp', amount: 5 },
  cooldownMs: 30000,
  effects: [
    { type: 'MODIFY_TIME_SCALE', multiplier: 0.65, durationMs: 12000 },
    { type: 'ADD_STATUS', statusId: 'alert' }
  ]
}
```

#### جمع أجرة الكنبة

```ts
{
  id: 'bench-batch-collection',
  category: 'strategic',
  target: 'passenger_group',
  effects: [
    { type: 'BATCH_TRANSACTION', scope: 'same_seat_row' },
    { type: 'MODIFY_GOODWILL', amount: 1 }
  ]
}
```

#### سؤال «حد معاه فكة؟»

هذا Ability اجتماعي وليس زرًا خاصًا في درج الفكة.

```ts
{
  id: 'ask-for-change',
  category: 'social',
  target: 'trip',
  cooldownMs: 18000,
  prerequisites: [
    { type: 'ACTIVE_TRANSACTION_NEEDS_CHANGE' }
  ],
  effects: [
    { type: 'RUN_SOCIAL_CHECK', table: 'passenger_help', basedOn: 'goodwill' }
  ]
}
```

ناتج الـsocial check يكون Eventًا يمكن أن يؤدي إلى:

- راكب يساعد.
- راكب يرفض.
- تذمر من تكرار السؤال.
- تحسن أو انخفاض goodwill.
- فتح Combo لاحقًا.

### قاعدة مهمة

الـAbility Definition يصف ماذا يحدث، لكن لا يضع React callback ولا يغير state مباشرة. التنفيذ يتم بواسطة `AbilitySystem` و`EffectResolver`.

---

## 8. نظام Obstacles وEncounters

كل موقف في اللعبة يجب أن يمر خلال lifecycle موحد.

```text
scheduled → announced → active → choice → resolving → resolved
                                      └──────→ expired / failed
```

### تعريف العقبة

```ts
interface EncounterDefinition {
  id: string;
  title: string;
  category: 'fare' | 'passenger' | 'traffic' | 'social' | 'driver' | 'environment';
  tags: string[];
  trigger: TriggerSpec;
  durationMs?: number;
  cooldownMs?: number;
  weight?: number;
  maxPerTrip?: number;
  prerequisites?: ConditionSpec[];
  choices: EncounterChoice[];
  onStart?: EffectSpec[];
  onExpire?: EffectSpec[];
  audioCue?: string;
  visualCue?: string;
}

interface EncounterChoice {
  id: string;
  label: string;
  cost?: CostSpec;
  requirements?: ConditionSpec[];
  effects: EffectSpec[];
  tags?: string[];
  risk?: RiskSpec;
}
```

### تحويل المواقف المصرية إلى النظام

- الورقة المقطوعة = Encounter أو Transaction Modifier.
- خدو بس = Encounter يضيف PassengerGroup جديدة عبر `PassengerSystem`.
- الكاسيت = Encounter يضيف status تشويش أو يغير clarity للحوارات.
- المطب = Encounter يغيّر wallet stability ويخلق dropped-cash resolution.
- حد معاه فكة = Ability يطلق Social Encounter.
- الراكب النايم = Passenger State Machine وليس flag منفصل.
- الجدل على التعريفة = Encounter له choices ومخاطر ونتيجة مرتبطة بملصق 114.

### لماذا لا نضع كل موقف في `if`؟

لأن كل موقف جديد سيحتاج نفس العناصر

- trigger.
- timing.
- choice.
- resource impact.
- dialogue.
- audio.
- visual cue.
- combo tags.
- reward or penalty.

هذه كلها يجب أن تكون خصائص في Definition، وليس نسخ كود جديد.

---

## 9. نظام Combos

الـCombo لا يجب أن يكون شرطًا مكتوبًا مثل `if (cassette && speedBump && flash)`. هذا يتكسر مع كل إضافة جديدة.

### Combo Definition

```ts
interface ComboDefinition {
  id: string;
  title: string;
  requiredTags: string[];
  forbiddenTags?: string[];
  windowMs: number;
  minEvents?: number;
  effects: EffectSpec[];
  reward?: RewardSpec;
  dialogueKey: string;
  rarity: 'common' | 'rare' | 'legendary';
}
```

كل Event يضيف tags إلى `comboHistory`. يقوم `ComboSystem` بفحص آخر الأحداث داخل نافذة زمنية.

مثال

```ts
requiredTags: [
  'cassette.active',
  'passenger.cannot-hear',
  'cassette.lowered'
]
```

بهذا نستطيع إضافة Combo جديد من ملف محتوى فقط، بشرط أن تكون الـtags والـeffects موجودة في الأنظمة العامة.

---

## 10. نظام الركاب

الراكب ليس مجرد `SeatGroup` عشوائية. يجب فصل:

- Passenger Archetype.
- Group Composition.
- Runtime Passenger State.
- Dialogue and reactions.

### Passenger Archetype

```ts
interface PassengerArchetype {
  id: string;
  displayName: string;
  traits: string[];
  patience: number;
  paymentStyle: 'exact' | 'large_bill' | 'group_bill' | 'missing_change';
  socialStyle: 'helpful' | 'neutral' | 'lazy' | 'argumentative';
  possibleStates: string[];
  quotePools: Record<string, string[]>;
  reactionRules: ReactionRule[];
}
```

### Passenger State Machine

```text
idle
  → offering_payment
  → waiting_change
  → settled
  → leaving

sleeping
  → first_tap
  → awake
  → offering_payment

food_gag
  → ambiguous_offer
  → resolved_as_food
  → resolved_as_fare
```

إضافة راكب جديد تكون بإضافة Archetype وquotes وreaction rules، وليس بتعديل `App.tsx`.

---

## 11. Chapter وTheme Architecture

الـChapter هو وحدة المحتوى الكبرى. الخط ليس Chapter.

### Chapter Manifest

```ts
interface ChapterManifest {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  synopsis: string;
  themeId: string;
  routeIds: string[];
  encounterPoolIds: string[];
  abilityPoolIds: string[];
  passengerPoolIds: string[];
  comboIds: string[];
  chapterRules: RuleModifier[];
  introSceneId?: string;
  interludeSceneIds?: string[];
  endingSceneId?: string;
  unlockCondition?: ConditionSpec;
  completionRewards: RewardSpec[];
}
```

### Theme Manifest

```ts
interface ThemeManifest {
  id: string;
  palette: Record<string, string>;
  typography: TypographyTokens;
  borderStyle: string;
  surfaceStyle: string;
  motionProfile: string;
  iconSet: string;
  soundPackId: string;
  dialogueTone: string;
  allowedComponents: string[];
}
```

### أمثلة Chapters مستقبلية

- Chapter 01: أسبوع امتحانات الهندسة.
- Chapter 02: شغل الصيف وخطوط المناطق الصناعية.
- Chapter 03: موسم العيد والزحمة والشنط.
- Chapter 04: خط سفر طويل مع تبديل الركاب والمواقف.
- Chapter 05: يوم المطر وتعطل الطريق.

كل Chapter يغيّر المحتوى والقواعد واللغة البصرية، لكنه يستخدم نفس:

- Transaction System.
- Ability System.
- Encounter System.
- Passenger System.
- Progression System.
- Save System.

---

## 12. Route وTrip Director

`RouteConfig` الحالي يجب أن يتحول إلى `TripDefinition` أكثر عمومية.

### Trip Definition

```ts
interface TripDefinition {
  id: string;
  chapterId: string;
  order: number;
  routeName: string;
  destination: string;
  fare: FareRule;
  initialWallet: WalletPolicy;
  passengerComposition: PassengerCompositionRules;
  encounterDirector: EncounterDirectorConfig;
  pacing: PacingConfig;
  goals: GoalDefinition[];
  failConditions: ConditionSpec[];
  rewardPolicy: RewardPolicy;
  briefing: ContentKey;
  summary: ContentKey;
}
```

### Encounter Director

بدل تشغيل كل event بــ`setTimeout` خاص، يكون لدينا مدير واحد:

```ts
interface EncounterDirectorConfig {
  pool: string[];
  minDelayMs: number;
  maxDelayMs: number;
  maxConcurrent: number;
  fairnessRules: FairnessRule[];
  guaranteedEncounters?: string[];
  excludedAfter?: Record<string, string[]>;
}
```

الـDirector يضمن أن:

- لا تتكدس الأحداث.
- كل مشوار يحتوي على مواقف تعليمية مقصودة.
- الأحداث الصعبة لا تظهر قبل تعليم اللاعب.
- نفس seed يعطي نفس sequence.
- محتوى Chapter يمكنه تغيير pacing بدون نسخ scheduler.

---

## 13. الاقتصاد والـReward System

يجب فصل الموارد عن المكافآت.

### الموارد المقترحة

- `pocketEgp` مصروف اللاعب.
- `goodwill` سمعة الجدعنة.
- `patience` ضغط الركاب والسواق.
- `driverMood` حالة السواق.
- `clarity` وضوح القراءة أثناء الكاسيت أو الفوضى.
- `attention` مورد اختياري في Chapters متقدمة.
- `chapterTokens` موارد خاصة بChapter عند الحاجة.

### Reward Policy

المكافأة يجب أن تعتمد على:

- نسبة الأجرة المحصلة.
- دقة الباقي.
- عدد الورق المقطوع المقبول بالخطأ.
- عدد الركاب المتأخرين.
- حالة أجرة اللاعب.
- الـcombos.
- حسن استخدام الموارد.
- زمن المشوار، مع عدم معاقبة اللاعب على القراءة في الوضع الهادئ.

### حماية من الاستغلال

- الإنهاء المبكر = حالة لها نتيجة، وليس مكافأة افتراضية.
- لا توجد مكافأة لمشوار لم يحقق الحد الأدنى من أهدافه.
- كل Reward يجب أن يمر بـ`RewardSystem` واحد.
- لا يجوز لأي UI button إضافة نقود مباشرة.
- يجب تسجيل سبب كل تغيير في الموارد داخل `ResourceLedger`.

---

## 14. UI/UX Architecture

### Screens

- Main Menu.
- Chapter Hub.
- Briefing.
- Trip.
- Handoff.
- Shop.
- Chapter Summary.
- Settings.

### مكونات Trip Screen

- `WindshieldHud`
- `PassengerMap`
- `PassengerGroupCard`
- `ActiveTransactionTray`
- `WalletDrawer`
- `AbilityBar`
- `EncounterPanel`
- `ToastStack`
- `ComboFeedback`
- `PauseOverlay`
- `AccessibilityControls`

كل مكون يأخذ View Model من selectors. لا يقرأ domain state كاملًا، ولا ينفذ business rule.

### Selectors

```ts
const selectActiveTransaction = (state: GameState) => ...;
const selectAvailableAbilities = (state: GameState) => ...;
const selectVisibleEncounters = (state: GameState) => ...;
const selectWalletView = (state: GameState) => ...;
const selectTripScore = (state: GameState) => ...;
```

بهذا يمكن تغيير شكل الشاشة بدون تغيير اللعبة، ويمكن عمل mobile layout أو controller layout بنفس الأنظمة.

### UX Rules

- كل زر يوضح الحالة الحالية والـcooldown والـcost.
- كل قرار خطر يوضح أثره المتوقع بدون كشف كل شيء.
- رسائل الميمز لا تغطي القرار الأساسي.
- وضع القراءة الهادئ يوقف ضغط الوقت عند الحاجة.
- الإشعارات لا تعتمد على toast واحد يتم استبداله بآخر.
- يجب أن تكون كل المواقف قابلة للفهم بدون صوت.
- يجب أن يظهر سبب أي خصم في patience أو goodwill.

---

## 15. Audio وVisual Feedback

نحتاج Audio/Feedback Bus بدل استدعاء `soundEngine` من كل مكان.

```ts
interface FeedbackEvent {
  type: 'sound' | 'voice' | 'vfx' | 'screen_shake' | 'toast' | 'haptic';
  cueId: string;
  priority: number;
  dedupeKey?: string;
}
```

الـdomain يصدر Event مثل `SPEED_BUMP_TRIGGERED`. الـfeedback layer يقرر

- الصوت.
- الرسوم.
- الاهتزاز على الموبايل لاحقًا.
- الرسالة.

نحتفظ بمحرك Web Audio الحالي كـadapter، لكن لا يكون Singleton معروفًا داخل domain.

---

## 16. Storage وSave Migrations

```ts
interface SaveFile {
  schemaVersion: number;
  profile: PlayerProgressionState;
  chapterProgress: Record<string, ChapterProgress>;
  settings: SettingsState;
  lastRun?: RunSummary;
}
```

كل تغيير في الشكل يضيف Migration

```text
v1 → v2 → v3 → v4
```

ويجب اختبار:

- save قديم.
- save ناقص.
- values غير صحيحة.
- localStorage غير متاح.
- reset progress.
- import/export save عند الحاجة.

---

## 17. Seeded Randomness وReplay

نستخدم RNG interface

```ts
interface RandomSource {
  next(): number;
  pick<T>(items: T[]): T;
  shuffle<T>(items: T[]): T[];
}
```

- كل مشوار يأخذ seed.
- `tripGenerator`, quotes, encounter director تستخدم نفس المصدر.
- نتيجة المشوار تحفظ seed.
- Debug mode يسمح بإعادة نفس المشوار.
- Bugs الناتجة عن event timing تصبح قابلة لإعادة الإنتاج.

---

## 18. Content Authoring Pipeline

### المرحلة الأولى

نستمر في TypeScript Definitions حتى تثبت الـschemas.

### المرحلة الثانية

ننقل المحتوى إلى JSON أو YAML مع schema validation، بحيث يستطيع كاتب المحتوى تعديل:

- الحوار.
- قيم الركاب.
- المواقف.
- الـweights.
- المكافآت.
- القواعد.

بدون تعديل domain code.

### Content Linter

يفحص تلقائيًا:

- IDs مكررة.
- References غير موجودة.
- Chapter يشير إلى Route غير موجود.
- Ability تستخدم Effect غير معروف.
- Encounter بلا choices.
- Combo يستعمل tags غير موجودة.
- قيم صبر أو مكافآت غير منطقية.
- Audio cue غير موجود.
- Theme ناقص tokens.
- محتوى غير قابل للوصول.

### Naming Convention

```text
chapter.exam-week
route.chapter01.ramses-9
encounter.fare.torn-bill
ability.social.ask-for-change
ability.tool.coffee-alertness
combo.cassette-and-fare
passenger.sleeper.headphones
sound.cassette.festival
```

---

## 19. Testing Strategy

### Unit Tests

لأن domain سيكون pure TypeScript، نختبره بدون Browser.

- حساب الأجرة.
- حساب الباقي.
- تجميع أجرة مجموعة.
- الورق المقطوع.
- حالات الراكب.
- cooldowns.
- شروط الـAbility.
- Effect resolution.
- Encounter lifecycle.
- Combo detection.
- Reward policy.
- Save migrations.

### Property Tests

- لا ينتج النظام باقيًا سالبًا.
- مجموع فئات الباقي يساوي المطلوب.
- لا تختفي نقود من wallet بدون Ledger entry.
- كل Trip generated قابل للحل وفق rules.
- seed نفسه يعطي نفس trip.

### Scenario Tests

كل سيناريو عبارة عن Commands وExpected Events

```text
START_TRIP
→ SELECT_GROUP
→ COLLECT_PAYMENT
→ STAGE_DENOMINATION × n
→ SUBMIT_CHANGE
→ EXPECT PAYMENT_SETTLED
```

سيناريوهات إلزامية

- مشوار سهل كامل.
- راكب يدفع ورقة كبيرة.
- مجموعة ركاب.
- ورقة مقطوعة مرفوضة.
- سؤال فكة ينجح.
- سؤال فكة يفشل.
- راكب نايم.
- مطب وسقوط عملة.
- نفر زيادة.
- نسيان أجرة اللاعب.
- إنهاء مبكر.
- patience يصل صفرًا.
- cooldown يمنع spam.

### Integration Tests

تختبر اتصال `GameController` مع adapters وselectors.

### E2E Tests

Playwright smoke tests

- فتح اللعبة.
- اختيار Chapter.
- بدء مشوار.
- تنفيذ transaction.
- pause/resume.
- handoff.
- شراء ability.
- إعادة تحميل الصفحة مع حفظ التقدم.

### Balance Simulation

تشغيل آلاف المشاوير ب seeds مختلفة وقياس

- متوسط نسبة النجاح.
- الوقت.
- المكافأة.
- تكرار الأحداث.
- احتمالية التعثر في الفكة.
- ظهور الـcombos.

---

## 20. Game Development Life Cycle

### Phase 0 — Alignment and Scope

**الهدف** تثبيت ما الذي نبنيه قبل أي refactor.

**المخرجات**

- One-page vision.
- Core fantasy.
- Player promise.
- target platform.
- تعريف أول Chapter.
- قائمة ما يدخل وما لا يدخل في النسخة التالية.
- Definition of Done.

**Gate** لا نبدأ production features قبل اعتماد الـscope.

### Phase 1 — Game Bible and System Design

**الهدف** تحويل الفكرة إلى rules قابلة للبناء.

**المخرجات**

- Core loop.
- Game state model.
- Resources.
- transaction rules.
- passenger rules.
- encounters.
- abilities.
- combos.
- progression.
- reward economy.
- chapter/theme model.
- accessibility and UX rules.
- technical architecture.

**Gate** كل feature جديدة يمكن وضعها داخل system موجود، ولا تحتاج special case في `App`.

### Phase 2 — Foundation Refactor

**الهدف** فصل اللعبة الحالية بدون تغيير التجربة أكثر من اللازم.

**التنفيذ**

1. إضافة tests للـmoney والـtrip generator.
2. تعريف `GameState`.
3. إنشاء `GameController`.
4. نقل transaction logic إلى domain.
5. نقل patience وtimers إلى `GameClock`.
6. إدخال seeded RNG.
7. نقل save إلى repository ومigrations.
8. جعل React يقرأ selectors فقط.
9. الحفاظ على النسخة الحالية كـvertical slice regression target.

**Gate** نفس المشوار الأساسي يعمل قبل وبعد refactor.

### Phase 3 — Core Systems

**الهدف** بناء systems عامة قبل إضافة محتوى كثير.

**الأنظمة**

- Wallet and Transaction System.
- Passenger State Machine.
- Encounter System.
- Ability and Effect System.
- Combo System.
- Progression System.
- Reward and Ledger System.
- Audio/Feedback Bus.
- Chapter and Theme Loader.

**Gate** إضافة Power-up تجريبي جديد تتم من Definition فقط مع أقل تدخل في الكود.

### Phase 4 — Content Authoring Pipeline

**الهدف** جعل إضافة المحتوى عملية منظمة.

**المخرجات**

- Content schemas.
- Registry.
- IDs convention.
- content linter.
- example content pack.
- validation errors واضحة.
- authoring guide للكاتب والمصمم.

**Gate** إضافة 3 مواقف جديدة و2 Power-ups بدون تعديل core systems.

### Phase 5 — Vertical Slice Chapter 01

**الهدف** بناء مشوار أو Chapter صغير مكتمل من أول الشاشة حتى النتيجة.

**يجب أن يحتوي على**

- Briefing.
- خط واحد.
- 3 Passenger archetypes.
- 3 Encounters.
- 2 Abilities.
- Combo واحد.
- Theme مكتمل.
- Audio feedback.
- Handoff.
- Save/progression.
- Automated smoke test.

**Gate** شخص جديد يستطيع لعبه وفهمه بدون شرح شفهي.

### Phase 6 — Chapter Production

**الهدف** إنتاج بقية الخطوط والمواقف من خلال الـpipeline.

**كل Chapter يمر بمراحل**

1. Theme brief.
2. Narrative beat sheet.
3. System mapping.
4. Content definitions.
5. Dialogue/audio pass.
6. Art/UI pass.
7. Playtest.
8. Balance pass.
9. Regression tests.
10. Chapter lock.

### Phase 7 — Alpha

يجب أن تكون كل الأنظمة والـchapters المطلوبة موجودة ويمكن الوصول إلى نهاية اللعبة. في هذه المرحلة نوقف إضافة systems كبيرة ونركز على الإصلاح والتكامل.

### Phase 8 — Beta and Release Candidate

- balance.
- usability.
- performance.
- mobile layout.
- save migration.
- audio fallback.
- accessibility.
- deployment.
- crash/error monitoring.

### Phase 9 — Post-launch Content

إضافة Chapter جديد يجب أن تكون دورة محتوى منفصلة، مع عدم تعديل core إلا عند ظهور احتياج عام يتكرر في أكثر من Chapter.

---

## 21. Refactor Plan للنسخة الحالية

### Sprint 1 — حماية السلوك الحالي

- إضافة test runner.
- اختبارات `money.ts`.
- اختبارات `tripGenerator.ts`.
- اختبار يمنع مكافأة الإنهاء المبكر.
- توثيق current behavior.
- إصلاح README المتأخر.

### Sprint 2 — إخراج الـdomain من App

- إنشاء `TripRuntimeState`.
- إنشاء `transactionSystem`.
- إنشاء `passengerSystem`.
- إنشاء `gameClock`.
- نقل handoff إلى `rewardSystem`.

### Sprint 3 — Commands and Events

- `GameCommand`.
- `GameEvent`.
- `GameController`.
- selectors.
- تحويل أزرار UI إلى commands.

### Sprint 4 — Generic Encounters

- تعريف encounter schema.
- نقل الكاسيت والمطب والورقة المقطوعة إلى encounters.
- إزالة flags الخاصة تدريجيًا.

### Sprint 5 — Generic Abilities

- تعريف ability/effect schema.
- نقل سؤال الفكة والكشك إلى ability system.
- إضافة Coffee كاختبار عام.

### Sprint 6 — Chapter and Theme

- `ChapterManifest`.
- `ThemeManifest`.
- Chapter Hub.
- route content داخل Chapter.

### Sprint 7 — Content Tools and QA

- content linter.
- scenario fixtures.
- Playwright smoke suite.
- balance simulation.
- debug overlay للـseed والـstate والـevents.

---

## 22. Definition of Done لأي Feature جديدة

لا تعتبر أي Feature مكتملة إلا إذا كان لديها

- تعريف تصميمي واضح.
- owner system معروف.
- data definition منفصلة عن UI.
- state transitions محددة.
- resources التي تؤثر عليها معروفة.
- cooldown أو limits إذا لزم.
- feedback صوتي أو بصري أو نصي.
- failure case.
- interaction مع save/progression إن وجدت.
- unit tests للقاعدة.
- scenario test للتدفق.
- mobile/accessibility consideration.
- content ID.
- عدم وجود special case جديد داخل `App` إلا بمبرر مكتوب.

---

## 23. Definition of Done لإضافة Chapter

- Chapter manifest.
- Theme manifest.
- Story beats.
- routes.
- passenger pool.
- encounter pool.
- ability pool.
- combo pool.
- dialogue pack.
- audio/visual cues.
- progression and unlocks.
- chapter rewards.
- chapter summary and ending.
- content lint pass.
- scenario tests.
- playtest report.
- balance report.
- accessibility review.

---

## 24. مبادئ يجب ألا نكسرها

1. لا نضيف feature بكود خاص إذا كانت تنتمي إلى نظام عام.
2. لا تجعل React مصدر الحقيقة للـgameplay.
3. لا تربط الصوت أو الرسوم مباشرة بمنطق الحساب.
4. لا تستخدم `Math.random()` داخل domain.
5. لا تحفظ runtime state في نفس شكل content definitions.
6. لا نضيف Chapter جديدًا عن طريق نسخ `App` أو نسخ route logic.
7. كل تغيير في الاقتصاد يمر عبر Reward System وLedger.
8. كل موقف جديد يجب أن يشرح ما الذي يراه اللاعب وما قراره وما ثمنه.
9. كل نظام جديد يجب أن يكون له test مستقل.
10. كل محتوى جديد يجب أن يكون قابلًا للاكتشاف والتحقق بواسطة Content Linter.

---

## 25. معيار النجاح الحقيقي

نعتبر architecture ناجحة عندما نستطيع تنفيذ الطلبات التالية بدون إعادة كتابة قلب اللعبة

- إضافة Power-up جديد بخصائص وتأثيرات وcooldown.
- إضافة obstacle جديد بثلاث اختيارات ونتائج مختلفة.
- إضافة Passenger archetype جديد.
- إنشاء Combo من أحداث سابقة.
- إضافة route داخل Chapter موجود.
- إضافة Chapter جديد بTheme وأصوات وحوارات وقواعد مختلفة.
- تغيير شكل الـHUD بدون تغيير الـdomain.
- تشغيل نفس المشوار بنفس seed لإعادة bug.
- تشغيل unit tests بدون Browser.
- تحويل اللعبة لاحقًا إلى mobile wrapper أو Engine آخر مع الاحتفاظ بالـdomain rules.

---

## 26. مراجع التفكير المعماري

- [Unity — Create modular game architecture with ScriptableObjects](https://unity.com/resources/create-modular-game-architecture-scriptableobjects-unity-6)
- [Unity — Modular architecture, separation of concerns, events, and minimizing singletons](https://unity.com/how-to/get-started-with-scriptableobjects-demo)
- [Epic Games — Gameplay Ability System overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/understanding-the-unreal-engine-gameplay-ability-system)
- [Godot — Signals for decoupling game objects](https://docs.godotengine.org/en/stable/getting_started/step_by_step/signals.html)
- [Ubisoft — Creative process and production phases](https://www.ubisoft.com/en-us/company/how-we-make-games/creative-process)
- [Unity — Testing and quality assurance in game development](https://unity.com/how-to/testing-and-quality-assurance-tips-unity-projects)


---

## 27. Online وMobile وDaily Challenge

هذه المتطلبات تغير المعمارية من لعبة محلية فقط إلى لعبة **local-first with online services**.

سنفصل بين ثلاثة أشياء مختلفة

1. اللعب المحلي داخل مشوار.
2. Daily Challenge موحد لكل اللاعبين.
3. Real-time Multiplayer حقيقي داخل نفس المشوار.

النسخة الأولى لا تحتاج Real-time Multiplayer. المطلوب أولًا هو منافسة asynchronous، حيث يلعب كل لاعب نفس التحدي ويرسل نتيجته إلى Leaderboard. هذا يعطي قيمة أونلاين كبيرة بتكلفة وتعقيد أقل، ويترك الباب مفتوحًا للـmultiplayer الحقيقي بعد إثبات أن الـdaily loop ممتع.

### قرار مهم

الـdomain engine يجب أن يعمل بنفس القواعد على Web وMobile وServer Validator. لا نضع منطق حساب النتيجة داخل React أو داخل Capacitor.

```text
Game Domain Engine
        |
Web Adapter       Mobile Adapter       Server Validator
        |
Local Storage    Native Storage       Database / Leaderboards
```

---

## 28. Daily Challenge Architecture

### Daily Challenge Definition

```ts
interface DailyChallengeDefinition {
  id: string;
  dateKey: string;
  timezone: string;
  startsAt: string;
  endsAt: string;
  contentVersion: string;
  rulesetVersion: string;
  seed: number;
  tripDefinitionId: string;
  modifiers: ChallengeModifier[];
  scoringPolicyId: string;
  attemptPolicy: {
    maxAttemptsPerDay: number;
    allowPracticeBeforeSubmit: boolean;
  };
  leaderboardId: string;
}
```

### لماذا نحتاج contentVersion وrulesetVersion؟

حتى لا تتغير نتيجة التحدي القديم عندما نعدل كود اللعبة أو نغير قيم الـeconomy. كل Daily Challenge يجب أن يظل قابلًا للتحقق بنفس النسخة التي بدأ بها.

### دورة التحدي

```text
Server publishes challenge
        ↓
Client downloads definition and seed
        ↓
Player plays locally
        ↓
Client records commands and result trace
        ↓
Server validates the run
        ↓
Server accepts score and updates leaderboard
```

### Scoring

لا نرسل رقمًا عشوائيًا من العميل ونصدقه. النتيجة تتكون من بيانات قابلة للتحقق

- challenge ID.
- content version.
- ruleset version.
- seed.
- command log أو replay hash.
- elapsed time.
- accuracy.
- collected fare.
- penalties.
- combos.
- final score.

في أي منافسة، لا يجب الاعتماد على أن العميل هو من يكتب الإحصائية النهائية. توصي وثائق PlayFab بعدم نشر الإحصائيات التنافسية من العميل مباشرة، لأن ذلك يسمح بإرسال scores مصطنعة. genui{"citation":{"ref":"turn149518958search1"}}

### Daily Challenge Leaderboard

```ts
interface LeaderboardEntry {
  leaderboardId: string;
  challengeId: string;
  playerId: string;
  score: number;
  accuracy: number;
  timeMs: number;
  comboCount: number;
  submittedAt: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  tieBreakValue: number;
}
```

ترتيب اللاعبين يكون واضحًا وثابتًا

1. أعلى score.
2. أعلى accuracy.
3. أقل وقت.
4. وقت submission الأقدم عند التعادل الكامل.

خدمات Leaderboard الحديثة تدعم versioning للترتيبات، tie-breaking، وmetadata لكل صف. هذه خصائص نحتاجها عندما يصبح لدينا Daily Challenges متعددة الإصدارات. genui{"citation":{"ref":"turn149518958search6"}}

---

## 29. Online Service Boundaries

نحتاج interfaces واضحة حتى نستطيع تغيير مزود الخدمة لاحقًا.

```ts
interface OnlineGameService {
  getDailyChallenge(dateKey: string): Promise<DailyChallengeDefinition>;
  submitRun(run: RunSubmission): Promise<SubmissionResult>;
  getLeaderboard(query: LeaderboardQuery): Promise<LeaderboardPage>;
  getMyRank(query: LeaderboardQuery): Promise<PlayerRank | null>;
  getProfile(): Promise<RemoteProfile>;
  syncProgress(progress: ProgressPatch): Promise<SyncResult>;
}
```

### الخدمات الخلفية المطلوبة

- Authentication.
- Player profile.
- Daily Challenge catalog.
- Run submission.
- Score validation.
- Leaderboard.
- Content version registry.
- Anti-cheat flags.
- Analytics.
- Remote configuration.

### اختيار الـbackend

في مرحلة الـMVP نختار خدمة managed بدل بناء backend كامل من الصفر. الخيارات المرشحة تكون PlayFab أو Supabase أو Firebase مع API مخصص، لكن نستخدم interface موحد داخل المشروع.

Firebase App Check يمكنه إرفاق attestation بالطلبات ورفض الطلبات التي لا تأتي من عميل مصرح، لكنه طبقة حماية إضافية وليس بديلًا عن server-side score validation. genui{"citation":{"ref":"turn149518958search0"}}

---

## 30. Anti-Cheat Design

لا نحتاج نظامًا مبالغًا فيه في أول يوم، لكن لا يجب أن نصمم leaderboard غير قابل للحماية.

### المستوى الأول

- Authentication.
- server-issued challenge ID.
- seed لا يختاره اللاعب.
- content version ثابت.
- rate limits.
- حد للمحاولات.
- منع submission خارج نافذة التحدي.

### المستوى الثاني

- تسجيل command log.
- replay hash.
- server-side deterministic replay.
- رفض command sequence غير قانونية.
- التحقق من الزمن الأدنى الممكن.
- التحقق من economy invariants.

### المستوى الثالث

- App Check أو device attestation.
- anomaly detection.
- review queue للـscores غير الطبيعية.
- فصل leaderboard الرسمي عن leaderboard التجريبي.

### قاعدة أساسية

الـclient يعرض النتيجة، لكنه لا يملك سلطة اعتمادها.

---

## 31. Multiplayer Roadmap

### Stage A — Local Prototype

- مشوار محلي.
- حفظ محلي.
- لا حساب مطلوب.

### Stage B — Daily Challenge

- نفس المشوار لكل اللاعبين.
- score submission.
- leaderboard يومي.
- personal best.

### Stage C — Ghost Runs

اللاعب يرى replay أو ghost لأفضل لاعب أو لصديق، بدون أن يشارك معه داخل نفس المشوار.

### Stage D — Social Competition

- تحديات أصدقاء.
- مشاركة النتيجة.
- مجموعات صغيرة.
- weekly leaderboard.

### Stage E — Real-time Multiplayer

نبحثه فقط بعد إثبات أن اللعبة المحلية والـdaily challenge ناجحان.

أشكال ممكنة

- لاعبان يتعاملان مع نفس المشوار ويتقاسمان المهام.
- لاعب يجمع الأجرة ولاعب يدير الفكة.
- مواقف متزامنة بين عربيتين.
- منافسة مباشرة على نفس السيناريو.

Real-time Multiplayer سيحتاج networking model وsession authority وlatency handling وreconnection، لذلك لا نخلطه مع leaderboard architecture من البداية.

---

## 32. Mobile Architecture

### المسار المقترح

نبدأ بـWeb prototype، ثم نستخدم Capacitor لتغليف نسخة الويب كتطبيق Android وiOS مع إبقاء الـdomain مستقلًا.

Capacitor مصمم لإضافة runtime native إلى Web App موجود، مع دعم Web وAndroid وiOS من نفس المشروع، ويسمح بإضافة native plugins عند الحاجة. genui{"citation":{"ref":"turn149518958search3"}}

### ما يجب ألا يحدث

- لا نضع Capacitor APIs داخل `core`.
- لا نربط local notifications أو haptics مباشرة بـ`App.tsx`.
- لا نفترض أن storage أو audio يعملان بنفس الطريقة على Web وMobile.

### Platform Adapter

```ts
interface PlatformServices {
  storage: StorageAdapter;
  audio: AudioAdapter;
  haptics: HapticsAdapter;
  notifications: NotificationAdapter;
  connectivity: ConnectivityAdapter;
  appAttestation?: AppAttestationAdapter;
}
```

### Mobile requirements

- Portrait-first layout.
- لمس مريح للأزرار.
- safe areas.
- أحجام نص قابلة للقراءة.
- دعم الأجهزة الضعيفة.
- حفظ offline.
- retry عند انقطاع الشبكة.
- عدم فقدان المشوار عند backgrounding.
- audio mute مستقل.
- haptics اختيارية.
- notifications للـDaily Challenge.
- مزامنة progress بدون الكتابة فوق نتيجة أحدث.

### Offline Daily Challenge

يستطيع اللاعب تحميل تحدي اليوم واللعب بدون اتصال، لكن submission يحتاج اتصالًا لاحقًا. يجب تخزين:

- challenge definition.
- seed.
- command log.
- result trace.
- local submission status.

---

## 33. Art Direction System

الـart direction ليست مرحلة تجميلية تأتي بعد البرمجة. هي نظام يجب أن يرتبط بالـChapter وTheme وAsset Manifest من البداية.

### Art Direction Bible

يجب أن تحتوي على

- الفكرة البصرية الأساسية.
- ما الذي يجعل العالم مصريًا بدون استخدام رموز سياحية عامة فقط.
- شكل الميكروباص من الداخل.
- خامات المقاعد والأبواب والشبابيك والتابلوه.
- palette أساسية وفرعية.
- typography.
- character silhouettes.
- proportions.
- icon language.
- lighting mood.
- motion language.
- sound identity.
- الممنوعات البصرية.

### الهوية المصرية المطلوبة

نبحث عن مصر اليومية داخل المواصلات

- ترتيب الكنبة.
- البلاستيك والجلد الصناعي والحديد المطلي.
- استيكرات الخط والتعريفة.
- السبحة المعلقة.
- التابلوه المعدل يدويًا.
- أكياس ومعلقات الركاب.
- زجاج عليه آثار الاستخدام.
- اختلاف الخطوط بين القاهرة والأقاليم.
- لغة الراكب والسواق.
- نبرة الجدال والجدعنة والكسوف.

نتجنب بناء الهوية على الأهرامات والجمال والخط العربي العام فقط، لأن اللعبة عن الحياة اليومية المعاصرة.

### Theme Manifest

```ts
interface ThemeManifest {
  id: string;
  chapterId: string;
  palette: ColorTokens;
  typography: TypographyTokens;
  surfaces: SurfaceTokens;
  iconography: IconographyTokens;
  motion: MotionTokens;
  audioPackId: string;
  languagePackId: string;
  assetManifestId: string;
}
```

### Chapter Art Packs

كل Chapter يملك

- palette مختلفة.
- خامات وإضاءة مختلفة.
- background scenes.
- passenger wardrobe pack.
- driver dashboard pack.
- route signage.
- UI accents.
- soundscape.
- language tone.

لكن المكونات العامة مثل wallet وseat map وtransaction tray تعاد استخدامها عبر themes.

---

## 34. Language Direction

نحتاج Language Bible منفصلة عن الـArt Bible.

### تشمل

- اللهجة الأساسية.
- درجة العامية.
- الفرق بين كلام السواق والراكب والطالب.
- عبارات متكررة قابلة لإعادة الاستخدام.
- حدود الإفيه.
- كلمات لا نستخدمها.
- تجنب التنميط أو الإهانة غير المقصودة.
- كتابة الأرقام والجنيه والنصف جنيه.
- punctuation واتجاه RTL.
- ترجمة إنجليزية مستقبلية بدون قتل النكتة.

### Dialogue Data

```ts
interface DialogueLine {
  id: string;
  speakerId: string;
  textAr: string;
  textEn?: string;
  tone: 'comic' | 'angry' | 'helpful' | 'awkward' | 'urgent';
  tags: string[];
  audioCue?: string;
}
```

الـdialogue لا يكتب داخل component، بل يمر من dialogue registry حتى يمكن تغييره وترجمته وربطه بالـcontext.

---

## 35. Asset Pipeline

```text
Art brief
  ↓
Reference board
  ↓
Style exploration
  ↓
Approved visual language
  ↓
Reusable asset library
  ↓
Theme integration
  ↓
Mobile and accessibility QA
```

### Asset Manifest

```ts
interface AssetManifest {
  id: string;
  assets: AssetEntry[];
}

interface AssetEntry {
  id: string;
  kind: 'sprite' | 'illustration' | 'icon' | 'background' | 'audio' | 'font';
  sourcePath: string;
  license: string;
  variants?: string[];
  fallbackId?: string;
  preload?: boolean;
}
```

بهذا لا يضع المطور مسار صورة أو صوت داخل feature logic، ويمكن تغيير الـart pack بدون تغيير النظام.

---

## 36. GDLC بعد إضافة Online وMobile وArt

### Pre-production

- game vision.
- architecture.
- online scope.
- mobile scope.
- art bible.
- language bible.
- chapter bible.

### Prototype

- core fare loop.
- one encounter.
- one ability.
- one theme test.
- one responsive mobile layout.

### Vertical Slice

- Chapter صغير مكتمل.
- art direction مقفولة لهذا الـslice.
- Daily Challenge يعمل end-to-end.
- نتيجة قابلة للتحقق.
- leaderboard تجريبي.
- build Web وموبايل تجريبي.

### Production

- بناء الأنظمة العامة.
- إنتاج content packs.
- إنتاج art assets.
- إنتاج dialogue/audio.
- daily challenge catalog.
- mobile platform integration.

### Alpha

- كل الـsystems موجودة.
- كل الـchapters قابلة للوصول.
- online services تعمل.
- لا توجد features أساسية ناقصة.
- يبدأ التركيز على balance والأداء.

### Beta

- لا نضيف systems كبيرة.
- نصلح bugs.
- نراجع accessibility.
- نراجع art consistency.
- نختبر leaderboard integrity.
- نختبر mobile devices.

---

## 37. Release Gates الجديدة

### Gate 1 — Core Gate

- مشوار ممتع محليًا.
- transaction rules ثابتة.
- لا exploitation واضح.

### Gate 2 — Architecture Gate

- Power-up جديد يضاف عبر Ability System.
- Obstacle جديد يضاف عبر Encounter System.
- لا special case جديد داخل `App`.

### Gate 3 — Art Gate

- Theme له identity واضحة.
- UI وcharacters وenvironment ينتمون لنفس اللغة.
- لا assets placeholder في الـvertical slice.

### Gate 4 — Online Gate

- Daily Challenge موحد.
- score validation.
- leaderboard versioning.
- rate limits.
- rejected submission flow.

### Gate 5 — Mobile Gate

- responsive Web.
- Android build.
- iOS build عند توفر بيئة البناء.
- offline save.
- network retry.
- audio and safe-area QA.

### Gate 6 — Release Candidate

- regression suite خضراء.
- balance report.
- performance budget.
- content version locked.
- save migration tested.
- privacy and account flows reviewed.

---

## 38. المخاطر التي يجب إدارتها

### خطر إضافة Multiplayer مبكرًا

قد يستهلك وقتًا كبيرًا قبل التأكد من أن الـcore loop ممتع. الحل هو Daily Challenge وLeaderboard أولًا.

### خطر الثقة في client score

أي لاعب يستطيع تعديل JavaScript أو request. الحل هو replay validation وserver authority.

### خطر تغليف prototype كتطبيق بدون mobile UX

نسخة Web داخل wrapper ليست تلقائيًا تجربة Mobile جيدة. الحل هو responsive/mobile pass مستقل.

### خطر Art جميل بدون نظام

قد تظهر كل شاشة بأسلوب مختلف. الحل هو Art Bible وTheme tokens وAsset Manifest.

### خطر بناء backend يلتصق بالـdomain

تغيير مزود الخدمة يصبح مؤلمًا. الحل هو `OnlineGameService` interface وadapters.

---

## 39. القرار التنفيذي المحدث

نحن لا نبني لعبة Web ثم نفكر لاحقًا في Mobile وOnline. نحن نبني **Core Game Engine قابلًا للعمل محليًا وعلى Web وعلى Mobile وعلى Server Validator**، ثم نضيف adapters لكل منصة.

الأولوية ليست إضافة multiplayer real-time الآن. الأولوية هي

1. Core loop قوي.
2. Architecture قابلة للتوسع.
3. Daily Challenge deterministic.
4. Leaderboard موثوق.
5. Art وLanguage identity واضحة.
6. Mobile-ready presentation.
7. ثم Multiplayer الحقيقي إذا أثبتت البيانات أن التجربة تستحقه.

---

## 40. المراجع الإضافية

- [Firebase App Check](https://firebase.google.com/docs/app-check)
- [PlayFab player statistics and client score security](https://docs.xbox.com/services/playfab/community/leaderboards/tournaments-leaderboards/using-player-statistics)
- [PlayFab Leaderboards overview](https://docs.xbox.com/services/playfab/community/leaderboards)
- [Capacitor documentation](https://capacitorjs.com/docs)

