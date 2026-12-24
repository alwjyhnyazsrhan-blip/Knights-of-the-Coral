import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, X } from 'lucide-react';
import heroSceneImg from '../assets/images/landing_hero_scene_1797870644180.webp';
import oceanMidImg from '../assets/images/landing_ocean_mid_1797870649553.webp';
import footerTreasureImg from '../assets/images/landing_footer_treasure_1797870644873.webp';
import {
  ANDROID_APK_URL,
  WINDOWS_APP_URL,
  sanitizeDownloadUrl,
} from '../config/downloads';
import { usePWAInstall } from '../hooks/usePWAInstall';

const FAQ_ITEMS = [
  {
    q: 'كيف أبدأ اللعب على أندرويد إذا ظهر تحذير بالمصدر غير معروف؟',
    a: 'هذا التحذير طبيعي عند تثبيت ملف APK من خارج متجر Google Play. بعد اكتمال التحميل افتح الملف ← اضغط «الإعدادات» ← فعّل «السماح من هذا المصدر» ← ثم اضغط «تثبيت».',
  },
  {
    q: 'هل لعبة فرسان المرجان مجانية وتعمل أونلاين؟',
    a: 'نعم، اللعبة مجانية بالكامل للتحميل واللعب، وتعمل أونلاين في الوقت الفعلي مع لاعبين حقيقيين لحفظ تقدمك وسفنك وقبيلتك بأمان على السحابة من أي جهاز.',
  },
  {
    q: 'كيف أثبّت اللعبة على آيفون أو آيباد بدون App Store؟',
    a: 'افتح هذه الصفحة عبر متصفح Safari ثم اضغط على زر المشاركة في الشريط السفلي واختر «إضافة إلى الشاشة الرئيسية»، لتظهر أيقونة «فرسان المرجان» كتطبيق مستقل بملء الشاشة.',
  },
  {
    q: 'أين أفتح اللعبة بعد التثبيت؟',
    a: 'بعد تثبيت أي حزمة (أندرويد أو Windows أو آيفون)، أغلق المتصفح وافتح أيقونة «فرسان المرجان» مباشرة من الشاشة الرئيسية أو سطح المكتب لتعمل اللعبة فوراً بملء الشاشة.',
  },
];

/* ==================== PLATFORM ICONS (Crisp Multi-Gradient SVGs) ==================== */

const AndroidMascotIcon: React.FC = () => (
  <svg
    viewBox="0 0 120 120"
    aria-hidden="true"
    className="h-full w-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]"
  >
    <defs>
      <linearGradient id="androidBodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#d9f99d" />
        <stop offset="28%" stopColor="#a3e635" />
        <stop offset="72%" stopColor="#65a30d" />
        <stop offset="100%" stopColor="#3f6212" />
      </linearGradient>
    </defs>
    <path d="M40 24 L31 11" stroke="url(#androidBodyGrad)" strokeWidth="5.5" strokeLinecap="round" />
    <path d="M80 24 L89 11" stroke="url(#androidBodyGrad)" strokeWidth="5.5" strokeLinecap="round" />
    <path d="M32 45 C32 25 88 25 88 45 L88 47 L32 47 Z" fill="url(#androidBodyGrad)" />
    <circle cx="46" cy="36" r="4.2" fill="#032114" />
    <circle cx="74" cy="36" r="4.2" fill="#032114" />
    <circle cx="47.2" cy="34.8" r="1.3" fill="#ecfccb" />
    <circle cx="75.2" cy="34.8" r="1.3" fill="#ecfccb" />
    <path
      d="M32 52 L88 52 L88 86 C88 91 84 95 79 95 L41 95 C36 95 32 91 32 86 Z"
      fill="url(#androidBodyGrad)"
    />
    <rect x="15" y="51" width="12" height="34" rx="6" fill="url(#androidBodyGrad)" />
    <rect x="93" y="51" width="12" height="34" rx="6" fill="url(#androidBodyGrad)" />
    <rect x="43" y="90" width="12" height="22" rx="6" fill="url(#androidBodyGrad)" />
    <rect x="65" y="90" width="12" height="22" rx="6" fill="url(#androidBodyGrad)" />
  </svg>
);

const WindowsFlagIcon: React.FC = () => (
  <svg
    viewBox="0 0 120 120"
    aria-hidden="true"
    className="h-full w-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
  >
    <defs>
      <linearGradient id="winRed" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ff8a5b" />
        <stop offset="55%" stopColor="#ef4444" />
        <stop offset="100%" stopColor="#b91c1c" />
      </linearGradient>
      <linearGradient id="winGreen" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#bef264" />
        <stop offset="55%" stopColor="#84cc16" />
        <stop offset="100%" stopColor="#4d7c0f" />
      </linearGradient>
      <linearGradient id="winBlue" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#7dd3fc" />
        <stop offset="55%" stopColor="#0ea5e9" />
        <stop offset="100%" stopColor="#0369a1" />
      </linearGradient>
      <linearGradient id="winYellow" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="55%" stopColor="#facc15" />
        <stop offset="100%" stopColor="#ca8a04" />
      </linearGradient>
    </defs>
    <path d="M18 28 C32 20 48 18 62 24 L54 57 C41 51 25 53 10 61 Z" fill="url(#winRed)" />
    <path d="M68 27 C82 34 97 34 111 26 L103 59 C89 67 74 67 60 60 Z" fill="url(#winGreen)" />
    <path d="M9 68 C24 60 39 58 53 64 L45 97 C31 91 16 93 2 101 Z" fill="url(#winBlue)" transform="translate(5 0)" />
    <path d="M58 67 C72 74 87 74 102 66 L94 99 C79 107 64 107 50 100 Z" fill="url(#winYellow)" transform="translate(5 0)" />
  </svg>
);

const AppleChromeIcon: React.FC = () => (
  <svg
    viewBox="0 0 120 120"
    aria-hidden="true"
    className="h-full w-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
  >
    <defs>
      <linearGradient id="appleSilver" x1="15%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="32%" stopColor="#e2e8f0" />
        <stop offset="62%" stopColor="#94a3b8" />
        <stop offset="100%" stopColor="#f8fafc" />
      </linearGradient>
    </defs>
    <path d="M61 32 C61 19 71 10 83 10 C84 22 74 33 61 32 Z" fill="url(#appleSilver)" />
    <path
      d="M89.5 64.5 C89.3 51.8 99.8 45.6 100.3 45.3 C94.4 36.7 85.2 35.5 82 35.4 C74.3 34.6 66.8 40 62.9 40 C58.9 40 52.8 35.5 46.3 35.6 C37.8 35.7 29.9 40.6 25.6 48.2 C16.6 63.8 23.3 86.9 32 99.5 C36.3 105.7 41.4 112.6 48.1 112.3 C54.6 112 57.1 108.1 65 108.1 C72.8 108.1 75.1 112.3 81.9 112.2 C88.9 112.1 93.3 106 97.5 99.8 C102.5 92.6 104.5 85.6 104.6 85.2 C104.4 85.1 89.7 79.4 89.5 64.5 Z"
      fill="url(#appleSilver)"
    />
  </svg>
);

/* ==================== ORNATE GOLD DIAMOND FINIAL ==================== */
const GoldFinial: React.FC<{ side: 'left' | 'right' }> = ({ side }) => {
  const gradId = React.useId();
  return (
    <svg
      viewBox="0 0 36 28"
      width={26}
      height={20}
      aria-hidden="true"
      className={`shrink-0 ${side === 'left' ? '-scale-x-100' : ''}`}
      style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.85))' }}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff7b2" />
          <stop offset="48%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
      </defs>
      <path
        d="M2 14 L13 4 L21 14 L13 24 Z M21 14 L34 10 L30 14 L34 18 Z"
        fill={`url(#${gradId})`}
        stroke="#451a03"
        strokeWidth="1.2"
      />
    </svg>
  );
};

const NOTCHED_CLIP =
  'polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px)';

const NOTCHED_CLIP_INNER =
  'polygon(11px 0, calc(100% - 11px) 0, 100% 11px, 100% calc(100% - 11px), calc(100% - 11px) 100%, 11px 100%, 0 calc(100% - 11px), 0 11px)';

export const DownloadPage: React.FC = () => {
  const { isInstallable, isInstalled, platform, install } = usePWAInstall();
  const [activeFaqIndex, setActiveFaqIndex] = useState<number | null>(null);
  const [statusNotice, setStatusNotice] = useState('');
  const noticeTimerRef = useRef<number | null>(null);

  const safeAndroidUrl = sanitizeDownloadUrl(ANDROID_APK_URL);
  const safeWindowsUrl = sanitizeDownloadUrl(WINDOWS_APP_URL);

  const showTransientNotice = (msg: string) => {
    setStatusNotice(msg);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setStatusNotice('');
      noticeTimerRef.current = null;
    }, 3500);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  // Attempt direct native app launch on Android when explicitly requested via ?openApp=1
  const buildAndroidAppIntentUrl = () => {
    const host = typeof window !== 'undefined' ? window.location.host : 'kingsofthedeep.vercel.app';
    const fallback = encodeURIComponent(
      typeof window !== 'undefined' ? window.location.href : 'https://kingsofthedeep.vercel.app'
    );
    return `intent://${host}/#Intent;scheme=https;package=com.kingsofthedeep.app;S.browser_fallback_url=${fallback};end`;
  };

  const handleDirectPwaInstall = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        showTransientNotice('تم تثبيت التطبيق بنجاح! افتحه الآن من الشاشة الرئيسية.');
      }
      return;
    }
    if (platform === 'android') {
      // Redirect back to the installed native APK via Android intent if available
      window.location.href = buildAndroidAppIntentUrl();
      return;
    }
    showTransientNotice('النسخة قيد التجهيز للتحميل المباشر حالياً.');
  };

  const handleAndroidApkAction = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        showTransientNotice('تم تثبيت التطبيق بنجاح! افتحه الآن من الشاشة الرئيسية.');
      }
      return;
    }
    showTransientNotice('جاري تجهيز ملف APK الرسمي للتحميل المباشر.');
  };

  const handleWindowsAction = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        showTransientNotice('تم تثبيت التطبيق بنجاح على الكمبيوتر!');
      }
      return;
    }
    showTransientNotice('جاري تجهيز مثبّت Windows (.exe) الرسمي للتحميل المباشر.');
  };

  const handleIOSAction = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        showTransientNotice('تم تثبيت التطبيق بنجاح!');
      }
      return;
    }
    showTransientNotice('تثبيت نسخة الآيفون متاح مباشرة عبر الشاشة الرئيسية.');
  };

  const activeFaq = activeFaqIndex !== null ? FAQ_ITEMS[activeFaqIndex] : null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-[#020f24] font-['Cairo',_'Changa',_sans-serif] text-white select-none"
      style={{ touchAction: 'manipulation' }}
    >
      {/* Full-viewport painted stormy ocean background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `url("${oceanMidImg}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center 46%',
          backgroundRepeat: 'no-repeat',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(2,14,34,0.28) 0%, rgba(3,20,48,0.48) 48%, rgba(2,14,32,0.74) 80%, rgba(2,10,24,0.92) 100%)',
        }}
      />

      {/* Non-scrollable flex column fitting cleanly inside 100dvh on every screen */}
      <div className="relative z-10 flex h-full w-full flex-col justify-between overflow-hidden">
        {/* ==================== BAND 1: HERO SCENE + TITLE ==================== */}
        <header className="relative w-full shrink-0">
          <div className="relative mx-auto w-full max-w-[1024px] overflow-hidden">
            <img
              src={heroSceneImg}
              alt="فرسان المرجان — معركة القراصنة في البحار العاصفة"
              referrerPolicy="no-referrer"
              className="block w-full object-cover object-top"
              style={{ height: 'clamp(190px, 28vh, 420px)' }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0"
              style={{
                height: '45%',
                background:
                  'linear-gradient(180deg, rgba(2,18,43,0) 0%, rgba(2,18,43,0.72) 65%, rgba(2,18,43,0.98) 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-[80px]"
              style={{
                background: 'linear-gradient(90deg, rgba(2,18,43,0.92) 0%, rgba(2,18,43,0) 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-[80px]"
              style={{
                background: 'linear-gradient(270deg, rgba(2,18,43,0.92) 0%, rgba(2,18,43,0) 100%)',
              }}
            />
          </div>

          {/* Ornate Title Plaque + Subtitle Ribbon Overlapping Lower Hero */}
          <div
            className="relative z-10 mx-auto flex w-full max-w-[960px] flex-col items-center px-6 text-center"
            style={{ marginTop: 'clamp(-116px, -8vh, -72px)' }}
          >
            <div
              className="relative flex items-center justify-center"
              style={{
                filter:
                  'drop-shadow(0 12px 22px rgba(0,0,0,0.88)) drop-shadow(0 0 20px rgba(250,204,21,0.3))',
              }}
            >
              <GoldFinial side="right" />
              <div
                className="relative p-[4px]"
                style={{
                  clipPath: NOTCHED_CLIP,
                  background:
                    'linear-gradient(180deg, #fff3a1 0%, #f59e0b 28%, #92400e 65%, #facc15 100%)',
                }}
              >
                <div
                  style={{
                    clipPath: NOTCHED_CLIP_INNER,
                    background:
                      'linear-gradient(180deg, #2b1506 0%, #120802 52%, #2a1405 100%)',
                    boxShadow: 'inset 0 2px 14px rgba(250,204,21,0.32)',
                    padding: 'clamp(4px, 0.7vh, 10px) clamp(28px, 5vw, 56px)',
                  }}
                >
                  <h1
                    className="m-0 whitespace-nowrap font-['Changa',_'Cairo',_sans-serif] font-extrabold leading-none tracking-tight text-transparent bg-clip-text"
                    style={{
                      fontSize: 'clamp(36px, 4.2vh, 68px)',
                      backgroundImage:
                        'linear-gradient(180deg, #fffde4 0%, #fde047 36%, #f59e0b 74%, #b45309 100%)',
                      filter:
                        'drop-shadow(0 3px 0 rgba(40,16,2,0.95)) drop-shadow(0 6px 14px rgba(0,0,0,0.85))',
                    }}
                  >
                    فرسان المرجان
                  </h1>
                </div>
              </div>
              <GoldFinial side="left" />
            </div>

            <div
              className="relative z-10 -mt-1.5 flex items-center justify-center"
              style={{ filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.82))' }}
            >
              <GoldFinial side="right" />
              <div
                className="p-[3px]"
                style={{
                  clipPath: NOTCHED_CLIP,
                  background: 'linear-gradient(180deg, #fef08a 0%, #b45309 100%)',
                }}
              >
                <div
                  style={{
                    clipPath: NOTCHED_CLIP_INNER,
                    background: 'linear-gradient(180deg, #1f1206 0%, #0d0702 100%)',
                    padding: 'clamp(3px, 0.45vh, 6px) clamp(20px, 3vw, 34px)',
                  }}
                >
                  <p
                    className="m-0 whitespace-nowrap font-black text-[#fef08a]"
                    style={{ fontSize: 'clamp(16px, 1.85vh, 27px)' }}
                  >
                    أشهر لعبة إستراتيجية بحرية
                  </p>
                </div>
              </div>
              <GoldFinial side="left" />
            </div>

            <p
              className="m-0 font-extrabold tracking-wide text-white"
              style={{
                marginTop: 'clamp(6px, 1.1vh, 18px)',
                fontSize: 'clamp(15px, 1.55vh, 23px)',
                textShadow: '0 3px 10px rgba(0,0,0,0.95), 0 0 18px rgba(14,165,233,0.45)',
              }}
            >
              صل إلى القمة .. ابنِ سفينتك .. اجمع الذهب .. وواجه الأعداء
            </p>
          </div>
        </header>

        {/* ==================== BAND 2: 3 PLATFORM CARDS + FAQ PANEL ==================== */}
        <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[960px] flex-1 flex-col items-center justify-center px-6">
          {/* 3 Ornate Gold Platform Cards */}
          <section
            aria-label="حزم تحميل لعبة فرسان المرجان"
            className="grid w-full grid-cols-3 items-stretch gap-5"
          >
            {/* Card 1 (Right in RTL): Android APK */}
            <div
              className="transition-transform duration-150 hover:-translate-y-0.5"
              style={{
                filter:
                  'drop-shadow(0 16px 26px rgba(0,0,0,0.82)) drop-shadow(0 0 16px rgba(16,185,129,0.2))',
              }}
            >
              <article
                className="relative h-full p-[4px]"
                style={{
                  clipPath: NOTCHED_CLIP,
                  background:
                    'linear-gradient(180deg, #fef08a 0%, #d97706 24%, #78350f 52%, #f59e0b 82%, #fef08a 100%)',
                }}
              >
                <div
                  className="flex h-full flex-col items-center justify-between text-center"
                  style={{
                    clipPath: NOTCHED_CLIP_INNER,
                    padding: 'clamp(12px, 1.6vh, 28px) clamp(12px, 1.8vw, 20px)',
                    background:
                      'radial-gradient(circle at 50% 0%, rgba(16,185,129,0.24) 0%, rgba(3,44,27,0.96) 44%, rgba(2,20,14,0.98) 100%)',
                    boxShadow:
                      'inset 0 2px 20px rgba(52,211,153,0.22), inset 0 -18px 28px rgba(0,0,0,0.55)',
                  }}
                >
                  <div className="flex flex-col items-center">
                    <div
                      className="flex items-center justify-center"
                      style={{
                        width: 'clamp(50px, 5.8vh, 92px)',
                        height: 'clamp(50px, 5.8vh, 92px)',
                        marginBottom: 'clamp(4px, 0.7vh, 12px)',
                      }}
                    >
                      <AndroidMascotIcon />
                    </div>
                    <h2
                      className="m-0 font-black leading-tight text-[#fde047]"
                      style={{
                        fontSize: 'clamp(20px, 2.2vh, 33px)',
                        textShadow: '0 3px 8px rgba(0,0,0,0.9)',
                      }}
                    >
                      أندرويد
                    </h2>
                    <div
                      className="font-extrabold text-white"
                      dir="ltr"
                      style={{ fontSize: 'clamp(14px, 1.5vh, 23px)' }}
                    >
                      (APK)
                    </div>
                    <p
                      className="m-0 font-bold leading-snug text-emerald-50/95"
                      style={{
                        marginTop: 'clamp(4px, 0.7vh, 12px)',
                        fontSize: 'clamp(13px, 1.25vh, 19px)',
                      }}
                    >
                      ملف APK للعبة
                      <br />
                      على أجهزة الأندرويد
                    </p>
                  </div>

                  <div
                    className="flex w-full flex-col"
                    style={{
                      marginTop: 'clamp(10px, 1.4vh, 24px)',
                      gap: 'clamp(6px, 0.7vh, 10px)',
                    }}
                  >
                    {safeAndroidUrl ? (
                      <a
                        href={safeAndroidUrl}
                        download
                        rel="noopener noreferrer"
                        className="flex w-full items-center justify-center gap-2 rounded-full border-[2px] border-[#d9f99d]/80 px-4 font-black text-white no-underline whitespace-nowrap transition duration-150 hover:brightness-110 active:scale-[0.97]"
                        style={{
                          paddingTop: 'clamp(6px, 0.75vh, 11px)',
                          paddingBottom: 'clamp(6px, 0.75vh, 11px)',
                          fontSize: 'clamp(15px, 1.35vh, 21px)',
                          background:
                            'linear-gradient(180deg, #84cc16 0%, #4d7c0f 48%, #166534 100%)',
                          boxShadow:
                            '0 6px 14px rgba(0,0,0,0.6), inset 0 2px 3px rgba(255,255,255,0.45)',
                        }}
                      >
                        <Download size={20} strokeWidth={2.7} />
                        <span>تحميل APK</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={handleAndroidApkAction}
                        className="flex w-full items-center justify-center gap-2 rounded-full border-[2px] border-[#d9f99d]/80 px-4 font-black text-white whitespace-nowrap transition duration-150 hover:brightness-110 active:scale-[0.97] cursor-pointer"
                        style={{
                          paddingTop: 'clamp(6px, 0.75vh, 11px)',
                          paddingBottom: 'clamp(6px, 0.75vh, 11px)',
                          fontSize: 'clamp(15px, 1.35vh, 21px)',
                          background:
                            'linear-gradient(180deg, #84cc16 0%, #4d7c0f 48%, #166534 100%)',
                          boxShadow:
                            '0 6px 14px rgba(0,0,0,0.6), inset 0 2px 3px rgba(255,255,255,0.45)',
                        }}
                      >
                        <Download size={20} strokeWidth={2.7} />
                        <span>تحميل APK</span>
                      </button>
                    )}

                    {!isInstalled && (
                      <button
                        type="button"
                        onClick={handleDirectPwaInstall}
                        className="flex w-full items-center justify-center rounded-full border-[2px] border-[#86efac]/75 px-4 font-black text-white whitespace-nowrap transition duration-150 hover:brightness-110 active:scale-[0.97] cursor-pointer"
                        style={{
                          paddingTop: 'clamp(5px, 0.65vh, 9px)',
                          paddingBottom: 'clamp(5px, 0.65vh, 9px)',
                          fontSize: 'clamp(13px, 1.2vh, 19px)',
                          background:
                            'linear-gradient(180deg, #22c55e 0%, #15803d 52%, #14532d 100%)',
                          boxShadow:
                            '0 6px 14px rgba(0,0,0,0.58), inset 0 2px 3px rgba(255,255,255,0.35)',
                        }}
                      >
                        <span>تثبيت عبر (PWA)</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            </div>

            {/* Card 2 (Center): Windows PC */}
            <div
              className="transition-transform duration-150 hover:-translate-y-0.5"
              style={{
                filter:
                  'drop-shadow(0 18px 28px rgba(0,0,0,0.86)) drop-shadow(0 0 20px rgba(56,189,248,0.24))',
              }}
            >
              <article
                className="relative h-full p-[4px]"
                style={{
                  clipPath: NOTCHED_CLIP,
                  background:
                    'linear-gradient(180deg, #fef08a 0%, #f59e0b 26%, #78350f 52%, #eab308 82%, #fef08a 100%)',
                }}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-0 h-[6px] w-[100px] -translate-x-1/2 bg-gradient-to-r from-transparent via-cyan-200 to-transparent opacity-90"
                />
                <div
                  className="flex h-full flex-col items-center justify-between text-center"
                  style={{
                    clipPath: NOTCHED_CLIP_INNER,
                    padding: 'clamp(12px, 1.6vh, 28px) clamp(12px, 1.8vw, 20px)',
                    background:
                      'radial-gradient(circle at 50% 0%, rgba(14,165,233,0.26) 0%, rgba(5,32,68,0.96) 44%, rgba(2,14,34,0.98) 100%)',
                    boxShadow:
                      'inset 0 2px 20px rgba(56,189,248,0.24), inset 0 -18px 28px rgba(0,0,0,0.55)',
                  }}
                >
                  <div className="flex flex-col items-center">
                    <div
                      className="flex items-center justify-center"
                      style={{
                        width: 'clamp(50px, 5.8vh, 92px)',
                        height: 'clamp(50px, 5.8vh, 92px)',
                        marginBottom: 'clamp(4px, 0.7vh, 12px)',
                      }}
                    >
                      <WindowsFlagIcon />
                    </div>
                    <h2
                      className="m-0 font-black leading-tight text-[#fde047]"
                      style={{
                        fontSize: 'clamp(20px, 2.2vh, 33px)',
                        textShadow: '0 3px 8px rgba(0,0,0,0.9)',
                      }}
                    >
                      الكمبيوتر
                    </h2>
                    <div
                      className="font-extrabold text-white"
                      dir="ltr"
                      style={{ fontSize: 'clamp(14px, 1.5vh, 23px)' }}
                    >
                      (PC)
                    </div>
                    <p
                      className="m-0 font-bold leading-snug text-sky-50/95"
                      style={{
                        marginTop: 'clamp(4px, 0.7vh, 12px)',
                        fontSize: 'clamp(13px, 1.25vh, 19px)',
                      }}
                    >
                      العب اللعبة على نظام
                      <br />
                      <span dir="ltr">Windows</span>
                    </p>
                  </div>

                  <div className="flex w-full flex-col" style={{ marginTop: 'clamp(10px, 1.4vh, 24px)' }}>
                    {safeWindowsUrl ? (
                      <a
                        href={safeWindowsUrl}
                        download
                        rel="noopener noreferrer"
                        className="flex w-full items-center justify-center gap-2 rounded-full border-[2px] border-[#d9f99d]/85 px-4 font-black text-white no-underline whitespace-nowrap transition duration-150 hover:brightness-110 active:scale-[0.97]"
                        style={{
                          paddingTop: 'clamp(7px, 0.85vh, 12px)',
                          paddingBottom: 'clamp(7px, 0.85vh, 12px)',
                          fontSize: 'clamp(15px, 1.35vh, 21px)',
                          background:
                            'linear-gradient(180deg, #84cc16 0%, #4d7c0f 48%, #166534 100%)',
                          boxShadow:
                            '0 6px 16px rgba(0,0,0,0.62), inset 0 2px 3px rgba(255,255,255,0.48)',
                        }}
                      >
                        <Download size={20} strokeWidth={2.7} />
                        <span>تحميل للكمبيوتر</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={handleWindowsAction}
                        className="flex w-full items-center justify-center gap-2 rounded-full border-[2px] border-[#d9f99d]/85 px-4 font-black text-white whitespace-nowrap transition duration-150 hover:brightness-110 active:scale-[0.97] cursor-pointer"
                        style={{
                          paddingTop: 'clamp(7px, 0.85vh, 12px)',
                          paddingBottom: 'clamp(7px, 0.85vh, 12px)',
                          fontSize: 'clamp(15px, 1.35vh, 21px)',
                          background:
                            'linear-gradient(180deg, #84cc16 0%, #4d7c0f 48%, #166534 100%)',
                          boxShadow:
                            '0 6px 16px rgba(0,0,0,0.62), inset 0 2px 3px rgba(255,255,255,0.48)',
                        }}
                      >
                        <Download size={20} strokeWidth={2.7} />
                        <span>تحميل للكمبيوتر</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            </div>

            {/* Card 3 (Left in RTL): iPhone & iPad (iOS) */}
            <div
              className="transition-transform duration-150 hover:-translate-y-0.5"
              style={{
                filter:
                  'drop-shadow(0 16px 26px rgba(0,0,0,0.82)) drop-shadow(0 0 18px rgba(59,130,246,0.24))',
              }}
            >
              <article
                className="relative h-full p-[4px]"
                style={{
                  clipPath: NOTCHED_CLIP,
                  background:
                    'linear-gradient(180deg, #fef08a 0%, #d97706 24%, #78350f 52%, #f59e0b 82%, #fef08a 100%)',
                }}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-0 h-[6px] w-[100px] -translate-x-1/2 bg-gradient-to-r from-transparent via-sky-200 to-transparent opacity-85"
                />
                <div
                  className="flex h-full flex-col items-center justify-between text-center"
                  style={{
                    clipPath: NOTCHED_CLIP_INNER,
                    padding: 'clamp(12px, 1.6vh, 28px) clamp(12px, 1.8vw, 20px)',
                    background:
                      'radial-gradient(circle at 50% 0%, rgba(59,130,246,0.3) 0%, rgba(7,37,79,0.96) 44%, rgba(3,15,38,0.98) 100%)',
                    boxShadow:
                      'inset 0 2px 20px rgba(96,165,250,0.24), inset 0 -18px 28px rgba(0,0,0,0.55)',
                  }}
                >
                  <div className="flex flex-col items-center">
                    <div
                      className="flex items-center justify-center"
                      style={{
                        width: 'clamp(50px, 5.8vh, 92px)',
                        height: 'clamp(50px, 5.8vh, 92px)',
                        marginBottom: 'clamp(4px, 0.7vh, 12px)',
                      }}
                    >
                      <AppleChromeIcon />
                    </div>
                    <h2
                      className="m-0 font-black leading-tight text-[#fde047]"
                      style={{
                        fontSize: 'clamp(19px, 2.05vh, 31px)',
                        textShadow: '0 3px 8px rgba(0,0,0,0.9)',
                      }}
                    >
                      آيفون وآيباد
                    </h2>
                    <div
                      className="font-extrabold text-white"
                      dir="ltr"
                      style={{ fontSize: 'clamp(14px, 1.5vh, 23px)' }}
                    >
                      (iOS)
                    </div>
                    <p
                      className="m-0 font-bold leading-snug text-sky-50/95"
                      style={{
                        marginTop: 'clamp(4px, 0.7vh, 12px)',
                        fontSize: 'clamp(13px, 1.25vh, 19px)',
                      }}
                    >
                      لتحميل اللعبة على أجهزة
                      <br />
                      آيفون وآيباد
                    </p>
                  </div>

                  <div className="flex w-full flex-col" style={{ marginTop: 'clamp(10px, 1.4vh, 24px)' }}>
                    <button
                      type="button"
                      onClick={handleIOSAction}
                      className="flex w-full items-center justify-center gap-2 rounded-full border-[2px] border-[#93c5fd]/85 px-4 font-black text-white whitespace-nowrap transition duration-150 hover:brightness-110 active:scale-[0.97] cursor-pointer"
                      style={{
                        paddingTop: 'clamp(7px, 0.85vh, 12px)',
                        paddingBottom: 'clamp(7px, 0.85vh, 12px)',
                        fontSize: 'clamp(15px, 1.35vh, 21px)',
                        background:
                          'linear-gradient(180deg, #3b82f6 0%, #1d4ed8 50%, #1e3a8a 100%)',
                        boxShadow:
                          '0 6px 16px rgba(0,0,0,0.62), inset 0 2px 3px rgba(255,255,255,0.45)',
                      }}
                    >
                      <Download size={20} strokeWidth={2.7} />
                      <span>تثبيت على آيفون</span>
                    </button>
                  </div>
                </div>
              </article>
            </div>
          </section>

          {/* Ornate FAQ Panel (clicking opens ornate floating answer modal — zero scroll!) */}
          <section
            aria-label="الأسئلة الشائعة"
            className="relative w-full"
            style={{
              marginTop: 'clamp(16px, 2.8vh, 46px)',
              filter: 'drop-shadow(0 18px 28px rgba(0,0,0,0.85))',
            }}
          >
            <div className="relative z-20 mx-auto -mb-[20px] flex items-center justify-center">
              <GoldFinial side="right" />
              <div
                className="p-[3px]"
                style={{
                  clipPath: NOTCHED_CLIP,
                  background: 'linear-gradient(180deg, #fef08a 0%, #d97706 52%, #fef08a 100%)',
                }}
              >
                <div
                  className="flex items-center gap-2.5"
                  style={{
                    clipPath: NOTCHED_CLIP_INNER,
                    background: 'linear-gradient(180deg, #1b140d 0%, #090604 100%)',
                    padding: 'clamp(4px, 0.6vh, 8px) clamp(24px, 3vw, 40px)',
                  }}
                >
                  <span
                    className="font-black leading-none text-[#fde047]"
                    style={{
                      fontSize: 'clamp(22px, 2.1vh, 34px)',
                      textShadow: '0 2px 10px rgba(250,204,21,0.55)',
                    }}
                  >
                    ؟
                  </span>
                  <h2
                    className="m-0 whitespace-nowrap font-black text-[#fef08a]"
                    style={{
                      fontSize: 'clamp(19px, 1.9vh, 30px)',
                      textShadow: '0 3px 8px rgba(0,0,0,0.9)',
                    }}
                  >
                    الأسئلة الشائعة
                  </h2>
                </div>
              </div>
              <GoldFinial side="left" />
            </div>

            <div
              className="p-[4px]"
              style={{
                clipPath: NOTCHED_CLIP,
                background:
                  'linear-gradient(180deg, #fef08a 0%, #b45309 28%, #78350f 55%, #f59e0b 84%, #fef08a 100%)',
              }}
            >
              <div
                className="flex flex-col"
                style={{
                  clipPath: NOTCHED_CLIP_INNER,
                  padding: 'clamp(26px, 2.6vh, 44px) clamp(14px, 2.2vw, 28px) clamp(12px, 1.6vh, 26px)',
                  gap: 'clamp(6px, 0.8vh, 12px)',
                  background:
                    'linear-gradient(180deg, rgba(6,28,58,0.96) 0%, rgba(3,16,36,0.98) 100%)',
                  boxShadow: 'inset 0 2px 18px rgba(56,189,248,0.18)',
                }}
              >
                {FAQ_ITEMS.map((item, idx) => (
                  <button
                    key={item.q}
                    type="button"
                    onClick={() => setActiveFaqIndex(idx)}
                    className="flex w-full items-center justify-between gap-4 rounded-xl border border-sky-400/35 bg-[#051a36]/90 px-4 text-right font-extrabold text-white shadow-[inset_0_1px_0_rgba(125,211,252,0.16)] transition-colors duration-150 hover:bg-sky-400/15 cursor-pointer"
                    style={{
                      paddingTop: 'clamp(6px, 0.95vh, 14px)',
                      paddingBottom: 'clamp(6px, 0.95vh, 14px)',
                      fontSize: 'clamp(14px, 1.35vh, 21px)',
                    }}
                  >
                    <span className="truncate leading-snug">{item.q}</span>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-black/35 text-[#fbbf24]">
                      <ChevronDown size={20} strokeWidth={3} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        </main>

        {/* ==================== BAND 3: TREASURE CHEST & WOODEN PLANK FOOTER ==================== */}
        <footer className="relative w-full shrink-0 overflow-hidden">
          <div className="relative mx-auto w-full max-w-[1024px]">
            <img
              src={footerTreasureImg}
              alt="صندوق كنز ذهبي — انضم الآن إلى فرسان المرجان"
              referrerPolicy="no-referrer"
              className="block w-full object-cover object-center"
              style={{ height: 'clamp(150px, 21vh, 380px)' }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0"
              style={{
                height: '34%',
                background:
                  'linear-gradient(180deg, rgba(2,14,32,0.96) 0%, rgba(2,14,32,0.45) 55%, rgba(2,14,32,0) 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-[64px]"
              style={{
                background: 'linear-gradient(90deg, rgba(2,12,28,0.9) 0%, rgba(2,12,28,0) 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-[64px]"
              style={{
                background: 'linear-gradient(270deg, rgba(2,12,28,0.9) 0%, rgba(2,12,28,0) 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[44px]"
              style={{
                background: 'linear-gradient(0deg, rgba(1,8,20,0.92) 0%, rgba(1,8,20,0) 100%)',
              }}
            />

            {/* Arabic CTA Text Inside the Weathered Wooden Plank */}
            <div
              className="pointer-events-none absolute flex flex-col items-center justify-center px-3 text-center"
              style={{
                left: '44%',
                right: '9%',
                top: '28%',
                bottom: '24%',
              }}
            >
              <div
                className="whitespace-nowrap font-['Changa',_'Cairo',_sans-serif] font-extrabold leading-none text-transparent bg-clip-text"
                style={{
                  fontSize: 'clamp(28px, 3.6vh, 56px)',
                  backgroundImage:
                    'linear-gradient(180deg, #fffde4 0%, #fde047 42%, #f59e0b 82%, #b45309 100%)',
                  filter:
                    'drop-shadow(0 3px 0 rgba(28,12,2,0.95)) drop-shadow(0 6px 12px rgba(0,0,0,0.9))',
                }}
              >
                فرسان المرجان
              </div>
              <div
                className="mt-1 whitespace-nowrap font-black text-[#fef08a]"
                style={{
                  fontSize: 'clamp(14px, 1.85vh, 27px)',
                  textShadow: '0 3px 10px rgba(0,0,0,0.98), 0 0 12px rgba(0,0,0,0.85)',
                }}
              >
                انضم الآن وكن من الأساطير
              </div>
            </div>

            <div
              className="absolute inset-x-0 bottom-2 text-center font-bold text-sky-100/80"
              style={{
                fontSize: 'clamp(11px, 0.9vh, 14px)',
                textShadow: '0 2px 6px rgba(0,0,0,0.95)',
              }}
            >
              جميع الحقوق محفوظة © فرسان المرجان
            </div>
          </div>
        </footer>
      </div>

      {/* ==================== SHORT NON-INSTRUCTION STATUS TOAST ==================== */}
      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-5 z-[100095] -translate-x-1/2 whitespace-nowrap rounded-xl border-2 border-[#fde047]/80 bg-[#071d3a]/95 px-6 py-3 text-[19px] font-black text-[#fef08a] shadow-2xl"
        >
          {statusNotice}
        </div>
      )}

      {/* ==================== FAQ ANSWER MODAL (keeps landing page non-scrollable!) ==================== */}
      {activeFaq && (
        <div
          dir="rtl"
          onClick={() => setActiveFaqIndex(null)}
          className="fixed inset-0 z-[100090] flex items-center justify-center bg-black/82 p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[780px] p-[4px] shadow-2xl"
            style={{
              clipPath: NOTCHED_CLIP,
              background: 'linear-gradient(180deg, #fef08a 0%, #d97706 52%, #fef08a 100%)',
            }}
          >
            <div
              className="relative bg-gradient-to-b from-[#0d2240] via-[#08172b] to-[#030b17] p-8 text-white"
              style={{ clipPath: NOTCHED_CLIP_INNER }}
            >
              <button
                type="button"
                onClick={() => setActiveFaqIndex(null)}
                aria-label="إغلاق"
                className="absolute left-6 top-6 flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <X size={28} />
              </button>

              <h3 className="m-0 mb-5 pl-16 text-[34px] font-black leading-snug text-[#fde047]">
                {activeFaq.q}
              </h3>

              <p className="m-0 rounded-xl border border-sky-500/35 bg-[#051224] p-7 text-[30px] font-bold leading-[1.75] text-sky-100">
                {activeFaq.a}
              </p>

              <button
                type="button"
                onClick={() => setActiveFaqIndex(null)}
                className="mt-6 w-full rounded-full border-2 border-[#d9f99d]/75 py-3.5 text-[26px] font-black text-white hover:brightness-110 cursor-pointer"
                style={{
                  background: 'linear-gradient(180deg, #84cc16 0%, #166534 100%)',
                }}
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default DownloadPage;
