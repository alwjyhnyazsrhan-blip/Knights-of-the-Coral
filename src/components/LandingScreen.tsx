import React, { useState } from 'react';
import { Shield, Anchor, Trophy, LogIn, Swords, Ship } from 'lucide-react';
import {
  CLIENT_NEW_HARBOR_BG,
  CLIENT_BRAND_NAME,
  CLIENT_BRAND_TAGLINE,
  CLIENT_NEW_SHIP_EXPLORER_IMG,
  CLIENT_NEW_SHIP_DREADNOUGHT_IMG,
  CLIENT_NEW_SUBMARINE_IMG,
} from '../utils/clientThemeAssets';
import { useCutoutSpriteUrl } from '../utils/transparentSprite';

interface LandingScreenProps {
  onStartFree: () => void;
  onLogin: () => void;
}

const FEATURES = [
  {
    id: 'fleet',
    icon: Ship,
    title: 'أسطول متطور وغواصات',
    desc: 'ابنِ سفن الاستكشاف والبوارج المدرعة والغواصات المضيئة مع ترقيات متدرجة للطاقة والسرعة والدفاع.',
  },
  {
    id: 'sanctuary',
    icon: Anchor,
    title: 'مخزن المرجان وبورصة الصيد',
    desc: 'خزّن صيدك في بيت السمك الزجاجي وراقب أوقات الذروة اليومية والأسبوعية لمضاعفة أرباح الذهب.',
  },
  {
    id: 'alliances',
    icon: Shield,
    title: 'تحالفات ومعارك حية',
    desc: 'كوّن تحالفاً مع القباطنة، واجه وحوش المحيط، ودافع عن قلعتك البحرية في ترتيب السيرفر.',
  },
];

function LandingShipPreview({
  src,
  alt,
  flip = false,
}: {
  src: string;
  alt: string;
  flip?: boolean;
}) {
  const cutout = useCutoutSpriteUrl(src);
  return (
    <img
      src={cutout}
      alt={alt}
      referrerPolicy="no-referrer"
      className="h-24 w-auto object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.75)] select-none pointer-events-none"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    />
  );
}

export default function LandingScreen({ onStartFree, onLogin }: LandingScreenProps) {
  const [selectedFeature, setSelectedFeature] = useState<string>(FEATURES[0].id);

  return (
    <div
      id="game-landing-screen"
      className="min-h-screen w-full bg-[#041517] text-[#e6faf7] relative overflow-hidden flex flex-col justify-between select-none"
      style={{ fontFamily: "'Tajawal', system-ui, sans-serif" }}
      dir="rtl"
    >
      {/* Full-bleed Coral Citadel Harbor Backdrop */}
      <div className="absolute inset-0 z-0">
        <img
          src={CLIENT_NEW_HARBOR_BG}
          alt={CLIENT_BRAND_NAME}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(4,21,23,0.88) 0%, rgba(4,21,23,0.52) 45%, rgba(4,21,23,0.96) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 35%, rgba(45,212,191,0.16) 0%, transparent 58%)',
          }}
        />
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-20 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-xl overflow-hidden flex items-center justify-center shrink-0"
            style={{
              background: 'linear-gradient(145deg, #0d3d43 0%, #051c20 100%)',
              border: '2px solid rgba(240,124,74,0.82)',
              boxShadow: '0 6px 18px rgba(0,0,0,0.6)',
            }}
          >
            <img
              src="/dark-fleet-icon-192.png"
              alt={CLIENT_BRAND_NAME}
              width={44}
              height={44}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="leading-tight">
            <div
              className="text-xl sm:text-2xl font-black text-[#e6faf7]"
              style={{ fontFamily: "'Readex Pro', 'Tajawal', sans-serif" }}
            >
              {CLIENT_BRAND_NAME}
            </div>
            <div className="text-xs font-bold text-[#99f6e4]/80">{CLIENT_BRAND_TAGLINE}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogin}
          className="px-4 sm:px-5 py-2.5 rounded-xl font-extrabold text-sm flex items-center gap-2 transition-all hover:brightness-110 active:scale-95 cursor-pointer whitespace-nowrap"
          style={{
            background: 'rgba(8, 36, 40, 0.88)',
            border: '1.5px solid rgba(94, 234, 212, 0.55)',
            color: '#ccfbf1',
            boxShadow: '0 6px 20px rgba(0,0,0,0.45)',
          }}
        >
          <LogIn className="w-4 h-4 text-[#f07c4a]" />
          <span>تسجيل الدخول</span>
        </button>
      </header>

      {/* Main Hero Section */}
      <main className="relative z-20 flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 flex flex-col items-center justify-center text-center">
        <div
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-5 text-xs sm:text-sm font-extrabold"
          style={{
            background: 'rgba(240, 124, 74, 0.14)',
            border: '1px solid rgba(240, 124, 74, 0.55)',
            color: '#ffd5bd',
          }}
        >
          <Trophy className="w-4 h-4 text-[#f07c4a]" />
          <span>الجيل الجديد من حروب وإمبراطوريات البحار</span>
        </div>

        <h1
          className="text-4xl sm:text-6xl font-black tracking-tight text-white mb-4 leading-tight max-w-3xl"
          style={{
            fontFamily: "'Readex Pro', 'Tajawal', sans-serif",
            textShadow: '0 8px 32px rgba(0,0,0,0.75)',
          }}
        >
          ابنِ قلعتك المرجانية وسيطر على{' '}
          <span style={{ color: '#5eead4' }}>أعماق المحيط</span>
        </h1>

        <p className="text-base sm:text-lg text-[#ccfbf1]/90 max-w-2xl leading-relaxed mb-8 font-medium">
          وجّه أسطولك من السفن الشراعية والبوارج والغواصات، طوّر بيت السمك وبيت السفن، وتنافس مع القباطنة على عرش البحر.
        </p>

        {/* Primary Action CTAs */}
        <div className="flex flex-wrap items-center justify-center gap-4 mb-10">
          <button
            type="button"
            onClick={onStartFree}
            className="px-8 py-3.5 rounded-2xl font-black text-base sm:text-lg flex items-center gap-2.5 transition-all hover:scale-[1.03] active:scale-95 cursor-pointer"
            style={{
              background: 'linear-gradient(135deg, #f07c4a 0%, #ea580c 100%)',
              border: '2px solid #ffd5bd',
              color: '#ffffff',
              boxShadow: '0 12px 30px rgba(240,124,74,0.38)',
            }}
          >
            <Swords className="w-5 h-5" />
            <span>ابدأ اللعب مجاناً</span>
          </button>

          <button
            type="button"
            onClick={onLogin}
            className="px-7 py-3.5 rounded-2xl font-extrabold text-base sm:text-lg flex items-center gap-2 transition-all hover:brightness-110 active:scale-95 cursor-pointer"
            style={{
              background: 'rgba(6, 30, 34, 0.85)',
              border: '1.5px solid rgba(45, 212, 191, 0.65)',
              color: '#e6faf7',
              boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
            }}
          >
            <LogIn className="w-5 h-5 text-[#5eead4]" />
            <span>دخول حساب القبطان</span>
          </button>
        </div>

        {/* Fleet Showcase Strip */}
        <div
          className="w-full max-w-3xl rounded-3xl px-6 py-4 mb-8 flex items-center justify-around gap-4 overflow-hidden"
          style={{
            background: 'linear-gradient(180deg, rgba(8,36,40,0.72) 0%, rgba(4,21,23,0.88) 100%)',
            border: '1px solid rgba(45,212,191,0.32)',
            boxShadow: '0 18px 40px rgba(0,0,0,0.55)',
          }}
        >
          <div className="flex flex-col items-center gap-1">
            <LandingShipPreview src={CLIENT_NEW_SHIP_EXPLORER_IMG} alt="سفينة الاستكشاف" />
            <span className="text-xs font-extrabold text-[#99f6e4]">أسطول الاستكشاف</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <LandingShipPreview src={CLIENT_NEW_SHIP_DREADNOUGHT_IMG} alt="البارجة الإمبراطورية" flip />
            <span className="text-xs font-extrabold text-[#ffd5bd]">بوارج القتال</span>
          </div>
          <div className="hidden sm:flex flex-col items-center gap-1">
            <LandingShipPreview src={CLIENT_NEW_SUBMARINE_IMG} alt="غواصة الأعماق" />
            <span className="text-xs font-extrabold text-[#5eead4]">غواصات الأعماق</span>
          </div>
        </div>

        {/* Feature Cards */}
        <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-4 text-right">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            const active = selectedFeature === feat.id;
            return (
              <button
                key={feat.id}
                type="button"
                onClick={() => setSelectedFeature(feat.id)}
                className="rounded-2xl p-5 transition-all cursor-pointer text-right flex flex-col gap-2"
                style={{
                  background: active
                    ? 'linear-gradient(180deg, rgba(13,59,66,0.92) 0%, rgba(6,30,34,0.95) 100%)'
                    : 'rgba(6, 26, 30, 0.78)',
                  border: active
                    ? '1.5px solid rgba(240,124,74,0.78)'
                    : '1px solid rgba(45,212,191,0.22)',
                  boxShadow: active ? '0 10px 28px rgba(0,0,0,0.45)' : 'none',
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: active ? 'rgba(240,124,74,0.22)' : 'rgba(45,212,191,0.14)',
                      color: active ? '#ff9e6d' : '#5eead4',
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-black text-white">{feat.title}</h3>
                </div>
                <p className="text-sm text-[#ccfbf1]/80 leading-relaxed font-medium">{feat.desc}</p>
              </button>
            );
          })}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-20 w-full py-4 text-center text-xs font-bold text-[#99f6e4]/60">
        {CLIENT_BRAND_NAME} — {CLIENT_BRAND_TAGLINE}
      </footer>
    </div>
  );
}
