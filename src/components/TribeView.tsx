import React, { useState, useMemo, useEffect, useRef } from 'react';
import tribeMonsterIconImg from '../assets/images/tribe_monster_icon_v3.webp';
import tribeMonsterBossImg from '../assets/images/tribe_monster_boss_v3_cutout.webp';
import { auth } from '../firebase';
import { supabase } from '../supabase';
import {
  tribeNameExists,
  createTribeDoc,
  updateTribeDoc,
  deleteTribeDoc,
  listTribes,
  addTribeMemberInDb,
  removeTribeMemberInDb,
  transferTribeLeadershipInDb,
  upsertUserDoc,
  insertChatMessage,
  insertHarborEvent,
  subscribeToChats,
  isTransientRealtimeError,
  recordTribeMonsterContributionInDb,
  formatSupabaseError,
} from '../services/supabaseDb';
import { runSerializedUserDocOp } from '../services/financialTransaction';
import {
  FIXER_LARGE_ICON,
  FIXER_LEGENDARY_ICON,
  getShipMaxHeart,
  LUCK_PIRATE_ICON,
  normalizeShipEnergyToCargo,
  WEAPON_ATOMIC_BOMB_ICON,
  WEAPON_LARGE_MISSILE_ICON,
  WEAPON_MEDIA_BOMB_ICON,
  WEAPON_MEDIUM_MISSILE_ICON,
  WEAPON_SMALL_MISSILE_ICON,
} from '../data';
import { TribeJoinRequest, TribeInvitation } from '../types';
import { extractEmailUsername, resolveRealUsername } from '../utils/playerIdentity';
import { useMonsterCutoutUrl } from '../utils/transparentSprite';
import ShipImage from './ShipImage';
import { CLIENT_BG_LEADERBOARD_HALL, CLIENT_BG_CHAT_TAVERN } from '../utils/clientThemeAssets';
import {
  MAX_TRIBE_LEVEL,
  TRIBE_LEVEL_RULES,
  TRIBE_POINT_SOURCES,
  getTribeMaxMembers,
  getTribeLevelTarget,
  getTribeLevelFromPower,
  createTribeMonster,
  normalizeTribeMonster,
  TribeMonsterState,
  TribeMonsterAttackLog,
  MONSTER_WEAPON_CONTRIBUTION_POINTS,
  MONSTER_WEAPON_ARABIC_LABELS,
  MonsterAttackWeaponKey,
  applyMonsterAttackToState,
  sumTribeMonsterMemberPoints,
} from '../utils/tribeProgression';

export {
  MAX_TRIBE_LEVEL,
  TRIBE_LEVEL_RULES,
  TRIBE_POINT_SOURCES,
  getTribeMaxMembers,
  getTribeLevelTarget,
  getTribeLevelFromPower,
};

export interface TribeLevelSpec {
  level: number;
  numberAr: string;
  name: string;
  tag: string;
  points: number;
  dailyPoints: number;
  maxMembers: number;
  icon: string;
  accentColor: string;
  bonusDesc: string;
  costToUnlock: number;
}

export const TRIBE_DEPTHS: TribeLevelSpec[] = TRIBE_LEVEL_RULES.map((rule) => ({
  level: rule.level,
  numberAr: rule.numberAr,
  name: rule.title,
  tag: `الأعضاء ${rule.maxMembers}`,
  points: rule.pointsRequired,
  dailyPoints: rule.pointsRequired,
  maxMembers: rule.maxMembers,
  icon: rule.icon,
  accentColor: rule.accentColor,
  bonusDesc: rule.bonusDesc,
  costToUnlock: rule.pointsRequired,
}));

export const toArabicDigits = (val: number | string): string => {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(val).replace(/[0-9]/g, (w) => digits[+w]);
};

// Crisp ornate metallic game icons matching the user's reference screenshot
const GoldenFlagIcon: React.FC = () => (
  <svg width="54" height="54" viewBox="0 0 64 64" fill="none" aria-hidden="true" style={{ filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.7))', flexShrink: 0 }}>
    <path d="M18 10V54" stroke="#e9cb88" strokeWidth="5.5" strokeLinecap="round" />
    <circle cx="18" cy="10" r="4.5" fill="#f7dfa3" stroke="#7c5617" strokeWidth="2" />
    <path
      d="M21 13C30 9 39 19 49 14V35C39 40 30 30 21 34V13Z"
      fill="url(#goldFlagGrad)"
      stroke="#6d480e"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <defs>
      <linearGradient id="goldFlagGrad" x1="21" y1="12" x2="49" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fde9b4" />
        <stop offset="55%" stopColor="#d7ac5d" />
        <stop offset="100%" stopColor="#9c7026" />
      </linearGradient>
    </defs>
  </svg>
);

const GoldenGavelIcon: React.FC = () => (
  <svg width="54" height="54" viewBox="0 0 64 64" fill="none" aria-hidden="true" style={{ filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.7))', flexShrink: 0 }}>
    <g transform="rotate(-42 32 32)">
      <rect x="28" y="24" width="8" height="32" rx="4" fill="url(#gavelHandle)" stroke="#62400c" strokeWidth="2" />
      <rect x="14" y="10" width="36" height="17" rx="4.5" fill="url(#gavelHead)" stroke="#62400c" strokeWidth="2.4" />
      <line x1="21" y1="10" x2="21" y2="27" stroke="#62400c" strokeWidth="2" />
      <line x1="43" y1="10" x2="43" y2="27" stroke="#62400c" strokeWidth="2" />
    </g>
    <defs>
      <linearGradient id="gavelHead" x1="14" y1="10" x2="50" y2="27" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fce8b2" />
        <stop offset="55%" stopColor="#d2a556" />
        <stop offset="100%" stopColor="#8d621c" />
      </linearGradient>
      <linearGradient id="gavelHandle" x1="28" y1="24" x2="36" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ecc883" />
        <stop offset="100%" stopColor="#8e6320" />
      </linearGradient>
    </defs>
  </svg>
);

const EnvelopeInviteIcon: React.FC = () => (
  <svg width="36" height="30" viewBox="0 0 48 42" fill="none" aria-hidden="true" style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.65))', flexShrink: 0 }}>
    {/* Green letter sticking out */}
    <rect x="9" y="5" width="30" height="20" rx="2" fill="#8ad468" stroke="#366b22" strokeWidth="2" />
    <line x1="15" y1="11" x2="33" y2="11" stroke="#366b22" strokeWidth="2" strokeLinecap="round" />
    <line x1="15" y1="16" x2="29" y2="16" stroke="#366b22" strokeWidth="2" strokeLinecap="round" />
    {/* Parchment envelope body */}
    <path d="M4 15H44V37C44 38.6 42.6 40 41 40H7C5.4 40 4 38.6 4 37V15Z" fill="#d9be92" stroke="#5e4324" strokeWidth="2.2" />
    <path d="M4 16L24 30L44 16" stroke="#5e4324" strokeWidth="2.2" strokeLinejoin="round" fill="#cbb082" />
  </svg>
);

const MonsterGiftChestIcon: React.FC<{ size?: number; unlocked?: boolean }> = ({ size = 46, unlocked = false }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
    style={{
      filter: unlocked
        ? 'drop-shadow(0 0 8px rgba(250, 204, 21, 0.85)) drop-shadow(0 3px 6px rgba(0,0,0,0.85))'
        : 'drop-shadow(0 3px 6px rgba(0,0,0,0.85))',
      flexShrink: 0,
    }}
  >
    <defs>
      <linearGradient id="giftChestWood" x1="10" y1="26" x2="54" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#9a5b25" />
        <stop offset="55%" stopColor="#6b3812" />
        <stop offset="100%" stopColor="#3d1e08" />
      </linearGradient>
      <linearGradient id="giftChestLid" x1="10" y1="10" x2="54" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#b8732f" />
        <stop offset="60%" stopColor="#7c4215" />
        <stop offset="100%" stopColor="#4c2509" />
      </linearGradient>
      <linearGradient id="giftChestGold" x1="8" y1="12" x2="56" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="45%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    {/* Sparkles */}
    <path d="M51 9L52.4 12.6L56 14L52.4 15.4L51 19L49.6 15.4L46 14L49.6 12.6L51 9Z" fill="#fef08a" />
    <circle cx="13" cy="14" r="2" fill="#fde047" />
    <circle cx="56" cy="24" r="1.6" fill="#7dd3fc" />
    {/* Open Lid */}
    <path d="M10 24C10 15 18 10 32 10C46 10 54 15 54 24L52 27H12L10 24Z" fill="url(#giftChestLid)" stroke="#f59e0b" strokeWidth="2.4" />
    <path d="M21 12V27M43 12V27" stroke="url(#giftChestGold)" strokeWidth="3.5" />
    {/* Treasure Glow Inside */}
    <ellipse cx="32" cy="27" rx="19" ry="5" fill="#fde047" opacity="0.85" />
    <circle cx="24" cy="26" r="4" fill="#fbbf24" stroke="#92400e" strokeWidth="1.2" />
    <circle cx="32" cy="24.5" r="4.5" fill="#fde047" stroke="#92400e" strokeWidth="1.2" />
    <circle cx="40" cy="26" r="4" fill="#fbbf24" stroke="#92400e" strokeWidth="1.2" />
    <polygon points="32,18 36,23 32,27 28,23" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1" />
    {/* Chest Base */}
    <rect x="9" y="27" width="46" height="26" rx="4.5" fill="url(#giftChestWood)" stroke="url(#giftChestGold)" strokeWidth="2.6" />
    {/* Gold Vertical Straps & Rim */}
    <rect x="9" y="27" width="46" height="5" rx="2" fill="url(#giftChestGold)" />
    <rect x="19" y="27" width="4.5" height="26" fill="url(#giftChestGold)" />
    <rect x="40.5" y="27" width="4.5" height="26" fill="url(#giftChestGold)" />
    {/* Center Gold Lock */}
    <rect x="27" y="29" width="10" height="12" rx="2.5" fill="#fef08a" stroke="#78350f" strokeWidth="2" />
    <circle cx="32" cy="34" r="1.8" fill="#451a03" />
    <path d="M32 35.5V38.5" stroke="#451a03" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);
const CREATE_TRIBE_COST = 10_000_000;

const TRIBE_EMBLEM_OPTIONS: Array<{ id: string; label: string }> = [
  { id: '⚔️', label: 'السيوف المتقاطعة' },
  { id: '👑', label: 'التاج الملكي' },
  { id: '⚓', label: 'المرساة الذهبية' },
  { id: '🛡️', label: 'درع الحرس' },
  { id: '🐉', label: 'التنين البحري' },
  { id: '🦈', label: 'القرش الأبيض' },
  { id: '💎', label: 'جوهرة الأعماق' },
  { id: '🧭', label: 'بوصلة القبطان' },
];

const TribeEmblemCrest: React.FC<{
  emblem?: string;
  size?: number;
  fieryGlow?: boolean;
  oceanGold?: boolean;
}> = ({ emblem = '⚔️', size = 152, fieryGlow = false, oceanGold = false }) => {
  const safeEmblem = emblem || '⚔️';
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill="none"
      aria-hidden="true"
      style={{
        filter: oceanGold
          ? 'drop-shadow(0 0 16px rgba(251, 191, 36, 0.85)) drop-shadow(0 0 28px rgba(245, 158, 11, 0.45)) drop-shadow(0 6px 14px rgba(0, 0, 0, 0.85))'
          : fieryGlow
          ? 'drop-shadow(0 0 14px rgba(249, 115, 22, 0.85)) drop-shadow(0 0 26px rgba(234, 88, 12, 0.5)) drop-shadow(0 8px 16px rgba(0, 0, 0, 0.9))'
          : 'drop-shadow(0 10px 20px rgba(0, 0, 0, 0.85))',
        flexShrink: 0,
        display: 'block',
      }}
    >
      <defs>
        <radialGradient id={`oceanAura-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fde047" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`starGold-${uid}`} x1="18" y1="18" x2="142" y2="142" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="45%" stopColor="#d99f3c" />
          <stop offset="100%" stopColor="#7a4c12" />
        </linearGradient>
        <linearGradient id={`starInner-${uid}`} x1="30" y1="30" x2="130" y2="130" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4c3823" />
          <stop offset="100%" stopColor="#1e150c" />
        </linearGradient>
        <linearGradient id={`steelBlade-${uid}`} x1="40" y1="26" x2="120" y2="126" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="48%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
        <linearGradient id={`shieldFace-${uid}`} x1="48" y1="36" x2="112" y2="122" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={oceanGold ? '#2a1d11' : '#52463a'} />
          <stop offset="50%" stopColor={oceanGold ? '#171009' : '#2e2720'} />
          <stop offset="100%" stopColor={oceanGold ? '#0c0805' : '#191511'} />
        </linearGradient>
      </defs>

      {oceanGold ? (
        <g>
          {/* Radiant Warm Amber Halo */}
          <circle cx="80" cy="80" r="76" fill={`url(#oceanAura-${uid})`} />
          {/* Left Golden Laurel Branch */}
          <g fill={`url(#starGold-${uid})`} stroke="#5b390c" strokeWidth="1.4">
            <path d="M74 140C42 132 22 108 18 76C23 82 28 88 32 95C29 82 30 68 34 56C38 66 41 75 43 84C42 70 46 54 52 44C54 54 55 64 55 74C58 62 64 52 70 46C68 60 66 74 68 88C61 103 63 122 74 140Z" />
            <ellipse cx="28" cy="108" rx="9" ry="5" transform="rotate(-35 28 108)" />
            <ellipse cx="22" cy="88" rx="9" ry="5" transform="rotate(-12 22 88)" />
            <ellipse cx="24" cy="68" rx="9" ry="5" transform="rotate(14 24 68)" />
            <ellipse cx="34" cy="50" rx="8.5" ry="4.5" transform="rotate(34 34 50)" />
            <ellipse cx="44" cy="124" rx="9" ry="5" transform="rotate(-55 44 124)" />
          </g>
          {/* Right Golden Laurel Branch */}
          <g fill={`url(#starGold-${uid})`} stroke="#5b390c" strokeWidth="1.4">
            <path d="M86 140C118 132 138 108 142 76C137 82 132 88 128 95C131 82 130 68 126 56C122 66 119 75 117 84C118 70 114 54 108 44C106 54 105 64 105 74C102 62 96 52 90 46C92 60 94 74 92 88C99 103 97 122 86 140Z" />
            <ellipse cx="132" cy="108" rx="9" ry="5" transform="rotate(35 132 108)" />
            <ellipse cx="138" cy="88" rx="9" ry="5" transform="rotate(12 138 88)" />
            <ellipse cx="136" cy="68" rx="9" ry="5" transform="rotate(-14 136 68)" />
            <ellipse cx="126" cy="50" rx="8.5" ry="4.5" transform="rotate(-34 126 50)" />
            <ellipse cx="116" cy="124" rx="9" ry="5" transform="rotate(55 116 124)" />
          </g>
          {/* Sculpted Outer Shield Frame */}
          <path
            d="M80 20L124 34V74C124 104 105 126 80 138C55 126 36 104 36 74V34L80 20Z"
            fill={`url(#starGold-${uid})`}
            stroke="#5a3709"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M80 29L115 41V74C115 99 100 117 80 128C60 117 45 99 45 74V41L80 29Z"
            fill={`url(#shieldFace-${uid})`}
            stroke="#fef08a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M80 35L108 45V74C108 95 96 110 80 120C64 110 52 95 52 74V45L80 35Z"
            fill="none"
            stroke="#c59c56"
            strokeWidth="1.4"
            strokeOpacity="0.65"
          />
        </g>
      ) : (
        <>
          {/* 8-Point Ornate Star Crest Backing */}
          <rect
            x="26"
            y="26"
            width="108"
            height="108"
            rx="10"
            fill={`url(#starGold-${uid})`}
            stroke="#4f3513"
            strokeWidth="3"
          />
          <rect
            x="26"
            y="26"
            width="108"
            height="108"
            rx="10"
            transform="rotate(45 80 80)"
            fill={`url(#starGold-${uid})`}
            stroke="#4f3513"
            strokeWidth="3"
          />
          <rect
            x="35"
            y="35"
            width="90"
            height="90"
            rx="8"
            fill={`url(#starInner-${uid})`}
            stroke="#e6c478"
            strokeWidth="2"
          />
          <rect
            x="35"
            y="35"
            width="90"
            height="90"
            rx="8"
            transform="rotate(45 80 80)"
            fill={`url(#starInner-${uid})`}
            stroke="#c5994d"
            strokeWidth="1.6"
          />
          <circle cx="80" cy="80" r="46" fill="#231910" stroke="#b98f49" strokeWidth="2.5" />

          {/* Center Heater Shield */}
          <path
            d="M80 39L111 48V78C111 99 98 113 80 122C62 113 49 99 49 78V48L80 39Z"
            fill={`url(#shieldFace-${uid})`}
            stroke={`url(#starGold-${uid})`}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path
            d="M80 46L104 53V77C104 94 94 106 80 113C66 106 56 94 56 77V53L80 46Z"
            fill="none"
            stroke="#c59c56"
            strokeWidth="1.6"
            strokeOpacity="0.65"
          />
          <path d="M80 46V113" stroke="#d8b56c" strokeWidth="1.4" strokeOpacity="0.35" />
        </>
      )}

      {/* Emblem Iconography */}
      {safeEmblem === '⚓' ? (
        <g stroke={`url(#starGold-${uid})`} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="80" cy="54" r="6" fill="none" strokeWidth="4" />
          <line x1="80" y1="60" x2="80" y2="104" strokeWidth="5.5" />
          <line x1="65" y1="69" x2="95" y2="69" strokeWidth="4.5" />
          <path d="M58 87C58 101 68 108 80 108C92 108 102 101 102 87" fill="none" strokeWidth="5.5" />
          <path d="M54 91L58 83L64 89" fill={`url(#starGold-${uid})`} strokeWidth="2" />
          <path d="M106 91L102 83L96 89" fill={`url(#starGold-${uid})`} strokeWidth="2" />
        </g>
      ) : safeEmblem === '⚔️' ? (
        <g transform={oceanGold ? 'translate(80 80) scale(0.66) translate(-80 -80)' : undefined}>
          {/* Left-to-Right Crossed Sword */}
          <path d="M40 38L52 42L108 104L101 111L44 49L40 38Z" fill={`url(#steelBlade-${uid})`} stroke="#1e293b" strokeWidth="2" strokeLinejoin="round" />
          <path d="M42 40L104 107" stroke="#ffffff" strokeWidth="1.3" strokeOpacity="0.7" />
          <path d="M96 114L116 94" stroke={`url(#starGold-${uid})`} strokeWidth="5.5" strokeLinecap="round" />
          <path d="M105 106L119 121" stroke="#855814" strokeWidth="6" strokeLinecap="round" />
          <circle cx="121" cy="123" r="4.5" fill={`url(#starGold-${uid})`} stroke="#4b320d" strokeWidth="1.5" />

          {/* Right-to-Left Crossed Sword */}
          <path d="M120 38L108 42L52 104L59 111L116 49L120 38Z" fill={`url(#steelBlade-${uid})`} stroke="#1e293b" strokeWidth="2" strokeLinejoin="round" />
          <path d="M118 40L56 107" stroke="#ffffff" strokeWidth="1.3" strokeOpacity="0.7" />
          <path d="M64 114L44 94" stroke={`url(#starGold-${uid})`} strokeWidth="5.5" strokeLinecap="round" />
          <path d="M55 106L41 121" stroke="#855814" strokeWidth="6" strokeLinecap="round" />
          <circle cx="39" cy="123" r="4.5" fill={`url(#starGold-${uid})`} stroke="#4b320d" strokeWidth="1.5" />
        </g>
      ) : (
        <text
          x="80"
          y="93"
          textAnchor="middle"
          fontSize="44"
          fill="#fef08a"
          style={{ filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.85))' }}
        >
          {safeEmblem}
        </text>
      )}
    </svg>
  );
};

const GoldCoinBadgeIcon: React.FC = () => (
  <svg width="29" height="29" viewBox="0 0 32 32" fill="none" aria-hidden="true" style={{ flexShrink: 0, filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.75))' }}>
    <circle cx="16" cy="16" r="13.5" fill="url(#coinOuter)" stroke="#78350f" strokeWidth="2" />
    <circle cx="16" cy="16" r="9.5" fill="url(#coinInner)" stroke="#fef08a" strokeWidth="1.4" />
    <path d="M16 10V22M12.5 13.5C12.5 11.8 14 11 16 11C18 11 19.5 11.8 19.5 13.2C19.5 15 16 15.5 16 17.5C16 19.5 19.5 19.5 19.5 21" stroke="#78350f" strokeWidth="2.1" strokeLinecap="round" />
    <defs>
      <linearGradient id="coinOuter" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="55%" stopColor="#eab308" />
        <stop offset="100%" stopColor="#a16207" />
      </linearGradient>
      <linearGradient id="coinInner" x1="8" y1="8" x2="24" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fde047" />
        <stop offset="100%" stopColor="#ca8a04" />
      </linearGradient>
    </defs>
  </svg>
);

const RoyalLeaderCrownIcon: React.FC = () => (
  <svg
    width="128"
    height="79"
    viewBox="0 0 120 76"
    fill="none"
    aria-hidden="true"
    style={{
      flexShrink: 0,
      filter: 'drop-shadow(0 6px 12px rgba(0, 0, 0, 0.92))',
    }}
  >
    <defs>
      <linearGradient id="crownGoldGrad" x1="12" y1="8" x2="108" y2="68" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="42%" stopColor="#e3a93c" />
        <stop offset="100%" stopColor="#8f5814" />
      </linearGradient>
      <linearGradient id="crownVelvetGrad" x1="60" y1="16" x2="60" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#e11d48" />
        <stop offset="55%" stopColor="#9f1239" />
        <stop offset="100%" stopColor="#4c0519" />
      </linearGradient>
    </defs>
    {/* Velvet dome */}
    <path
      d="M24 54C20 34 32 18 60 18C88 18 100 34 96 54H24Z"
      fill="url(#crownVelvetGrad)"
      stroke="#5c360b"
      strokeWidth="2.5"
    />
    {/* Top orb & cross */}
    <path d="M60 4V17M54 9H66" stroke="url(#crownGoldGrad)" strokeWidth="4.5" strokeLinecap="round" />
    <circle cx="60" cy="18" r="5" fill="url(#crownGoldGrad)" stroke="#5c360b" strokeWidth="1.8" />
    {/* Crown spikes & arches */}
    <path
      d="M14 26L28 48L44 20L60 45L76 20L92 48L106 26L99 58H21L14 26Z"
      fill="url(#crownGoldGrad)"
      stroke="#5c360b"
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
    {/* Crown rim */}
    <rect x="20" y="54" width="80" height="14" rx="5" fill="url(#crownGoldGrad)" stroke="#5c360b" strokeWidth="2.4" />
    {/* Tip pearls */}
    <circle cx="13" cy="24" r="4.5" fill="#fde68a" stroke="#6b410e" strokeWidth="1.8" />
    <circle cx="44" cy="18" r="4.5" fill="#fde68a" stroke="#6b410e" strokeWidth="1.8" />
    <circle cx="76" cy="18" r="4.5" fill="#fde68a" stroke="#6b410e" strokeWidth="1.8" />
    <circle cx="107" cy="24" r="4.5" fill="#fde68a" stroke="#6b410e" strokeWidth="1.8" />
    {/* Gems along the rim */}
    <ellipse cx="36" cy="61" rx="5.5" ry="4" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.4" />
    <ellipse cx="60" cy="61" rx="6.5" ry="4.5" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.4" />
    <ellipse cx="84" cy="61" rx="5.5" ry="4" fill="#22c55e" stroke="#14532d" strokeWidth="1.4" />
  </svg>
);

const SpikedMemberAvatarFrame: React.FC<{ avatar?: string; photoURL?: string; name: string }> = ({
  avatar,
  photoURL,
  name,
}) => {
  const isImageAvatar = Boolean(
    photoURL ||
      (typeof avatar === 'string' && (avatar.startsWith('http') || avatar.startsWith('/')))
  );
  const imgSrc = photoURL || (isImageAvatar ? avatar : '');

  return (
    <div
      style={{
        position: 'relative',
        width: '114px',
        height: '114px',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {/* Ornate Spiked Bronze Ring SVG */}
      <svg
        width="114"
        height="114"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          filter: 'drop-shadow(0 6px 14px rgba(0, 0, 0, 0.92))',
        }}
      >
        <defs>
          <linearGradient id="spikedBronzeRing" x1="10" y1="10" x2="90" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f3d494" />
            <stop offset="48%" stopColor="#b98e4c" />
            <stop offset="100%" stopColor="#63451d" />
          </linearGradient>
        </defs>
        {/* Warrior spikes around the ring */}
        <path
          d="M50 3L55 13L69 7L67 18L84 16L78 27L94 33L84 43L97 54L85 62L92 76L79 78L80 91L67 87L61 97L50 90L39 97L33 87L20 91L21 78L8 76L15 62L3 54L16 43L6 33L22 27L16 16L33 18L31 7L45 13Z"
          fill="url(#spikedBronzeRing)"
          stroke="#3b260b"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <circle cx="50" cy="50" r="37" fill="#100d0a" stroke="#e2ba6d" strokeWidth="2.8" />
        <circle cx="50" cy="50" r="33" fill="#090807" stroke="#5d421c" strokeWidth="1.5" />
      </svg>

      {/* Inner Avatar Content */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          width: '81px',
          height: '81px',
          borderRadius: '9999px',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'radial-gradient(circle at 35% 30%, #26211c 0%, #090807 100%)',
        }}
      >
        {isImageAvatar && imgSrc ? (
          <img
            src={imgSrc}
            alt={name}
            referrerPolicy="no-referrer"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <span style={{ fontSize: '42px', lineHeight: 1 }}>{avatar || '⚓'}</span>
        )}
      </div>
    </div>
  );
};

// Ocean Tribe Hero Banner (moonlit sky, pirate galleon, cliff fortress & crashing waves)
const OceanTribeHeaderArt: React.FC = () => (
  <svg
    viewBox="0 0 900 215"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    style={{ width: '100%', height: '215px', display: 'block', flexShrink: 0 }}
  >
    <defs>
      <linearGradient id="oceanSkyGrad" x1="0" y1="0" x2="0" y2="215" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#04153c" />
        <stop offset="50%" stopColor="#0f4799" />
        <stop offset="100%" stopColor="#1b74cb" />
      </linearGradient>
      <radialGradient id="moonGlowGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="45%" stopColor="#dbeafe" />
        <stop offset="70%" stopColor="#60a5fa" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#1e40af" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="seaWaveGrad" x1="0" y1="158" x2="0" y2="215" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0c4a8a" />
        <stop offset="55%" stopColor="#062859" />
        <stop offset="100%" stopColor="#031333" />
      </linearGradient>
      <linearGradient id="fortressRock" x1="0" y1="90" x2="0" y2="205" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#857566" />
        <stop offset="55%" stopColor="#4c4239" />
        <stop offset="100%" stopColor="#26201c" />
      </linearGradient>
    </defs>

    {/* Royal Night Sky */}
    <rect width="900" height="215" fill="url(#oceanSkyGrad)" />

    {/* Luminous Full Moon & Halo */}
    <circle cx="470" cy="48" r="82" fill="url(#moonGlowGrad)" />
    <circle cx="470" cy="48" r="39" fill="#eff6ff" opacity="0.96" />
    <circle cx="458" cy="39" r="7" fill="#bfdbfe" opacity="0.5" />
    <circle cx="481" cy="57" r="9" fill="#bfdbfe" opacity="0.45" />

    {/* Soft Moonlit Clouds */}
    <ellipse cx="140" cy="95" rx="130" ry="30" fill="#60a5fa" opacity="0.22" />
    <ellipse cx="320" cy="72" rx="115" ry="25" fill="#93c5fd" opacity="0.18" />
    <ellipse cx="635" cy="88" rx="125" ry="26" fill="#93c5fd" opacity="0.2" />

    {/* Flying White Seagulls */}
    <path d="M135 55C146 47 156 50 163 59C170 50 182 47 192 54C181 54 170 59 163 66C156 59 145 54 135 55Z" fill="#f8fafc" opacity="0.92" />
    <path d="M580 65C588 59 596 62 601 68C606 61 614 59 622 63C613 64 606 67 601 73C596 67 588 64 580 65Z" fill="#f8fafc" opacity="0.9" />

    {/* Right Rocky Island & Medieval Fortress */}
    <path d="M640 190L675 152L720 132L770 112L842 126L898 152V195H640Z" fill="url(#fortressRock)" />
    {/* Castle Walls & Towers */}
    <rect x="708" y="106" width="128" height="36" fill="#4b423c" stroke="#29221e" strokeWidth="1.5" />
    <rect x="702" y="88" width="22" height="54" fill="#574d46" stroke="#29221e" strokeWidth="1.5" />
    <polygon points="699,88 713,70 727,88" fill="#2c3545" />
    <rect x="752" y="74" width="32" height="68" fill="#5f554e" stroke="#29221e" strokeWidth="1.5" />
    <polygon points="748,74 768,52 788,74" fill="#253042" />
    <rect x="810" y="92" width="26" height="50" fill="#524841" stroke="#29221e" strokeWidth="1.5" />
    <polygon points="807,92 823,74 839,92" fill="#2c3545" />
    {/* Warm Window Lights */}
    <rect x="763" y="94" width="6" height="10" rx="2" fill="#fbbf24" />
    <rect x="710" y="108" width="5" height="9" rx="2" fill="#fbbf24" />
    <rect x="819" y="110" width="5" height="9" rx="2" fill="#fbbf24" />
    {/* Pirate Anchor Flag on Fortress */}
    <line x1="768" y1="22" x2="768" y2="54" stroke="#1e293b" strokeWidth="3" />
    <path d="M769 24H826L818 39L826 53H769V24Z" fill="#0b0f17" stroke="#334155" strokeWidth="1.2" />
    <g stroke="#fbbf24" strokeWidth="2.4" strokeLinecap="round" fill="none">
      <circle cx="797" cy="31" r="2.6" />
      <line x1="797" y1="34" x2="797" y2="46" />
      <line x1="791" y1="38" x2="803" y2="38" />
      <path d="M789 42C789 46 793 48 797 48C801 48 805 46 805 42" />
    </g>

    {/* Pirate Galleon Ship */}
    <g transform="translate(185, 10)">
      {/* Masts & Rigging */}
      <line x1="138" y1="16" x2="132" y2="148" stroke="#1f140d" strokeWidth="4.5" />
      <line x1="205" y1="8" x2="196" y2="152" stroke="#1f140d" strokeWidth="5.5" />
      <line x1="268" y1="26" x2="255" y2="148" stroke="#1f140d" strokeWidth="4" />
      <line x1="65" y1="136" x2="140" y2="145" stroke="#2c1b10" strokeWidth="4" />
      <path d="M138 18L205 12L268 28L322 140" stroke="#60a5fa" strokeOpacity="0.32" strokeWidth="1.2" fill="none" />
      <path d="M72 136L138 22M138 68L205 16M205 64L268 28" stroke="#93c5fd" strokeOpacity="0.28" strokeWidth="1.1" />

      {/* Black Billowing Pirate Sails */}
      <path d="M98 34C118 28 152 28 168 34C162 56 164 70 172 82C146 77 118 77 94 82C102 68 102 52 98 34Z" fill="#0f172a" stroke="#475569" strokeWidth="1.3" />
      <path d="M158 24C186 18 228 18 246 25C238 56 242 78 250 94C218 88 182 88 154 94C162 74 162 48 158 24Z" fill="#090e1a" stroke="#64748b" strokeWidth="1.4" />
      <path d="M152 98C184 92 224 92 246 98C238 122 242 134 248 144C214 139 178 139 150 144C158 130 158 114 152 98Z" fill="#111827" stroke="#475569" strokeWidth="1.3" />
      <path d="M236 44C258 40 282 40 296 46C289 72 292 92 298 106C274 101 250 101 232 106C240 88 240 66 236 44Z" fill="#0f172a" stroke="#475569" strokeWidth="1.2" />
      {/* Subtle White Skull Motifs on Main Sails */}
      <circle cx="201" cy="56" r="7" fill="#cbd5e1" opacity="0.72" />
      <rect x="197" y="61" width="8" height="4" rx="1" fill="#cbd5e1" opacity="0.72" />
      <circle cx="132" cy="56" r="5" fill="#cbd5e1" opacity="0.6" />
      <circle cx="264" cy="74" r="5" fill="#cbd5e1" opacity="0.6" />

      {/* Ship Hull + Warm Cannon/Lantern Glow */}
      <path d="M84 138L115 170H286L324 134L282 142L126 144L84 138Z" fill="#1c1109" stroke="#d49d42" strokeWidth="2.2" />
      <path d="M114 152H286" stroke="#b47b27" strokeWidth="2.2" />
      <circle cx="96" cy="144" r="14" fill="#f97316" opacity="0.45" />
      <circle cx="94" cy="144" r="5.5" fill="#fde047" opacity="0.9" />
      <circle cx="152" cy="153" r="3" fill="#fbbf24" />
      <circle cx="176" cy="153" r="3" fill="#fbbf24" />
      <circle cx="200" cy="153" r="3" fill="#fbbf24" />
      <circle cx="224" cy="153" r="3" fill="#fbbf24" />
      <circle cx="248" cy="153" r="3" fill="#fbbf24" />
    </g>

    {/* Crashing Sea Waves & Seafoam */}
    <path d="M0 172C90 156 170 184 260 170C350 155 430 185 530 169C620 154 715 182 810 166C855 159 882 164 900 170V215H0V172Z" fill="url(#seaWaveGrad)" />
    <path d="M0 184C110 172 205 198 310 182C415 166 510 198 625 182C725 168 815 192 900 182" stroke="#bae6fd" strokeWidth="3.5" strokeOpacity="0.65" fill="none" />
    <path d="M35 196C150 184 240 206 365 194C480 183 590 206 720 193C800 185 855 194 900 198" stroke="#e0f2fe" strokeWidth="2.2" strokeOpacity="0.5" fill="none" />
  </svg>
);

const GoldenAnchorBadge: React.FC = () => (
  <svg width="37" height="37" viewBox="0 0 48 48" fill="none" aria-hidden="true" style={{ flexShrink: 0, filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.85))' }}>
    <defs>
      <linearGradient id="anchorGoldGrad" x1="10" y1="6" x2="38" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fef9c3" />
        <stop offset="48%" stopColor="#f5c451" />
        <stop offset="100%" stopColor="#9c6416" />
      </linearGradient>
    </defs>
    <circle cx="24" cy="11" r="4.5" stroke="url(#anchorGoldGrad)" strokeWidth="3.2" />
    <line x1="24" y1="15.5" x2="24" y2="39" stroke="url(#anchorGoldGrad)" strokeWidth="4.2" strokeLinecap="round" />
    <line x1="14" y1="21" x2="34" y2="21" stroke="url(#anchorGoldGrad)" strokeWidth="3.8" strokeLinecap="round" />
    <path d="M9 28C9 36.5 16 41 24 41C32 41 39 36.5 39 28" stroke="url(#anchorGoldGrad)" strokeWidth="4.2" strokeLinecap="round" />
    <path d="M6 31L9.5 24.5L14 29.5" fill="url(#anchorGoldGrad)" />
    <path d="M42 31L38.5 24.5L34 29.5" fill="url(#anchorGoldGrad)" />
  </svg>
);

const OceanGoldCornerFlourish: React.FC<{
  position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  size?: number;
}> = ({ position, size = 46 }) => {
  const transforms: Record<string, string> = {
    'top-left': 'scale(1, 1)',
    'top-right': 'scale(-1, 1)',
    'bottom-left': 'scale(1, -1)',
    'bottom-right': 'scale(-1, -1)',
  };
  const posStyle: React.CSSProperties = {
    position: 'absolute',
    width: `${size}px`,
    height: `${size}px`,
    pointerEvents: 'none',
    zIndex: 5,
    transform: transforms[position],
    ...(position.includes('top') ? { top: '-6px' } : { bottom: '-6px' }),
    ...(position.includes('left') ? { left: '-2px' } : { right: '-2px' }),
    filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.85))',
  };
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" style={posStyle}>
      <path d="M6 54V16C6 10 10 6 16 6H54" stroke="#f7cb5e" strokeWidth="5" strokeLinecap="round" />
      <path d="M12 42C12 22 22 12 42 12" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M10 10L24 24M14 28C22 28 28 22 28 14" stroke="#d99b2e" strokeWidth="3" strokeLinecap="round" />
      <circle cx="14" cy="14" r="5" fill="#fef08a" stroke="#7c4a10" strokeWidth="2" />
    </svg>
  );
};

const ShipHelmWatermark: React.FC = () => (
  <svg
    width="235"
    height="235"
    viewBox="0 0 220 220"
    fill="none"
    aria-hidden="true"
    style={{
      position: 'absolute',
      top: '18px',
      left: '50%',
      transform: 'translateX(-50%)',
      pointerEvents: 'none',
      zIndex: 0,
      opacity: 0.52,
      filter: 'drop-shadow(0 0 18px rgba(56, 189, 248, 0.35))',
    }}
  >
    <defs>
      <radialGradient id="helmBlueGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#7dd3fc" />
        <stop offset="55%" stopColor="#0284c7" />
        <stop offset="100%" stopColor="#082f49" />
      </radialGradient>
    </defs>
    {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
      <g key={deg} transform={`rotate(${deg} 110 110)`}>
        <rect x="105" y="10" width="10" height="88" rx="4" fill="url(#helmBlueGrad)" stroke="#bae6fd" strokeOpacity="0.6" strokeWidth="1.5" />
        <circle cx="110" cy="12" r="7" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="2" />
      </g>
    ))}
    <circle cx="110" cy="110" r="66" stroke="url(#helmBlueGrad)" strokeWidth="16" />
    <circle cx="110" cy="110" r="74" stroke="#bae6fd" strokeOpacity="0.55" strokeWidth="2" />
    <circle cx="110" cy="110" r="58" stroke="#082f49" strokeWidth="2.5" />
    <circle cx="110" cy="110" r="22" fill="url(#helmBlueGrad)" stroke="#bae6fd" strokeWidth="2.5" />
    <circle cx="110" cy="110" r="9" fill="#0c4a6e" stroke="#7dd3fc" strokeWidth="2" />
  </svg>
);

const StackedGoldCoinsIcon: React.FC = () => (
  <svg width="48" height="44" viewBox="0 0 52 48" fill="none" aria-hidden="true" style={{ flexShrink: 0, filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.85))' }}>
    <defs>
      <linearGradient id="coinStackRim" x1="6" y1="8" x2="46" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="50%" stopColor="#eab308" />
        <stop offset="100%" stopColor="#a16207" />
      </linearGradient>
    </defs>
    <ellipse cx="26" cy="38" rx="19" ry="7" fill="#92400e" stroke="#78350f" strokeWidth="1.5" />
    <ellipse cx="26" cy="34" rx="19" ry="7" fill="url(#coinStackRim)" stroke="#78350f" strokeWidth="1.6" />
    <ellipse cx="26" cy="27" rx="19" ry="7" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
    <ellipse cx="26" cy="24" rx="19" ry="7" fill="url(#coinStackRim)" stroke="#78350f" strokeWidth="1.6" />
    <ellipse cx="26" cy="17" rx="19" ry="7" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
    <ellipse cx="26" cy="14" rx="19" ry="7" fill="#fef08a" stroke="#a16207" strokeWidth="1.8" />
    <ellipse cx="26" cy="14" rx="13" ry="4.5" fill="none" stroke="#ca8a04" strokeWidth="1.5" />
  </svg>
);

const GoldLeaderCrownBadge: React.FC = () => (
  <svg width="35" height="35" viewBox="0 0 44 44" fill="none" aria-hidden="true" style={{ flexShrink: 0, filter: 'drop-shadow(0 2px 6px rgba(250, 204, 21, 0.5))' }}>
    <circle cx="22" cy="22" r="19" fill="#1b1409" stroke="#f5c451" strokeWidth="2.5" />
    <circle cx="22" cy="22" r="15.5" fill="none" stroke="#fde047" strokeOpacity="0.45" strokeWidth="1" />
    <path d="M11 28L13.5 16.5L18.5 22L22 14L25.5 22L30.5 16.5L33 28H11Z" fill="#facc15" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
    <rect x="11" y="28.5" width="22" height="3.5" rx="1.5" fill="#eab308" stroke="#78350f" strokeWidth="1.2" />
  </svg>
);

const ParchmentShipIllustration: React.FC = () => (
  <svg
    width="240"
    height="150"
    viewBox="0 0 280 175"
    fill="none"
    aria-hidden="true"
    style={{
      position: 'absolute',
      left: '10px',
      bottom: '4px',
      pointerEvents: 'none',
      opacity: 0.88,
      zIndex: 0,
    }}
  >
    {/* Distant seagulls */}
    <path d="M178 96C184 91 190 93 194 98C198 93 204 91 210 95C204 95 198 97 194 102C190 97 184 95 178 96Z" fill="#5b3e1e" opacity="0.7" />
    <path d="M212 114C217 110 222 111 226 116C230 111 236 110 241 113C235 113 230 116 226 120C222 116 217 113 212 114Z" fill="#5b3e1e" opacity="0.65" />

    {/* Masts & Rigging */}
    <line x1="78" y1="30" x2="74" y2="142" stroke="#3c2610" strokeWidth="2.8" />
    <line x1="118" y1="16" x2="112" y2="145" stroke="#3c2610" strokeWidth="3.4" />
    <line x1="158" y1="36" x2="152" y2="142" stroke="#3c2610" strokeWidth="2.6" />
    <line x1="168" y1="126" x2="218" y2="108" stroke="#3c2610" strokeWidth="2.6" />
    <path d="M78 32L118 18L158 38L216 108M40 132L78 34" stroke="#6b4a24" strokeOpacity="0.65" strokeWidth="1" fill="none" />

    {/* Sepia Sails */}
    <path d="M56 44C72 39 94 39 104 44C100 62 102 74 106 84C88 80 68 80 54 84C59 72 59 58 56 44Z" fill="#c79e61" stroke="#472d13" strokeWidth="1.4" />
    <path d="M52 88C70 84 92 84 104 88C100 106 102 118 106 128C86 124 66 124 50 128C55 116 55 102 52 88Z" fill="#b98e50" stroke="#472d13" strokeWidth="1.4" />

    <path d="M92 26C112 20 138 20 150 26C145 48 147 62 152 74C130 69 106 69 90 74C96 58 96 42 92 26Z" fill="#cfa76c" stroke="#472d13" strokeWidth="1.5" />
    <path d="M88 78C110 72 138 72 152 78C146 104 149 118 154 130C130 124 104 124 86 130C92 114 92 94 88 78Z" fill="#be9254" stroke="#472d13" strokeWidth="1.5" />

    <path d="M138 46C154 42 172 42 180 46C176 66 178 80 182 90C166 86 148 86 136 90C141 76 141 60 138 46Z" fill="#c59a5d" stroke="#472d13" strokeWidth="1.4" />
    <path d="M164 94L208 108L162 124Z" fill="#d3ac72" stroke="#472d13" strokeWidth="1.3" />

    {/* Hull */}
    <path d="M38 126L58 148H166L194 122L162 130H64L38 126Z" fill="#3a230e" stroke="#231407" strokeWidth="1.8" />
    <path d="M54 136H168" stroke="#b98a4b" strokeWidth="1.6" />

    {/* Sepia Ocean Ripples */}
    <path d="M10 152C52 146 94 157 136 151C178 145 218 156 264 150" stroke="#472d13" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />
    <path d="M26 161C72 156 122 166 172 159C212 154 242 162 272 158" stroke="#6b4823" strokeWidth="1.8" strokeLinecap="round" opacity="0.5" />
  </svg>
);

const CrimsonLeaveAllianceIcon: React.FC = () => (
  <svg width="31" height="31" viewBox="0 0 36 36" fill="none" aria-hidden="true" style={{ flexShrink: 0, filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.75))' }}>
    <rect x="6" y="5" width="16" height="26" rx="2.5" fill="#fbbf24" stroke="#78350f" strokeWidth="1.8" />
    <path d="M18 18H31M26 13L31 18L26 23" stroke="#fef08a" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="11" cy="18" r="2" fill="#78350f" />
  </svg>
);

interface TribeViewProps {
  onClose: () => void;
  tribeId: string;
  setTribeId: React.Dispatch<React.SetStateAction<string>>;
  tribeName: string;
  setTribeName: React.Dispatch<React.SetStateAction<string>>;
  tribes: any[];
  setTribes?: React.Dispatch<React.SetStateAction<any[]>>;
  gold: number;
  setGold: React.Dispatch<React.SetStateAction<number>>;
  gems: number;
  setGems: React.Dispatch<React.SetStateAction<number>>;
  currentUser: any;
  username: string;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  sendChatMessage?: (sender: string, avatar: string, text: string) => void;
  realPlayers?: any[];
  setRealPlayers?: React.Dispatch<React.SetStateAction<any[]>>;
  joinTribe?: (targetTribe: any) => Promise<boolean | void>;
  donateToTribe?: (targetTribe: any) => Promise<void>;
  incomingTribeJoinRequests?: TribeJoinRequest[];
  outgoingTribeJoinRequests?: TribeJoinRequest[];
  onApproveTribeJoin?: (req: TribeJoinRequest) => Promise<void> | void;
  onRejectTribeJoin?: (req: TribeJoinRequest) => Promise<void> | void;
  onCancelTribeJoin?: (req: TribeJoinRequest) => Promise<void> | void;
  incomingTribeInvitations?: TribeInvitation[];
  onAcceptTribeInvite?: (inv: TribeInvitation) => Promise<void> | void;
  onDeclineTribeInvite?: (inv: TribeInvitation) => Promise<void> | void;
  onSendTribeInvite?: (player: any, tribe: any) => Promise<void> | void;
  ships?: any[];
  weapons?: Record<string, number>;
  setWeapons?: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  crewInventory?: Record<string, number>;
  setCrewInventory?: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  crewServices?: Record<string, any>;
  setCrewServices?: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  claimedMonsterGiftKeys?: string[];
  onClaimMonsterGifts?: (payload: {
    claimKey: string;
    counts: { atomic: number; ad: number; epic: number; large: number; luck: number };
    weapons: Record<string, number>;
    crewInventory: Record<string, number>;
    crewServices: Record<string, any>;
    claimKeys: string[];
  }) => Promise<{
    ok: boolean;
    error?: string;
    weapons?: Record<string, number>;
    crewInventory?: Record<string, number>;
    crewServices?: Record<string, any>;
    claimKeys?: string[];
  }> | void;
  playerExp?: number;
  initialManageTab?: TribeManageTab;
  onTribeMonsterCounterattack?: (info: {
    monsterLevel: number;
    monsterName: string;
    damage: number;
    attacksCount: number;
  }) => void;
  onStartTribeMonsterSoloHarbor?: (shipId: string) => void;
  tribeMonsterCooldown?: {
    remainingMs: number;
    hours: number;
    mins: number;
    tribeName: string;
    leaderName: string;
    reason?: string;
  } | null;
  onMonsterXpEarned?: (xp: number) => void;
  onTribeCreated?: (createdTribe: any, costPaid: number) => void;
  lastGoldDonateByTribe?: Record<string, number>;
  onRecordGoldDonate?: (tribeId: string, donatedAt: number) => void;
  onVisitMember?: (player: any) => void;
}

type TribeScreenMode = 'menu' | 'create' | 'invitations' | 'manage' | 'donations' | 'levels';
type TribeManageTab = 'info' | 'monster' | 'members' | 'requests' | 'message';

export default function TribeView({
  onClose,
  tribeId,
  setTribeId,
  tribeName,
  setTribeName,
  tribes,
  setTribes,
  gold,
  setGold,
  currentUser,
  username,
  showToast,
  sendChatMessage,
  realPlayers = [],
  setRealPlayers,
  joinTribe,
  incomingTribeJoinRequests = [],
  outgoingTribeJoinRequests = [],
  onApproveTribeJoin,
  onRejectTribeJoin,
  onCancelTribeJoin,
  incomingTribeInvitations = [],
  onAcceptTribeInvite,
  onDeclineTribeInvite,
  onSendTribeInvite,
  ships = [],
  weapons = {},
  setWeapons,
  crewInventory = {},
  setCrewInventory,
  crewServices = {},
  setCrewServices,
  claimedMonsterGiftKeys: claimedMonsterGiftKeysProp,
  onClaimMonsterGifts,
  playerExp = 0,
  initialManageTab = 'info',
  onTribeMonsterCounterattack,
  onStartTribeMonsterSoloHarbor,
  tribeMonsterCooldown = null,
  onMonsterXpEarned,
  onTribeCreated,
  lastGoldDonateByTribe = {},
  onRecordGoldDonate,
  onVisitMember,
}: TribeViewProps) {
  const tribeMonsterPortraitUrl = useMonsterCutoutUrl(tribeMonsterBossImg);
  const hasJoinedTribe = Boolean(tribeId && tribeId.trim().length > 0);
  const [screenMode, setScreenMode] = useState<TribeScreenMode>(() => (hasJoinedTribe ? 'manage' : 'menu'));
  const [manageTab, setManageTab] = useState<TribeManageTab>(() => initialManageTab);
  const [showSoloMonsterShipModal, setShowSoloMonsterShipModal] = useState<boolean>(false);
  const [selectedSoloMonsterShipId, setSelectedSoloMonsterShipId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [inviteSearchQuery, setInviteSearchQuery] = useState('');
  const [expandedLevels, setExpandedLevels] = useState<Record<number, boolean>>({ 1: true });
  const [newTribeNameInput, setNewTribeNameInput] = useState('');
  const [newTribeDescInput, setNewTribeDescInput] = useState('');
  const [newTribeEmblemInput, setNewTribeEmblemInput] = useState('⚔️');
  const [showEmblemPicker, setShowEmblemPicker] = useState(false);
  const [customDonationAmount, setCustomDonationAmount] = useState<number>(500);
  const [isEditingTribeName, setIsEditingTribeName] = useState(false);
  const [editTribeNameInput, setEditTribeNameInput] = useState('');
  const [showManageEmblemPicker, setShowManageEmblemPicker] = useState(false);
  const [showJoinInvitesPanel, setShowJoinInvitesPanel] = useState(false);
  const [statementDraft, setStatementDraft] = useState('');
  const [myTribeDonations, setMyTribeDonations] = useState<number>(0);
  const [invitedPlayerIds, setInvitedPlayerIds] = useState<string[]>([]);
  const [tribeMessageInput, setTribeMessageInput] = useState('');
  const [isChatInputFocused, setIsChatInputFocused] = useState(false);
  const [tribeAnnouncements, setTribeAnnouncements] = useState<Array<{ id: string; sender: string; text: string; time: string }>>([]);
  const [isMonsterHitAnimating, setIsMonsterHitAnimating] = useState<boolean>(false);
  const [lastMonsterHitText, setLastMonsterHitText] = useState<string>('');
  const [isTribeActionPending, setIsTribeActionPending] = useState<boolean>(false);
  const [showMonsterGiftsModal, setShowMonsterGiftsModal] = useState<boolean>(false);
  const [isClaimingMonsterGift, setIsClaimingMonsterGift] = useState<boolean>(false);
  const isClaimingMonsterGiftRef = useRef<boolean>(false);
  const [claimedMonsterGiftKeys, setClaimedMonsterGiftKeys] = useState<string[]>([]);
  const [localGoldDonateByTribe, setLocalGoldDonateByTribe] = useState<Record<string, number>>({});
  const [donationClockNow, setDonationClockNow] = useState<number>(() => Date.now());
  const [selectedMemberActionTarget, setSelectedMemberActionTarget] = useState<{
    id: string;
    name: string;
    avatar: string;
    photoURL?: string;
    donations: number;
    isLeader: boolean;
  } | null>(null);
  const [pendingMemberConfirm, setPendingMemberConfirm] = useState<'promote' | 'kick' | null>(null);
  const [isMemberActionSubmitting, setIsMemberActionSubmitting] = useState<boolean>(false);
  const monsterRetaliationHitsRef = useRef<number>(0);

  useEffect(() => {
    if (screenMode !== 'donations') return;
    setDonationClockNow(Date.now());
    const timer = window.setInterval(() => {
      setDonationClockNow(Date.now());
    }, 30000);
    return () => window.clearInterval(timer);
  }, [screenMode]);

  useEffect(() => {
    monsterRetaliationHitsRef.current = 0;
    setMyTribeDonations(0);
    setTribeAnnouncements([]);
    setInvitedPlayerIds([]);
    setLastMonsterHitText('');
    setIsMonsterHitAnimating(false);
    setStatementDraft('');
    setEditTribeNameInput('');
    setIsEditingTribeName(false);
    setShowManageEmblemPicker(false);
    setShowJoinInvitesPanel(false);
    setShowSoloMonsterShipModal(false);
    setSelectedSoloMonsterShipId('');
    setTribeMessageInput('');
    setShowMonsterGiftsModal(false);
    setIsClaimingMonsterGift(false);
    setSelectedMemberActionTarget(null);
    setPendingMemberConfirm(null);
    setIsMemberActionSubmitting(false);
  }, [tribeId]);

  useEffect(() => {
    if (!tribeId) {
      setTribeAnnouncements([]);
      return;
    }

    const tribeChannel = `tribe_${tribeId}`;
    let isMounted = true;

    const loadTribeChats = async () => {
      try {
        const { data, error } = await supabase
          .from('chats')
          .select('*')
          .eq('channel', tribeChannel)
          .order('created_at', { ascending: false })
          .limit(50);

        if (error) {
          console.error('[Supabase Tribe Chat Fetch Error]:', error);
          return;
        }
        if (!isMounted) return;
        const mapped = (data || []).map((row: any) => ({
          id: String(row.id),
          sender: String(row.user_name || 'قبطان'),
          text: String(row.message || ''),
          time: row.created_at
            ? new Date(row.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
            : '',
        }));
        setTribeAnnouncements(mapped);
      } catch (err) {
        console.error('[Supabase Tribe Chat Exception]:', err);
      }
    };

    void loadTribeChats();

    const unsubscribe = subscribeToChats(
      `tribe-chat-${tribeId}`,
      (eventType, newRow, oldRow) => {
        if (!isMounted) return;
        if (eventType === 'DELETE') {
          const oldId = oldRow?.id ? String(oldRow.id) : null;
          if (oldId) {
            setTribeAnnouncements((prev) => prev.filter((item) => item.id !== oldId));
          }
          return;
        }
        if (!newRow || newRow.channel !== tribeChannel) return;
        const entry = {
          id: String(newRow.id),
          sender: String(newRow.user_name || 'قبطان'),
          text: String(newRow.message || ''),
          time: newRow.created_at
            ? new Date(newRow.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
            : '',
        };
        setTribeAnnouncements((prev) => {
          const exists = prev.some((item) => item.id === entry.id);
          if (exists) {
            return prev.map((item) => (item.id === entry.id ? entry : item));
          }
          return [entry, ...prev].slice(0, 50);
        });
      },
      (err) => {
        if (isTransientRealtimeError(err)) {
          console.debug('[Supabase Tribe Chat Realtime Info]:', err);
          return;
        }
        console.warn('[Supabase Tribe Chat Realtime Warning]:', err);
      },
      () => {
        void loadTribeChats();
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [tribeId]);

  const tribeRootRef = useRef<HTMLDivElement | null>(null);

  // Sync initial screen if membership state changes externally
  useEffect(() => {
    if (!hasJoinedTribe && (screenMode === 'manage' || screenMode === 'donations' || screenMode === 'levels')) {
      setScreenMode('menu');
    } else if (hasJoinedTribe && screenMode === 'menu') {
      setScreenMode('manage');
    }
  }, [hasJoinedTribe, screenMode]);

  useEffect(() => {
    if (hasJoinedTribe && initialManageTab === 'monster') {
      setScreenMode('manage');
      setManageTab('monster');
    }
  }, [hasJoinedTribe, initialManageTab]);



  const currentTribe = useMemo(() => {
    if (!hasJoinedTribe) return null;
    const found = tribes.find((t) => t.id === tribeId);
    if (found) return found;
    return {
      id: tribeId,
      name: tribeName || 'قبيلتي',
      description: 'كن قائداً، اجمع أصدقاءك، لتغزو العالم',
      statement: '',
      emblem: '⚔️',
      leaderId: currentUser?.uid || '',
      leaderName: resolveRealUsername(username, currentUser?.displayName, extractEmailUsername(currentUser?.email)),
      level: 1,
      power: 0,
      donations: 0,
      membersCount: currentUser?.uid ? 1 : 0,
      maxMembers: getTribeMaxMembers(1),
      members: currentUser?.uid ? [currentUser.uid] : [],
      monster: createTribeMonster(1, 0),
      lastUpdated: new Date().toISOString(),
    };
  }, [hasJoinedTribe, tribeId, tribes, tribeName, currentUser?.uid, username]);

  const isLockedTribeChat = screenMode === 'manage' && Boolean(currentTribe) && manageTab === 'message';

  useEffect(() => {
    if (isLockedTribeChat && tribeRootRef.current) {
      tribeRootRef.current.scrollTop = 0;
    }
  }, [isLockedTribeChat]);

  useEffect(() => {
    if (currentTribe) {
      setStatementDraft(currentTribe.statement || '');
      setEditTribeNameInput(currentTribe.name || '');
    }
  }, [currentTribe?.id, currentTribe?.statement, currentTribe?.name]);

  useEffect(() => {
    const cleanUid = String(currentUser?.uid || '').trim();
    const cleanTid = String(currentTribe?.id || '').trim();
    if (!cleanUid || !cleanTid) {
      setClaimedMonsterGiftKeys([]);
      return;
    }
    const mergedKeys = new Set<string>();
    const addKeysFrom = (arr: unknown) => {
      if (!Array.isArray(arr)) return;
      for (const k of arr) {
        const ks = String(k || '').trim();
        if (ks && ks.startsWith(`${cleanUid}_${cleanTid}_`)) mergedKeys.add(ks);
      }
    };
    addKeysFrom(claimedMonsterGiftKeysProp);
    const me = realPlayers.find((p) => String(p.userId || p.id || '').trim() === cleanUid);
    addKeysFrom(me?.claimedMonsterGiftKeys);
    setClaimedMonsterGiftKeys(Array.from(mergedKeys));
  }, [currentUser?.uid, currentTribe?.id, currentTribe?.createdAt, claimedMonsterGiftKeysProp, realPlayers]);

  const currentTribePower = Math.max(0, Number(currentTribe?.power) || 0);
  const currentTribeLevel = getTribeLevelFromPower(currentTribePower);
  const currentTribeMaxMembers = getTribeMaxMembers(currentTribeLevel);
  const currentTribeMembersCount = Math.max(
    0,
    Number(currentTribe?.membersCount ?? (Array.isArray(currentTribe?.members) ? currentTribe.members.length : 0)) || 0
  );
  const currentTribeTarget = getTribeLevelTarget(currentTribeLevel);
  const currentTribeDonations = Math.max(0, Number(currentTribe?.donations) || 0);
  const currentTribeMonster: TribeMonsterState = useMemo(
    () => normalizeTribeMonster(currentTribe?.monster),
    [currentTribe?.monster]
  );
  const myStoredTribeDonations = useMemo(() => {
    if (!hasJoinedTribe || !currentTribe?.id || !currentUser?.uid) return 0;
    if (currentTribePower === 0 && currentTribeDonations === 0) return 0;
    const cleanTribeId = String(currentTribe.id).trim();
    const cleanUid = String(currentUser.uid).trim();
    const membersIds = Array.isArray(currentTribe.members)
      ? currentTribe.members.map((m: any) => String(m || '').trim())
      : [];
    const me = realPlayers.find((p) => String(p.userId || p.id || '').trim() === cleanUid);
    const isMeInTribe =
      (me && String(me.tribeId || '').trim() === cleanTribeId) || membersIds.includes(cleanUid);
    if (!isMeInTribe) return 0;
    const storedPts = Math.max(0, Number(me?.tribeDonations ?? me?.donations ?? 0) || 0);
    const monsterPts = Math.max(0, Number(currentTribeMonster.contributions?.[cleanUid]?.points) || 0);
    return Math.max(storedPts, monsterPts);
  }, [hasJoinedTribe, currentTribe?.id, currentTribe?.members, currentTribePower, currentTribeDonations, currentTribeMonster.contributions, realPlayers, currentUser?.uid]);

  useEffect(() => {
    if (!hasJoinedTribe) {
      if (myTribeDonations !== 0) setMyTribeDonations(0);
      return;
    }
    if (currentTribePower === 0 && currentTribeDonations === 0) {
      if (myTribeDonations !== 0) setMyTribeDonations(0);
      return;
    }
    if (myStoredTribeDonations > myTribeDonations) {
      setMyTribeDonations(myStoredTribeDonations);
    }
  }, [hasJoinedTribe, currentTribePower, currentTribeDonations, myStoredTribeDonations, myTribeDonations]);
  const lockedRoundShipId = useMemo(() => {
    const uid = String(currentUser?.uid || '').trim();
    if (!uid) return '';
    const committed = String(currentTribeMonster.currentRoundMemberShips?.[uid] || '').trim();
    if (!committed) return '';
    const exists = (ships || []).some((s) => s && s.exists !== false && s.id === committed);
    return exists ? committed : '';
  }, [currentUser?.uid, currentTribeMonster.currentRoundMemberShips, ships]);
  const activeTribeMonsterLock = useMemo(() => {
    const lockReason = String(currentTribe?.lastTribeMonsterLockReason || '').trim();
    if (lockReason === 'solo_defeat') return null;
    if (tribeMonsterCooldown) return tribeMonsterCooldown;
    const lastAt = Number(currentTribe?.lastTribeMonsterRaidAt || 0) || 0;
    if (!lastAt) return null;
    const elapsed = Date.now() - lastAt;
    const cooldownMs = 24 * 60 * 60 * 1000;
    if (elapsed >= cooldownMs) return null;
    const remainingMs = cooldownMs - elapsed;
    return {
      remainingMs,
      hours: Math.floor(remainingMs / (60 * 60 * 1000)),
      mins: Math.ceil((remainingMs % (60 * 60 * 1000)) / (60 * 1000)),
      tribeName: String(currentTribe?.name || tribeName || 'القبيلة').trim(),
      leaderName: String(currentTribe?.lastTribeMonsterRaidLeader || '').trim(),
      reason: lockReason,
    };
  }, [tribeMonsterCooldown, currentTribe?.lastTribeMonsterRaidAt, currentTribe?.lastTribeMonsterLockReason, currentTribe?.name, currentTribe?.lastTribeMonsterRaidLeader, tribeName]);
  const currentTribeRank = useMemo(() => {
    if (!currentTribe || tribes.length === 0) return 50;
    const sorted = [...tribes].sort((a, b) => (b.power || 0) - (a.power || 0));
    const idx = sorted.findIndex((t) => t.id === currentTribe.id);
    return idx >= 0 ? idx + 1 : 50;
  }, [tribes, currentTribe]);

  const monsterGiftState = useMemo(() => {
    const cleanUid = String(currentUser?.uid || '').trim();
    const cleanTid = String(currentTribe?.id || '').trim();
    const cleanCreatedAt = String(currentTribe?.createdAt || '').trim();
    const createdAtMs = cleanCreatedAt ? Date.parse(cleanCreatedAt) : NaN;
    const normalizedStamp = Number.isFinite(createdAtMs) ? String(createdAtMs) : cleanCreatedAt;
    const currentRound = Math.max(0, Number(currentTribeMonster.defeatsCount) || 0);
    const activeRoundAttackers = currentTribeMonster.currentRoundAttackerIds || [];
    const prevRoundAttackers = currentTribeMonster.lastDefeatParticipants || [];
    const attackedActiveRound = Boolean(cleanUid && activeRoundAttackers.includes(cleanUid));
    const attackedPrevRound = currentRound > 0 && Boolean(cleanUid && prevRoundAttackers.includes(cleanUid));

    const prevRoundMode: 'solo' | 'coop' =
      currentTribeMonster.lastDefeatMode === 'coop' || prevRoundAttackers.length >= 2 ? 'coop' : 'solo';
    const activeRoundMode: 'solo' | 'coop' = activeRoundAttackers.length >= 2 ? 'coop' : 'solo';

    const makeRoundKey = (roundNum: number) =>
      cleanUid && cleanTid ? `${cleanUid}_${cleanTid}_${normalizedStamp}_r_${roundNum}` : '';
    const makeLegacyRoundKey = (roundNum: number) =>
      cleanUid && cleanTid ? `${cleanUid}_${cleanTid}_${cleanCreatedAt}_r_${roundNum}` : '';

    const claimedSet = new Set([
      ...claimedMonsterGiftKeys,
      ...(Array.isArray(claimedMonsterGiftKeysProp) ? claimedMonsterGiftKeysProp : []),
    ]);
    const prevRoundIndex = currentRound - 1;
    const prevKey = currentRound > 0 ? makeRoundKey(prevRoundIndex) : '';
    const prevLegacyKey = currentRound > 0 ? makeLegacyRoundKey(prevRoundIndex) : '';
    const isPrevRoundClaimed = Boolean(
      currentRound > 0 && ((prevKey && claimedSet.has(prevKey)) || (prevLegacyKey && claimedSet.has(prevLegacyKey)))
    );

    if (attackedPrevRound && prevKey && !isPrevRoundClaimed) {
      return {
        status: 'ready' as const,
        rewardMode: prevRoundMode,
        claimKey: prevKey,
        attackedActiveRound,
        attackedPrevRound,
        eligible: true,
      };
    }
    if (attackedActiveRound && currentTribeMonster.hp > 0) {
      return {
        status: 'pending_defeat' as const,
        rewardMode: activeRoundMode,
        claimKey: '',
        attackedActiveRound,
        attackedPrevRound,
        eligible: true,
      };
    }
    if (attackedPrevRound && isPrevRoundClaimed) {
      return {
        status: 'claimed' as const,
        rewardMode: prevRoundMode,
        claimKey: '',
        attackedActiveRound,
        attackedPrevRound,
        eligible: true,
      };
    }
    return {
      status: 'locked' as const,
      rewardMode: 'solo' as const,
      claimKey: '',
      attackedActiveRound,
      attackedPrevRound,
      eligible: false,
    };
  }, [
    currentUser?.uid,
    currentTribe?.id,
    currentTribe?.createdAt,
    currentTribeMonster.hp,
    currentTribeMonster.defeatsCount,
    currentTribeMonster.currentRoundAttackerIds,
    currentTribeMonster.lastDefeatMode,
    currentTribeMonster.lastDefeatParticipants,
    claimedMonsterGiftKeys,
    claimedMonsterGiftKeysProp,
  ]);

  const invitationsCount = incomingTribeInvitations.filter((i) => i.status === 'PENDING').length;

  const currentTribeJoinRequests = useMemo(() => {
    if (!hasJoinedTribe || !currentTribe?.id) return [];
    const cleanTid = String(currentTribe.id).trim();
    return (incomingTribeJoinRequests || []).filter(
      (req) => String(req?.tribeId || '').trim() === cleanTid
    );
  }, [hasJoinedTribe, currentTribe?.id, incomingTribeJoinRequests]);

  const isCurrentLeader = useMemo(() => {
    if (!currentTribe) return false;
    const currentUid = String(currentUser?.uid || currentUser?.id || '').trim();
    const leaderUid = String(currentTribe.leaderId || '').trim();
    return Boolean(currentUid && leaderUid && leaderUid === currentUid);
  }, [currentTribe, currentUser?.uid, currentUser?.id]);

  const totalBalancePoints = currentTribePower;
  const totalDailyAddition = currentTribeTarget;

  const realTribeDonors = useMemo(() => {
    if (!currentTribe) return [];
    const cleanTribeId = String(currentTribe.id || '').trim();
    const membersIds = Array.isArray(currentTribe.members)
      ? currentTribe.members.map((m: any) => String(m || '').trim()).filter(Boolean)
      : [];
    const matched = realPlayers.filter((p) => {
      const pId = String(p.userId || p.id || '').trim();
      return membersIds.includes(pId) || String(p.tribeId || '').trim() === cleanTribeId;
    });

    if (matched.length === 0 && currentUser) {
      const tribeHasAnyPoints = currentTribePower > 0 || currentTribeDonations > 0;
      const myOwnMonsterPts = tribeHasAnyPoints ? (currentTribeMonster.contributions?.[currentUser.uid]?.points || 0) : 0;
      const myAmount = tribeHasAnyPoints ? Math.max(myTribeDonations, myOwnMonsterPts) : 0;
      return [
        {
          id: currentUser.uid,
          name: resolveRealUsername(username, currentUser.displayName, extractEmailUsername(currentUser.email)),
          avatar: '👑',
          photoURL: currentUser.photoURL || '',
          donations: myAmount,
          points: myAmount,
          isLeader: true,
        },
      ];
    }

    const mapped = matched.map((p) => {
      const pId = String(p.userId || p.id || '').trim();
      const isMe = Boolean(currentUser?.uid && pId === String(currentUser.uid).trim());
      const isMemberOfThisTribe =
        String(p.tribeId || '').trim() === cleanTribeId || membersIds.includes(pId);
      const tribeHasAnyPoints = currentTribePower > 0 || currentTribeDonations > 0;
      const rawDonations = tribeHasAnyPoints && isMemberOfThisTribe ? (Number(p.tribeDonations ?? p.donations ?? 0) || 0) : 0;
      const memberMonsterPts = tribeHasAnyPoints ? (currentTribeMonster.contributions?.[pId]?.points || 0) : 0;
      const memberDonations = !tribeHasAnyPoints
        ? 0
        : isMe
        ? Math.max(rawDonations, myTribeDonations, memberMonsterPts)
        : Math.max(rawDonations, memberMonsterPts);
      const isLeader = Boolean(
        pId === String(currentTribe.leaderId || '').trim() ||
          (currentTribe.leaderName && p.username === currentTribe.leaderName)
      );
      return {
        id: pId,
        name: resolveRealUsername(p.username, p.displayName, extractEmailUsername(p.email)),
        avatar: p.avatar || '⚓',
        photoURL: p.photoURL || (isMe ? currentUser?.photoURL || '' : ''),
        donations: memberDonations,
        points: memberDonations,
        isLeader,
      };
    });

    mapped.sort((a, b) => {
      if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;
      return b.donations - a.donations;
    });
    return mapped;
  }, [currentTribe, realPlayers, currentUser, username, myTribeDonations, currentTribeMonster.contributions, currentTribePower, currentTribeDonations]);

  const tribeMonsterMemberBreakdown = useMemo(() => {
    const contribMap = currentTribeMonster.contributions || {};
    const rowsById = new Map<
      string,
      {
        id: string;
        name: string;
        avatar: string;
        isLeader: boolean;
        points: number;
        totalDamage: number;
        attacksCount: number;
        weapons: {
          smallRocket: number;
          mediumRocket: number;
          largeRocket: number;
          adBomb: number;
          atomicBomb: number;
          fleet: number;
        };
      }
    >();

    const pendingMap = currentTribeMonster.currentRoundWeaponPoints || {};
    realTribeDonors.forEach((member, idx) => {
      const c = contribMap[member.id];
      const settledPts = c ? Math.max(0, Number(c.points) || 0) : 0;
      const pendingPts = Math.max(0, Number(pendingMap[member.id]) || 0);
      rowsById.set(member.id, {
        id: member.id,
        name: member.name,
        avatar: member.avatar || '⚓',
        isLeader: member.isLeader || idx === 0,
        points: Math.max(settledPts, pendingPts),
        totalDamage: c ? Math.max(0, Number(c.totalDamage) || 0) : 0,
        attacksCount: c ? Math.max(0, Number(c.attacksCount) || 0) : 0,
        weapons: c?.weapons || {
          smallRocket: 0,
          mediumRocket: 0,
          largeRocket: 0,
          adBomb: 0,
          atomicBomb: 0,
          fleet: 0,
        },
      });
    });

    Object.values(contribMap).forEach((c) => {
      if (!c?.memberId || rowsById.has(c.memberId)) return;
      const pendingPts = Math.max(0, Number(pendingMap[c.memberId]) || 0);
      rowsById.set(c.memberId, {
        id: c.memberId,
        name: c.memberName || 'قبطان',
        avatar: c.memberAvatar || '⚓',
        isLeader: c.memberId === currentTribe?.leaderId,
        points: Math.max(Math.max(0, Number(c.points) || 0), pendingPts),
        totalDamage: Math.max(0, Number(c.totalDamage) || 0),
        attacksCount: Math.max(0, Number(c.attacksCount) || 0),
        weapons: c.weapons || {
          smallRocket: 0,
          mediumRocket: 0,
          largeRocket: 0,
          adBomb: 0,
          atomicBomb: 0,
          fleet: 0,
        },
      });
    });

    const list = Array.from(rowsById.values());
    list.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;
      return b.totalDamage - a.totalDamage;
    });
    return list;
  }, [realTribeDonors, currentTribeMonster.contributions, currentTribeMonster.currentRoundWeaponPoints, currentTribe?.leaderId]);

  const totalMonsterMembersPoints = useMemo(() => {
    const pendingTotal = Object.values(currentTribeMonster.currentRoundWeaponPoints || {}).reduce(
      (sum, v) => sum + Math.max(0, Number(v) || 0),
      0
    );
    return sumTribeMonsterMemberPoints(currentTribeMonster.contributions) + pendingTotal;
  }, [currentTribeMonster.contributions, currentTribeMonster.currentRoundWeaponPoints]);

  const filteredLevels = useMemo(() => {
    if (!searchQuery.trim()) return TRIBE_DEPTHS;
    const q = searchQuery.trim().toLowerCase();
    return TRIBE_DEPTHS.filter(
      (lvl) =>
        lvl.name.toLowerCase().includes(q) ||
        lvl.tag.toLowerCase().includes(q) ||
        String(lvl.level).includes(q) ||
        lvl.numberAr.includes(q)
    );
  }, [searchQuery]);

  const toggleLevelExpand = (lvl: number) => {
    setExpandedLevels((prev) => ({
      ...prev,
      [lvl]: !prev[lvl],
    }));
  };

  const updateActiveTribeFields = async (patch: Record<string, any>) => {
    if (!currentTribe?.id) return;
    const nowIso = new Date().toISOString();
    const fullPatch = { ...patch, lastUpdated: nowIso };
    if (setTribes) {
      setTribes((prev) =>
        prev.map((t) => (t.id === currentTribe.id ? { ...t, ...fullPatch } : t))
      );
    }
    try {
      await updateTribeDoc(currentTribe.id, fullPatch);
    } catch (err) {
      console.error('[Supabase TribeView Update Error]:', err);
      if (showToast) showToast(`⚠️ تعذر حفظ التعديل: ${formatSupabaseError(err)}`, 'error');
    }
  };

  const handleSaveTribeName = () => {
    const trimmed = editTribeNameInput.trim().slice(0, 50);
    if (!trimmed) {
      if (showToast) showToast('⚠️ يرجى كتابة اسم القبيلة أولاً!', 'error');
      return;
    }
    setTribeName(trimmed);
    setIsEditingTribeName(false);
    if (showToast) showToast(`✅ تم تغيير اسم القبيلة إلى [${trimmed}].`, 'success');
    if (currentUser?.uid) {
      void upsertUserDoc(currentUser.uid, { tribeName: trimmed }).catch((err) => {
        console.error('[Supabase TribeView SaveName User Error]:', err);
      });
    }
    void updateActiveTribeFields({ name: trimmed });
  };

  const handleChangeManageEmblem = (emblemId: string) => {
    setShowManageEmblemPicker(false);
    if (showToast) showToast('✅ تم تحديث شعار القبيلة بنجاح.', 'success');
    void updateActiveTribeFields({ emblem: emblemId });
  };

  const handleSaveStatement = () => {
    const trimmed = statementDraft.trim().slice(0, 500);
    if (showToast) showToast('✅ تم حفظ تصريح القبيلة.', 'success');
    void updateActiveTribeFields({ statement: trimmed });
  };

  const handleInvitePlayer = async (player: any) => {
    const pId = player.userId || player.id;
    if (!pId || !currentTribe) return;
    if (currentTribeMembersCount >= currentTribeMaxMembers) {
      if (showToast) {
        showToast(`⚠️ اكتمل عدد أعضاء القبيلة في المستوى ${currentTribeLevel} (${currentTribeMaxMembers} أعضاء)!`, 'error');
      }
      return;
    }
    if (!invitedPlayerIds.includes(pId)) {
      setInvitedPlayerIds((prev) => [...prev, pId]);
    }
    if (onSendTribeInvite) {
      await onSendTribeInvite(player, currentTribe);
    } else if (showToast) {
      const pDisplay = resolveRealUsername(player.username, player.displayName, extractEmailUsername(player.email));
      showToast(`📩 تم إرسال دعوة انضمام إلى ${pDisplay ? `القبطان @${pDisplay}` : 'اللاعب'}!`, 'success');
    }
  };

  const getMyTribeGoldDonateAt = (overrideTribe?: any): number => {
    const activeUid = String(auth.currentUser?.uid || currentUser?.uid || '').trim();
    const targetTribe = overrideTribe || currentTribe;
    const activeTid = String(targetTribe?.id || '').trim();
    if (!activeUid || !activeTid) return 0;

    const fromProp = Number(lastGoldDonateByTribe?.[activeTid] || 0) || 0;
    const fromLocal = Number(localGoldDonateByTribe?.[activeTid] || 0) || 0;
    const me = realPlayers.find((p) => String(p.userId || p.id || '').trim() === activeUid);
    const fromRealPlayers = Number(me?.lastGoldDonateByTribe?.[activeTid] || 0) || 0;

    const rawAt = Math.max(fromProp, fromLocal, fromRealPlayers);
    if (rawAt <= 0) return 0;

    if (targetTribe?.createdAt) {
      const createdMs = new Date(String(targetTribe.createdAt)).getTime();
      if (Number.isFinite(createdMs) && rawAt < createdMs - 15_000) {
        return 0;
      }
    }
    return rawAt;
  };

  const handleRealDonate = async (amount: number) => {
    if (amount !== 50) {
      if (showToast) showToast('⚠️ التبرع مخصص بمبلغ 50 ذهب (50 نقطة) فقط!', 'error');
      return;
    }

    const activeUid = String(auth.currentUser?.uid || currentUser?.uid || '').trim();
    if (!activeUid) {
      if (showToast) showToast('⚠️ يرجى تسجيل الدخول أولاً لإتمام التبرع!', 'error');
      return;
    }

    if (!currentTribe?.id) {
      if (showToast) showToast('⚠️ يرجى الانضمام إلى قبيلة أولاً!', 'error');
      return;
    }

    const activeTid = String(currentTribe.id).trim();
    const lastDonate = getMyTribeGoldDonateAt(currentTribe);
    const now = Date.now();
    const twentyFourHours = 24 * 60 * 60 * 1000;
    if (lastDonate > 0 && now - lastDonate < twentyFourHours) {
      const remainingMs = twentyFourHours - (now - lastDonate);
      const totalRemainingMins = Math.max(1, Math.ceil(remainingMs / (1000 * 60)));
      const remainingHours = Math.floor(totalRemainingMins / 60);
      const remainingMinutes = totalRemainingMins % 60;
      const timeLabel =
        remainingHours > 0 && remainingMinutes > 0
          ? `${remainingHours} ساعة و ${remainingMinutes} دقيقة`
          : remainingHours > 0
            ? `${remainingHours} ساعة`
            : `${remainingMinutes} دقيقة`;
      if (showToast) showToast(`⚠️ لقد قمت بالتبرع لهذه القبيلة اليوم! يمكنك التبرع مرة أخرى بعد ${timeLabel}.`, 'error');
      return;
    }

    if (gold < 50) {
      if (showToast) showToast('⚠️ الذهب غير كافٍ لإتمام التبرع (يتطلب 50 ذهب)!', 'error');
      return;
    }

    const me = realPlayers.find((p) => String(p.userId || p.id || '').trim() === activeUid);
    const nextGoldDonateByTribe: Record<string, number> = {
      ...(me?.lastGoldDonateByTribe && typeof me.lastGoldDonateByTribe === 'object' ? me.lastGoldDonateByTribe : {}),
      ...(lastGoldDonateByTribe && typeof lastGoldDonateByTribe === 'object' ? lastGoldDonateByTribe : {}),
      ...(localGoldDonateByTribe && typeof localGoldDonateByTribe === 'object' ? localGoldDonateByTribe : {}),
      [activeTid]: now,
    };
    setLocalGoldDonateByTribe(nextGoldDonateByTribe);
    setDonationClockNow(now);
    if (onRecordGoldDonate) {
      onRecordGoldDonate(activeTid, now);
    }

    setGold((prev) => Math.max(0, prev - 50));
    setMyTribeDonations((prev) => prev + 50);

    const prevDonations = Math.max(0, Number(currentTribe.donations) || 0);
    const nextDonations = prevDonations + 50;
    const nowIso = new Date().toISOString();

    if (setTribes) {
      setTribes((prev) =>
        prev.map((t) =>
          t.id === currentTribe.id
            ? {
                ...t,
                donations: nextDonations,
                lastUpdated: nowIso,
              }
            : t
        )
      );
    }

    if (setRealPlayers) {
      setRealPlayers((prev) =>
        prev.map((p) => {
          if ((p.userId || p.id) !== activeUid) return p;
          const cur = Math.max(0, Number(p.tribeDonations ?? p.donations ?? 0) || 0);
          return {
            ...p,
            tribeDonations: cur + 50,
            donations: cur + 50,
            lastGoldDonateByTribe: nextGoldDonateByTribe,
          };
        })
      );
    }

    const syncOps: Promise<any>[] = [];
    syncOps.push(
      runSerializedUserDocOp(activeUid, () =>
        upsertUserDoc(
          activeUid,
          {
            lastGoldDonateByTribe: nextGoldDonateByTribe,
          },
          {
            increments: {
              gold: -50,
              tribeDonations: 50,
              donations: 50,
            },
          }
        )
      ).catch((err) => {
        console.error('[Supabase TribeView Donate User Error]:', err);
      })
    );

    syncOps.push(
      updateTribeDoc(
        currentTribe.id,
        {
          lastUpdated: nowIso,
        },
        {
          donations: 50,
        }
      ).catch((err) => {
        console.error('[Supabase TribeView Donate Tribe Error]:', err);
      })
    );

    void Promise.all(syncOps);

    if (showToast) {
      showToast(
        `🎉 تم التبرع بـ 50 ذهب 🪙 وإضافة +50 نقطة لتبرعات القبيلة!`,
        'success'
      );
    }
  };

  const handleAttackTribeMonster = async (attackMode: Exclude<MonsterAttackWeaponKey, 'fleet'>) => {
    if (!currentTribe?.id) return;

    let damage = 1000;
    const weaponLabel = MONSTER_WEAPON_ARABIC_LABELS[attackMode];
    const pointsEarned = MONSTER_WEAPON_CONTRIBUTION_POINTS[attackMode];
    let weaponField: Exclude<MonsterAttackWeaponKey, 'fleet'> = attackMode;
    let legacyWeaponField = 'small_missile';

    if (attackMode === 'smallRocket') {
      const qty = weapons.smallRocket || weapons.small_missile || 0;
      if (qty < 1) {
        if (showToast) showToast('⚠️ لا تمتلك صاروخاً صغيراً في مخزن الأسلحة!', 'error');
        return;
      }
      damage = 1000;
      weaponField = 'smallRocket';
      legacyWeaponField = 'small_missile';
    } else if (attackMode === 'mediumRocket') {
      const qty = weapons.mediumRocket || weapons.medium_missile || 0;
      if (qty < 1) {
        if (showToast) showToast('⚠️ لا تمتلك صاروخاً متوسطاً في مخزن الأسلحة!', 'error');
        return;
      }
      damage = 5000;
      weaponField = 'mediumRocket';
      legacyWeaponField = 'medium_missile';
    } else if (attackMode === 'largeRocket') {
      const qty = weapons.largeRocket || weapons.large_missile || 0;
      if (qty < 1) {
        if (showToast) showToast('⚠️ لا تمتلك صاروخاً كبيراً في مخزن الأسلحة!', 'error');
        return;
      }
      damage = 10000;
      weaponField = 'largeRocket';
      legacyWeaponField = 'large_missile';
    } else if (attackMode === 'adBomb') {
      const qty = weapons.adBomb || weapons.emp_bomb || 0;
      if (qty < 1) {
        if (showToast) showToast('⚠️ لا تمتلك برقية الدمار في مخزن الأسلحة!', 'error');
        return;
      }
      damage = 45000;
      weaponField = 'adBomb';
      legacyWeaponField = 'emp_bomb';
    } else if (attackMode === 'atomicBomb') {
      const qty = weapons.atomicBomb || weapons.nuke_bomb || 0;
      if (qty < 1) {
        if (showToast) showToast('⚠️ لا تمتلك قنبلة جحيم الأعماق في مخزن الأسلحة!', 'error');
        return;
      }
      damage = 70000;
      weaponField = 'atomicBomb';
      legacyWeaponField = 'nuke_bomb';
    }

    let nextWeaponsSnapshot: Record<string, number> | null = null;
    if (weaponField && setWeapons) {
      const curQty = weapons[weaponField] || (legacyWeaponField ? weapons[legacyWeaponField] || 0 : 0);
      const nextQty = Math.max(0, curQty - 1);
      nextWeaponsSnapshot = {
        ...weapons,
        [weaponField]: nextQty,
        ...(legacyWeaponField && weapons[legacyWeaponField] !== undefined ? { [legacyWeaponField]: nextQty } : {}),
      };
      setWeapons(nextWeaponsSnapshot);
    }

    const monster = normalizeTribeMonster(currentTribe.monster);
    const attackerUid = currentUser?.uid || 'captain';
    const attackerDisplay =
      resolveRealUsername(username, currentUser?.displayName, extractEmailUsername(currentUser?.email)) || 'قبطان';

    const {
      nextMonster,
      actualDamage,
      isKill,
      isCoopKill,
      tribeDonationsDelta,
      killerPointsEarned,
    } = applyMonsterAttackToState({
      rawMonster: monster,
      attackerId: attackerUid,
      attackerName: attackerDisplay,
      attackerAvatar: currentUser?.photoURL || undefined,
      weaponKey: attackMode,
      weaponLabel,
      damage,
      pointsEarned,
      applyHpDamage: true,
    });

    const expReward = isKill ? 500 * monster.level : 0;
    const nowIso = new Date().toISOString();
    const prevPower = Math.max(0, Number(currentTribe.power) || 0);
    const prevDonations = Math.max(0, Number(currentTribe.donations) || 0);
    const nextPower = prevPower + tribeDonationsDelta;
    const nextDonations = prevDonations;
    const nextLevel = getTribeLevelFromPower(nextPower);
    const nextMaxMembers = getTribeMaxMembers(nextLevel);

    setIsMonsterHitAnimating(true);
    setLastMonsterHitText(
      isKill
        ? `💀 ضربة قاضية بـ ${weaponLabel}! ضرر -${actualDamage.toLocaleString('en-US')} • +${tribeDonationsDelta.toLocaleString('en-US')} لقوة القبيلة ولك +${killerPointsEarned.toLocaleString('en-US')} نقطة`
        : `💥 ${weaponLabel} • ضرر -${actualDamage.toLocaleString('en-US')} • نقاط السلاح المسجلة للضربة: +${pointsEarned.toLocaleString('en-US')}`
    );
    window.setTimeout(() => setIsMonsterHitAnimating(false), 550);

    if (expReward > 0) {
      onMonsterXpEarned?.(expReward);
    }
    if (killerPointsEarned > 0) {
      setMyTribeDonations((prev) => prev + killerPointsEarned);
    }

    if (setTribes) {
      setTribes((prev) =>
        prev.map((t) =>
          t.id === currentTribe.id
            ? {
                ...t,
                power: nextPower,
                donations: nextDonations,
                level: nextLevel,
                maxMembers: nextMaxMembers,
                monster: nextMonster,
                lastUpdated: nowIso,
              }
            : t
        )
      );
    }

    if (currentUser?.uid) {
      const uid = currentUser.uid;
      const userIncrements: Record<string, number> = {};
      if (killerPointsEarned > 0) {
        userIncrements.tribeDonations = killerPointsEarned;
        userIncrements.donations = killerPointsEarned;
        setRealPlayers?.((prev) =>
          prev.map((p) => {
            if ((p.userId || p.id) !== uid) return p;
            const cur = Math.max(0, Number(p.tribeDonations ?? p.donations ?? 0) || 0);
            return { ...p, tribeDonations: cur + killerPointsEarned, donations: cur + killerPointsEarned };
          })
        );
      }
      if (expReward > 0) {
        userIncrements.exp = expReward;
      }
      const userPatch = nextWeaponsSnapshot ? { weapons: nextWeaponsSnapshot } : {};
      if (Object.keys(userPatch).length > 0 || Object.keys(userIncrements).length > 0) {
        void runSerializedUserDocOp(uid, () =>
          upsertUserDoc(
            uid,
            userPatch,
            Object.keys(userIncrements).length > 0 ? { increments: userIncrements } : undefined
          )
        ).catch((err) => {
          console.error('[Supabase Tribe Monster User Contribution Error]:', err);
        });
      }
    }

    void recordTribeMonsterContributionInDb({
      tribeId: currentTribe.id,
      attackerId: attackerUid,
      attackerName: attackerDisplay,
      attackerAvatar: currentUser?.photoURL || undefined,
      weaponKey: attackMode,
      weaponLabel,
      damage: actualDamage,
      pointsEarned,
      applyHpDamage: true,
      rawMonster: monster,
      tribeDonationsDelta,
    }).catch((err) => {
      console.error('[Supabase Tribe Monster Attack Error]:', err);
    });

    if (showToast) {
      if (isKill) {
        showToast(
          isCoopKill
            ? `🤝 تم القضاء على وحش القبيلة بمشاركة الأعضاء! +${tribeDonationsDelta.toLocaleString('en-US')} لقوة القبيلة ولك +${killerPointsEarned.toLocaleString('en-US')} نقطة حسب أسلحتك!`
            : `🏆 قضيت على وحش القبيلة منفرداً! +${tribeDonationsDelta.toLocaleString('en-US')} لقوة القبيلة وحصلت على +${killerPointsEarned.toLocaleString('en-US')} نقطة!`,
          'success'
        );
      } else {
        showToast(
          `⚔️ هاجمت وحش القبيلة بـ ${weaponLabel} (-${actualDamage.toLocaleString('en-US')}) وسُجلت +${pointsEarned.toLocaleString('en-US')} نقطة سلاح لهذه الجولة!`,
          'success'
        );
      }
    }

    if (isKill) {
      monsterRetaliationHitsRef.current = 0;
    } else {
      monsterRetaliationHitsRef.current += 1;
      if (monsterRetaliationHitsRef.current >= 2 && onTribeMonsterCounterattack) {
        onTribeMonsterCounterattack({
          monsterLevel: monster.level,
          monsterName: 'وحش القبيلة',
          damage: 10_000,
          attacksCount: monsterRetaliationHitsRef.current,
        });
      }
    }
  };

  const handleClaimMonsterGifts = async () => {
    if (isClaimingMonsterGift || isClaimingMonsterGiftRef.current) return;
    if (monsterGiftState.status === 'locked' || (!monsterGiftState.attackedActiveRound && !monsterGiftState.attackedPrevRound)) {
      if (showToast) {
        showToast('⚠️ يجب مهاجمة وحش القبيلة أولاً — العضو الذي لم يهاجم الوحش لا يحصل على هدايا!', 'error');
      }
      return;
    }
    if (monsterGiftState.status === 'pending_defeat') {
      if (showToast) {
        showToast('⚔️ لقد هاجمت الوحش — ستتوفر الهدايا فور القضاء على الوحش!', 'info');
      }
      return;
    }
    if (monsterGiftState.status === 'claimed' || !monsterGiftState.claimKey || !monsterGiftState.attackedPrevRound) {
      if (showToast) {
        showToast('✓ تم استلام هدايا مهاجمة الوحش لهذه الجولة بالفعل!', 'info');
      }
      return;
    }
    const uid = String(currentUser?.uid || '').trim();
    const tid = String(currentTribe?.id || '').trim();
    if (!uid || !tid) {
      if (showToast) showToast('⚠️ يجب تسجيل الدخول بحساب حقيقي لاستلام الهدايا!', 'error');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (showToast) showToast('⚠️ لا يوجد اتصال بالإنترنت! أعد المحاولة عند عودة الاتصال.', 'error');
      return;
    }

    const claimKey = monsterGiftState.claimKey;
    const prevClaimKeys = Array.from(
      new Set([
        ...(Array.isArray(claimedMonsterGiftKeysProp) ? claimedMonsterGiftKeysProp : []),
        ...claimedMonsterGiftKeys,
      ])
    );
    const nextClaimKeys = Array.from(new Set([...prevClaimKeys, claimKey])).slice(-100);
    const isCoopReward = monsterGiftState.rewardMode === 'coop';
    const counts = isCoopReward
      ? { atomic: 1, ad: 1, epic: 1, large: 1, luck: 1 }
      : { atomic: 2, ad: 2, epic: 3, large: 2, luck: 2 };

    isClaimingMonsterGiftRef.current = true;
    setIsClaimingMonsterGift(true);
    try {
      const nextAtomic =
        Math.max(0, Number(weapons.atomicBomb !== undefined ? weapons.atomicBomb : weapons.nuke_bomb || 0) || 0) +
        counts.atomic;
      const nextAd =
        Math.max(0, Number(weapons.adBomb !== undefined ? weapons.adBomb : weapons.emp_bomb || 0) || 0) +
        counts.ad;
      const nextLargeRepair = Math.max(0, Number(weapons.largeRepair) || 0) + counts.large;
      const nextLegendaryRepair = Math.max(0, Number(weapons.legendaryRepair) || 0) + counts.epic;

      let committedWeapons: Record<string, number> = {
        ...weapons,
        atomicBomb: nextAtomic,
        nuke_bomb: nextAtomic,
        adBomb: nextAd,
        emp_bomb: nextAd,
        largeRepair: nextLargeRepair,
        legendaryRepair: nextLegendaryRepair,
      };
      let committedCrewInventory: Record<string, number> = {
        ...crewInventory,
        fixer_epic: Math.max(0, Number(crewInventory.fixer_epic) || 0) + counts.epic,
        fixer_lg: Math.max(0, Number(crewInventory.fixer_lg) || 0) + counts.large,
        luck: Math.max(0, Number(crewInventory.luck) || 0) + counts.luck,
      };
      let committedCrewServices: Record<string, any> = {
        ...crewServices,
        repairer_legendary: Math.max(0, Number(crewServices.repairer_legendary) || 0) + counts.epic,
        repairer_large: Math.max(0, Number(crewServices.repairer_large) || 0) + counts.large,
        fixer_epic: true,
        fixer_lg: true,
      };
      let committedClaimKeys = nextClaimKeys;

      if (onClaimMonsterGifts) {
        const res = await onClaimMonsterGifts({
          claimKey,
          counts,
          weapons: committedWeapons,
          crewInventory: committedCrewInventory,
          crewServices: committedCrewServices,
          claimKeys: nextClaimKeys,
        });
        if (res && !res.ok) {
          if (showToast) {
            showToast(res.error || '⚠️ تعذر حفظ استلام الهدايا في قاعدة البيانات. أعد المحاولة.', 'error');
          }
          return;
        }
        if (res?.weapons) committedWeapons = res.weapons;
        if (res?.crewInventory) committedCrewInventory = res.crewInventory;
        if (res?.crewServices) committedCrewServices = res.crewServices;
        if (Array.isArray(res?.claimKeys)) committedClaimKeys = res.claimKeys;
      } else {
        await runSerializedUserDocOp(uid, () =>
          upsertUserDoc(
            uid,
            {
              weapons: committedWeapons,
              crewInventory: committedCrewInventory,
              crewServices: committedCrewServices,
              claimedMonsterGiftKeys: committedClaimKeys,
            },
            { mustExist: true }
          )
        );
        setWeapons?.(committedWeapons);
        setCrewInventory?.(committedCrewInventory);
        setCrewServices?.(committedCrewServices);
      }

      setClaimedMonsterGiftKeys(committedClaimKeys);
      setRealPlayers?.((prev) =>
        prev.map((p) => {
          if (String(p.userId || p.id || '').trim() !== uid) return p;
          const existingKeys = Array.isArray(p.claimedMonsterGiftKeys) ? p.claimedMonsterGiftKeys : [];
          return {
            ...p,
            weapons: committedWeapons,
            crewInventory: committedCrewInventory,
            crewServices: committedCrewServices,
            claimedMonsterGiftKeys: Array.from(new Set([...existingKeys, ...committedClaimKeys])).slice(-100),
          };
        })
      );

      if (showToast) {
        showToast(
          isCoopReward
            ? '🎁 تم استلام هدايا المشاركة في القضاء على الوحش: 1 قنبلة جحيم الأعماق، 1 برقية الدمار، 1 مصلح يصلح كل السفن، 1 مصلح كبير، 1 حظ!'
            : '🎁 تم استلام هدايا القضاء على الوحش بمفردك: 2 قنبلة جحيم الأعماق، 2 برقية الدمار، 3 مصلح يصلح كل السفن، 2 مصلح كبير، 2 حظ!',
          'success'
        );
      }
      setShowMonsterGiftsModal(false);
    } catch (err: any) {
      console.error('[Supabase Tribe Monster Gift Claim Error]:', err);
      if (showToast) {
        showToast('⚠️ تعذر استلام الهدايا الآن بسبب خطأ في الاتصال. أعد المحاولة.', 'error');
      }
    } finally {
      isClaimingMonsterGiftRef.current = false;
      setIsClaimingMonsterGift(false);
    }
  };

  const handleCreateNewTribe = async () => {
    if (isTribeActionPending) return;
    const trimmedName = newTribeNameInput.trim();
    if (!trimmedName) {
      if (showToast) showToast('⚠️ يرجى كتابة اسم القبيلة أولاً!', 'error');
      return;
    }

    const realLeaderId = String(currentUser?.uid || currentUser?.id || '').trim();
    if (!realLeaderId) {
      if (showToast) showToast('⚠️ يجب تسجيل الدخول بحساب حقيقي قبل إنشاء قبيلة!', 'error');
      return;
    }

    if (gold < CREATE_TRIBE_COST) {
      if (showToast) {
        showToast(
          `⚠️ تحتاج إلى ${CREATE_TRIBE_COST.toLocaleString('en-US')} ذهب (10 مليون ذهب) لإنشاء قبيلة!`,
          'error'
        );
      }
      return;
    }

    const alreadyInState = tribes.some(
      (t) => String(t.name || '').trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (alreadyInState) {
      if (showToast) showToast(`⚠️ يوجد بالفعل قبيلة بنفس الاسم [${trimmedName}]!`, 'error');
      return;
    }

    setIsTribeActionPending(true);
    try {
      const existsInDb = await tribeNameExists(trimmedName);
      if (existsInDb) {
        if (showToast) showToast(`⚠️ يوجد بالفعل قبيلة بنفس الاسم [${trimmedName}]!`, 'error');
        return;
      }

      const realCreatedAt = new Date().toISOString();
      const realLeaderName = resolveRealUsername(
        username,
        currentUser?.displayName,
        extractEmailUsername(currentUser?.email)
      );

      const newTribe = {
        name: trimmedName.slice(0, 50),
        description: newTribeDescInput.trim(),
        emblem: newTribeEmblemInput || '🏴‍☠️',
        leaderId: realLeaderId,
        leaderName: realLeaderName,
        level: 1,
        power: 0,
        maxMembers: getTribeMaxMembers(1),
        createdAt: realCreatedAt,
      };

      const createdTribe = await createTribeDoc(newTribe);
      const resolvedId = String(createdTribe?.id || '');
      const resolvedName = String(createdTribe?.name || newTribe.name);

      if (setTribes && createdTribe) {
        setTribes((prev) => [createdTribe, ...prev.filter((t) => String(t.id) !== resolvedId)]);
      }

      setGold((prev) => Math.max(0, prev - CREATE_TRIBE_COST));
      setTribeId(resolvedId);
      setTribeName(resolvedName);
      setMyTribeDonations(0);
      monsterRetaliationHitsRef.current = 0;
      setTribeAnnouncements([]);
      setInvitedPlayerIds([]);
      setLastMonsterHitText('');
      setIsMonsterHitAnimating(false);
      setStatementDraft('');
      setEditTribeNameInput(resolvedName);
      setIsEditingTribeName(false);
      setShowManageEmblemPicker(false);
      setShowJoinInvitesPanel(false);
      setShowSoloMonsterShipModal(false);
      setSelectedSoloMonsterShipId('');
      setTribeMessageInput('');
      if (setRealPlayers) {
        setRealPlayers((prev) =>
          prev.map((p) =>
            (p.userId || p.id) === realLeaderId
              ? { ...p, tribeId: resolvedId, tribeName: resolvedName, tribeDonations: 0, donations: 0 }
              : p
          )
        );
      }
      onTribeCreated?.(createdTribe, CREATE_TRIBE_COST);
      setNewTribeNameInput('');
      setNewTribeDescInput('');
      setShowEmblemPicker(false);
      setManageTab('info');
      setScreenMode('manage');

      if (showToast) {
        showToast(`🎉 تم تأسيس قبيلة [${resolvedName}] بنجاح مقابل 10,000,000 🪙!`, 'success');
      }

      await Promise.all([
        runSerializedUserDocOp(realLeaderId, () =>
          upsertUserDoc(
            realLeaderId,
            {
              tribeId: resolvedId,
              tribeName: resolvedName,
              tribeDonations: 0,
              donations: 0,
            },
            { increments: { gold: -CREATE_TRIBE_COST } }
          )
        ).catch((userErr) => {
          console.error('[Supabase TribeView Create User Error]:', userErr);
          if (showToast) {
            showToast(`⚠️ تم إنشاء القبيلة لكن تعذر تحديث بيانات اللاعب: ${formatSupabaseError(userErr)}`, 'error');
          }
        }),
        listTribes()
          .then((fresh) => {
            setTribes?.(fresh);
          })
          .catch(() => {}),
      ]);
    } catch (err) {
      console.error('[Supabase TribeView Create Tribe Error]:', err);
      if (showToast) {
        showToast(`❌ فشل إنشاء القبيلة: ${formatSupabaseError(err)}`, 'error');
      }
    } finally {
      setIsTribeActionPending(false);
    }
  };

  const handleDeleteCurrentTribe = async () => {
    if (isTribeActionPending || !currentTribe?.id) return;
    const realUserId = String(currentUser?.uid || currentUser?.id || '').trim();
    if (!realUserId) {
      if (showToast) showToast('⚠️ يجب تسجيل الدخول بحساب حقيقي أولاً!', 'error');
      return;
    }
    if (!isCurrentLeader) {
      if (showToast) showToast('⛔ غير مصرح: شيخ القبيلة فقط هو من يستطيع حذف القبيلة!', 'error');
      return;
    }

    const deletedId = String(currentTribe.id);
    const deletedName = currentTribe.name;

    setIsTribeActionPending(true);
    try {
      await deleteTribeDoc(deletedId, realUserId);

      if (setTribes) {
        setTribes((prev) => prev.filter((t) => String(t.id) !== deletedId));
      }
      setTribeId('');
      setTribeName('');
      setMyTribeDonations(0);
      if (setRealPlayers) {
        setRealPlayers((prev) =>
          prev.map((p) =>
            (p.userId || p.id) === realUserId
              ? { ...p, tribeId: '', tribeName: '', tribeDonations: 0, donations: 0 }
              : p
          )
        );
      }
      setScreenMode('menu');

      if (showToast) {
        showToast(`🗑️ تم حذف قبيلة [${deletedName}] نهائياً من قاعدة البيانات.`, 'info');
      }

      await Promise.all([
        runSerializedUserDocOp(realUserId, () =>
          upsertUserDoc(realUserId, {
            tribeId: '',
            tribeName: '',
            tribeDonations: 0,
            donations: 0,
          })
        ).catch((userErr) => {
          console.error('[Supabase TribeView Delete User Sync Error]:', userErr);
        }),
        listTribes()
          .then((fresh) => {
            setTribes?.(fresh);
          })
          .catch(() => {}),
      ]);
    } catch (err) {
      console.error('[Supabase TribeView Delete Tribe Error]:', err);
      if (showToast) {
        showToast(`❌ فشل حذف القبيلة: ${formatSupabaseError(err)}`, 'error');
      }
    } finally {
      setIsTribeActionPending(false);
    }
  };

  const handleToggleJoin = async (targetTribe: any) => {
    if (!targetTribe || isTribeActionPending) return;
    const realUserId = String(currentUser?.uid || currentUser?.id || '').trim();
    if (!realUserId) {
      if (showToast) showToast('⚠️ يجب تسجيل الدخول بحساب حقيقي أولاً!', 'error');
      return;
    }

    const isMember =
      (Array.isArray(targetTribe.members) && targetTribe.members.includes(realUserId)) ||
      targetTribe.id === tribeId;

    if (!isMember) {
      const existingPending = outgoingTribeJoinRequests.find(
        (r) => r.tribeId === targetTribe.id && r.status === 'PENDING'
      );
      if (existingPending) {
        if (onCancelTribeJoin) {
          await onCancelTribeJoin(existingPending);
        }
        return;
      }

      if (hasJoinedTribe && tribeId !== targetTribe.id) {
        if (showToast) {
          showToast('⚠️ يجب مغادرة قبيلتك الحالية أولاً قبل طلب الانضمام إلى قبيلة أخرى!', 'error');
        }
        return;
      }

      const targetLevel = getTribeLevelFromPower(targetTribe.power || 0);
      const targetMaxMembers = getTribeMaxMembers(targetLevel);
      const targetMembersCount =
        Number(targetTribe.membersCount ?? (Array.isArray(targetTribe.members) ? targetTribe.members.length : 0)) || 0;
      if (targetMembersCount >= targetMaxMembers) {
        if (showToast) {
          showToast(`⚠️ عذراً، قبيلة [${targetTribe.name}] مكتملة العدد (${targetMembersCount}/${targetMaxMembers})!`, 'error');
        }
        return;
      }
    }

    if (joinTribe) {
      setIsTribeActionPending(true);
      try {
        const changed = await joinTribe(targetTribe);
        if (changed !== false) {
          if (isMember) {
            setScreenMode('menu');
          } else {
            setManageTab('info');
            setScreenMode('manage');
          }
        }
      } catch (err) {
        console.error('[Supabase TribeView Join/Leave Error]:', err);
        if (showToast) {
          showToast(`❌ تعذر تنفيذ العملية: ${formatSupabaseError(err)}`, 'error');
        }
      } finally {
        setIsTribeActionPending(false);
      }
      return;
    }

    setIsTribeActionPending(true);
    try {
      if (isMember) {
        if (String(targetTribe.leaderId || '').trim() === realUserId) {
          if (showToast) showToast('⚠️ أنت شيخ القبيلة! لحذف القبيلة استخدم زر (حذف القبيلة).', 'info');
          return;
        }
        await removeTribeMemberInDb(targetTribe.id, realUserId);
        if (setTribes) {
          setTribes((prev) =>
            prev.map((t) =>
              String(t.id) === String(targetTribe.id)
                ? {
                    ...t,
                    members: (t.members || []).filter((m: string) => m !== realUserId),
                    membersCount: Math.max(0, (t.membersCount || 1) - 1),
                  }
                : t
            )
          );
        }
        setTribeId('');
        setTribeName('');
        setMyTribeDonations(0);
        if (setRealPlayers) {
          setRealPlayers((prev) =>
            prev.map((p) =>
              (p.userId || p.id) === realUserId
                ? { ...p, tribeId: '', tribeName: '', tribeDonations: 0, donations: 0 }
                : p
            )
          );
        }
        setScreenMode('menu');
        if (showToast) showToast(`تمت مغادرة قبيلة [${targetTribe.name}].`, 'info');
        await Promise.all([
          runSerializedUserDocOp(realUserId, () =>
            upsertUserDoc(realUserId, { tribeId: '', tribeName: '', tribeDonations: 0, donations: 0 })
          ).catch(() => {}),
          listTribes().then((fresh) => setTribes?.(fresh)).catch(() => {}),
        ]);
      } else {
        await addTribeMemberInDb(targetTribe.id, realUserId, targetTribe.leaderId === realUserId ? 'leader' : 'member');
        if (setTribes) {
          setTribes((prev) =>
            prev.map((t) =>
              String(t.id) === String(targetTribe.id)
                ? {
                    ...t,
                    members: Array.from(new Set([...(t.members || []), realUserId])),
                    membersCount: (Array.isArray(t.members) ? t.members.length : (t.membersCount || 0)) + (t.members?.includes(realUserId) ? 0 : 1),
                  }
                : t
            )
          );
        }
        setTribeId(targetTribe.id);
        setTribeName(targetTribe.name);
        setMyTribeDonations(0);
        if (setRealPlayers) {
          setRealPlayers((prev) =>
            prev.map((p) =>
              (p.userId || p.id) === realUserId
                ? { ...p, tribeId: targetTribe.id, tribeName: targetTribe.name, tribeDonations: 0, donations: 0 }
                : p
            )
          );
        }
        setManageTab('info');
        setScreenMode('manage');
        if (showToast) showToast(`🎉 تهانينا! انضممت بنجاح إلى قبيلة [${targetTribe.name}].`, 'success');
        await Promise.all([
          runSerializedUserDocOp(realUserId, () =>
            upsertUserDoc(realUserId, { tribeId: targetTribe.id, tribeName: targetTribe.name, tribeDonations: 0, donations: 0 })
          ).catch(() => {}),
          listTribes().then((fresh) => setTribes?.(fresh)).catch(() => {}),
        ]);
      }
    } catch (err) {
      console.error('[Supabase TribeView Direct Join/Leave Error]:', err);
      if (showToast) showToast(`❌ فشلت العملية: ${formatSupabaseError(err)}`, 'error');
    } finally {
      setIsTribeActionPending(false);
    }
  };

  const handleVisitSelectedMember = () => {
    if (!selectedMemberActionTarget) return;
    const targetId = String(selectedMemberActionTarget.id || '').trim();
    const matchedPlayer = realPlayers.find(
      (p) => String(p.userId || p.id || '').trim() === targetId
    );
    const resolvedPlayer = matchedPlayer || {
      id: targetId,
      userId: targetId,
      username: selectedMemberActionTarget.name,
      displayName: selectedMemberActionTarget.name,
      avatar: selectedMemberActionTarget.avatar || '⚓',
      photoURL: selectedMemberActionTarget.photoURL || '',
      tribeId: currentTribe?.id || tribeId || '',
      tribeName: currentTribe?.name || tribeName || '',
    };
    setSelectedMemberActionTarget(null);
    setPendingMemberConfirm(null);
    if (onVisitMember) {
      onVisitMember(resolvedPlayer);
    } else if (showToast) {
      showToast('⚠️ تعذر فتح زيارة الميناء حالياً.', 'info');
    }
  };

  const handlePromoteMemberToLeader = async () => {
    if (!currentTribe?.id || !selectedMemberActionTarget || isMemberActionSubmitting) return;
    const currentUid = String(currentUser?.uid || currentUser?.id || '').trim();
    const targetId = String(selectedMemberActionTarget.id || '').trim();
    const targetName = selectedMemberActionTarget.name || 'العضو';
    const cleanTribeId = String(currentTribe.id).trim();
    const myDisplayName = resolveRealUsername(
      username,
      currentUser?.displayName,
      extractEmailUsername(currentUser?.email)
    );

    if (!currentUid) {
      showToast?.('⚠️ يجب تسجيل الدخول أولاً!', 'error');
      return;
    }
    if (!isCurrentLeader) {
      showToast?.('⛔ غير مصرح: قائد القبيلة فقط يمكنه ترقية عضو إلى قائد!', 'error');
      return;
    }
    if (!targetId || targetId === currentUid) {
      showToast?.('⚠️ أنت قائد القبيلة بالفعل!', 'info');
      return;
    }
    if (selectedMemberActionTarget.isLeader) {
      showToast?.('ℹ️ هذا العضو هو قائد القبيلة بالفعل.', 'info');
      return;
    }

    setIsMemberActionSubmitting(true);
    try {
      await transferTribeLeadershipInDb(cleanTribeId, targetId, targetName, currentUid);

      if (setTribes) {
        setTribes((prev) =>
          prev.map((t) =>
            String(t.id) === cleanTribeId
              ? {
                  ...t,
                  leaderId: targetId,
                  leaderName: targetName,
                }
              : t
          )
        );
      }

      const announceText = `👑 تم ترقية العضو [${targetName}] ليصبح قائد قبيلة [${currentTribe.name}] الجديد بواسطة [${myDisplayName}].`;
      await Promise.all([
        insertHarborEvent({
          type: 'TRIBE_LEADER_PROMOTED',
          attackerId: currentUid,
          attackerName: myDisplayName,
          attackerAvatar: currentUser?.photoURL || '👑',
          defenderId: targetId,
          payload: {
            tribeId: cleanTribeId,
            tribeName: currentTribe.name,
            newLeaderName: targetName,
            oldLeaderName: myDisplayName,
          },
          status: 'PENDING',
        }).catch(() => {}),
        insertChatMessage({
          channel: `tribe_${cleanTribeId}`,
          userId: currentUid,
          userName: 'إدارة القبيلة',
          userAvatar: currentTribe.emblem || '👑',
          message: announceText,
        }).catch(() => {}),
        listTribes().then((fresh) => setTribes?.(fresh)).catch(() => {}),
      ]);

      showToast?.(`👑 تم ترقية [${targetName}] إلى قائد القبيلة بنجاح!`, 'success');
      setSelectedMemberActionTarget(null);
      setPendingMemberConfirm(null);
    } catch (err) {
      console.error('[Supabase TribeView Promote Member Error]:', err);
      showToast?.(`❌ تعذر ترقية العضو: ${formatSupabaseError(err)}`, 'error');
    } finally {
      setIsMemberActionSubmitting(false);
    }
  };

  const handleKickTribeMember = async () => {
    if (!currentTribe?.id || !selectedMemberActionTarget || isMemberActionSubmitting) return;
    const currentUid = String(currentUser?.uid || currentUser?.id || '').trim();
    const targetId = String(selectedMemberActionTarget.id || '').trim();
    const targetName = selectedMemberActionTarget.name || 'العضو';
    const cleanTribeId = String(currentTribe.id).trim();
    const myDisplayName = resolveRealUsername(
      username,
      currentUser?.displayName,
      extractEmailUsername(currentUser?.email)
    );

    if (!currentUid) {
      showToast?.('⚠️ يجب تسجيل الدخول أولاً!', 'error');
      return;
    }
    if (!isCurrentLeader) {
      showToast?.('⛔ غير مصرح: قائد القبيلة فقط يمكنه طرد الأعضاء!', 'error');
      return;
    }
    if (!targetId || targetId === currentUid || selectedMemberActionTarget.isLeader) {
      showToast?.('⚠️ لا يمكن طرد قائد القبيلة!', 'info');
      return;
    }

    setIsMemberActionSubmitting(true);
    try {
      await removeTribeMemberInDb(cleanTribeId, targetId);

      const nowIso = new Date().toISOString();
      if (setTribes) {
        setTribes((prev) =>
          prev.map((t) =>
            String(t.id) === cleanTribeId
              ? {
                  ...t,
                  members: (t.members || []).filter((m: string) => String(m) !== targetId),
                  membersCount: Math.max(0, (Number(t.membersCount) || (t.members?.length || 1)) - 1),
                }
              : t
          )
        );
      }
      if (setRealPlayers) {
        setRealPlayers((prev) =>
          prev.map((p) =>
            String(p.userId || p.id || '').trim() === targetId
              ? { ...p, tribeId: '', tribeName: '', tribeDonations: 0, donations: 0 }
              : p
          )
        );
      }

      const announceText = `🚫 تم طرد [${targetName}] من قبيلة [${currentTribe.name}] بواسطة القائد [${myDisplayName}].`;
      await Promise.all([
        runSerializedUserDocOp(targetId, () =>
          upsertUserDoc(targetId, {
            tribeId: '',
            tribeName: '',
            tribeDonations: 0,
            donations: 0,
            updatedAt: nowIso,
          })
        ).catch(() => {}),
        insertHarborEvent({
          type: 'TRIBE_KICKED',
          attackerId: currentUid,
          attackerName: myDisplayName,
          attackerAvatar: currentUser?.photoURL || '🚫',
          defenderId: targetId,
          payload: {
            tribeId: cleanTribeId,
            tribeName: currentTribe.name,
            leaderName: myDisplayName,
          },
          status: 'PENDING',
        }).catch(() => {}),
        insertChatMessage({
          channel: `tribe_${cleanTribeId}`,
          userId: currentUid,
          userName: 'إدارة القبيلة',
          userAvatar: currentTribe.emblem || '⚔️',
          message: announceText,
        }).catch(() => {}),
        listTribes().then((fresh) => setTribes?.(fresh)).catch(() => {}),
      ]);

      showToast?.(`🚫 تم طرد [${targetName}] من القبيلة بنجاح.`, 'info');
      setSelectedMemberActionTarget(null);
      setPendingMemberConfirm(null);
    } catch (err) {
      console.error('[Supabase TribeView Kick Member Error]:', err);
      showToast?.(`❌ تعذر طرد العضو: ${formatSupabaseError(err)}`, 'error');
    } finally {
      setIsMemberActionSubmitting(false);
    }
  };

  // Back button handler depending on current sub-screen
  const handleBackAction = () => {
    if (screenMode === 'manage' && manageTab !== 'info') {
      setManageTab('info');
      return;
    }
    if (screenMode === 'menu' || (screenMode === 'manage' && hasJoinedTribe)) {
      onClose();
      return;
    }
    if (hasJoinedTribe) {
      setScreenMode('manage');
    } else {
      setScreenMode('menu');
    }
  };

  const activeTribeBg =
    (screenMode === 'manage' && manageTab === 'message') ||
    screenMode === 'create' ||
    screenMode === 'invitations'
      ? CLIENT_BG_CHAT_TAVERN
      : CLIENT_BG_LEADERBOARD_HALL;

  return (
    <div
      ref={tribeRootRef}
      dir="rtl"
      className={`fixed inset-0 z-[9999] flex flex-col items-center bg-[#070c1a] text-[#f4f7fc] antialiased box-border overscroll-none overflow-x-hidden ${
        isLockedTribeChat && !isChatInputFocused ? 'h-[100dvh] max-h-[100dvh] overflow-y-hidden touch-none' : 'overflow-y-auto touch-pan-y'
      }`}
      style={{
        fontFamily: "'Cairo', 'Tajawal', system-ui, -apple-system, sans-serif",
        backgroundImage: `linear-gradient(180deg, rgba(10, 16, 34, 0.42) 0%, rgba(10, 15, 30, 0.54) 55%, rgba(8, 12, 24, 0.68) 100%), url("${activeTribeBg}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
      }}
    >
      {/* Top Accent Hairline */}
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#f5c451]/90 to-transparent shrink-0" />

      {/* Architectural Command Header */}
      <header className="relative z-10 w-full max-w-[1040px] px-4 sm:px-6 pt-4 pb-3 shrink-0">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#e0ae4d]/40 bg-[#0b1326]/84 backdrop-blur-md px-4 sm:px-5 py-3 shadow-[0_14px_34px_rgba(0,0,0,0.55)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-14 h-14 rounded-2xl border-2 border-[#f5c451]/65 bg-[#152340] flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(245,196,81,0.2)]">
              {screenMode === 'manage' && currentTribe ? (
                <TribeEmblemCrest emblem={currentTribe.emblem || '⚓'} size={46} oceanGold />
              ) : (
                <span className="text-3xl leading-none" aria-hidden="true">⚔️</span>
              )}
            </div>
            <div className="min-w-0">
              <h1 className="m-0 text-2xl sm:text-3xl font-black text-[#fff9eb] truncate leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                {screenMode === 'create'
                  ? 'إنشاء قبيلة'
                  : screenMode === 'invitations'
                  ? 'رسائل الدعوة'
                  : screenMode === 'donations'
                  ? 'تبرعات القبيلة'
                  : screenMode === 'levels'
                  ? 'مستويات القبيلة'
                  : screenMode === 'manage' && currentTribe
                  ? manageTab === 'members'
                    ? 'أعضاء التحالف'
                    : manageTab === 'monster'
                    ? 'وحش القبيلة'
                    : manageTab === 'requests'
                    ? 'قبول الأعضاء'
                    : manageTab === 'message'
                    ? 'شات القبيلة'
                    : 'بيانات القبيلة'
                  : 'القبيلة والتحالف'}
              </h1>
              <div className="flex items-center gap-2 text-base sm:text-lg text-[#dbe6f5] mt-0.5 tabular-nums whitespace-nowrap">
                {screenMode === 'manage' && currentTribe ? (
                  <>
                    <span className="truncate max-w-[160px] text-[#ffe599] font-bold">{currentTribe.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>المستوى {currentTribeLevel}/{MAX_TRIBE_LEVEL}</span>
                  </>
                ) : (
                  <span>قيادة أسطول الظلام</span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleBackAction}
            className="h-10 px-4 rounded-xl border border-[#e0ae4d]/45 bg-[#14203b]/90 hover:bg-[#1f345d] hover:border-[#e0ae4d]/50 text-[#eef3fb] font-bold text-base transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {screenMode === 'menu' || (screenMode === 'manage' && manageTab === 'info') ? 'خروج' : 'عودة ←'}
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <div
        className={`relative z-10 w-full max-w-[1040px] px-4 sm:px-6 pb-8 box-border flex flex-col items-center flex-1 ${
          isLockedTribeChat && !isChatInputFocused ? 'min-h-0 overflow-hidden gap-3 pb-4' : 'gap-4'
        }`}
      >
        {/* ===================== VIEW 1: MAIN NO-TRIBE SCREEN ===================== */}
        {screenMode === 'menu' && (
          <div className="w-full max-w-[680px] flex flex-col gap-4 mt-2">
            <div className="w-full rounded-2xl border border-[#e0ae4d]/40 bg-[#0d152b]/84 backdrop-blur-md p-6 sm:p-8 text-center space-y-2.5 shadow-[0_18px_42px_rgba(0,0,0,0.45)]">
              <div className="mx-auto w-14 h-14 rounded-2xl border border-[#f5c451]/40 bg-[#162442] flex items-center justify-center text-3xl mb-3">
                ⚓
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-[#fff9eb]">
                لم تنضم إلى أي قبيلة بعد
              </h2>
              <p className="text-base sm:text-lg font-medium text-[#d4e1f4] max-w-md mx-auto leading-relaxed">
                كن قائداً، اجمع أصدقاءك في تحالف واحد لتغزو البحار وتواجه وحش القبيلة معاً.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setScreenMode('create')}
              className="w-full h-16 px-6 rounded-2xl bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] hover:to-[#10b981] text-white shadow-[0_8px_22px_rgba(5,150,105,0.35)] font-black text-lg sm:text-xl flex items-center justify-between transition-colors cursor-pointer shadow-[0_12px_28px_rgba(13,148,136,0.28)]"
            >
              <span className="flex items-center gap-3 whitespace-nowrap">
                <span aria-hidden="true">⚔️</span>
                <span>إنشاء قبيلة جديدة</span>
              </span>
              <span className="text-base sm:text-lg font-extrabold opacity-85 tabular-nums whitespace-nowrap">
                {CREATE_TRIBE_COST.toLocaleString('en-US')} ذهب
              </span>
            </button>

            <button
              type="button"
              onClick={() => setScreenMode('invitations')}
              className="w-full h-14 px-5 rounded-2xl border border-[#e0ae4d]/45 bg-[#0e1730]/84 backdrop-blur-md hover:bg-[#1f325c] text-[#eef3fb] font-bold text-base flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <EnvelopeInviteIcon />
                <span>رسائل الدعوة الواردة</span>
              </span>
              <span className={`text-base font-black tabular-nums ${invitationsCount > 0 ? 'text-[#ffe599]' : 'text-[#dbe6f5]'}`}>
                {invitationsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={handleBackAction}
              className="w-full h-12 rounded-xl border border-[#e0ae4d]/40 bg-[#0b1326]/80 backdrop-blur-md hover:bg-[#172645]/75 text-[#d4e1f4] hover:text-white font-bold text-base transition-colors cursor-pointer"
            >
              عودة ←
            </button>
          </div>
        )}

        {/* ===================== VIEW 2: ACTIVE TRIBE DASHBOARD ===================== */}
        {screenMode === 'manage' && currentTribe && (
          <div
            className={`relative w-full rounded-2xl border border-[#e0ae4d]/40 bg-[#0b1326]/74 backdrop-blur-md shadow-[0_22px_54px_rgba(0,0,0,0.65)] flex flex-col box-border overflow-x-clip ${
              isLockedTribeChat && !isChatInputFocused ? 'flex-1 min-h-0 overflow-y-hidden' : 'overflow-y-visible'
            }`}
          >
            {/* Segmented 5-Tab Bar */}
            <div className="p-2.5 sm:p-3 border-b border-[#e0ae4d]/32 bg-[#091022]/84 backdrop-blur-sm shrink-0 rounded-t-2xl">
              <div className="grid grid-cols-5 gap-1.5">
                {(
                  [
                    { id: 'info', label: 'البيانات' },
                    { id: 'monster', label: 'الوحش' },
                    { id: 'members', label: 'الأعضاء' },
                    { id: 'requests', label: 'الطلبات', count: currentTribeJoinRequests.length },
                    { id: 'message', label: 'الشات' },
                  ] as Array<{ id: TribeManageTab; label: string; count?: number }>
                ).map((tab) => {
                  const isActive = manageTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setManageTab(tab.id)}
                      className={`relative h-12 sm:h-13 px-1.5 rounded-xl text-base sm:text-lg font-extrabold transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                        isActive
                          ? tab.id === 'monster'
                            ? 'bg-gradient-to-l from-[#ea580c] to-[#b91c1c] text-white border border-[#ffb494]/85 shadow-[0_8px_20px_rgba(185,28,28,0.45)]'
                            : 'bg-gradient-to-l from-[#f5c451] to-[#d99026] text-[#1c1002] border border-[#ffe599]/90 shadow-[0_8px_20px_rgba(217,144,38,0.38)]'
                          : 'bg-[#0d152b]/82 backdrop-blur-sm text-[#dbe6f5] hover:text-[#f4f7fc] border border-transparent hover:border-[#e0ae4d]/40'
                      }`}
                    >
                      {tab.id === 'monster' && (
                        <img
                          src={tribeMonsterIconImg}
                          alt="وحش القبيلة"
                          width={22}
                          height={22}
                          loading="eager"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 sm:w-8 sm:h-8 rounded-full border-2 border-[#ffb494]/85 object-cover shrink-0 hidden sm:block"
                        />
                      )}
                      <span className="truncate">{tab.label}</span>
                      {tab.count !== undefined && tab.count > 0 && (
                        <span className="absolute -top-1.5 -left-1.5 min-w-[24px] h-[24px] px-1.5 rounded-full bg-gradient-to-l from-[#e11d48] to-[#b91c1c] text-white border border-white/50 shadow-md text-xs font-black flex items-center justify-center tabular-nums">
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Inner Content Wrapper */}
            <div
              className={`relative z-10 w-full flex flex-col box-border ${
                isLockedTribeChat && !isChatInputFocused
                  ? 'p-3 sm:p-4 gap-3 flex-1 min-h-0'
                  : 'p-4 sm:p-5 gap-4'
              }`}
            >
              {manageTab === 'info' && (
                <div className="relative w-full flex flex-col gap-4">
                  {/* Identity & Quick Command Panel */}
                  <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 p-4 sm:p-5 rounded-2xl border border-[#e0ae4d]/40 bg-[#0e1730]/84 backdrop-blur-md">
                    {/* Right Column: Name, Emblem & Monster Portal */}
                    <div className="flex flex-col gap-4 min-w-0">
                      {/* Tribe Name / Inline Edit */}
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        {isEditingTribeName ? (
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <input
                              type="text"
                              maxLength={50}
                              value={editTribeNameInput}
                              onChange={(e) => setEditTribeNameInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveTribeName();
                              }}
                              className="flex-1 min-w-0 h-11 px-3.5 rounded-xl border border-[#e0ae4d]/55 bg-[#070c1a]/88 text-white text-base font-bold outline-none focus:border-[#f5c451]"
                            />
                            <button
                              type="button"
                              onClick={handleSaveTribeName}
                              className="h-12 px-5 rounded-xl bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] hover:to-[#10b981] text-white shadow-[0_8px_22px_rgba(5,150,105,0.35)] font-black text-base cursor-pointer whitespace-nowrap"
                            >
                              حفظ
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditTribeNameInput(currentTribe.name || '');
                                setIsEditingTribeName(false);
                              }}
                              className="h-12 px-5 rounded-xl border border-[#e0ae4d]/45 bg-[#14203b]/90 text-[#e2eaf7] font-bold text-base cursor-pointer whitespace-nowrap"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2.5 min-w-0">
                            <h2 className="m-0 text-2xl sm:text-3xl font-black text-[#fff9eb] truncate">
                              {currentTribe.name}
                            </h2>
                            <button
                              type="button"
                              aria-label="تعديل اسم القبيلة"
                              title="تعديل اسم القبيلة"
                              onClick={() => {
                                setEditTribeNameInput(currentTribe.name || '');
                                setIsEditingTribeName(true);
                              }}
                              className="w-11 h-11 rounded-xl border-2 border-[#e0ae4d]/55 bg-[#14203b]/92 hover:border-[#f5c451] hover:bg-[#1f345d] text-[#ffe599] text-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                            >
                              ✎
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Emblem + Monster Portal */}
                      <div className="flex items-center gap-4 sm:gap-6 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setShowManageEmblemPicker((prev) => !prev)}
                          title="تغيير شعار القبيلة"
                          aria-label="تغيير شعار القبيلة"
                          className="group flex flex-col items-center gap-1.5 bg-transparent border-0 p-0 cursor-pointer"
                        >
                          <div className="w-28 h-28 rounded-2xl border-2 border-[#f5c451]/75 bg-[#091022]/88 backdrop-blur-sm group-hover:border-[#ffe599] transition-colors flex items-center justify-center p-2 shadow-[0_12px_28px_rgba(0,0,0,0.65)]">
                            <TribeEmblemCrest emblem={currentTribe.emblem || '⚓'} size={90} oceanGold />
                          </div>
                          <span className="text-sm sm:text-base font-bold text-[#dbe6f5] group-hover:text-[#ffe599]">تغيير الشعار</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setManageTab('monster')}
                          title="وحش القبيلة"
                          aria-label="وحش القبيلة"
                          className="group flex flex-col items-center gap-1.5 bg-transparent border-0 p-0 cursor-pointer"
                        >
                          <div className="w-28 h-28 rounded-full border-2 border-[#ff8a5b]/90 bg-[#091022]/88 backdrop-blur-sm overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.65)] group-hover:scale-105 transition-transform">
                            <img
                              src={tribeMonsterIconImg}
                              alt="وحش القبيلة"
                              width={112}
                              height={112}
                              loading="eager"
                              decoding="async"
                              draggable={false}
                              className="w-full h-full object-cover block pointer-events-none"
                            />
                          </div>
                          <span className="text-sm sm:text-base font-bold text-[#ffc4ab]">ساحة الوحش</span>
                        </button>

                        <div className="flex flex-col gap-1 min-w-0 text-base">
                          <span className="text-sm sm:text-base font-semibold text-[#dbe6f5]">شيخ القبيلة</span>
                          <div className="flex items-center gap-2 font-black text-[#ffe599] text-lg sm:text-xl">
                            <GoldLeaderCrownBadge />
                            <span className="truncate">{currentTribe.leaderName || username}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Left Column: Action Stack */}
                    <div className="w-full md:w-[270px] flex flex-col gap-2.5 justify-center shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowMonsterGiftsModal(true)}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-right flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                          monsterGiftState.status === 'ready'
                            ? 'border-[#f5c451] bg-[#2b200a]/88 backdrop-blur-sm hover:bg-[#3b2c0f]'
                            : 'border-[#e0ae4d]/45 bg-[#0b1326]/82 backdrop-blur-sm hover:bg-[#1c3056]/65'
                        }`}
                      >
                        <div className="min-w-0 flex flex-col gap-0.5">
                          <span className="text-base font-black text-[#ffe599] truncate">هدايا وحش القبيلة</span>
                          <span
                            className={`text-sm sm:text-base font-bold truncate ${
                              monsterGiftState.status === 'ready'
                                ? 'text-[#7dd3fc]'
                                : monsterGiftState.status === 'pending_defeat'
                                ? 'text-[#ffe599]'
                                : monsterGiftState.status === 'claimed'
                                ? 'text-[#d4e1f4]'
                                : 'text-[#dbe6f5]'
                            }`}
                          >
                            {monsterGiftState.status === 'ready'
                              ? 'متاحة للاستلام الآن'
                              : monsterGiftState.status === 'pending_defeat'
                              ? 'هاجمت · تكتمل بالقضاء عليه'
                              : monsterGiftState.status === 'claimed'
                              ? 'تم استلام الهدايا'
                              : 'متاحة بعد الهجوم'}
                          </span>
                        </div>
                        <MonsterGiftChestIcon size={46} unlocked={monsterGiftState.status === 'ready'} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setManageTab('requests')}
                        className="relative w-full h-11 px-4 rounded-xl bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] hover:to-[#10b981] text-white shadow-[0_8px_22px_rgba(5,150,105,0.35)] font-black text-base flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <span>قبول الأعضاء</span>
                        {currentTribeJoinRequests.length > 0 && (
                          <span className="min-w-[26px] h-6 px-2 rounded-full bg-[#0b1326] text-[#ffe599] border border-[#f5c451]/75 text-xs font-black flex items-center justify-center tabular-nums">
                            {currentTribeJoinRequests.length}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setScreenMode('levels')}
                        className="w-full h-12 px-5 rounded-xl border-2 border-[#f5c451]/60 bg-[#251c0a]/88 backdrop-blur-sm hover:bg-[#38290f] text-[#ffe599] font-black text-base cursor-pointer transition-colors whitespace-nowrap"
                      >
                        مستويات القبيلة
                      </button>
                    </div>
                  </div>

                  {/* Inline Emblem Picker */}
                  {showManageEmblemPicker && (
                    <div className="w-full p-3.5 rounded-2xl border border-[#f5c451]/45 bg-[#0d152b]/84 backdrop-blur-md grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {TRIBE_EMBLEM_OPTIONS.map((opt) => {
                        const isSelected = (currentTribe.emblem || '⚓') === opt.id;
                        return (
                          <button
                            type="button"
                            key={opt.id}
                            onClick={() => handleChangeManageEmblem(opt.id)}
                            className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                              isSelected
                                ? 'border-[#f5c451] bg-[#2a210d] text-[#ffe599]'
                                : 'border-[#e0ae4d]/40 bg-[#091022]/84 backdrop-blur-sm hover:border-[#e0ae4d]/50 text-[#eef3fb]'
                            }`}
                          >
                            <TribeEmblemCrest emblem={opt.id} size={56} oceanGold />
                            <span className="text-base sm:text-lg font-bold whitespace-nowrap">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Inline Recruitment Drawer */}
                  {showJoinInvitesPanel && (
                    <div className="w-full p-4 rounded-2xl border border-[#e0ae4d]/45 bg-[#0d152b]/84 backdrop-blur-md flex flex-col gap-3">
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-base font-black text-[#ffe599] tabular-nums">
                          قبول ودعوة الأعضاء ({currentTribeMembersCount}/{currentTribeMaxMembers})
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowJoinInvitesPanel(false)}
                          className="h-8 px-3 rounded-lg border border-[#e0ae4d]/45 bg-[#14203b]/90 text-[#eef3fb] text-base sm:text-lg font-bold cursor-pointer"
                        >
                          إغلاق
                        </button>
                      </div>
                      {realPlayers.filter((p) => (p.userId || p.id) !== currentUser?.uid && p.tribeId !== currentTribe.id).length === 0 ? (
                        <div className="text-base text-[#dbe6f5] font-medium py-3 text-center">
                          لا يوجد قباطنة متاحون للدعوة حالياً.
                        </div>
                      ) : (
                        <div className="flex flex-col divide-y divide-[#e0ae4d]/16 max-h-60 overflow-y-auto overflow-x-hidden">
                          {realPlayers
                            .filter((p) => {
                              const pId = p.userId || p.id;
                              const pDisplay = resolveRealUsername(p.username, p.displayName, extractEmailUsername(p.email));
                              return pId !== currentUser?.uid && p.tribeId !== currentTribe.id && Boolean(pDisplay);
                            })
                            .slice(0, 12)
                            .map((p) => {
                              const pId = p.userId || p.id;
                              const pDisplay = resolveRealUsername(p.username, p.displayName, extractEmailUsername(p.email));
                              const isInvited = invitedPlayerIds.includes(pId);
                              return (
                                <div key={pId} className="flex items-center justify-between py-2.5 gap-3">
                                  <span className="text-base font-bold text-[#f4f7fc] inline-flex items-center gap-2 min-w-0 truncate">
                                    {p.avatar && (p.avatar.startsWith('data:image') || p.avatar.startsWith('/') || p.avatar.startsWith('http')) ? (
                                      <img src={p.avatar} alt={pDisplay} referrerPolicy="no-referrer" className="w-10 h-10 rounded-full object-cover shrink-0 border border-[#f5c451]/55" />
                                    ) : (
                                      <span className="text-lg leading-none shrink-0">{p.avatar || '⚓'}</span>
                                    )}
                                    <span className="truncate">@{pDisplay}</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleInvitePlayer(p)}
                                    className={`h-8 px-3.5 rounded-lg text-base sm:text-lg font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                                      isInvited
                                        ? 'border border-[#e0ae4d]/45 bg-[#14203b]/90 text-[#dbe6f5]'
                                        : 'bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] hover:to-[#10b981] text-white shadow-[0_8px_22px_rgba(5,150,105,0.35)]'
                                    }`}
                                  >
                                    {isInvited ? 'تمت الدعوة' : 'إرسال دعوة'}
                                  </button>
                                </div>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3-Column Ledger Strip: Level / Rank / Members */}
                  <div className="grid grid-cols-3 rounded-xl border border-[#e0ae4d]/34 bg-[#0d152b]/84 backdrop-blur-md divide-x divide-x-reverse divide-[#e0ae4d]/28 overflow-hidden">
                    <div className="p-3.5 flex flex-col gap-0.5 text-center">
                      <span className="text-sm sm:text-base font-bold text-[#dbe6f5]">المستوى</span>
                      <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">
                        {currentTribeLevel}<span className="text-base sm:text-lg text-[#b8c7de] font-bold">/{MAX_TRIBE_LEVEL}</span>
                      </span>
                    </div>
                    <div className="p-3.5 flex flex-col gap-0.5 text-center">
                      <span className="text-sm sm:text-base font-bold text-[#dbe6f5]">الترتيب</span>
                      <span className="text-2xl sm:text-3xl font-black text-[#ffe599] tabular-nums">#{currentTribeRank}</span>
                    </div>
                    <div className="p-3.5 flex flex-col gap-0.5 text-center">
                      <span className="text-sm sm:text-base font-bold text-[#dbe6f5]">الأعضاء</span>
                      <span className="text-2xl sm:text-3xl font-black text-[#7dd3fc] tabular-nums">
                        {currentTribeMembersCount}<span className="text-base sm:text-lg text-[#b8c7de] font-bold">/{currentTribeMaxMembers}</span>
                      </span>
                    </div>
                  </div>

                  {/* Power & Donations Panel */}
                  <div className="p-4 sm:p-5 rounded-2xl border border-[#e0ae4d]/40 bg-[#0e1730]/84 backdrop-blur-md flex flex-col gap-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="text-base sm:text-lg font-semibold text-[#dbe6f5]">قوة القبيلة وتقدم المستوى</div>
                        <div className="text-xl sm:text-2xl font-black text-[#ffe599] tabular-nums">
                          {currentTribePower.toLocaleString('en-US')}
                          <span className="text-base font-semibold text-[#dbe6f5]"> / {currentTribeTarget.toLocaleString('en-US')}</span>
                        </div>
                        <div className="flex items-center gap-2 text-base sm:text-lg text-[#d4e1f4] flex-wrap tabular-nums">
                          <span>تبرعات القبيلة: <strong className="text-[#7dd3fc]">{currentTribeDonations.toLocaleString('en-US')}</strong> نقطة</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {currentTribeLevel < MAX_TRIBE_LEVEL
                              ? `المستوى ${currentTribeLevel + 1} يتيح ${getTribeMaxMembers(currentTribeLevel + 1)} أعضاء`
                              : 'وصلت القبيلة للحد الأقصى'}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setScreenMode('donations')}
                        className="h-12 px-6 rounded-xl bg-gradient-to-l from-[#f5c451] to-[#d99026] hover:from-[#ffd770] hover:to-[#e6a133] text-[#1c1002] shadow-[0_8px_22px_rgba(217,144,38,0.36)] font-black text-base flex items-center justify-center gap-2 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                      >
                        <span aria-hidden="true">🪙</span>
                        <span>تبرع للقبيلة</span>
                      </button>
                    </div>

                    <div className="w-full h-2.5 rounded-full bg-[#070c1a]/88 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.max(2, (currentTribePower / Math.max(1, currentTribeTarget)) * 100))}%`,
                          background: 'linear-gradient(90deg, #f5c451 0%, #fbbf24 55%, #10b981 100%)',
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap text-sm sm:text-base text-[#dbe6f5] border-t border-[#e0ae4d]/28 pt-3">
                      <span className="text-[#ffe599] font-bold">احتساب النقاط:</span>
                      <span>تبرع الذهب ← تبرعات القبيلة فقط</span>
                      <span aria-hidden="true" className="hidden sm:inline">·</span>
                      <span>هجوم الوحش والأسلحة ← قوة القبيلة فقط</span>
                    </div>
                  </div>

                  {/* Tribe Statement Editor */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <label htmlFor="tribe-statement-textarea" className="text-base font-black text-[#f4f7fc]">
                        تصريح وإنجاز القبيلة
                      </label>
                      {statementDraft.trim() !== (currentTribe.statement || '').trim() && (
                        <button
                          type="button"
                          onClick={handleSaveStatement}
                          className="h-12 px-6 rounded-xl bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] hover:to-[#10b981] text-white shadow-[0_8px_22px_rgba(5,150,105,0.35)] font-black text-base sm:text-lg cursor-pointer whitespace-nowrap"
                        >
                          حفظ التصريح
                        </button>
                      )}
                    </div>
                    <div className="rounded-xl border border-[#e0ae4d]/40 bg-[#091022]/84 backdrop-blur-sm p-3.5 focus-within:border-[#e0ae4d]/60 transition-colors">
                      <textarea
                        id="tribe-statement-textarea"
                        rows={3}
                        maxLength={500}
                        placeholder="اكتب تصريح القبيلة أو رسالتها للأعضاء..."
                        value={statementDraft}
                        onChange={(e) => setStatementDraft(e.target.value)}
                        onBlur={() => {
                          if (statementDraft.trim() !== (currentTribe.statement || '').trim()) {
                            handleSaveStatement();
                          }
                        }}
                        className="w-full min-h-[84px] border-0 bg-transparent text-[#f4f7fc] placeholder:text-[#a8b8d0] text-base sm:text-lg font-medium leading-relaxed resize-none outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            {/* Sub-Tab: وحش القبيلة */}
            {manageTab === 'monster' && (
              <div className="w-full flex flex-col gap-4">
                {/* Boss Arena Panel */}
                <div className="w-full p-4 sm:p-5 rounded-2xl border border-[#ff8a5b]/45 bg-[#0e1730]/84 backdrop-blur-md flex flex-col gap-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (activeTribeMonsterLock) {
                            const reasonNotice =
                              activeTribeMonsterLock.leaderName
                                ? ` (آخر مواجهة: @${activeTribeMonsterLock.leaderName})`
                                : '';
                            showToast?.(
                              `🔒 وحش القبيلة مقفل حالياً على قبيلتك [${activeTribeMonsterLock.tribeName}]${reasonNotice}! المتبقي: ${activeTribeMonsterLock.hours} ساعة و ${activeTribeMonsterLock.mins} دقيقة`,
                              'info'
                            );
                            return;
                          }
                          if (lockedRoundShipId) {
                            setSelectedSoloMonsterShipId(lockedRoundShipId);
                          } else {
                            const living = (ships || []).filter((s) => {
                              if (!s || s.exists === false) return false;
                              const norm = normalizeShipEnergyToCargo(s, false);
                              const maxH = getShipMaxHeart(norm);
                              const curH = typeof norm.heart === 'number' ? Math.min(norm.heart, maxH) : maxH;
                              return curH > 0;
                            });
                            if (living.length > 0) {
                              setSelectedSoloMonsterShipId(living[0].id || 's1');
                            } else {
                              setSelectedSoloMonsterShipId('');
                            }
                          }
                          setShowSoloMonsterShipModal(true);
                        }}
                        title="وحش القبيلة"
                        aria-label="وحش القبيلة"
                        className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2 border-[#ff8a5b]/90 shadow-[0_12px_30px_rgba(0,0,0,0.65)] bg-[#091022]/84 backdrop-blur-sm overflow-hidden shrink-0 cursor-pointer transition-transform hover:scale-105 ${
                          isMonsterHitAnimating ? 'scale-90 -rotate-6 ring-2 ring-red-500' : ''
                        }`}
                      >
                        <img
                          src={tribeMonsterPortraitUrl}
                          alt="وحش القبيلة"
                          width={128}
                          height={128}
                          loading="eager"
                          decoding="async"
                          draggable={false}
                          className="w-full h-full object-cover object-[50%_18%] block pointer-events-none"
                        />
                      </button>

                      <div className="min-w-0 space-y-1">
                        <h2 className="m-0 text-xl sm:text-2xl font-black text-[#fff9eb]">وحش القبيلة</h2>
                        <div className="text-base sm:text-lg font-bold text-[#d4e1f4] tabular-nums">
                          المستوى {currentTribeMonster.level} · هُزم {currentTribeMonster.defeatsCount} مرات · ضرره 1,000 بعد كل ضربتين
                        </div>
                        <div className="text-base sm:text-lg font-semibold text-[#ffe599]">
                          يمكن لكل عضو إرسال سفينة واحدة لمهاجمة الوحش في ميناء الوحش
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#e0ae4d]/34 bg-[#091022]/84 backdrop-blur-sm px-4 py-3 text-center shrink-0">
                      <div className="text-base sm:text-lg font-bold text-[#dbe6f5]">نقاط كل سلاح</div>
                      <div className="text-base sm:text-lg font-black text-[#7dd3fc] mt-1 tabular-nums whitespace-nowrap">
                        جحيم +210 · برقية +135 · كبير +10 · متوسط +5 · صغير +1
                      </div>
                    </div>
                  </div>

                  {activeTribeMonsterLock && (
                    <div className="px-4 py-3 rounded-xl border border-[#f87171]/60 bg-[#3a121b]/88 backdrop-blur-sm text-[#fecaca] text-base sm:text-lg font-bold flex items-center justify-between flex-wrap gap-2">
                      <span>
                        وحش القبيلة مقفل حالياً
                        {activeTribeMonsterLock.leaderName ? ` · آخر مواجهة: @${activeTribeMonsterLock.leaderName}` : ''}
                      </span>
                      <span className="text-[#ffe599] tabular-nums">
                        المتبقي: {activeTribeMonsterLock.hours} ساعة و {activeTribeMonsterLock.mins} دقيقة
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (activeTribeMonsterLock) {
                        const reasonNotice =
                          activeTribeMonsterLock.leaderName
                            ? ` (آخر مواجهة: @${activeTribeMonsterLock.leaderName})`
                            : '';
                        showToast?.(
                          `🔒 وحش القبيلة مقفل حالياً على قبيلتك [${activeTribeMonsterLock.tribeName}]${reasonNotice}! المتبقي: ${activeTribeMonsterLock.hours} ساعة و ${activeTribeMonsterLock.mins} دقيقة`,
                          'info'
                        );
                        return;
                      }
                      if (lockedRoundShipId) {
                        setSelectedSoloMonsterShipId(lockedRoundShipId);
                      } else {
                        const living = (ships || []).filter((s) => {
                          if (!s || s.exists === false) return false;
                          const norm = normalizeShipEnergyToCargo(s, false);
                          const maxH = getShipMaxHeart(norm);
                          const curH = typeof norm.heart === 'number' ? Math.min(norm.heart, maxH) : maxH;
                          return curH > 0;
                        });
                        if (living.length > 0) {
                          setSelectedSoloMonsterShipId(living[0].id || 's1');
                        } else {
                          setSelectedSoloMonsterShipId('');
                        }
                      }
                      setShowSoloMonsterShipModal(true);
                    }}
                    className={`w-full h-13 px-5 rounded-xl font-black text-base sm:text-lg transition-colors whitespace-nowrap ${
                      activeTribeMonsterLock
                        ? 'border border-[#f87171]/50 bg-[#3a121b]/88 backdrop-blur-sm text-[#fca5a5] cursor-not-allowed'
                        : 'bg-gradient-to-l from-[#e11d48] to-[#b91c1c] hover:from-[#f43f5e] hover:to-[#dc2626] text-white shadow-[0_8px_22px_rgba(225,29,72,0.38)] cursor-pointer shadow-[0_10px_24px_rgba(240,124,74,0.22)]'
                    }`}
                  >
                    {activeTribeMonsterLock
                      ? `وحش القبيلة مقفل (${activeTribeMonsterLock.hours}س ${activeTribeMonsterLock.mins}د)`
                      : 'مهاجمة وحش القبيلة (اختر سفينة واحدة)'}
                  </button>

                  {/* Solo vs Co-op Rewards Preview */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl border border-[#f5c451]/35 bg-[#091022]/84 backdrop-blur-sm flex flex-col gap-2.5">
                      <div className="text-base sm:text-lg font-black text-[#ffe599]">
                        مكافأة القضاء المنفرد · +8,000 قوة قبيلة · +1,300 نقطة
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { label: '2 قنبلة جحيم الأعماق', icon: WEAPON_ATOMIC_BOMB_ICON },
                          { label: '2 برقية الدمار', icon: WEAPON_MEDIA_BOMB_ICON },
                          { label: '3 مصلح يصلح كل السفن', icon: FIXER_LEGENDARY_ICON },
                          { label: '2 مصلح كبير', icon: FIXER_LARGE_ICON },
                          { label: '2 حظ', icon: LUCK_PIRATE_ICON },
                        ].map((rew) => (
                          <div
                            key={rew.label}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#e0ae4d]/40 bg-[#0d152b]/82 backdrop-blur-sm text-base sm:text-lg font-bold text-[#f4f7fc]"
                          >
                            <img src={rew.icon} alt={rew.label} width={28} height={28} referrerPolicy="no-referrer" className="w-7 h-7 object-contain shrink-0" />
                            <span>{rew.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl border border-[#e0ae4d]/35 bg-[#091022]/84 backdrop-blur-sm flex flex-col gap-2.5">
                      <div className="text-base sm:text-lg font-black text-[#7dd3fc]">
                        مكافأة المشاركة · حسب سلاح كل عضو · +8,000 قوة قبيلة
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { label: '1 قنبلة جحيم الأعماق', icon: WEAPON_ATOMIC_BOMB_ICON },
                          { label: '1 برقية الدمار', icon: WEAPON_MEDIA_BOMB_ICON },
                          { label: '1 مصلح يصلح كل السفن', icon: FIXER_LEGENDARY_ICON },
                          { label: '1 مصلح كبير', icon: FIXER_LARGE_ICON },
                          { label: '1 حظ', icon: LUCK_PIRATE_ICON },
                        ].map((rew) => (
                          <div
                            key={rew.label}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#e0ae4d]/40 bg-[#0d152b]/82 backdrop-blur-sm text-base sm:text-lg font-bold text-[#f4f7fc]"
                          >
                            <img src={rew.icon} alt={rew.label} width={28} height={28} referrerPolicy="no-referrer" className="w-7 h-7 object-contain shrink-0" />
                            <span>{rew.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Single-Ship Selection Modal for Solo Tribe Monster Harbor */}
                {showSoloMonsterShipModal && (
                  <div
                    className="fixed inset-0 bg-black/68 backdrop-blur-sm z-[120] flex items-center justify-center p-4"
                    onClick={() => setShowSoloMonsterShipModal(false)}
                  >
                    <div
                      dir="rtl"
                      onClick={(e) => e.stopPropagation()}
                      className="w-full max-w-[600px] max-h-[86vh] overflow-y-auto border-2 border-[#f5c451]/70 rounded-2xl p-5 shadow-[0_26px_70px_rgba(0,0,0,0.9)] flex flex-col gap-3.5"
                      style={{
                        backgroundImage: `linear-gradient(180deg, rgba(10, 16, 34, 0.68) 0%, rgba(8, 12, 24, 0.82) 100%), url("${CLIENT_BG_LEADERBOARD_HALL}")`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }}
                    >
                      <div className="flex items-center justify-between gap-3 border-b border-[#e0ae4d]/34 pb-3">
                        <div>
                          <h3 className="m-0 text-lg font-black text-[#fff9eb]">اختر سفينة واحدة للمواجهة</h3>
                          <p className="m-0 text-base sm:text-lg text-[#dbe6f5] mt-0.5">ضرر الوحش 1,000 بعد كل ضربتين</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowSoloMonsterShipModal(false)}
                          className="w-11 h-11 rounded-xl border-2 border-[#e0ae4d]/55 bg-[#14203b]/92 hover:bg-[#1f345d] text-white font-black text-xl flex items-center justify-center cursor-pointer shrink-0"
                        >
                          ✕
                        </button>
                      </div>

                      {lockedRoundShipId && (
                        <div className="px-3.5 py-2.5 rounded-xl bg-[#3a121b]/88 backdrop-blur-sm border border-[#f87171]/55 text-[#fecaca] text-base sm:text-lg font-bold">
                          تم تثبيت سفينتك لهذه المواجهة — لا يمكن استبدالها حتى القضاء على وحش القبيلة.
                        </div>
                      )}

                      <div className="flex flex-col gap-2">
                        {(ships || [])
                          .filter((s) => s && s.exists !== false)
                          .map((rawShip) => {
                            const norm = normalizeShipEnergyToCargo(rawShip, false);
                            const maxH = getShipMaxHeart(norm);
                            const curH = typeof norm.heart === 'number' ? Math.max(0, Math.min(norm.heart, maxH)) : maxH;
                            const isAlive = curH > 0;
                            const isLockedOutByChoice = Boolean(lockedRoundShipId && lockedRoundShipId !== norm.id);
                            const canPick = isAlive && !isLockedOutByChoice;
                            const isSelected = lockedRoundShipId ? lockedRoundShipId === norm.id : selectedSoloMonsterShipId === norm.id;
                            const hpPct = maxH > 0 ? Math.round((curH / maxH) * 100) : 0;

                            return (
                              <button
                                key={norm.id}
                                type="button"
                                disabled={!canPick}
                                onClick={() => {
                                  if (!canPick) return;
                                  setSelectedSoloMonsterShipId(norm.id);
                                }}
                                className={`w-full p-3 rounded-xl border flex items-center justify-between gap-3 text-right transition-colors ${
                                  isSelected
                                    ? 'border-[#e0ae4d] bg-[#1d335c]/82 backdrop-blur-sm'
                                    : canPick
                                    ? 'border-[#e0ae4d]/40 bg-[#091022]/84 backdrop-blur-sm hover:border-[#e0ae4d]/50 cursor-pointer'
                                    : 'border-[#5c2329] bg-[#1e0f12] opacity-65 cursor-not-allowed'
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-14 h-12 shrink-0 flex items-center justify-center">
                                    <ShipImage level={typeof norm.level === 'number' ? norm.level : 1} width={72} plain customImage={norm.customImage} />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-base sm:text-lg font-black text-white truncate">
                                      {norm.name || 'سفينة'} · م.{norm.level || 1}
                                    </div>
                                    <div className={`text-base sm:text-lg font-bold tabular-nums ${isAlive ? 'text-[#7dd3fc]' : 'text-[#fca5a5]'}`}>
                                      {isAlive
                                        ? `الطاقة: ${curH.toLocaleString('en-US')} / ${maxH.toLocaleString('en-US')} (${hpPct}%)`
                                        : isSelected
                                        ? 'مدمرة — أصلحها من الورشة للمواصلة'
                                        : 'مدمرة — تحتاج إصلاح من الورشة'}
                                    </div>
                                  </div>
                                </div>
                                <span
                                  className={`px-3 py-1.5 rounded-lg text-base sm:text-lg font-black shrink-0 whitespace-nowrap ${
                                    isLockedOutByChoice
                                      ? 'bg-[#3a121b]/88 backdrop-blur-sm text-[#fca5a5]'
                                      : isSelected
                                      ? 'bg-gradient-to-l from-[#10b981] to-[#059669] text-white shadow-sm'
                                      : 'bg-[#14203b]/90 text-[#d4e1f4]'
                                  }`}
                                >
                                  {isLockedOutByChoice ? 'مقفلة' : isSelected ? 'محددة' : isAlive ? 'اختيار' : 'مدمرة'}
                                </span>
                              </button>
                            );
                          })}
                      </div>

                      {(() => {
                        const effectiveShipId = selectedSoloMonsterShipId || lockedRoundShipId;
                        const effectiveRaw = (ships || []).find((s) => s && s.exists !== false && s.id === effectiveShipId);
                        const effectiveNorm = effectiveRaw ? normalizeShipEnergyToCargo(effectiveRaw, false) : null;
                        const effectiveMax = effectiveNorm ? getShipMaxHeart(effectiveNorm) : 0;
                        const effectiveCur = effectiveNorm
                          ? typeof effectiveNorm.heart === 'number'
                            ? Math.max(0, Math.min(effectiveNorm.heart, effectiveMax))
                            : effectiveMax
                          : 0;
                        const canLaunch = Boolean(effectiveShipId);
                        const isShipBroken = Boolean(effectiveShipId && effectiveCur <= 0);
                        return (
                          <button
                            type="button"
                            disabled={!canLaunch}
                            onClick={() => {
                              if (!effectiveShipId) {
                                showToast?.('⚠️ اختر سفينة أولاً للمواجهة!', 'info');
                                return;
                              }
                              setShowSoloMonsterShipModal(false);
                              onStartTribeMonsterSoloHarbor?.(effectiveShipId);
                            }}
                            className={`w-full h-12 rounded-xl font-black text-base sm:text-lg transition-colors cursor-pointer ${
                              canLaunch
                                ? isShipBroken
                                  ? 'bg-gradient-to-l from-[#f5c451] to-[#d99026] hover:from-[#ffd770] hover:to-[#e6a133] text-[#1c1002] shadow-[0_8px_22px_rgba(217,144,38,0.36)]'
                                  : 'bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] hover:to-[#10b981] text-white shadow-[0_8px_22px_rgba(5,150,105,0.35)]'
                                : 'bg-[#1a2744] text-[#d4e1f4] cursor-not-allowed'
                            }`}
                          >
                            {isShipBroken
                              ? 'دخول الساحة لإصلاح السفينة والقتال'
                              : 'تحرك بالسفينة إلى ميناء وحش القبيلة'}
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {/* Member Contribution Scoreboard */}
                <div className="w-full rounded-2xl border border-[#e0ae4d]/40 bg-[#0d152b]/84 backdrop-blur-md overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-[#e0ae4d]/34 flex items-center justify-between flex-wrap gap-2">
                    <div className="text-base sm:text-lg font-black text-[#ffe599]">
                      مساهمة الأعضاء الفعلية ({tribeMonsterMemberBreakdown.length})
                    </div>
                    <div className="text-base sm:text-lg font-semibold text-[#dbe6f5]">
                      كل ضربة تُسجَّل لصاحبها حسب السلاح
                    </div>
                  </div>

                  <div className="divide-y divide-[#e0ae4d]/16">
                    {tribeMonsterMemberBreakdown.map((m, idx) => (
                      <div key={m.id} className="px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 text-base sm:text-lg font-extrabold text-white">
                            <span className="text-base sm:text-lg font-black text-[#ffd770] tabular-nums">#{idx + 1}</span>
                            <span className="truncate">{m.isLeader ? '👑 ' : ''}{m.name}</span>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap text-base sm:text-lg font-semibold text-[#dbe6f5] tabular-nums">
                            {m.weapons.atomicBomb > 0 && <span className="text-[#fca5a5]">جحيم ×{m.weapons.atomicBomb} (+{m.weapons.atomicBomb * 210})</span>}
                            {m.weapons.adBomb > 0 && <span className="text-[#7dd3fc]">برقية ×{m.weapons.adBomb} (+{m.weapons.adBomb * 135})</span>}
                            {m.weapons.largeRocket > 0 && <span className="text-[#ffe599]">كبير ×{m.weapons.largeRocket} (+{m.weapons.largeRocket * 10})</span>}
                            {m.weapons.mediumRocket > 0 && <span className="text-[#ffe599]">متوسط ×{m.weapons.mediumRocket} (+{m.weapons.mediumRocket * 5})</span>}
                            {m.weapons.smallRocket > 0 && <span className="text-[#ffc4ab]">صغير ×{m.weapons.smallRocket} (+{m.weapons.smallRocket})</span>}
                            {m.weapons.fleet > 0 && <span className="text-[#e2eaf7]">أسطول ×{m.weapons.fleet} (+{m.weapons.fleet})</span>}
                            {m.attacksCount === 0 && <span>لم يهاجم الوحش بعد</span>}
                          </div>
                        </div>

                        <div className="text-left shrink-0 tabular-nums">
                          <div className={`text-base sm:text-lg font-black ${m.points > 0 ? 'text-[#7dd3fc]' : 'text-[#d4e1f4]'}`}>
                            {m.points.toLocaleString('en-US')} نقطة
                          </div>
                          {m.totalDamage > 0 && (
                            <div className="text-base sm:text-lg text-[#dbe6f5]">
                              ضرر: {m.totalDamage.toLocaleString('en-US')}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="px-4 py-3 border-t border-[#e0ae4d]/34 bg-[#091022]/84 backdrop-blur-sm flex items-center justify-between flex-wrap gap-2 text-base sm:text-lg font-black">
                    <span className="text-[#ffe599]">مجموع مساهمات الأعضاء</span>
                    <span className="text-[#7dd3fc] tabular-nums">
                      {totalMonsterMembersPoints.toLocaleString('en-US')} نقطة · {currentTribeDonations.toLocaleString('en-US')} تبرعات
                    </span>
                  </div>
                </div>

                {/* Recent Monster Attack Log */}
                <div className="w-full rounded-2xl border border-[#e0ae4d]/40 bg-[#0d152b]/84 backdrop-blur-md overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#e0ae4d]/34 text-base font-black text-[#fff9eb]">
                    سجل ضربات الوحش
                  </div>
                  {!currentTribeMonster.attackLog || currentTribeMonster.attackLog.length === 0 ? (
                    <div className="px-4 py-6 text-center text-base sm:text-lg text-[#dbe6f5]">
                      لم يهاجم أي عضو الوحش بعد. هاجم بسلاحك لتُسجَّل نقاطك فوراً.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#e0ae4d]/16">
                      {currentTribeMonster.attackLog.slice(0, 12).map((entry) => (
                        <div
                          key={entry.id}
                          className={`px-4 py-2.5 flex items-center justify-between gap-2 flex-wrap text-base sm:text-lg ${
                            entry.isKill ? 'bg-[#2b200a]/88 backdrop-blur-sm/55' : ''
                          }`}
                        >
                          <span className="font-bold text-white">
                            {entry.isKill ? '👑 ' : ''}@{entry.attackerName} · <span className="text-[#ffe599]">{entry.weaponLabel}</span>
                          </span>
                          <span className="font-bold text-[#7dd3fc] tabular-nums">
                            ضرر {entry.damage.toLocaleString('en-US')} (+{entry.pointsEarned.toLocaleString('en-US')}) · {entry.time}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            {/* Sub-Tab 2: أعضاء */}
            {manageTab === 'members' && (
              <div className="w-full rounded-2xl border border-[#e0ae4d]/40 bg-[#0d152b]/84 backdrop-blur-md overflow-hidden divide-y divide-[#e0ae4d]/16">
                {realTribeDonors.length === 0 ? (
                  <div className="py-12 px-4 text-center text-base font-semibold text-[#dbe6f5]">
                    لا توجد بيانات أعضاء حالياً.
                  </div>
                ) : (
                  realTribeDonors.map((member, idx) => {
                    const hasAnyLeaderFlag = realTribeDonors.some((m) => m.isLeader);
                    const isLeaderRow = member.isLeader || (!hasAnyLeaderFlag && idx === 0);
                    const openMemberOptions = () => {
                      setPendingMemberConfirm(null);
                      setSelectedMemberActionTarget({
                        id: member.id,
                        name: member.name,
                        avatar: member.avatar,
                        photoURL: member.photoURL,
                        donations: member.donations,
                        isLeader: isLeaderRow,
                      });
                    };
                    const avStr = String(member.photoURL || member.avatar || '').trim();
                    const isImgAv = Boolean(
                      member.photoURL || avStr.startsWith('http') || avStr.startsWith('/') || avStr.startsWith('data:image')
                    );
                    return (
                      <div
                        key={member.id || idx}
                        role="button"
                        tabIndex={0}
                        onClick={openMemberOptions}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openMemberOptions();
                          }
                        }}
                        className="w-full px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-[#1c3056]/65 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          <span className="w-6 text-center text-base sm:text-lg font-black text-[#d4e1f4] tabular-nums shrink-0">
                            {idx + 1}
                          </span>
                          <div className={`w-14 h-14 rounded-2xl overflow-hidden flex items-center justify-center shrink-0 border-2 ${
                            isLeaderRow ? 'border-[#f5c451] bg-[#251c0a]/92' : 'border-[#e0ae4d]/45 bg-[#070c1a]/88'
                          }`}>
                            {isImgAv && avStr ? (
                              <img src={avStr} alt={member.name} referrerPolicy="no-referrer" className="w-full h-full object-cover block" />
                            ) : (
                              <span className="text-2xl leading-none">{member.avatar || '⚓'}</span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-base font-black text-[#ffffff] truncate">
                                {member.name}
                              </span>
                              {isLeaderRow && <span className="text-base shrink-0" aria-label="قائد القبيلة">👑</span>}
                            </div>
                            <div className={`text-base sm:text-lg font-semibold mt-0.5 ${isLeaderRow ? 'text-[#ffe599]' : 'text-[#dbe6f5]'}`}>
                              {isLeaderRow ? 'قائد القبيلة' : 'عضو التحالف'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-left">
                            <div className="text-base sm:text-lg font-black text-[#7dd3fc] tabular-nums">
                              {member.donations.toLocaleString('en-US')}
                            </div>
                            <div className="text-base sm:text-lg text-[#d4e1f4]">نقطة</div>
                          </div>
                          <span className="text-[#dbe6f5] text-base" aria-hidden="true">←</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Sub-Tab 3: قبول الأعضاء والدعوات */}
            {manageTab === 'requests' && (
              <div className="w-full flex flex-col gap-4">
                <div className="px-4 py-3.5 rounded-2xl border border-[#e0ae4d]/40 bg-[#0e1730]/84 backdrop-blur-md flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <div className="text-base font-black text-[#fff9eb]">إدارة وقبول الأعضاء</div>
                    <div className="text-base sm:text-lg text-[#dbe6f5] mt-0.5">
                      قبيلة [{currentTribe.name || 'القبيلة'}] · المستوى {currentTribeLevel}
                    </div>
                  </div>
                  <div className="text-base font-black text-[#ffe599] tabular-nums">
                    الأعضاء: <span className="text-[#ffe599]">{currentTribeMembersCount}</span> / {currentTribeMaxMembers}
                  </div>
                </div>

                {/* Pending Join Requests */}
                <div className="rounded-2xl border border-[#e0ae4d]/40 bg-[#0d152b]/84 backdrop-blur-md overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#e0ae4d]/34 flex items-center justify-between flex-wrap gap-2">
                    <span className="text-base font-black text-[#ffe599] tabular-nums">
                      طلبات الانضمام المعلقة ({currentTribeJoinRequests.length})
                    </span>
                    <span className="text-base sm:text-lg text-[#dbe6f5]">موافقة الشيخ مطلوبة</span>
                  </div>

                  {currentTribeJoinRequests.length === 0 ? (
                    <div className="px-4 py-8 text-center space-y-1">
                      <div className="text-base font-bold text-[#f4f7fc]">لا توجد طلبات انضمام جديدة حالياً</div>
                      <div className="text-base sm:text-lg text-[#dbe6f5]">
                        ستظهر طلبات القباطنة هنا للموافقة عليها أو رفضها فوراً.
                      </div>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#e0ae4d]/16">
                      {currentTribeJoinRequests.map((req) => {
                        const rawAv = String(req.applicantAvatar || '').trim();
                        const isImg = rawAv.startsWith('http') || rawAv.startsWith('/') || rawAv.startsWith('data:image');
                        return (
                          <div key={req.id} className="px-4 py-3 flex items-center justify-between flex-wrap gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-14 h-14 rounded-2xl border-2 border-[#f5c451]/65 bg-[#091022]/84 backdrop-blur-sm overflow-hidden flex items-center justify-center shrink-0">
                                {isImg ? (
                                  <img src={rawAv} alt={req.applicantName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                                ) : (
                                  <span className="text-2xl leading-none">{rawAv || '⚓'}</span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="text-base sm:text-lg font-black text-white truncate">@{req.applicantName}</div>
                                <div className="text-base sm:text-lg font-semibold text-[#d4e1f4] tabular-nums">
                                  ليفل {req.applicantLevel || 1} · قوة {req.applicantPower || 0}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => onRejectTribeJoin?.(req)}
                                className="h-9 px-3.5 rounded-lg border border-[#f87171]/50 bg-[#3a121b]/88 backdrop-blur-sm hover:bg-[#4c1824] text-[#fecaca] font-bold text-base sm:text-lg cursor-pointer whitespace-nowrap"
                              >
                                رفض
                              </button>
                              <button
                                type="button"
                                onClick={() => onApproveTribeJoin?.(req)}
                                className="h-12 px-6 rounded-xl bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] hover:to-[#10b981] text-white shadow-[0_8px_22px_rgba(5,150,105,0.35)] font-black text-base sm:text-lg cursor-pointer whitespace-nowrap"
                              >
                                موافقة
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Invite Available Captains */}
                <div className="rounded-2xl border border-[#e0ae4d]/40 bg-[#0d152b]/84 backdrop-blur-md p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-base font-black text-[#ffe599]">دعوة قباطنة جدد</span>
                    <span className="text-base sm:text-lg text-[#dbe6f5]">أرسل دعوة مباشرة لأي قبطان متاح</span>
                  </div>

                  <input
                    type="text"
                    dir="rtl"
                    placeholder="ابحث عن قبطان بالاسم..."
                    value={inviteSearchQuery}
                    onChange={(e) => setInviteSearchQuery(e.target.value)}
                    className="w-full h-11 px-4 rounded-xl border border-[#e0ae4d]/45 bg-[#070c1a]/88 text-white placeholder:text-[#a8b8d0] text-base font-bold outline-none focus:border-[#e0ae4d]/70 box-border"
                  />

                  {(() => {
                    const availablePlayers = realPlayers
                      .filter((p) => {
                        const pId = p.userId || p.id;
                        return pId !== currentUser?.uid && p.tribeId !== currentTribe.id;
                      })
                      .filter((p) => {
                        if (!inviteSearchQuery.trim()) return true;
                        return (p.username || '').toLowerCase().includes(inviteSearchQuery.trim().toLowerCase());
                      });

                    if (availablePlayers.length === 0) {
                      return (
                        <div className="py-6 text-center text-base sm:text-lg text-[#dbe6f5]">
                          {inviteSearchQuery.trim()
                            ? `لا يوجد قبطان مطابق للبحث "${inviteSearchQuery}"`
                            : 'لا يوجد قباطنة متاحون للدعوة حالياً.'}
                        </div>
                      );
                    }

                    return (
                      <div className="flex flex-col divide-y divide-[#e0ae4d]/16 max-h-80 overflow-y-auto overflow-x-hidden">
                        {availablePlayers.slice(0, 20).map((p) => {
                          const pId = p.userId || p.id;
                          const pDisplay = resolveRealUsername(p.username, p.displayName, extractEmailUsername(p.email));
                          if (!pDisplay) return null;
                          const isInvited = invitedPlayerIds.includes(pId);
                          const pAv = String(p.avatar || '').trim();
                          const isImg = pAv.startsWith('data:image') || pAv.startsWith('/') || pAv.startsWith('http');
                          return (
                            <div key={pId} className="py-2.5 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-13 h-13 rounded-2xl overflow-hidden border-2 border-[#e0ae4d]/50 bg-[#091022]/84 backdrop-blur-sm flex items-center justify-center shrink-0">
                                  {isImg ? (
                                    <img src={pAv} alt={pDisplay} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                                  ) : (
                                    <span className="text-xl leading-none">{pAv || '⚓'}</span>
                                  )}
                                </div>
                                <span className="text-base font-bold text-white truncate">@{pDisplay}</span>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleInvitePlayer(p)}
                                className={`h-9 px-3.5 rounded-lg text-base sm:text-lg font-black cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                                  isInvited
                                    ? 'border border-[#e0ae4d]/45 bg-[#14203b]/90 text-[#dbe6f5]'
                                    : 'bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] hover:to-[#10b981] text-white shadow-[0_8px_22px_rgba(5,150,105,0.35)]'
                                }`}
                              >
                                {isInvited ? 'تمت الدعوة' : 'إرسال دعوة'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Sub-Tab 4: شات القبيلة */}
            {manageTab === 'message' && (() => {
              const handleSendTribeChat = async () => {
                const msg = tribeMessageInput.trim();
                if (!msg || !currentTribe?.id) return;
                const senderName = resolveRealUsername(username, currentUser?.displayName, extractEmailUsername(currentUser?.email));
                setTribeMessageInput('');
                try {
                  const inserted = await insertChatMessage({
                    userId: currentUser?.uid || 'anon',
                    userName: senderName,
                    userAvatar: currentTribe.emblem || '👑',
                    message: msg,
                    channel: `tribe_${currentTribe.id}`,
                  });
                  if (inserted) {
                    const entry = {
                      id: String(inserted.id),
                      sender: senderName,
                      text: msg,
                      time: new Date(inserted.created_at || Date.now()).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
                    };
                    setTribeAnnouncements((prev) =>
                      prev.some((p) => p.id === entry.id) ? prev : [entry, ...prev].slice(0, 50)
                    );
                  }
                } catch (err) {
                  console.error('[Supabase Tribe Chat Send Error]:', err);
                  if (showToast) showToast('⚠️ تعذر إرسال رسالة القبيلة إلى الخادم!', 'error');
                  return;
                }
                if (showToast) showToast('📣 تم إرسال رسالة القبيلة بنجاح!', 'success');
              };

              return (
                <div className={`w-full flex flex-col rounded-2xl border border-[#e0ae4d]/40 bg-[#091022]/84 backdrop-blur-sm overflow-hidden ${isChatInputFocused ? 'min-h-[340px]' : 'flex-1 min-h-[280px]'}`}>
                  <div className="px-4 py-2.5 border-b border-[#e0ae4d]/34 bg-[#0d152b]/84 backdrop-blur-md flex items-center justify-between shrink-0">
                    <span className="text-base sm:text-lg font-black text-[#ffe599]">قناة أوامر القبيلة</span>
                    <span className="text-base sm:text-lg text-[#dbe6f5] tabular-nums">{tribeAnnouncements.length} رسالة</span>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 flex flex-col gap-2.5 touch-pan-y overscroll-contain">
                    {tribeAnnouncements.length === 0 ? (
                      <div className="flex-1 flex flex-col items-center justify-center text-center py-10 gap-1.5">
                        <div className="text-base font-bold text-[#e2eaf7]">لا توجد رسائل بعد</div>
                        <div className="text-base sm:text-lg text-[#d4e1f4]">ابدأ المحادثة مع أعضاء قبيلتك من الحقل بالأسفل.</div>
                      </div>
                    ) : (
                      tribeAnnouncements.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[#e0ae4d]/34 bg-[#0e1730]/84 backdrop-blur-md px-3.5 py-2.5 flex flex-col gap-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-base sm:text-lg">
                            <span className="font-black text-[#ffe599]">@{item.sender}</span>
                            <span className="text-[#d4e1f4] tabular-nums font-mono">{item.time}</span>
                          </div>
                          <div className="text-base sm:text-lg font-semibold text-[#f4f7fc] leading-relaxed break-words">
                            {item.text}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="p-2.5 border-t border-[#e0ae4d]/34 bg-[#0d152b]/84 backdrop-blur-md flex items-center gap-2 shrink-0">
                    <input
                      type="text"
                      dir="rtl"
                      aria-label="اكتب رسالة"
                      placeholder="اكتب رسالة لأعضاء القبيلة..."
                      value={tribeMessageInput}
                      onChange={(e) => setTribeMessageInput(e.target.value)}
                      onFocus={() => setIsChatInputFocused(true)}
                      onBlur={() => setIsChatInputFocused(false)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSendTribeChat();
                        }
                      }}
                      className="flex-1 min-w-0 h-11 px-3.5 rounded-xl border border-[#e0ae4d]/45 bg-[#070c1a]/88 text-white placeholder:text-[#a8b8d0] text-base font-bold outline-none focus:border-[#e0ae4d]/70"
                    />
                    <button
                      type="button"
                      aria-label="إرسال"
                      onClick={handleSendTribeChat}
                      className="h-12 px-6 rounded-xl bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] hover:to-[#10b981] text-white shadow-[0_8px_22px_rgba(5,150,105,0.35)] font-black text-base cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                    >
                      إرسال
                    </button>
                  </div>
                </div>
              );
            })()}

              {manageTab === 'info' && (
                <div className="pt-3 border-t border-[#e0ae4d]/34 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 text-base sm:text-lg font-black text-[#f4f7fc] tabular-nums">
                    <span className="text-[#dbe6f5] font-bold">تبرعاتي:</span>
                    <span className="text-[#ffe599]">{myTribeDonations.toLocaleString('en-US')}</span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {isCurrentLeader && (
                      <button
                        type="button"
                        disabled={isTribeActionPending}
                        onClick={handleDeleteCurrentTribe}
                        className="h-10 px-4 rounded-xl border border-[#f87171]/50 bg-[#3a121b]/88 backdrop-blur-sm hover:bg-[#4c1824] text-[#fecaca] font-bold text-base sm:text-lg cursor-pointer whitespace-nowrap disabled:opacity-60"
                      >
                        حذف القبيلة
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isTribeActionPending}
                      onClick={() => handleToggleJoin(currentTribe)}
                      className="h-10 px-4 rounded-xl border border-[#ff8a5b]/60 bg-[#35161e]/88 backdrop-blur-sm hover:bg-[#491e28] text-[#ffc4ab] font-bold text-base sm:text-lg cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      خروج من التحالف
                    </button>
                  </div>
                </div>
              )}

              {/* Bottom Back Button */}
              <button
                type="button"
                onClick={handleBackAction}
                className="w-full h-11 rounded-xl border border-[#e0ae4d]/40 bg-[#091022]/84 backdrop-blur-sm hover:bg-[#14203b]/90 text-[#e2eaf7] font-bold text-base transition-colors cursor-pointer shrink-0"
              >
                عودة ←
              </button>
            </div>
          </div>
        )}
        {/* ===================== VIEW 3: CREATE TRIBE ===================== */}
        {screenMode === 'create' && (
          <div className="w-full max-w-[680px] flex flex-col gap-4 mt-2">
            <div className="w-full rounded-2xl border border-[#e0ae4d]/40 bg-[#0d152b]/84 backdrop-blur-md p-5 sm:p-6 flex flex-col gap-5 shadow-[0_18px_42px_rgba(0,0,0,0.45)]">
              <div className="flex flex-col gap-2">
                <label htmlFor="create-tribe-name-input" className="text-base font-black text-[#f4f7fc]">
                  اسم القبيلة
                </label>
                <input
                  id="create-tribe-name-input"
                  type="text"
                  maxLength={50}
                  placeholder="اكتب اسم القبيلة..."
                  value={newTribeNameInput}
                  onChange={(e) => setNewTribeNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleCreateNewTribe();
                    }
                  }}
                  className="w-full h-13 px-4 rounded-xl border border-[#e0ae4d]/45 bg-[#070c1a]/88 text-white placeholder:text-[#a8b8d0] text-base font-bold text-center outline-none focus:border-[#e0ae4d] box-border"
                />
              </div>

              <div className="flex flex-col items-center gap-3 pt-1">
                <div className="w-full text-right text-base font-black text-[#f4f7fc]">شعار القبيلة</div>
                <div className="w-28 h-28 rounded-2xl border border-[#f5c451]/45 bg-[#091022]/84 backdrop-blur-sm flex items-center justify-center p-2">
                  <TribeEmblemCrest emblem={newTribeEmblemInput} size={96} oceanGold />
                </div>
                <button
                  type="button"
                  onClick={() => setShowEmblemPicker((prev) => !prev)}
                  className="h-10 px-6 rounded-xl border border-[#e0ae4d]/45 bg-[#14203b]/90 hover:border-[#e0ae4d]/60 text-[#ffe599] font-bold text-base cursor-pointer transition-colors"
                >
                  {showEmblemPicker ? 'إغلاق الشعارات' : 'تغيير الشعار'}
                </button>

                {showEmblemPicker && (
                  <div className="w-full p-3 rounded-xl border border-[#e0ae4d]/40 bg-[#091022]/84 backdrop-blur-sm grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {TRIBE_EMBLEM_OPTIONS.map((opt) => {
                      const isSelected = newTribeEmblemInput === opt.id;
                      return (
                        <button
                          type="button"
                          key={opt.id}
                          onClick={() => {
                            setNewTribeEmblemInput(opt.id);
                            setShowEmblemPicker(false);
                          }}
                          className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                            isSelected
                              ? 'border-[#f5c451] bg-[#2a210d] text-[#ffe599]'
                              : 'border-[#e0ae4d]/34 bg-[#0d152b]/84 backdrop-blur-md hover:border-[#e0ae4d]/50 text-[#eef3fb]'
                          }`}
                        >
                          <TribeEmblemCrest emblem={opt.id} size={56} oceanGold />
                          <span className="text-base sm:text-lg font-bold whitespace-nowrap">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2.5 pt-2 border-t border-[#e0ae4d]/34">
                <button
                  type="button"
                  onClick={handleCreateNewTribe}
                  className="w-full h-14 rounded-xl bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] hover:to-[#10b981] text-white shadow-[0_8px_22px_rgba(5,150,105,0.35)] font-black text-base sm:text-lg cursor-pointer transition-colors"
                >
                  {isTribeActionPending ? 'جاري الإنشاء...' : 'إنشاء القبيلة'}
                </button>

                <div className="flex items-center justify-center gap-2 flex-wrap text-base sm:text-lg font-bold tabular-nums">
                  <span className={gold >= CREATE_TRIBE_COST ? 'text-[#ffe599]' : 'text-[#fca5a5]'}>
                    التكلفة: {CREATE_TRIBE_COST.toLocaleString('en-US')} ذهب
                  </span>
                  <span aria-hidden="true" className="text-[#a8b8d0]">·</span>
                  <span className={gold >= CREATE_TRIBE_COST ? 'text-[#7dd3fc]' : 'text-[#f87171]'}>
                    رصيدك: {gold.toLocaleString('en-US')}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowEmblemPicker(false);
                handleBackAction();
              }}
              className="w-full h-12 rounded-xl border border-[#e0ae4d]/40 bg-[#0b1326]/80 backdrop-blur-md hover:bg-[#172645]/75 text-[#d4e1f4] font-bold text-base cursor-pointer transition-colors"
            >
              عودة ←
            </button>
          </div>
        )}

        {/* ===================== VIEW 5: TRIBE INVITATIONS ===================== */}
        {screenMode === 'invitations' && (
          <div className="w-full max-w-[760px] flex flex-col gap-4 mt-2">
            <div className="w-full p-5 rounded-2xl border border-[#e0ae4d]/40 bg-[#0d152b]/84 backdrop-blur-md text-center space-y-1.5">
              <div className="flex justify-center mb-1">
                <EnvelopeInviteIcon />
              </div>
              <div className="text-lg sm:text-xl font-black text-[#fff9eb] tabular-nums">
                لديك {invitationsCount} رسائل دعوة
              </div>
              <p className="m-0 text-base sm:text-lg text-[#dbe6f5]">
                {invitationsCount > 0
                  ? 'يمكنك قبول الدعوة للانضمام أو رفضها مباشرة من هنا.'
                  : 'عندما يدعوك أحد القادة للانضمام إلى قبيلته ستظهر الرسائل هنا.'}
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {incomingTribeInvitations
                .filter((inv) => inv.status === 'PENDING')
                .map((inv) => (
                  <div
                    key={inv.id}
                    className="w-full p-4 rounded-2xl border border-[#e0ae4d]/35 bg-[#0e1730]/84 backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 h-16 rounded-2xl border-2 border-[#f5c451]/65 bg-[#091022]/84 backdrop-blur-sm flex items-center justify-center text-2xl shrink-0">
                        {inv.tribeEmblem || '🛡️'}
                      </div>
                      <div className="min-w-0">
                        <div className="text-base font-black text-white truncate">
                          قبيلة [{inv.tribeName}]
                          <span className="text-base sm:text-lg font-bold text-[#ffe599] mr-2">مستوى {inv.tribeLevel || 1}</span>
                        </div>
                        <div className="text-base sm:text-lg text-[#d4e1f4] mt-0.5">
                          دعوة من القبطان @{inv.inviterName}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 justify-end">
                      <button
                        type="button"
                        onClick={() => onDeclineTribeInvite?.(inv)}
                        className="h-10 px-4 rounded-xl border border-[#f87171]/50 bg-[#3a121b]/88 backdrop-blur-sm hover:bg-[#4c1824] text-[#fecaca] font-bold text-base sm:text-lg cursor-pointer whitespace-nowrap"
                      >
                        رفض
                      </button>
                      <button
                        type="button"
                        onClick={() => onAcceptTribeInvite?.(inv)}
                        className="h-12 px-6 rounded-xl bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] hover:to-[#10b981] text-white shadow-[0_8px_22px_rgba(5,150,105,0.35)] font-black text-base sm:text-lg cursor-pointer whitespace-nowrap"
                      >
                        قبول الدعوة
                      </button>
                    </div>
                  </div>
                ))}
            </div>

            <button
              type="button"
              onClick={handleBackAction}
              className="w-full h-12 rounded-xl border border-[#e0ae4d]/40 bg-[#0b1326]/80 backdrop-blur-md hover:bg-[#172645]/75 text-[#d4e1f4] font-bold text-base cursor-pointer transition-colors"
            >
              عودة ←
            </button>
          </div>
        )}

        {/* ===================== VIEW 6: DONATIONS ===================== */}
        {screenMode === 'donations' && currentTribe && (
          <div className="w-full max-w-[820px] flex flex-col gap-4 mt-2">
            <div className="rounded-2xl border border-[#e0ae4d]/40 bg-[#0d152b]/84 backdrop-blur-md p-5 flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 rounded-xl border border-[#e0ae4d]/34 bg-[#091022]/84 backdrop-blur-sm divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#e0ae4d]/25 overflow-hidden">
                <div className="p-3.5 text-center">
                  <div className="text-base sm:text-lg text-[#dbe6f5]">قوة القبيلة</div>
                  <div className="text-base sm:text-lg font-black text-[#ffe599] tabular-nums mt-0.5">
                    {currentTribePower.toLocaleString('en-US')} / {currentTribeTarget.toLocaleString('en-US')}
                  </div>
                </div>
                <div className="p-3.5 text-center">
                  <div className="text-base sm:text-lg text-[#dbe6f5]">تبرعات القبيلة</div>
                  <div className="text-base sm:text-lg font-black text-[#ffe599] tabular-nums mt-0.5">
                    {currentTribeDonations.toLocaleString('en-US')} نقطة
                  </div>
                </div>
                <div className="p-3.5 text-center">
                  <div className="text-base sm:text-lg text-[#dbe6f5]">رصيدك من الذهب</div>
                  <div className="text-base sm:text-lg font-black text-white tabular-nums mt-0.5">
                    {gold.toLocaleString('en-US')}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center gap-3 pt-1">
                <p className="m-0 text-base sm:text-lg font-semibold text-[#d4e1f4] text-center leading-relaxed">
                  كل عضو يمكنه التبرع مرة واحدة كل 24 ساعة بمبلغ 50 ذهب (+50 نقطة لتبرعات القبيلة).
                </p>
                {(() => {
                  const lastDonate = getMyTribeGoldDonateAt(currentTribe);
                  const now = donationClockNow || Date.now();
                  const twentyFourHours = 24 * 60 * 60 * 1000;
                  const inCooldown = lastDonate > 0 && now - lastDonate < twentyFourHours;
                  const remainingMs = Math.max(0, twentyFourHours - (now - lastDonate));
                  const totalRemainingMins = Math.max(1, Math.ceil(remainingMs / (1000 * 60)));
                  const remainingHours = Math.floor(totalRemainingMins / 60);
                  const remainingMinutes = totalRemainingMins % 60;

                  return (
                    <div className="w-full max-w-[420px] flex flex-col gap-2 items-center">
                      <button
                        type="button"
                        onClick={() => handleRealDonate(50)}
                        disabled={inCooldown}
                        className={`w-full h-13 px-5 rounded-xl font-black text-base sm:text-lg transition-colors whitespace-nowrap ${
                          inCooldown
                            ? 'border border-[#e0ae4d]/45 bg-[#14203b]/90 text-[#d4e1f4] cursor-not-allowed'
                            : 'bg-gradient-to-l from-[#f5c451] to-[#d99026] hover:from-[#ffd770] hover:to-[#e6a133] text-[#1c1002] shadow-[0_8px_22px_rgba(217,144,38,0.36)] cursor-pointer'
                        }`}
                      >
                        {inCooldown ? 'التبرع مقفل مؤقتاً' : 'تبرع بـ 50 ذهب (+50 نقطة)'}
                      </button>
                      {inCooldown && (
                        <div className="text-base sm:text-lg font-bold text-[#fca5a5] text-center tabular-nums">
                          متاح مرة أخرى بعد: {remainingHours > 0 ? `${remainingHours} ساعة` : ''}
                          {remainingHours > 0 && remainingMinutes > 0 ? ' و ' : ''}
                          {remainingMinutes > 0 ? `${remainingMinutes} دقيقة` : ''}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className="rounded-2xl border border-[#e0ae4d]/40 bg-[#0d152b]/84 backdrop-blur-md overflow-hidden">
              <div className="px-4 py-3 border-b border-[#e0ae4d]/34 text-base font-black text-[#ffe599]">
                المتبرعون في القبيلة ({toArabicDigits(realTribeDonors.length)})
              </div>
              <div className="divide-y divide-[#e0ae4d]/16">
                {realTribeDonors.slice(0, 10).map((donor, idx) => (
                  <div key={donor.id || idx} className="px-4 py-3 flex items-center justify-between gap-3 text-base">
                    <span className="inline-flex items-center gap-2.5 font-bold text-white min-w-0 truncate">
                      <span className="w-5 text-center text-base sm:text-lg text-[#d4e1f4] tabular-nums">#{toArabicDigits(idx + 1)}</span>
                      {donor.avatar && (donor.avatar.startsWith('data:image') || donor.avatar.startsWith('/') || donor.avatar.startsWith('http')) ? (
                        <img src={donor.avatar} alt={donor.name} referrerPolicy="no-referrer" className="w-10 h-10 rounded-full object-cover shrink-0 border border-[#f5c451]/55" />
                      ) : (
                        <span className="text-lg leading-none shrink-0">{donor.avatar}</span>
                      )}
                      <span className="truncate">@{donor.name}</span>
                    </span>
                    <span className="text-[#ffe599] font-black tabular-nums shrink-0">
                      {donor.points.toLocaleString('en-US')} نقطة
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleBackAction}
              className="w-full h-12 rounded-xl border border-[#e0ae4d]/40 bg-[#0b1326]/80 backdrop-blur-md hover:bg-[#172645]/75 text-[#d4e1f4] font-bold text-base cursor-pointer transition-colors"
            >
              عودة ←
            </button>
          </div>
        )}

        {/* ===================== VIEW 7: LEVELS ===================== */}
        {screenMode === 'levels' && (
          <div className="w-full max-w-[820px] flex flex-col gap-4 mt-2">
            <div className="rounded-2xl border border-[#e0ae4d]/40 bg-[#0d152b]/84 backdrop-blur-md p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-base sm:text-lg font-black text-[#ffe599] tabular-nums">
                  المستوى الحالي: {currentTribeLevel} · القوة {currentTribePower.toLocaleString('en-US')} / {currentTribeTarget.toLocaleString('en-US')}
                </div>
                <div className="text-base sm:text-lg font-semibold text-[#d4e1f4] tabular-nums">
                  سعة الأعضاء الحالية: {currentTribeMembersCount} / {currentTribeMaxMembers} أعضاء
                </div>
              </div>
              <input
                type="text"
                placeholder="ابحث عن مستوى..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-56 h-10 px-3.5 rounded-xl border border-[#e0ae4d]/45 bg-[#070c1a]/88 text-white placeholder:text-[#a8b8d0] text-base font-bold outline-none focus:border-[#e0ae4d]"
              />
            </div>

            <div className="flex flex-col gap-2.5">
              {filteredLevels.map((lvl) => {
                const isExpanded = !!expandedLevels[lvl.level];
                const isCurrentLevel = currentTribeLevel === lvl.level;
                const isCompleted = currentTribePower >= lvl.points;
                return (
                  <div
                    key={lvl.level}
                    onClick={() => toggleLevelExpand(lvl.level)}
                    className={`rounded-2xl border p-4 cursor-pointer flex flex-col gap-2 transition-colors ${
                      isCurrentLevel
                        ? 'border-[#f5c451] bg-[#241e0c]/74 backdrop-blur-sm'
                        : isCompleted
                        ? 'border-[#e0ae4d]/45 bg-[#07282f]/74 backdrop-blur-sm'
                        : 'border-[#e0ae4d]/40 bg-[#0d152b]/84 backdrop-blur-md hover:border-[#e0ae4d]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl leading-none">{lvl.icon}</span>
                        <div>
                          <div className={`text-base font-black ${isCurrentLevel ? 'text-[#ffe599]' : 'text-white'}`}>
                            {lvl.name} {isCurrentLevel ? '· الحالي' : isCompleted ? '· مكتمل' : ''}
                          </div>
                          <div className="text-base sm:text-lg font-bold text-[#ffe599] tabular-nums">
                            سعة الأعضاء: {lvl.maxMembers}
                          </div>
                        </div>
                      </div>
                      <div className="text-left tabular-nums">
                        <div className="text-lg font-black text-white">{lvl.points.toLocaleString('en-US')}</div>
                        <div className={`text-base sm:text-lg font-semibold ${isCompleted ? 'text-[#7dd3fc]' : 'text-[#dbe6f5]'}`}>
                          نقطة قوة القبيلة
                        </div>
                      </div>
                    </div>
                    {isExpanded && (
                      <div className="border-t border-[#e0ae4d]/34 pt-2.5 text-base sm:text-lg text-[#e2eaf7] leading-relaxed">
                        {lvl.bonusDesc}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl border border-[#e0ae4d]/40 bg-[#0d152b]/84 backdrop-blur-md p-4 space-y-2.5">
              <div className="text-base font-black text-[#ffe599]">طريقة احتساب نقاط القبيلة</div>
              <div className="divide-y divide-[#e0ae4d]/16">
                {TRIBE_POINT_SOURCES.map((src) => (
                  <div key={src.id} className="py-2.5 flex items-start gap-3">
                    <span className="text-xl leading-none mt-0.5">{src.icon}</span>
                    <div>
                      <div className="text-base font-extrabold text-white">
                        {src.order} {src.title}
                      </div>
                      <div className="text-base sm:text-lg text-[#dbe6f5] mt-0.5">{src.subtitle}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleBackAction}
              className="w-full h-12 rounded-xl border border-[#e0ae4d]/40 bg-[#0b1326]/80 backdrop-blur-md hover:bg-[#172645]/75 text-[#d4e1f4] font-bold text-base cursor-pointer transition-colors"
            >
              عودة ←
            </button>
          </div>
        )}
      </div>

      {/* Monster Gifts Modal */}
      {showMonsterGiftsModal && (() => {
        const soloGiftItems = [
          { key: 'atomicBomb', label: 'قنبلة جحيم الأعماق', qty: 2, icon: WEAPON_ATOMIC_BOMB_ICON, accent: '#f87171' },
          { key: 'adBomb', label: 'برقية الدمار', qty: 2, icon: WEAPON_MEDIA_BOMB_ICON, accent: '#7dd3fc' },
          { key: 'fixer_epic', label: 'مصلح يصلح كل السفن', qty: 3, icon: FIXER_LEGENDARY_ICON, accent: '#f5b942' },
          { key: 'fixer_lg', label: 'مصلح كبير', qty: 2, icon: FIXER_LARGE_ICON, accent: '#5eead4' },
          { key: 'luck', label: 'حظ', qty: 2, icon: LUCK_PIRATE_ICON, accent: '#a7f3d0' },
        ];
        const coopGiftItems = [
          { key: 'atomicBomb', label: 'قنبلة جحيم الأعماق', qty: 1, icon: WEAPON_ATOMIC_BOMB_ICON, accent: '#f87171' },
          { key: 'adBomb', label: 'برقية الدمار', qty: 1, icon: WEAPON_MEDIA_BOMB_ICON, accent: '#7dd3fc' },
          { key: 'fixer_epic', label: 'مصلح يصلح كل السفن', qty: 1, icon: FIXER_LEGENDARY_ICON, accent: '#f5b942' },
          { key: 'fixer_lg', label: 'مصلح كبير', qty: 1, icon: FIXER_LARGE_ICON, accent: '#5eead4' },
          { key: 'luck', label: 'حظ', qty: 1, icon: LUCK_PIRATE_ICON, accent: '#a7f3d0' },
        ];
        const renderGiftCards = (items: typeof soloGiftItems) => (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {items.map((item) => (
              <div
                key={item.key}
                className="p-3 rounded-xl border border-[#e0ae4d]/40 bg-[#091022]/84 backdrop-blur-sm flex flex-col items-center justify-between gap-2 text-center"
              >
                <img
                  src={item.icon}
                  alt={item.label}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 object-contain"
                />
                <div className="text-base sm:text-lg font-extrabold text-[#f4f7fc] leading-tight">
                  {item.label}
                </div>
                <div
                  className="text-base font-black tabular-nums"
                  style={{ color: item.accent, direction: 'ltr' }}
                >
                  ×{item.qty}
                </div>
              </div>
            ))}
          </div>
        );

        const isSingleTierView = monsterGiftState.status === 'ready' || monsterGiftState.status === 'claimed';
        const activeItems = monsterGiftState.rewardMode === 'coop' ? coopGiftItems : soloGiftItems;

        return (
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setShowMonsterGiftsModal(false)}
            className="fixed inset-0 z-[10050] bg-black/68 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[560px] max-h-[92dvh] overflow-y-auto rounded-2xl border-2 border-[#f5c451]/55 shadow-[0_26px_70px_rgba(0,0,0,0.9)] p-5 flex flex-col gap-4 text-[#f4f7fc]"
              style={{
                backgroundImage: `linear-gradient(180deg, rgba(10, 16, 34, 0.68) 0%, rgba(8, 12, 24, 0.82) 100%), url("${CLIENT_BG_LEADERBOARD_HALL}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#e0ae4d]/34 pb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <MonsterGiftChestIcon size={54} unlocked={monsterGiftState.status === 'ready'} />
                  <div className="min-w-0">
                    <h2 className="m-0 text-lg font-black text-[#ffe599] truncate">هدايا بعد مهاجمة الوحش</h2>
                    <div className="text-base sm:text-lg text-[#dbe6f5] mt-0.5">
                      المكافآت أسلحة وطاقم صيانة وحظ فقط
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="إغلاق"
                  onClick={() => setShowMonsterGiftsModal(false)}
                  className="w-11 h-11 rounded-xl border-2 border-[#e0ae4d]/55 bg-[#14203b]/92 hover:bg-[#1f345d] text-white font-black text-xl flex items-center justify-center cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>

              <div
                className={`px-3.5 py-2.5 rounded-xl border text-base sm:text-lg font-bold text-center ${
                  monsterGiftState.status === 'ready'
                    ? 'border-[#e0ae4d]/60 bg-[#1d335c]/82 backdrop-blur-sm text-[#ffe599]'
                    : monsterGiftState.status === 'pending_defeat'
                    ? 'border-[#f5c451]/60 bg-[#2b200a]/88 backdrop-blur-sm text-[#ffe599]'
                    : monsterGiftState.status === 'claimed'
                    ? 'border-[#e0ae4d]/45 bg-[#14203b]/90 text-[#e2eaf7]'
                    : 'border-[#ff8a5b]/50 bg-[#2a1711] text-[#ffc4ab]'
                }`}
              >
                {monsterGiftState.status === 'ready'
                  ? monsterGiftState.rewardMode === 'coop'
                    ? 'تم القضاء على الوحش بمشاركة الأعضاء — يمكنك استلام هداياك الآن.'
                    : 'قضيت على الوحش بمفردك — يمكنك استلام هداياك الآن.'
                  : monsterGiftState.status === 'pending_defeat'
                  ? 'لقد هاجمت الوحش في هذه الجولة! ستُفتح الهدايا فور القضاء عليه.'
                  : monsterGiftState.status === 'claimed'
                  ? monsterGiftState.rewardMode === 'coop'
                    ? 'تم استلام هدايا المشاركة لهذه الجولة بنجاح.'
                    : 'تم استلام هدايا القضاء المنفرد لهذه الجولة بنجاح.'
                  : 'متاح فقط للأعضاء الذين هاجموا وحش القبيلة.'}
              </div>

              {isSingleTierView ? (
                <div className="flex flex-col gap-2.5">
                  <div className={`text-base sm:text-lg font-black ${monsterGiftState.rewardMode === 'coop' ? 'text-[#7dd3fc]' : 'text-[#ffe599]'}`}>
                    {monsterGiftState.rewardMode === 'coop'
                      ? 'هدايا المشاركة مع الأعضاء:'
                      : 'هدايا القضاء المنفرد:'}
                  </div>
                  {renderGiftCards(activeItems)}
                </div>
              ) : (
                <div className="flex flex-col gap-3.5">
                  <div className="flex flex-col gap-2">
                    <div className="text-base sm:text-lg font-black text-[#ffe599]">هدايا القضاء المنفرد:</div>
                    {renderGiftCards(soloGiftItems)}
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="text-base sm:text-lg font-black text-[#7dd3fc]">هدايا المشاركة مع الأعضاء:</div>
                    {renderGiftCards(coopGiftItems)}
                  </div>
                </div>
              )}

              <div className="flex gap-2.5 pt-1">
                {monsterGiftState.status === 'ready' ? (
                  <button
                    type="button"
                    disabled={isClaimingMonsterGift}
                    onClick={handleClaimMonsterGifts}
                    className="flex-1 h-12 rounded-xl bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] hover:to-[#10b981] text-white shadow-[0_8px_22px_rgba(5,150,105,0.35)] font-black text-base sm:text-lg cursor-pointer disabled:opacity-60"
                  >
                    {isClaimingMonsterGift ? 'جاري الاستلام...' : 'استلام الهدايا الآن'}
                  </button>
                ) : monsterGiftState.status === 'locked' || monsterGiftState.status === 'pending_defeat' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMonsterGiftsModal(false);
                      setManageTab('monster');
                    }}
                    className="flex-1 h-12 rounded-xl bg-gradient-to-l from-[#e11d48] to-[#b91c1c] hover:from-[#f43f5e] hover:to-[#dc2626] text-white shadow-[0_8px_22px_rgba(225,29,72,0.38)] font-black text-base sm:text-lg cursor-pointer"
                  >
                    الذهاب لمهاجمة وحش القبيلة
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowMonsterGiftsModal(false)}
                    className="flex-1 h-11 rounded-xl border border-[#e0ae4d]/45 bg-[#14203b]/90 text-[#f4f7fc] font-bold text-base cursor-pointer"
                  >
                    حسناً
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Member Action Options Modal */}
      {selectedMemberActionTarget && (() => {
        const myUid = String(currentUser?.uid || currentUser?.id || '').trim();
        const isSelfTarget = Boolean(myUid && String(selectedMemberActionTarget.id).trim() === myUid);
        const canPromote = isCurrentLeader && !isSelfTarget && !selectedMemberActionTarget.isLeader;
        const canKick = isCurrentLeader && !isSelfTarget && !selectedMemberActionTarget.isLeader;
        const avStr = String(selectedMemberActionTarget.photoURL || selectedMemberActionTarget.avatar || '').trim();
        const isImgAv = Boolean(
          selectedMemberActionTarget.photoURL || avStr.startsWith('http') || avStr.startsWith('/') || avStr.startsWith('data:image')
        );

        return (
          <div
            dir="rtl"
            onClick={() => {
              if (isMemberActionSubmitting) return;
              setSelectedMemberActionTarget(null);
              setPendingMemberConfirm(null);
            }}
            className="fixed inset-0 z-[10050] bg-black/68 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[480px] max-h-[90vh] overflow-y-auto rounded-2xl border-2 border-[#f5c451]/70 shadow-[0_26px_70px_rgba(0,0,0,0.9)] p-5 flex flex-col gap-4 text-[#f4f7fc]"
              style={{
                backgroundImage: `linear-gradient(180deg, rgba(10, 16, 34, 0.68) 0%, rgba(8, 12, 24, 0.82) 100%), url("${CLIENT_BG_LEADERBOARD_HALL}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              <div className="flex items-center gap-3.5 p-3.5 rounded-xl border border-[#e0ae4d]/34 bg-[#091022]/84 backdrop-blur-sm">
                <div className={`w-16 h-16 rounded-xl overflow-hidden flex items-center justify-center shrink-0 border ${
                  selectedMemberActionTarget.isLeader ? 'border-[#f5c451] bg-[#251c0a]/92' : 'border-[#e0ae4d]/45 bg-[#0d152b]/84 backdrop-blur-md'
                }`}>
                  {isImgAv && avStr ? (
                    <img src={avStr} alt={selectedMemberActionTarget.name} referrerPolicy="no-referrer" className="w-full h-full object-cover block" />
                  ) : (
                    <span className="text-3xl leading-none">{selectedMemberActionTarget.avatar || '⚓'}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-lg font-black text-[#fff9eb] truncate">
                      {selectedMemberActionTarget.name}
                    </span>
                    {selectedMemberActionTarget.isLeader && <span className="text-base shrink-0">👑</span>}
                  </div>
                  <div className="text-base sm:text-lg font-semibold text-[#d4e1f4]">
                    {selectedMemberActionTarget.isLeader ? 'قائد القبيلة' : 'عضو في القبيلة'}
                    {isSelfTarget ? ' · أنت' : ''}
                  </div>
                  <div className="text-base sm:text-lg font-bold text-[#7dd3fc] tabular-nums">
                    النقاط والتبرعات: {selectedMemberActionTarget.donations.toLocaleString('en-US')}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={isMemberActionSubmitting}
                  onClick={handleVisitSelectedMember}
                  className="w-full h-12 rounded-xl bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] hover:to-[#10b981] text-white shadow-[0_8px_22px_rgba(5,150,105,0.35)] font-black text-base cursor-pointer disabled:opacity-60"
                >
                  زيارة الميناء
                </button>

                <button
                  type="button"
                  disabled={isMemberActionSubmitting}
                  onClick={() => {
                    if (!isCurrentLeader) {
                      showToast?.('⛔ قائد القبيلة فقط يمكنه ترقية عضو إلى قائد!', 'error');
                      return;
                    }
                    if (isSelfTarget || selectedMemberActionTarget.isLeader) {
                      showToast?.('ℹ️ هذا العضو هو قائد القبيلة بالفعل.', 'info');
                      return;
                    }
                    setPendingMemberConfirm((prev) => (prev === 'promote' ? null : 'promote'));
                  }}
                  className={`w-full h-12 rounded-xl border font-bold text-base cursor-pointer disabled:opacity-60 ${
                    canPromote
                      ? 'border-[#f5c451]/60 bg-[#2b200a]/88 backdrop-blur-sm hover:bg-[#3b2c0f] text-[#ffe599]'
                      : 'border-[#e0ae4d]/40 bg-[#0d152b]/82 backdrop-blur-sm text-[#d4e1f4]'
                  }`}
                >
                  ترقية إلى قائد
                </button>

                {pendingMemberConfirm === 'promote' && canPromote && (
                  <div className="p-3.5 rounded-xl border border-[#f5c451]/60 bg-[#1e180b]/92 flex flex-col gap-2.5">
                    <div className="text-base sm:text-lg font-bold text-[#ffe599] text-center leading-relaxed">
                      هل أنت متأكد من ترقية ({selectedMemberActionTarget.name}) إلى قائد القبيلة؟ ستنتقل القيادة إليه.
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={isMemberActionSubmitting}
                        onClick={handlePromoteMemberToLeader}
                        className="flex-1 h-12 rounded-xl bg-gradient-to-l from-[#10b981] to-[#059669] text-white shadow-sm font-black text-base sm:text-lg cursor-pointer"
                      >
                        {isMemberActionSubmitting ? 'جاري التنفيذ...' : 'تأكيد الترقية'}
                      </button>
                      <button
                        type="button"
                        disabled={isMemberActionSubmitting}
                        onClick={() => setPendingMemberConfirm(null)}
                        className="flex-1 h-12 rounded-xl border border-[#e0ae4d]/45 bg-[#14203b]/90 text-[#f4f7fc] font-bold text-base sm:text-lg cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={isMemberActionSubmitting}
                  onClick={() => {
                    if (!isCurrentLeader) {
                      showToast?.('⛔ قائد القبيلة فقط يمكنه طرد الأعضاء!', 'error');
                      return;
                    }
                    if (isSelfTarget || selectedMemberActionTarget.isLeader) {
                      showToast?.('⚠️ لا يمكن طرد قائد القبيلة!', 'info');
                      return;
                    }
                    setPendingMemberConfirm((prev) => (prev === 'kick' ? null : 'kick'));
                  }}
                  className={`w-full h-12 rounded-xl border font-bold text-base cursor-pointer disabled:opacity-60 ${
                    canKick
                      ? 'border-[#f87171]/60 bg-[#3a121b]/88 backdrop-blur-sm hover:bg-[#4c1824] text-[#fecaca]'
                      : 'border-[#e0ae4d]/40 bg-[#0d152b]/82 backdrop-blur-sm text-[#d4e1f4]'
                  }`}
                >
                  طرد العضو
                </button>

                {pendingMemberConfirm === 'kick' && canKick && (
                  <div className="p-3.5 rounded-xl border border-[#f87171]/60 bg-[#2a1017]/92 flex flex-col gap-2.5">
                    <div className="text-base sm:text-lg font-bold text-[#fecaca] text-center leading-relaxed">
                      هل أنت متأكد من طرد ({selectedMemberActionTarget.name}) من القبيلة؟
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={isMemberActionSubmitting}
                        onClick={handleKickTribeMember}
                        className="flex-1 h-12 rounded-xl bg-[#dc2626] text-white font-black text-base sm:text-lg cursor-pointer"
                      >
                        {isMemberActionSubmitting ? 'جاري الطرد...' : 'تأكيد الطرد'}
                      </button>
                      <button
                        type="button"
                        disabled={isMemberActionSubmitting}
                        onClick={() => setPendingMemberConfirm(null)}
                        className="flex-1 h-12 rounded-xl border border-[#e0ae4d]/45 bg-[#14203b]/90 text-[#f4f7fc] font-bold text-base sm:text-lg cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={isMemberActionSubmitting}
                onClick={() => {
                  setSelectedMemberActionTarget(null);
                  setPendingMemberConfirm(null);
                }}
                className="w-full h-11 rounded-xl border border-[#e0ae4d]/40 bg-[#091022]/84 backdrop-blur-sm hover:bg-[#14203b]/90 text-[#e2eaf7] font-bold text-base cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
