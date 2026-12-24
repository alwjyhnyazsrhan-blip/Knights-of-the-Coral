import React from 'react';
import { useCutoutSpriteUrl } from '../utils/transparentSprite';

export const CutoutBuildingImage: React.FC<{
  src: string;
  fallbackSrc?: string;
  alt: string;
  width?: number;
  height?: number;
  style?: React.CSSProperties;
  className?: string;
}> = React.memo(({ src, fallbackSrc, alt, width, height, style, className }) => {
  const cutoutSrc = useCutoutSpriteUrl(src);
  return (
    <img
      src={cutoutSrc}
      alt={alt}
      width={width}
      height={height}
      loading="eager"
      decoding="async"
      draggable={false}
      referrerPolicy="no-referrer"
      className={className}
      onError={(e) => {
        if (fallbackSrc) {
          const img = e.currentTarget;
          if (img.src !== fallbackSrc) {
            img.src = fallbackSrc;
          }
        }
      }}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'contain',
        pointerEvents: 'none',
        ...style,
      }}
    />
  );
});

/* Shared Jade-Obsidian & Rose-Copper Octagonal Tile Container */
const IconBadgeShell: React.FC<{
  size?: number;
  active?: boolean;
  accent?: string;
  children: React.ReactNode;
}> = ({ size = 64, active = false, accent = '#2dd4bf', children }) => (
  <svg
    viewBox="0 0 80 80"
    width={size}
    height={size}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ display: 'block', overflow: 'visible' }}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={`shellMetal-${accent}`} x1="0" y1="0" x2="80" y2="80" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor={active ? '#ffd6be' : '#f09b72'} />
        <stop offset="50%" stopColor={active ? '#f07c4a' : '#c06238'} />
        <stop offset="100%" stopColor="#5c2814" />
      </linearGradient>
      <radialGradient id={`shellCore-${accent}`} cx="50%" cy="32%" r="68%">
        <stop offset="0%" stopColor={active ? '#164f56' : '#0f3940'} />
        <stop offset="65%" stopColor="#072125" />
        <stop offset="100%" stopColor="#031114" />
      </radialGradient>
    </defs>
    {/* Octagonal brushed rose-copper outer rim */}
    <polygon
      points="24,4 56,4 76,24 76,56 56,76 24,76 4,56 4,24"
      fill={`url(#shellMetal-${accent})`}
      stroke="#031417"
      strokeWidth="2.6"
    />
    {/* Recessed emerald-obsidian core */}
    <polygon
      points="26,9.5 54,9.5 70.5,26 70.5,54 54,70.5 26,70.5 9.5,54 9.5,26"
      fill={`url(#shellCore-${accent})`}
      stroke={active ? '#5eead4' : accent}
      strokeWidth={active ? '2.4' : '1.4'}
      strokeOpacity={active ? '0.95' : '0.55'}
    />
    {/* Inner corner studs */}
    <circle cx="26" cy="14" r="1.4" fill="#ffd8c2" opacity="0.7" />
    <circle cx="54" cy="14" r="1.4" fill="#ffd8c2" opacity="0.7" />
    <circle cx="26" cy="66" r="1.4" fill="#ffd8c2" opacity="0.55" />
    <circle cx="54" cy="66" r="1.4" fill="#ffd8c2" opacity="0.55" />
    {children}
  </svg>
);

export const ClanNavIcon: React.FC<{ size?: number; active?: boolean }> = ({ size = 64, active }) => (
  <IconBadgeShell size={size} active={active} accent="#2dd4bf">
    <path
      d="M40 18 L57 25 V40 C57 51.5 49.6 59 40 62 C30.4 59 23 51.5 23 40 V25 L40 18 Z"
      fill="#0d9488"
      stroke="#e6faf7"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path
      d="M40 23 L52 28 V39.5 C52 48 46.8 53.8 40 56.4 C33.2 53.8 28 48 28 39.5 V28 L40 23 Z"
      fill="#062c31"
    />
    <polygon
      points="40,28 43.2,35.4 51,36.1 45,41.2 46.8,48.8 40,44.7 33.2,48.8 35,41.2 29,36.1 36.8,35.4"
      fill="#ff9e6d"
      stroke="#fff0e5"
      strokeWidth="1.2"
    />
  </IconBadgeShell>
);

export const RankNavIcon: React.FC<{ size?: number; active?: boolean }> = ({ size = 64, active }) => (
  <IconBadgeShell size={size} active={active} accent="#f07c4a">
    {/* Crossed aquamarine tridents */}
    <path d="M24 56 L54 24" stroke="#5eead4" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M46 24 L54 24 L54 32" stroke="#5eead4" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M56 56 L26 24" stroke="#5eead4" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M34 24 L26 24 L26 32" stroke="#5eead4" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    {/* Central coral crown emblem */}
    <path
      d="M27 52 L29 38 L35 44 L40 34 L45 44 L51 38 L53 52 Z"
      fill="#f07c4a"
      stroke="#fff0e5"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <rect x="27" y="52" width="26" height="5" rx="2" fill="#ffd5bd" stroke="#5c2814" strokeWidth="1.2" />
  </IconBadgeShell>
);

export const ShopNavIcon: React.FC<{ size?: number; active?: boolean }> = ({ size = 64, active }) => (
  <IconBadgeShell size={size} active={active} accent="#34d399">
    {/* Emerald domed bazaar pavilion */}
    <path d="M22 36 Q40 16 58 36 Z" fill="#14b8a6" stroke="#e6faf7" strokeWidth="2" strokeLinejoin="round" />
    <line x1="40" y1="16" x2="40" y2="23" stroke="#ffd5bd" strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="40" cy="15.5" r="2.8" fill="#ff9e6d" />
    <rect x="21" y="35" width="38" height="7" rx="2.5" fill="#f07c4a" stroke="#5c2814" strokeWidth="1.6" />
    <rect x="24" y="42" width="32" height="17" rx="2" fill="#0d3d43" stroke="#5eead4" strokeWidth="1.6" />
    <path d="M35 59 V47 C35 44.5 37.2 43 40 43 C42.8 43 45 44.5 45 47 V59" fill="#04191c" stroke="#ffbe9b" strokeWidth="1.6" />
    <rect x="27.5" y="46.5" width="4.5" height="6" rx="1" fill="#5eead4" opacity="0.85" />
    <rect x="48" y="46.5" width="4.5" height="6" rx="1" fill="#5eead4" opacity="0.85" />
  </IconBadgeShell>
);

export const InventoryNavIcon: React.FC<{ size?: number; active?: boolean }> = ({ size = 64, active }) => (
  <IconBadgeShell size={size} active={active} accent="#38bdf8">
    {/* Reinforced Jade & Copper Naval Vault Chest */}
    <rect x="20" y="30" width="40" height="28" rx="4" fill="#0f4952" stroke="#ffd5bd" strokeWidth="2.2" />
    <path d="M20 34 C20 25 26 22 40 22 C54 22 60 25 60 34 Z" fill="#14b8a6" stroke="#ffd5bd" strokeWidth="2.2" />
    <line x1="20" y1="36" x2="60" y2="36" stroke="#f07c4a" strokeWidth="3.2" />
    <line x1="30" y1="23" x2="30" y2="58" stroke="#f07c4a" strokeWidth="2.4" />
    <line x1="50" y1="23" x2="50" y2="58" stroke="#f07c4a" strokeWidth="2.4" />
    <polygon points="40,33 45,39 40,45 35,39" fill="#fff0e5" stroke="#5c2814" strokeWidth="1.6" />
  </IconBadgeShell>
);

export const ChatNavIcon: React.FC<{ size?: number; active?: boolean }> = ({ size = 64, active }) => (
  <IconBadgeShell size={size} active={active} accent="#5eead4">
    <path
      d="M20 26 C20 22 23.2 19 27 19 H53 C56.8 19 60 22 60 26 V44 C60 48 56.8 51 53 51 H36 L24 60 V51 H27 C23.2 51 20 48 20 44 Z"
      fill="#0d9488"
      stroke="#e6faf7"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <circle cx="31" cy="35" r="3.4" fill="#fff0e5" />
    <circle cx="40" cy="35" r="3.4" fill="#ffbe9b" />
    <circle cx="49" cy="35" r="3.4" fill="#fff0e5" />
  </IconBadgeShell>
);

export const SettingsNavIcon: React.FC<{ size?: number; active?: boolean }> = ({ size = 64, active }) => (
  <IconBadgeShell size={size} active={active} accent="#f09b72">
    {/* Brushed Copper Maritime Helm Wheel */}
    <g stroke="#ffd5bd" strokeWidth="3.2" strokeLinecap="round">
      <line x1="40" y1="16" x2="40" y2="64" />
      <line x1="16" y1="40" x2="64" y2="40" />
      <line x1="23" y1="23" x2="57" y2="57" />
      <line x1="57" y1="23" x2="23" y2="57" />
    </g>
    <circle cx="40" cy="40" r="16" fill="#06282e" stroke="#f07c4a" strokeWidth="4.4" />
    <circle cx="40" cy="40" r="6.5" fill="#2dd4bf" stroke="#e6faf7" strokeWidth="2" />
  </IconBadgeShell>
);

export const AlertsTileEmblem: React.FC<{ size?: number; hasAlerts?: boolean }> = ({ size = 68, hasAlerts }) => (
  <IconBadgeShell size={size} active={hasAlerts} accent={hasAlerts ? '#fb7185' : '#f07c4a'}>
    {/* Coral Bell Siren Shield */}
    <path
      d="M40 20 C31 20 26 26.5 26 35 V44 L21 50 H59 L54 44 V35 C54 26.5 49 20 40 20 Z"
      fill={hasAlerts ? '#ef4444' : '#f07c4a'}
      stroke="#fff0e5"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <circle cx="40" cy="54.5" r="4.5" fill="#ffd5bd" stroke="#5c2814" strokeWidth="1.5" />
    <circle cx="40" cy="17.5" r="2.6" fill="#5eead4" />
  </IconBadgeShell>
);

export const RefreshEmblem: React.FC<{ size?: number }> = ({ size = 64 }) => (
  <IconBadgeShell size={size} accent="#2dd4bf">
    <path
      d="M52.5 34 A14 14 0 1 0 51.5 47"
      stroke="#5eead4"
      strokeWidth="4.2"
      strokeLinecap="round"
    />
    <polygon points="56,28 57.5,39.5 46.5,36.5" fill="#ff9e6d" stroke="#fff0e5" strokeWidth="1.2" />
  </IconBadgeShell>
);

export const GoldCoinSvg: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg viewBox="0 0 36 36" width={size} height={size} fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
    <polygon points="11,2 25,2 34,11 34,25 25,34 11,34 2,25 2,11" fill="#f07c4a" stroke="#4a1909" strokeWidth="2.2" />
    <polygon points="12.5,5.5 23.5,5.5 30.5,12.5 30.5,23.5 23.5,30.5 12.5,30.5 5.5,23.5 5.5,12.5" fill="#0d3d43" stroke="#ffd5bd" strokeWidth="1.2" />
    <polygon points="18,8.5 25.5,18 18,27.5 10.5,18" fill="#ffad85" />
    <circle cx="18" cy="18" r="2.8" fill="#fff5ee" />
  </svg>
);

export const GemSvg: React.FC<{ size?: number }> = ({ size = 26 }) => (
  <svg viewBox="0 0 36 36" width={size} height={size} fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
    <polygon points="18,2 31,11.5 26.5,33 9.5,33 5,11.5" fill="#2dd4bf" stroke="#042422" strokeWidth="2.2" strokeLinejoin="round" />
    <polygon points="18,2 24,12 18,32 12,12" fill="#99f6e4" fillOpacity="0.6" />
    <polygon points="5,11.5 12,12 18,2" fill="#ecfdf5" fillOpacity="0.7" />
  </svg>
);

export const FishCounterSvg: React.FC<{ size?: number }> = ({ size = 26 }) => (
  <svg viewBox="0 0 38 26" width={size} height={Math.round(size * 0.68)} fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
    <path
      d="M27 13 C23 6 15.5 3.5 9 5.5 C5 6.8 2 10 1 13 C2 16 5 19.2 9 20.5 C15.5 22.5 23 20 27 13 Z"
      fill="#38bdf8"
      stroke="#082f49"
      strokeWidth="1.8"
    />
    <path d="M26.5 13 L35 6.5 C36 10.5 36 15.5 35 19.5 Z" fill="#f07c4a" stroke="#4a1909" strokeWidth="1.5" strokeLinejoin="round" />
    <ellipse cx="12" cy="14" rx="5.5" ry="2.8" fill="#e0f2fe" fillOpacity="0.75" />
    <circle cx="7.5" cy="11.5" r="1.8" fill="#041517" />
    <circle cx="7" cy="11" r="0.65" fill="#ffffff" />
  </svg>
);

export const ProfileOctagonFrame: React.FC<{
  level: number;
  avatar?: string;
  isImageAvatar: boolean;
  showDefault: boolean;
}> = ({ level, avatar, isImageAvatar, showDefault }) => (
  <div
    style={{
      position: 'relative',
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    {/* Octagonal Rose-Copper Border */}
    <div
      style={{
        position: 'relative',
        width: '92%',
        height: '88%',
        clipPath: 'polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)',
        background: 'linear-gradient(145deg, #ffd5bd 0%, #f07c4a 48%, #7a2d11 100%)',
        padding: '4px',
        boxShadow: '0 6px 18px rgba(0, 0, 0, 0.72)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          clipPath: 'polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)',
          background: 'radial-gradient(circle at 50% 30%, #124850 0%, #051c20 80%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {showDefault ? (
          <svg viewBox="0 0 64 64" width="76%" height="76%" fill="none" aria-hidden="true">
            <circle cx="32" cy="24" r="11" fill="#5eead4" fillOpacity="0.9" />
            <path d="M12 56 C13 43 21.5 38 32 38 C42.5 38 51 43 52 56" fill="#2dd4bf" fillOpacity="0.82" />
            <path d="M21 18 Q32 8 43 18 L40 21 H24 Z" fill="#f07c4a" stroke="#fff0e5" strokeWidth="1.2" />
          </svg>
        ) : isImageAvatar ? (
          <img
            src={avatar}
            alt="صورة القبطان"
            width={128}
            height={128}
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            draggable={false}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <span style={{ fontSize: 'clamp(22px, 4vw, 42px)', lineHeight: 1 }}>{avatar}</span>
        )}
      </div>
    </div>

    {/* Bottom Diamond Level Crest */}
    <div
      style={{
        position: 'absolute',
        bottom: '2%',
        left: '50%',
        transform: 'translateX(-50%)',
        minWidth: '40px',
        height: '25px',
        padding: '0 9px',
        borderRadius: '7px',
        background: 'linear-gradient(180deg, #0d9488 0%, #053e3b 100%)',
        border: '2px solid #ffd5bd',
        boxShadow: '0 3px 10px rgba(0, 0, 0, 0.85)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 4,
      }}
    >
      <span
        style={{
          fontSize: level >= 100 ? '13px' : '15px',
          fontWeight: 900,
          color: '#f0fdfa',
          fontVariantNumeric: 'tabular-nums',
          lineHeight: 1,
        }}
      >
        {level}
      </span>
    </div>
  </div>
);
