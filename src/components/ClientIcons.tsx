import React from 'react';
import { useCutoutSpriteUrl } from '../utils/transparentSprite';
import navClan3dImg from '../assets/images/nav_clan_3d_1798141566955.jpg';
import navRank3dImg from '../assets/images/nav_rank_3d_1798141566339.jpg';
import navShop3dImg from '../assets/images/nav_shop_3d_1798141566910.jpg';
import navVault3dImg from '../assets/images/nav_vault_3d_1798141567652.jpg';
import navChat3dImg from '../assets/images/nav_chat_3d_1798141568612.jpg';
import navSettings3dImg from '../assets/images/nav_settings_3d_1798141568078.jpg';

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

const Nav3DIcon: React.FC<{
  src: string;
  alt: string;
  size?: number;
  active?: boolean;
}> = React.memo(({ src, alt, size = 76, active = false }) => {
  const cutoutSrc = useCutoutSpriteUrl(src, true);
  return (
    <img
      src={cutoutSrc}
      alt={alt}
      width={size}
      height={size}
      loading="eager"
      decoding="async"
      draggable={false}
      referrerPolicy="no-referrer"
      className="nav-3d-icon"
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        display: 'block',
        flexShrink: 0,
        pointerEvents: 'none',
        filter: active
          ? 'drop-shadow(0 0 10px rgba(45, 212, 191, 0.72)) drop-shadow(0 6px 10px rgba(0, 0, 0, 0.84))'
          : 'drop-shadow(0 5px 9px rgba(0, 0, 0, 0.82))',
      }}
    />
  );
});

export const ClanNavIcon: React.FC<{ size?: number; active?: boolean }> = ({ size = 64, active }) => (
  <Nav3DIcon src={navClan3dImg} alt="التحالف" size={size} active={active} />
);

export const RankNavIcon: React.FC<{ size?: number; active?: boolean }> = ({ size = 64, active }) => (
  <Nav3DIcon src={navRank3dImg} alt="الترتيب" size={size} active={active} />
);

export const ShopNavIcon: React.FC<{ size?: number; active?: boolean }> = ({ size = 64, active }) => (
  <Nav3DIcon src={navShop3dImg} alt="المتجر" size={size} active={active} />
);

export const InventoryNavIcon: React.FC<{ size?: number; active?: boolean }> = ({ size = 64, active }) => (
  <Nav3DIcon src={navVault3dImg} alt="المستودع" size={size} active={active} />
);

export const ChatNavIcon: React.FC<{ size?: number; active?: boolean }> = ({ size = 64, active }) => (
  <Nav3DIcon src={navChat3dImg} alt="الدردشة" size={size} active={active} />
);

export const SettingsNavIcon: React.FC<{ size?: number; active?: boolean }> = ({ size = 64, active }) => (
  <Nav3DIcon src={navSettings3dImg} alt="الإعدادات" size={size} active={active} />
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
