import type { RouteConfig } from '../types/game';

export const CAMPAIGN_ROUTES: RouteConfig[] = [
  {
    id: 'day1_statics',
    dayNumber: 1,
    title: 'اليوم ١ — بعد امتحان الاستاتيكا',
    examContext: 'طالع من امتحان استاتيكا دماغك بتلف ومش شايف قدامك… ولبست في الكرسي اللي ورا السواق!',
    from: 'بوابة جامعة القاهرة',
    to: 'ميدان الدقي',
    farePerSeat: 10,
    passengerCount: 9,
    durationSec: 115,
    difficulty: 'سهل',
    introDialogue:
      '«يلا يا بشمهندس لمّلي الأجرة من ورا، النفر بعشرة جنيه… ومتنساش النايم في الكنبة!»',
    driverName: 'الأسطى سعيد',
    driverSticker: 'يا بركة دعاء الوالدين',
    stops: [
      { name: 'جامعة القاهرة', progressPct: 0 },
      { name: 'بين السرايات', progressPct: 35 },
      { name: 'كوبري الدقي', progressPct: 70 },
      { name: 'ميدان الدقي', progressPct: 100 },
    ],
    allowedArchetypes: [
      'friendly_student',
      'exact_changer',
      'kind_hajja',
      'sleeper',
      'big_bill_kabini',
    ],
    bigBillRatio: 0.28,
    has200Bills: false,
    eventsEnabled: ['CASSETTE_BLAST', 'SPEED_BUMP', 'TRAFFIC_JAM'],
    eventIntervalSec: 34,
    completionReward: 35,
  },
  {
    id: 'day2_drawing',
    dayNumber: 2,
    title: 'اليوم ٢ — كابوس الأجرة الـ ٩ جنيه!',
    examContext: 'خلصت امتحان الرسم الهندسي بالمسطرة الـ T، وركبت خط رمسيس… الأجرة ٩ جنيه وكل الناس معاهم عشرات!',
    from: 'ميدان الدقي',
    to: 'ميدان رمسيس',
    farePerSeat: 9,
    passengerCount: 11,
    durationSec: 125,
    difficulty: 'متوسط',
    introDialogue:
      '«الأجرة ٩ جنيه يا هندسة! خلي بالك في ناس بتعمل عبيطة وتدفع ناقص، والكرسي القلاب نازل بدري!»',
    driverName: 'الأسطى عبده كاسيت',
    driverSticker: 'العين صابتني ورب العرش نجاني',
    stops: [
      { name: 'ميدان الدقي', progressPct: 0 },
      { name: 'كوبري أكتوبر', progressPct: 35 },
      { name: 'الزمالك / الإسعاف', progressPct: 70 },
      { name: 'ميدان رمسيس', progressPct: 100 },
    ],
    allowedArchetypes: [
      'friendly_student',
      'exact_changer',
      'sleeper',
      'big_bill_kabini',
      'rushed_employee',
      'monakef',
      'folding_seat_jumper',
      'kind_hajja',
    ],
    bigBillRatio: 0.35,
    has200Bills: false,
    eventsEnabled: ['CASSETTE_BLAST', 'WINDOW_FIGHT', 'EARLY_STOP', 'SPEED_BUMP', 'TRAFFIC_JAM'],
    eventIntervalSec: 28,
    completionReward: 50,
  },
  {
    id: 'day3_ringroad',
    dayNumber: 3,
    title: 'اليوم ٣ — فاينال الدائري (أجرة ١٣ جنيه!)',
    examContext: 'آخر امتحان في الترم! العربية مليانة ١٤ راكب على الآخر، الأجرة ١٣ جنيه، والكابيني طلع ورقة بـ ٢٠٠ جنيه!',
    from: 'موقف رمسيس',
    to: 'مدينة نصر — عباس العقاد',
    farePerSeat: 13,
    passengerCount: 13,
    durationSec: 145,
    difficulty: 'صعب',
    introDialogue:
      '«اربط الحزام يا بشمهندس! العربية كاملة ١٤ راكب، الأجرة ١٣ جنيه، وأوعى تجيبلي الأجرة ناقصة جنيه واحد!»',
    driverName: 'الأسطى رضا طيّارة',
    driverSticker: 'ما شاء الله • اوعى تقرّب',
    stops: [
      { name: 'رمسيس', progressPct: 0 },
      { name: 'العباسية', progressPct: 30 },
      { name: 'صلاح سالم', progressPct: 65 },
      { name: 'عباس العقاد', progressPct: 100 },
    ],
    allowedArchetypes: [
      'big_bill_kabini',
      'rushed_employee',
      'monakef',
      'folding_seat_jumper',
      'sleeper',
      'friendly_student',
      'exact_changer',
      'kind_hajja',
    ],
    bigBillRatio: 0.48,
    has200Bills: true,
    eventsEnabled: ['CASSETTE_BLAST', 'WINDOW_FIGHT', 'EARLY_STOP', 'SPEED_BUMP', 'TRAFFIC_JAM'],
    eventIntervalSec: 23,
    completionReward: 75,
  },
];

const ENDLESS_CORRIDORS = [
  { from: 'موقف السلام', to: 'العتبة', stops: ['السلام', 'جسر السويس', 'العباسية', 'العتبة'] },
  { from: 'حدائق الأهرام', to: 'ميدان الجيزة', stops: ['البوابة الأولى', 'الرماية', 'الهرم', 'الجيزة'] },
  { from: 'المنيب', to: 'المعادي', stops: ['المنيب', 'الدائري', 'زهراء المعادي', 'المعادي'] },
  { from: '٦ أكتوبر', to: 'المهندسين', stops: ['الحصري', 'المحور', 'ميدان لبنان', 'المهندسين'] },
  { from: 'محطة مصر', to: 'سيدي بشر', stops: ['محطة مصر', 'الشاطبي', 'جليم', 'سيدي بشر'] },
];

const ENDLESS_FARES = [8, 9, 11, 12, 13, 15];

export function generateEndlessRoute(roundIndex = 1): RouteConfig {
  const corridor = ENDLESS_CORRIDORS[Math.floor(Math.random() * ENDLESS_CORRIDORS.length)];
  const fare = ENDLESS_FARES[Math.floor(Math.random() * ENDLESS_FARES.length)];
  const passengerCount = Math.min(13, 10 + (roundIndex % 4));

  return {
    id: 'endless',
    dayNumber: 3 + roundIndex,
    title: `مشوار مفتوح #${roundIndex} — خط ${corridor.to}`,
    examContext: `رحلة عشوائية في ساعة الذروة — الأجرة ${fare} جنيه! اختبر سرعتك في لم الأجرة وحطم رقمك القياسي.`,
    from: corridor.from,
    to: corridor.to,
    farePerSeat: fare,
    passengerCount,
    durationSec: 120 + (passengerCount - 10) * 8,
    difficulty: 'مفتوح',
    introDialogue: `«يلا يا هندسة، الخط ده ${corridor.from} لـ ${corridor.to} والأجرة ${fare} جنيه… ورّيني شطارتك!»`,
    driverName: 'الأسطى شحاتة',
    driverSticker: 'رزقك على الله • سيبها على الله',
    stops: corridor.stops.map((name, idx) => ({
      name,
      progressPct: Math.round((idx / (corridor.stops.length - 1)) * 100),
    })),
    allowedArchetypes: [
      'big_bill_kabini',
      'rushed_employee',
      'monakef',
      'folding_seat_jumper',
      'sleeper',
      'friendly_student',
      'exact_changer',
      'kind_hajja',
    ],
    bigBillRatio: Math.min(0.55, 0.32 + roundIndex * 0.04),
    has200Bills: fare >= 11 || roundIndex >= 2,
    eventsEnabled: ['CASSETTE_BLAST', 'WINDOW_FIGHT', 'EARLY_STOP', 'SPEED_BUMP', 'TRAFFIC_JAM'],
    eventIntervalSec: Math.max(18, 28 - roundIndex * 2),
    completionReward: 45 + roundIndex * 10,
  };
}
