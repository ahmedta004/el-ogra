import type { MemeCue, MemeId } from '../types/game';

/**
 * Meme & Audio Cue Registry
 * -------------------------
 * Want to add real Egyptian voiceovers or meme clips?
 * 1. Drop an .mp3 / .wav file inside: public/audio/memes/<filename>.mp3
 * 2. Set `audioUrl: '/audio/memes/<filename>.mp3'` on the matching cue below.
 * The soundEngine will automatically play your real clip and fall back to
 * procedural Web Audio SFX if the file is not provided yet!
 */
export const MEME_CUES: Record<MemeId, MemeCue> = {
  cassette_turn_down: {
    id: 'cassette_turn_down',
    text: '«وطّي الكاسيت يا أسطى دماغنا!»',
    subtext: 'دي جي الميكروباص اشتغل 🔊',
    emoji: '🔊',
    sfxType: 'cassette',
  },
  speed_bump_ouch: {
    id: 'speed_bump_ouch',
    text: '«حاسب يا أسطى شيلت المطبات كلها!!»',
    subtext: 'الفلوس طارت على حجرك 💥',
    emoji: '💥',
    sfxType: 'bump',
  },
  big_bill_shock: {
    id: 'big_bill_shock',
    text: '«واحد من مية؟! هو أنا صرّافة؟!»',
    subtext: 'أزمة الفكة بدأت 💸',
    emoji: '😱',
    sfxType: 'bill',
  },
  exact_change_hero: {
    id: 'exact_change_hero',
    text: '«أحلى فكة مظبوطة فيكي يا مصر!»',
    subtext: 'حسابك مية مية ✨',
    emoji: '🪙',
    sfxType: 'coin',
  },
  sleeper_wakeup: {
    id: 'sleeper_wakeup',
    text: '«صحّي النوم يا أستاذ إحنا وصلنا الموقف!»',
    subtext: 'لحقت أجرته قبل ما تضيع 💤',
    emoji: '⏰',
    sfxType: 'chatter',
  },
  monakef_caught: {
    id: 'monakef_caught',
    text: '«الأجرة ناقصة يا أستاذ مفيش فصال هنا!»',
    subtext: 'قفشته وهو بيزوغ 🤨',
    emoji: '🕵️',
    sfxType: 'angry',
  },
  window_fight: {
    id: 'window_fight',
    text: '«اقفل الشباك!» × «افتحه هنموت!»',
    subtext: 'صراع الميكروباص الأزلي 🪟',
    emoji: '🪟',
    sfxType: 'chatter',
  },
  early_stop_panic: {
    id: 'early_stop_panic',
    text: '«على جنب يا أسطى!! هات الباقي بسرعة!»',
    subtext: 'حالة طوارئ عند الباب 🚨',
    emoji: '🚨',
    sfxType: 'horn',
  },
  driver_no_change: {
    id: 'driver_no_change',
    text: '«هو أنا بنك مركزي يا ابني؟! خد الفكة أهي!»',
    subtext: 'الأسطى فكلك الورقة بالعافية 😤',
    emoji: '😠',
    sfxType: 'horn',
  },
  trip_win: {
    id: 'trip_win',
    text: '«عاش يا هندسة! لمّيت الأجرة بدون خساير!»',
    subtext: 'تستاهل تاخد الكرسي اللي جنب الشباك 🏆',
    emoji: '🏆',
    sfxType: 'success',
  },
  trip_fail: {
    id: 'trip_fail',
    text: '«انزل يا ابني أنت مش وش لم أجرة!!»',
    subtext: 'الأسطى قفش على الدائري 💀',
    emoji: '💀',
    sfxType: 'fail',
  },
  traffic_jam: {
    id: 'traffic_jam',
    text: '«الزحمة رحمتك المرة دي يا هندسة!»',
    subtext: 'كسبت وقت إضافي للفكة 🚦',
    emoji: '🚦',
    sfxType: 'horn',
  },
};
