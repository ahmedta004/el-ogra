# 🚐 الأُجْـرَة (El Ogra) — MVP v1.2

لعبة **2D استراتيجية-كوميدية** مستوحاة من ثقافة لم الأجرة في الميكروباص المصري!
أنت **كريم**، طالب هندسة طالع من امتحان استاتيكا ومضطر تقعد في **الكرسي اللي ورا السواق**، تلم الأجرة، تفك ورق الـ ٥٠ والـ ١٠٠ والـ ٢٠٠، تصحّي النايم في الكنبة، وتتعامل مع كاسيت الأسطى وخناقة الشباك قبل ما توصل آخر الخط!

## التشغيل السريع (Quick Start)
```bash
npm install
npm run dev
```
ثم افتح المتصفح على `http://localhost:5173`.

## البناء للإنتاج (Production Build)
```bash
npm run build
```

## كيف توسّع اللعبة بسهولة؟ (Modular Architecture)
- **إضافة خط سير أو يوم جديد في القصة:** أضف كائن جديد في [`src/data/routes.ts`](src/data/routes.ts).
- **إضافة شخصية راكب جديدة بحوارات مصرية:** أضفها في [`src/data/archetypes.ts`](src/data/archetypes.ts) وارسم لها Avatar في [`src/components/CharacterAvatar.tsx`](src/components/CharacterAvatar.tsx).
- **إضافة موقف طريق جديد (مثل كمين مرور أو بياع مناديل):** أضفه في [`src/data/events.ts`](src/data/events.ts).
- **إضافة ميمز وأصوات MP3 حقيقية:** ضع الملفات في `public/audio/memes/` واربط `audioUrl` في [`src/data/memes.ts`](src/data/memes.ts) — المحرك يشغّلها تلقائياً بدل الصوت التركيبي!
- **إضافة ترقية أو مساعد جديد في كشك عم صابر:** أضفه في [`src/data/upgrades.ts`](src/data/upgrades.ts).

راجع وثيقة التصميم الكاملة في [`docs/GDD.md`](docs/GDD.md).
