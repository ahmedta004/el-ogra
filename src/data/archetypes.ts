import type { ArchetypeId, PassengerArchetype, SeatPosition } from '../types/game';

export const CABIN_SEATS: SeatPosition[] = [
  // Row 0: Front cabin next to driver
  { seatIndex: 0, row: 0, col: 0, label: 'الكابينة (شباك)', isFrontCabin: true },
  { seatIndex: 1, row: 0, col: 1, label: 'الكابينة (نص)', isFrontCabin: true },

  // Row 1: Behind driver (Player's cursed row!)
  { seatIndex: 2, row: 1, col: 0, label: 'كريم (أنت)', isPlayerSeat: true },
  { seatIndex: 3, row: 1, col: 1, label: 'جنب كريم', isHelperSeat: true },
  { seatIndex: 4, row: 1, col: 2, label: 'الكرسي القلاب', isFoldingSeat: true },

  // Row 2
  { seatIndex: 5, row: 2, col: 0, label: 'صف ٢ يمين' },
  { seatIndex: 6, row: 2, col: 1, label: 'صف ٢ نص' },
  { seatIndex: 7, row: 2, col: 2, label: 'صف ٢ باب' },

  // Row 3
  { seatIndex: 8, row: 3, col: 0, label: 'صف ٣ يمين' },
  { seatIndex: 9, row: 3, col: 1, label: 'صف ٣ نص' },
  { seatIndex: 10, row: 3, col: 2, label: 'صف ٣ شباك' },

  // Row 4: Back bench ("الكنبة الأخيرة")
  { seatIndex: 11, row: 4, col: 0, label: 'الكنبة (يمين)' },
  { seatIndex: 12, row: 4, col: 1, label: 'الكنبة (نص)' },
  { seatIndex: 13, row: 4, col: 2, label: 'الكنبة (شباك)' },
];

export const EGYPTIAN_NAMES: Record<ArchetypeId, string[]> = {
  friendly_student: ['يوسف', 'مصطفى', 'أحمد هندسة', 'عمر', 'سيف'],
  sleeper: ['طارق التعبان', 'رامي مطبق', 'وليد سهران', 'كريم تاني'],
  big_bill_kabini: ['أستاذ حاتم', 'بيه شريف', 'عمرو كاش', 'أستاذ مدحت'],
  rushed_employee: ['أستاذ مجدي', 'أستاذ أيمن', 'هاني موظف', 'أستاذ سامح'],
  kind_hajja: ['الحاجة أم أحمد', 'طنط سعاد', 'الحاجة فاطمة', 'أم كريم'],
  monakef: ['سعيد مناكفة', 'عادل جدال', 'باسم فصال', 'حنفي حكاية'],
  folding_seat_jumper: ['إسلام سريع', 'كابتن مينا', 'محمود قلاب', 'خالد مستعجل'],
  exact_changer: ['عم صبحي', 'أبو زياد', 'حسام فكة', 'عم رجب'],
};

export const ARCHETYPES: Record<ArchetypeId, PassengerArchetype> = {
  friendly_student: {
    id: 'friendly_student',
    title: 'طالب زميلك',
    shortTag: 'طالب',
    avatarVariant: 'friendly_student',
    accentColor: '#38bdf8',
    basePatience: 46,
    startsAsleepChance: 0.1,
    underpayChance: 0,
    earlyExitChance: 0.05,
    preferredBills: [10, 20, 5],
    payLines: [
      'خد يا هندسة {party} من {paid} ج، ربنا يعينك!',
      'أجرتي أهي يا صاحبي، {party} من {paid} ج.',
      'بالتوفيق في الاستاتيكا! {party} من {paid} ج لو سمحت.',
    ],
    waitingLines: [
      'براحتك يا زميلي لما تفك بس متنسانيش!',
      'لسه مستني باقي الـ {paid} ج يا هندسة.',
    ],
    settledLines: [
      'تسلم يا بطل!',
      'مية مية يا هندسة، بالتوفيق!',
    ],
    wrongChangeLines: [
      'يا عم راجع الحساب ده امتحان استاتيكا مأثر عليك!',
      'لأ يا صاحبي ده مش الباقي المظبوط!',
    ],
    sleepLines: ['مممم... المومنت بيساوي صفر... 💤'],
    underpayLines: [],
    earlyExitLines: ['على جنب يا أسطى! الحقني بالباقي يا صاحبي نازل!'],
  },
  sleeper: {
    id: 'sleeper',
    title: 'النائم في الخط',
    shortTag: 'نايم 💤',
    avatarVariant: 'sleeper',
    accentColor: '#818cf8',
    basePatience: 40,
    startsAsleepChance: 0.85,
    underpayChance: 0,
    earlyExitChance: 0.05,
    preferredBills: [20, 50, 10],
    payLines: [
      'آه معلش كنت سرحان... خد {party} من {paid} ج.',
      'إيه إحنا وصلنا؟! طب امسك {party} من {paid} ج.',
    ],
    waitingLines: [
      'أنا صاحي أهو... فين باقي الـ {paid} ج قبل ما أنام تاني؟',
      'يا هندسة هات الباقي عشان أنام مرتاح!',
    ],
    settledLines: [
      'حبيبي... تصبح على خير 💤',
      'أيوة كده... هرجع أكمّل نوم بقى.',
    ],
    wrongChangeLines: [
      'إيه ده؟ أنا نايم بس بعرف أعدّ يا أستاذ!',
      'لأ يا كابتن صحصح أنت، الحساب غلط!',
    ],
    sleepLines: ['خـرررر... 💤 (اضغط عشان تصحّيه!)'],
    underpayLines: [],
    earlyExitLines: ['يا لهوي عدّيت المحطة! هات الباقي بسرعة!!'],
  },
  big_bill_kabini: {
    id: 'big_bill_kabini',
    title: 'بتاع الـ ١٠٠ والـ ٢٠٠',
    shortTag: 'ورقة كبيرة 💸',
    avatarVariant: 'big_bill_kabini',
    accentColor: '#c084fc',
    basePatience: 36,
    startsAsleepChance: 0,
    underpayChance: 0,
    earlyExitChance: 0.15,
    preferredBills: [100, 50, 200],
    payLines: [
      'خد {party} من {paid} ج يا هندسة، معيش فكة خالص!',
      'امسك الـ {paid} ج دي.. {party} والباقي بسرعة لو سمحت.',
      'أصل الـ ATM مطلعش غير {paid} ج! {party} منها بقى.',
    ],
    waitingLines: [
      'فين باقي الـ {paid} ج يا أستاذ؟ هتأخر!',
      'يا ابني الورقة الكبيرة بتاعتي متضيعهاش!',
    ],
    settledLines: [
      'تمام، كتر خيرك يا هندسة.',
      'أيوة كده، شاطر والله.',
    ],
    wrongChangeLines: [
      'يا أستاذ عدّ كويس! دي {paid} جنيه مش لعبة!',
      'لأ الحساب مش مظبوط خالص، ركّز شوية!',
    ],
    sleepLines: [],
    underpayLines: [],
    earlyExitLines: ['على جنب يا أسطى! هات باقي الـ {paid} ج فوراً أنا نازل!!'],
  },
  rushed_employee: {
    id: 'rushed_employee',
    title: 'الموظف المستعجل',
    shortTag: 'مستعجل ⏱️',
    avatarVariant: 'rushed_employee',
    accentColor: '#fb923c',
    basePatience: 28,
    startsAsleepChance: 0,
    underpayChance: 0,
    earlyExitChance: 0.3,
    preferredBills: [50, 20, 100],
    payLines: [
      'بسرعة لو سمحت! {party} من {paid} ج عندي اجتماع!',
      'خد {party} من {paid} ج وهات الباقي حالاً!',
    ],
    waitingLines: [
      'يا أستاذ هنوصل وأنا لسه مخدتش الباقي!!',
      'انجز يا ابني باقي الـ {paid} ج فين؟!',
    ],
    settledLines: [
      'أخيراً! شكراً.',
      'تمام، على الله نلحق البصمة.',
    ],
    wrongChangeLines: [
      'إنت بتهزر؟! أنا مش فاضي، عدّ الفلوس عدل!',
      'الباقي غلط يا أستاذ، متعطلنيش!',
    ],
    sleepLines: [],
    underpayLines: [],
    earlyExitLines: ['يا أسطى على جنب هنا!! فين الباقي بسرعة يا ابني!!'],
  },
  kind_hajja: {
    id: 'kind_hajja',
    title: 'الحاجة الطيبة',
    shortTag: 'الست الطيبة 💛',
    avatarVariant: 'kind_hajja',
    accentColor: '#facc15',
    basePatience: 56,
    startsAsleepChance: 0,
    underpayChance: 0,
    earlyExitChance: 0,
    preferredBills: [10, 20, 50],
    payLines: [
      'ربنا ينجحك يا ابني، خد {party} من {paid} ج.',
      'الله يسترك يا حبيبي، {party} من {paid} ج على مهلك.',
    ],
    waitingLines: [
      'ولا يهمك يا ابني لما تفك بس، ربنا يعينك.',
      'براحتك خالص يا حبيبي مستنية الباقي.',
    ],
    settledLines: [
      'ربنا يفتحها في وشك وتجيب امتياز يا ابني! 💛',
      'تسلم إيدك يا بشمهندس!',
    ],
    wrongChangeLines: [
      'يا حبيبي راجعها تاني كده شكلك سرحت، ولا يهمك!',
      'لأ يا ابني دي مش مظبوطة، عدّها تاني على مهلك.',
    ],
    sleepLines: [],
    underpayLines: [],
    earlyExitLines: ['نازلة قدام الصيدلية يا ابني، هات الباقي لو سمحت.'],
  },
  monakef: {
    id: 'monakef',
    title: 'المناكف (بيفاصِل)',
    shortTag: 'مناكف 🤨',
    avatarVariant: 'monakef',
    accentColor: '#f43f5e',
    basePatience: 32,
    startsAsleepChance: 0,
    underpayChance: 0.78,
    earlyExitChance: 0.1,
    preferredBills: [10, 20, 5],
    payLines: [
      'خد {party} من {paid} ج أهي يا عمنا.',
      'أهو دفعتلك {paid} ج، مشي حالك بقى!',
    ],
    waitingLines: [
      'فين الباقي بتاعي يا أستاذ؟ مش هسيبلك ولا جنيه!',
      'متعملش نفسك ناسي الباقي!',
    ],
    settledLines: [
      'ماشي يا عم، حقك وحقي!',
      'كده الكلام المظبوط.',
    ],
    wrongChangeLines: [
      'يا سلااام! بتضحك عليا ولا إيه؟ هات الباقي صح!',
      'إوعى تكون فاكرني مش واخد بالي! الباقي غلط!',
    ],
    sleepLines: [],
    underpayLines: [
      'أنا نازل قبل الموقف بشارعين، كفاية دول يا عم!',
      'الأجرة كانت أرخص إمبارح، مش هدفع غير دول!',
    ],
    earlyExitLines: ['نزّلني هنا يا أسطى! وهات باقي فلوسي الأول!'],
  },
  folding_seat_jumper: {
    id: 'folding_seat_jumper',
    title: 'بتاع الكرسي القلاب',
    shortTag: 'نازل بدري 🚪',
    avatarVariant: 'folding_seat_jumper',
    accentColor: '#ec4899',
    basePatience: 29,
    startsAsleepChance: 0,
    underpayChance: 0,
    earlyExitChance: 0.55,
    preferredBills: [20, 50, 10],
    payLines: [
      'أنا قاعد على القلاب ونازل قريب! {party} من {paid} ج.',
      'امسك {party} من {paid} ج بس إنجز عشان نازل بعد المحطة دي!',
    ],
    waitingLines: [
      'هقفز من الباب دلوقتي فين الباقي؟!',
      'يا هندسة الباب بيتفتح، باقي الـ {paid} ج!',
    ],
    settledLines: [
      'سلاااام يا رجالة! 🚪',
      'شكراً يا هندسة، عدّوني أنزل!',
    ],
    wrongChangeLines: [
      'يا عم أنا نازل مستعجل، الباقي ده غلط!',
      'لأ لأ عدّ تاني بسرعة قبل ما السواق يمشي!',
    ],
    sleepLines: [],
    underpayLines: [],
    earlyExitLines: ['على جنب عند المخبز يا أسطى!! فين باقي الـ {paid} ج بسرعة!!'],
  },
  exact_changer: {
    id: 'exact_changer',
    title: 'عم الفكة (المنقذ)',
    shortTag: 'معاه فكة 🪙',
    avatarVariant: 'exact_changer',
    accentColor: '#10b981',
    basePatience: 50,
    startsAsleepChance: 0,
    underpayChance: 0,
    earlyExitChance: 0,
    preferredBills: [10, 5, 1],
    payLines: [
      'أحلى فكة مظبوطة عشانك يا هندسة! ({paid} ج)',
      'جمّعتلك فكة مخصوص أهي يا ابني! ({paid} ج)',
    ],
    waitingLines: [
      'مفيش مشكلة لما تفضى هات الباقي.',
    ],
    settledLines: [
      'الله ينوّر عليك يا بطل!',
      'تحت أمرك في أي فكة تانية!',
    ],
    wrongChangeLines: [
      'لأ يا ابني راجع الفكة تاني كده!',
    ],
    sleepLines: [],
    underpayLines: [],
    earlyExitLines: [],
  },
};
