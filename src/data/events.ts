import type { RoadEventDefinition, RoadEventId } from '../types/game';

export const ROAD_EVENTS: Record<RoadEventId, RoadEventDefinition> = {
  CASSETTE_BLAST: {
    id: 'CASSETTE_BLAST',
    title: 'كاسيت الأسطى اشتغل على آخره! 🔊',
    subtitle: 'المهرجانات هزت العربية ومحدش سامع كلام الركاب ورا!',
    speaker: 'راكب من الكنبة الأخيرة',
    quote: '«وطّي الكاسيت شوية يا أسطى مش سامعين الأجرة ولا دماغنا!!»',
    icon: '🔊',
    durationSec: 12,
    memeId: 'cassette_turn_down',
    choices: [
      {
        id: 'ask_lower',
        label: 'يا أسطى وطّي شوية عشان نلم الأجرة!',
        hint: 'بيوقف الدوشة فوراً • -5 خلق الأسطى',
        tone: 'firm',
      },
      {
        id: 'endure_music',
        label: 'استحمل الدوشة وسيبه مهيّص',
        hint: '+6 خلق الأسطى • -8 تركيز وكلام الركاب مهزوز 8 ثواني',
        tone: 'endure',
      },
    ],
  },
  SPEED_BUMP: {
    id: 'SPEED_BUMP',
    title: 'مطب صناعي بدون سابق إنذار! 💥',
    subtitle: 'الأسطى شال المطب على سرعة 80 والفلوس اتلخبطت على حجرك!',
    speaker: 'الركاب كلهم سوا',
    quote: '«حاااسب يا أسطى! شيلت المطبات كلها، راسنا خبطت في السقف!!»',
    icon: '💥',
    durationSec: 6,
    memeId: 'speed_bump_ouch',
    choices: [
      {
        id: 'hold_money',
        label: 'امسك الفلوس بسرعة وصحّي النايمين!',
        hint: 'تصفير الفكة المختارة مؤقتاً • يصحّي أي راكب نايم فوراً!',
        tone: 'diplomatic',
      },
    ],
  },
  WINDOW_FIGHT: {
    id: 'WINDOW_FIGHT',
    title: 'خناقة الشباك الأبدية! 🪟',
    subtitle: 'اتنين ورا بيتخانقوا: واحد ميت من الحر والتاني خايف من البرد!',
    speaker: 'الكنبة اللي وراك',
    quote: '«اقفل الشباك الجو ساقعة هجيلنا برد!» — «افتحه يا عم هنموت مخنوقين!!»',
    icon: '🪟',
    durationSec: 10,
    memeId: 'window_fight',
    choices: [
      {
        id: 'half_open',
        label: 'افتحوه نص فتحة يا جماعة وصلّوا على النبي',
        hint: 'حل دبلوماسي سريع • +4 تركيز +4 صبر للركاب',
        tone: 'diplomatic',
      },
      {
        id: 'ignore_fight',
        label: 'سيبهم يتخانقوا وركّز في الفكة',
        hint: 'يوفّر وقتك بس بيخصم -9 تركيز من الصداع',
        tone: 'endure',
      },
    ],
  },
  EARLY_STOP: {
    id: 'EARLY_STOP',
    title: 'على جنب يا أسطى! 🚨',
    subtitle: 'راكب مستني باقي هينزل دلوقتي حالا وبيستعجلك!',
    speaker: 'راكب عند الباب',
    quote: '«على جنب هنا يا أسطى! فين الباقي بتاعي بسرعة قبل ما أنزل يا هندسة!!»',
    icon: '🚨',
    durationSec: 8,
    memeId: 'early_stop_panic',
    choices: [
      {
        id: 'promise_fast',
        label: 'ثانية واحدة يا أستاذ بفكهالك أهو!',
        hint: 'يهدّي الراكب +6 ثواني صبر وتركّز على باقيه فوراً',
        tone: 'firm',
      },
    ],
  },
  TRAFFIC_JAM: {
    id: 'TRAFFIC_JAM',
    title: 'زحمة كوبري أكتوبر! 🚦',
    subtitle: 'الطريق واقف شوية — فرصة ذهبية تلم الفكة براحتك بس الأسطى متعصب!',
    speaker: 'الأسطى',
    quote: '«يا فتّاح يا عليم! هو مفيش بلد غيرنا نازلة الشارع النهاردة؟!»',
    icon: '🚦',
    durationSec: 8,
    memeId: 'traffic_jam',
    choices: [
      {
        id: 'use_extra_time',
        label: 'استغل الزحمة وكمّل حساباتك (+12 ثانية وقت!)',
        hint: '+12 ثانية زيادة للمشوار • -6 خلق الأسطى',
        tone: 'diplomatic',
      },
      {
        id: 'calm_driver',
        label: 'هدّي الأسطى: «معلش يا أسطى الزحمة على الكل»',
        hint: '+10 خلق الأسطى • +5 ثواني وقت',
        tone: 'firm',
      },
    ],
  },
};
