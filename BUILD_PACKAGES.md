# تجهيز وبناء حزم «فرسان المرجان» (Android APK و Windows EXE)

هذا الدليل يشرح تشغيل ملفات البناء الجاهزة **دون المساس بمنطق اللعب أو نظام التحويل البنكي أو إعدادات CORS أو لوحة الإدارة (`panel-1-khaki.vercel.app`)**.

---

## 1. حزمة أندرويد (Capacitor / APK)
- **ملفات التجهيز:**
  - `capacitor.config.json` (يربط التطبيق مباشرة بالنطاق `https://kingsofthedeep.vercel.app`)
  - `capacitor-web/index.html` (صفحة عربية احتياطية عند انقطاع الإنترنت)
  - `.github/scripts/patch-android.mjs` (تحديث الاسم والأيقونات وإعدادات HTTPS وتفعيل `__KOD_NATIVE_APP__` تلقائياً حتى تفتح اللعبة مباشرة دون صفحة التحميل)
  - `.github/workflows/build-android-apk.yml`
- **طريقة التشغيل على GitHub:**
  1. افتح تبويب **Actions** ثم اختر **Build Android APK (Capacitor)**.
  2. اضغط **Run workflow** (اختر `debug` للاختبار السريع أو `release` للإصدار).
  3. بعد انتهاء البناء حمّل الملف من قسم **Artifacts** (`Kings-of-the-Deep-Android-APK`).
  4. عند دفع وسم مثل `v1.0.0` أو `android-v1.0.0` يتم رفع الـ APK تلقائياً إلى **GitHub Releases**.
- **توقيع Release اختياري (GitHub Secrets):**
  - `ANDROID_KEYSTORE_BASE64`
  - `ANDROID_KEYSTORE_PASSWORD`
  - `ANDROID_KEY_ALIAS`
  - `ANDROID_KEY_PASSWORD`
  > إذا لم تُضف هذه الأسرار، سيعمل بناء `debug` مباشرة وبناء `release` سيُنتج APK غير موقّع (`-unsigned.apk`).

---

## 2. حزمة الكمبيوتر (Windows `.exe` / Electron)
- **ملفات التجهيز:**
  - `electron/package.json` (اعتماديات Electron معزولة تماماً عن `package.json` الرئيسي حتى لا يتأثر نشر Vercel)
  - `electron/app-config.json` (رابط اللعبة `https://kingsofthedeep.vercel.app`)
  - `electron/main.cjs` و`electron/preload.cjs` و`electron/offline.html`
  - `electron/build/icon.png` و`electron/build/icon.ico`
  - `electron-builder.yml`
  - `.github/workflows/build-windows-exe.yml`
- **طريقة التشغيل على GitHub:**
  1. افتح تبويب **Actions** ثم اختر **Build Windows Installer (.exe)**.
  2. اضغط **Run workflow**.
  3. بعد انتهاء البناء حمّل المثبّت `Kings-of-the-Deep-Setup-*.exe` من قسم **Artifacts** (`Kings-of-the-Deep-Windows-EXE`).
  4. عند دفع وسم مثل `v1.0.0` أو `windows-v1.0.0` يتم رفع المثبّت تلقائياً إلى **GitHub Releases**.
- **توقيع Windows اختياري (GitHub Secrets):**
  - `CSC_LINK`
  - `CSC_KEY_PASSWORD`

---

## 3. متغيرات اختيارية وربط روابط التحميل
- لتغيير رابط اللعبة الذي تشير إليه الحزمتان، أضف متغيّر المستودع **`APP_URL`** في GitHub (`Settings → Secrets and variables → Actions → Variables`)، والافتراضي هو: `https://kingsofthedeep.vercel.app`.
- بعد رفع الحزم إلى GitHub Releases أو أي استضافة مباشرة، ضع الروابط في Vercel / `.env`:
  - `VITE_ANDROID_APK_URL`
  - `VITE_WINDOWS_APP_URL`
  (أو مباشرة داخل `src/config/downloads.ts`).
