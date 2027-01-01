import type { RandomSource } from '../engine/rng/seededRng';
import { formatEGP } from '../engine/money';
import type { DenomHalves } from '../types/game';

const COUNT_WORDS: Record<number, string> = {
  1: 'واحد',
  2: 'اتنين',
  3: 'تلاتة',
  4: 'أربعة',
};

const BILL_NAME_BY_HALVES: Partial<Record<DenomHalves, string>> = {
  10: 'الخمسة',
  20: 'العشرة',
  40: 'العشرين',
  100: 'الخمسين',
  200: 'المية',
  400: 'المتين',
};

export function pickRandom<T>(list: readonly T[], random: RandomSource): T {
  return list[Math.floor(random.next() * list.length)];
}

export function buildPassengerPaymentQuote(
  peopleCount: number,
  bills: DenomHalves[],
  expectedChangeHalves: number,
  random: RandomSource
): string {
  const countWord = COUNT_WORDS[peopleCount] ?? `${peopleCount}`;

  if (bills.length === 1) {
    const billWord = BILL_NAME_BY_HALVES[bills[0]] ?? `${formatEGP(bills[0])}`;
    if (expectedChangeHalves === 0) {
      return pickRandom([
        `${countWord} من ${billWord}، خالصين يا هندسة!`,
        `دول ${countWord} مقفولين أهو، تسلم إيدك.`,
        `اتفضل يا باشا، ${countWord} أجرة مظبوطة من غير باقي.`,
      ], random);
    }
    return pickRandom([
      `${countWord} من ${billWord} والباقي هنا يا هندسة`,
      `${countWord} من ${billWord} ومعلش ممعيش فكة`,
      `وصّل ${countWord} من ${billWord} دي للأسطى وهات الباقي`,
      `أجرة ${countWord} من ${billWord} يا كابتن، بس متنساش الباقي`,
    ], random);
  }

  const totalStr = formatEGP(bills.reduce((sum, b) => sum + b, 0));
  if (expectedChangeHalves === 0) {
    return `${countWord} مقفولين بـ ${totalStr} جنيه أهو يا كابتن.`;
  }
  return `${countWord} من الـ ${totalStr} جنيه والباقي هنا لو سمحت.`;
}

export const BREAK_BILL_DRIVER_QUOTES = [
  'إنت فاكرني بنك مركزي؟ خد فكة بسرعة!',
  'مد إيدك للميكروباص اللي جنبنا في الإشارة هات فكة!',
  'فكّيتلك أهو بس خف شوية على الدرج!',
  'أهي فكة من السواق اللي جنبنا قبل ما الإشارة تفتح!',
];

export const PEER_BREAK_SUCCESS_QUOTES = [
  'راكب جدع من الكنبة: «هات يا هندسة معايا فكة، أهي!» 🤝',
  'الحاج اللي جنبك: «ولا يهمك يا ابني، فكّلك من عندي أهو!» 🪙',
  'أهل الخط: «أنت راجل جدع، خد الفكة أهي من غير ما تزعّل الأسطى!» ✨',
];

export const PEER_BREAK_AWKWARD_QUOTES = [
  'محدش رد… كله بصّ في الموبايل! جرّب تفك في الإشارة أو كسب الجدعنة 😅',
  '«والله معيش فكة يا كابتن!» — استنى شوية قبل ما تسأل تاني.',
];

export const TORN_BILL_REJECT_QUOTES = [
  '🦅 عينك صقر يا هندسة! «معلش والله ما خدتش بالي إنها ملزوقة ببلاستر، خد غيرها سليمة أهو!»',
  '🦅 قفشتها! «حقك عليا يا كابتن، دي كانت ملزوقة ببلاستر جروح فعلاً 😂 اتفضل ورقة جديدة طازة!»',
  '🦅 برافو! «تمام يا باشا، غيرتهالك بورقة سليمة من غير قطع ولا لزق أهو!»',
];

export const TORN_BILL_ACCEPTED_MIRROR_RANTS = [
  '🤨 الأسطى بصّ في المراية: «استنى يا هندسة! الورقة اللي خدتها دي مقطوعة وملزوقة ببلاستر؟! هجيب بيها جاز لمين؟!»',
  '😠 الأسطى في المراية: «يا نهار أبيض! أنت أخدت ورقة نصّين وملزوقة بسولوتيب يا سامي؟! خلّي بالك!»',
  '😤 الأسطى قفشك في المراية: «إيه الورقة المقطوعة اللي دخلت الدرج دي؟! البنزينة مش هتاخدها مني!»',
];

export function buildTornBillSuspiciousQuote(
  peopleCount: number,
  bills: DenomHalves[],
  expectedChangeHalves: number,
  random: RandomSource
): string {
  const base = buildPassengerPaymentQuote(peopleCount, bills, expectedChangeHalves, random);
  return pickRandom([
    `${base}… خدها بسرعة بس هي سليمة والله!`,
    `${base}… معلش متطبّقة شوية بس شغّالة!`,
    base,
  ], random);
}

export const TORN_BILL_HANDOFF_RANTS = [
  'إيه الورقة المقطوعة دي، هجيب بيها جاز لمين؟!',
  'يا سلام! جايبلي ورقة ملزوقة ببلاستر في جرد الأجرة؟!',
];

export const SPEED_BUMP_QUOTES = [
  'حاسب مطب يا أسطى!! السبحة طارت!',
  'يا ساتر على المطب! امسك الفكة لتقع تحت الكرسي!',
  'مطب مفاجئ! الكل يمسك الكراسي!',
];

export const CASSETTE_BLAST_QUOTES = [
  '🔊 الأسطى علّى المهرجانات على الآخر! وطّي الكاسيت عشان تسمع الركاب!',
  '🔊 الكاسيت هزّ العربية! دوس «وطّي الكاسيت» قبل ما تتلخبط في الفكة!',
];

export const CASSETTE_OFF_QUOTES = [
  '«وطّي الكاسيت شوية يا أسطى مش سامعين الفكة!» 📻',
  '«اقفل المهرجانات دي نعرف نركّز في النص جنيه!» 🔇',
];

export const CASSETTE_ON_QUOTES = [
  '«علّي الكاسيت يا أسطى، الميكروباص رجعله الروح!» 🎵',
];

export const SLEEPER_WAKE_FIRST_TAP = [
  'يا أستاذ… يا كابتن! صحّيه تاني لسه فاصل بالسماعات! 😴',
  'هزّه تاني، ده غرقان في النوم من بعد الامتحان!',
];

export const SLEEPER_WAKE_SECOND_TAP = [
  'صباح الخير! آه معلش نسيت الأجرة، اتفضل أهو.',
  'إيه إحنا وصلنا؟! لا لسه، خد الأجرة يا باشا!',
];

export const WAITING_SHOUT_TEMPLATES = [
  (changeStr: string, billStr: string) =>
    `فين الـ ${changeStr} بتوع الـ ${billStr} يا باشا؟!`,
  (changeStr: string, billStr: string) =>
    `يا هندسة بقالي ساعة مستني الـ ${changeStr} من ${billStr}!`,
];

export const ELDERLY_GENEROSITY_QUOTES = [
  'الأسطى بيقولك: «رجّع فلوس الحاج ده، خالص على حسابي!» 💛',
  'الأسطى: «لا يا حاج والله ما تدفع، دعوة حلوة منك بالدنيا!» 💛',
];

export const EXTRA_SEAT_QUOTES = [
  'الأسطى وقّف فجأة: «خدو بس يا رجالة! وسّعوله على الكنبة (كرسي #15)!» 🚐',
];

export const FOOD_GAG_QUOTES = [
  'راكبة شايلة صينية فطير بتقولك: «اتفضل يا ابني!» … ثواني، ده فطير ولا الأجرة؟! 🥟',
];

export function buildFareDisputeQuote(fareHalves: number): string {
  const lower = Math.max(2, fareHalves - 4);
  return `يا أستاذ مش الأجرة كانت بـ ${formatEGP(lower)} جنيه؟!`;
}

export function buildFareDisputeResolvedQuote(fareHalves: number): string {
  return `الملصق أهو يا أستاذ، ده خط ${formatEGP(fareHalves)} جنيه والشكاوى على 114!`;
}

export function getDriverFaceByPatience(patience: number): string {
  if (patience >= 70) return '😎';
  if (patience >= 40) return '😐';
  if (patience >= 15) return '😤';
  return '🤬';
}

export function scrambleMuffledQuote(quote: string): string {
  return quote
    .split(' ')
    .map((w, i) => (i % 2 === 1 && w.length > 2 ? `${w.slice(0, 2)}..🔊` : w))
    .join(' ');
}

export interface FinalRank {
  title: string;
  subtitle: string;
  toneClass: 'gold' | 'emerald' | 'orange' | 'amber' | 'red';
}

export function getFinalRank(params: {
  diffHalves: number;
  accuracyPct: number;
  tornAccepted: number;
  patience: number;
  selfForgotToPay: boolean;
}): FinalRank {
  const { diffHalves, accuracyPct, tornAccepted, patience, selfForgotToPay } = params;

  if (patience <= 0) {
    return {
      title: 'السواق نزّلك على الدائري 🚶',
      subtitle: 'خُلُق السواق خلص ومبقاش طايق حد!',
      toneClass: 'red',
    };
  }
  if (selfForgotToPay && diffHalves < 0) {
    return {
      title: 'نسيت تدفع أجرة نفسك يا هندسة! 😂',
      subtitle: 'لمّيت للناس كلها ولبست في أجرتك أنت في الجرد!',
      toneClass: 'orange',
    };
  }
  if (diffHalves === 0 && tornAccepted === 0 && accuracyPct >= 95) {
    return {
      title: 'أمين صندوق الموقف 👑',
      subtitle: 'الأجرة بالمليم والنص جنيه في مكانها، السواق والركاب بيدعولك!',
      toneClass: 'gold',
    };
  }
  if (diffHalves === 0 && tornAccepted === 0) {
    return {
      title: 'تبّاع معتمد 🚐',
      subtitle: 'لمّيت الأجرة كلها صح ووصّلت الناس بالسلامة.',
      toneClass: 'emerald',
    };
  }
  if (diffHalves < 0 || tornAccepted > 0) {
    return {
      title: 'بتكمل الأجرة من جيبك 💸',
      subtitle: 'في عجز أو ورق مقطوع.. خلي بالك المرة الجاية!',
      toneClass: 'orange',
    };
  }
  return {
    title: 'نسيت باقي حد يا كابتن 👀',
    subtitle: 'معاك زيادة في الدرج بس في راكب نزل زعلان من غير باقيه!',
    toneClass: 'amber',
  };
}
