import type { ToolUpgrade } from '../types/game';

/**
 * Grounded, diegetic tools from Sami's world ("عدة الشغل — كشك عم صابر").
 * Zero magical RPG abilities; every route is 100% beatable without buying anything!
 */
export const KIOSK_TOOLS: ToolUpgrade[] = [
  {
    id: 'casio_calculator',
    name: 'آلة حاسبة Casio fx-991EX',
    subtitle: 'معاك من امتحان الاستاتيكا!',
    description:
      'بتظهرلك الباقي المطلوب بالظبط (بالمليم والنص جنيه) على شاشة خضرا صغيرة في صينية التحصيل.',
    priceEgp: 30,
    icon: '🧮',
    badge: 'أداة دائمة',
  },
  {
    id: 'conductor_notebook',
    name: 'دفتر التبّاع الصغير',
    subtitle: 'ينبّهك لكرسيك + يقترح الفكة',
    description:
      'بينبّهك قبل الجرد لو نسيت تدفع أجرة نفسك (#3)، وبيديك زرار «💡 جهّز الفكة» يرتّبلك أنسب فئات من الدرج!',
    priceEgp: 25,
    icon: '📓',
    badge: 'أداة دائمة',
  },
  {
    id: 'money_pouch',
    name: 'حافظة الفلوس (سوستة)',
    subtitle: 'أمان ضد مطبات الدائري!',
    description:
      'بتمسك الفكة كويس على حجرك فتمنع سقوط أي عملات تحت الكرسي القلاب وقت المطبات المفاجئة.',
    priceEgp: 35,
    icon: '💼',
    badge: 'أداة دائمة',
  },
  {
    id: 'kiosk_change_pack',
    name: 'كيس فكة من كشك عم صابر',
    subtitle: 'فكة نصاص وجنيهات وخمسات جاهزة',
    description:
      'تبدأ المشوار الجاي بـ ٦ أنصاص + ٨ جنيهات فضة + ٣ خمسات زيادة في الدرج تحل أي أزمة فكة!',
    priceEgp: 15,
    icon: '🪙',
    repeatable: true,
    badge: 'للمشوار الجاي',
  },
];
