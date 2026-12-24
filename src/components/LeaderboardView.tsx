import React, { useState, useMemo, useEffect } from 'react';
import { Anchor, ChevronLeft, ChevronRight, Search, Users, X } from 'lucide-react';
import { extractEmailUsername, resolveRealUsername } from '../utils/playerIdentity';
import { getTribeLevelFromPower, getTribeMaxMembers } from '../utils/tribeProgression';
import { listTribes } from '../services/supabaseDb';
import { TribePublicDetailsView } from './TribePublicDetailsView';
import { CLIENT_BG_LEADERBOARD_HALL, CLIENT_BRAND_NAME } from '../utils/clientThemeAssets';

export function formatCombatPower(val: number): string {
  if (!val || isNaN(val)) return '0';
  return val.toLocaleString('en-US');
}

type LeaderboardCategory = 'tribes' | 'gold' | 'gems' | 'boom';

interface LeaderboardViewProps {
  realPlayers: any[];
  tribes?: any[];
  setTribes?: React.Dispatch<React.SetStateAction<any[]>>;
  currentTribeId?: string;
  currentUser: any;
  currentGold?: number;
  currentGems?: number;
  leaderboardFilter: string;
  setLeaderboardFilter: (filter: any) => void;
  leaderboardSearchQuery: string;
  setLeaderboardSearchQuery: (query: string) => void;
  handleOpenProfile: (player: any) => void;
  onVisitHarbor?: (player: any) => void;
  setActiveTab: (tab: any) => void;
  onOpenAttacksList?: () => void;
  outgoingTribeJoinRequests?: Array<{ id: string; tribeId: string; status?: string; tribeName?: string }>;
  onJoinTribe?: (tribe: any) => Promise<boolean> | boolean;
  onCancelTribeJoin?: (req: any) => Promise<void> | void;
  language?: string;
}

const COUNTRY_NAME_MAP: Record<string, string> = {
  '🇸🇦': 'السعودية',
  '🇦🇪': 'الإمارات',
  '🇰🇼': 'الكويت',
  '🇶🇦': 'قطر',
  '🇧🇭': 'البحرين',
  '🇴🇲': 'عُمان',
  '🇪🇬': 'مصر',
  '🇯🇴': 'الأردن',
  '🇱🇧': 'لبنان',
  '🇮🇶': 'العراق',
  '🇸🇾': 'سوريا',
  '🇵🇸': 'فلسطين',
  '🇾🇪': 'اليمن',
  '🇲🇦': 'المغرب',
  '🇩🇿': 'الجزائر',
  '🇹🇳': 'تونس',
  '🇱🇾': 'ليبيا',
  '🇸🇩': 'السودان',
  '🇹🇷': 'تركيا',
  '🇺🇸': 'أمريكا',
  '🇬🇧': 'بريطانيا',
};

function getCountryLabel(flagOrName?: string): { flag: string; name: string } {
  const raw = (flagOrName || '').trim();
  if (!raw) return { flag: '🇸🇦', name: 'السعودية' };
  if (COUNTRY_NAME_MAP[raw]) {
    return { flag: raw, name: COUNTRY_NAME_MAP[raw] };
  }
  const foundFlag = Object.keys(COUNTRY_NAME_MAP).find((f) => raw.includes(f));
  if (foundFlag) {
    return { flag: foundFlag, name: COUNTRY_NAME_MAP[foundFlag] };
  }
  return { flag: '🏴‍☠️', name: raw };
}

function renderPlayerAvatar(avatar?: string, sizeClass = 'text-3xl') {
  const raw = (avatar || '').trim();
  const val = raw.startsWith('/assets/') ? raw.replace(/\.(?:png|jpe?g)$/i, '.webp') : raw;
  if (val && (val.startsWith('/') || val.startsWith('http://') || val.startsWith('https://') || val.startsWith('data:image'))) {
    return (
      <img
        src={val}
        alt="صورة القبطان"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover rounded-[inherit]"
      />
    );
  }
  return <span className={`leading-none select-none ${sizeClass}`}>{val || '⚓'}</span>;
}

const GoldCoinBadge: React.FC<{ className?: string }> = ({ className = 'w-8 h-8 sm:w-10 sm:h-10' }) => {
  const outerId = React.useId();
  const innerId = React.useId();
  return (
    <svg viewBox="0 0 36 36" className={`shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={outerId} x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <radialGradient id={innerId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="55%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#d97706" />
        </radialGradient>
      </defs>
      <circle cx="18" cy="18" r="16" fill={`url(#${outerId})`} stroke="#78350f" strokeWidth="2" />
      <circle cx="18" cy="18" r="11.5" fill={`url(#${innerId})`} stroke="#fef3c7" strokeWidth="1.6" />
      <path d="M18 11.2L20.1 15.6L25 16.2L21.4 19.6L22.3 24.4L18 22.1L13.7 24.4L14.6 19.6L11 16.2L15.9 15.6L18 11.2Z" fill="#92400e" opacity="0.6" />
    </svg>
  );
};

const TribeSquareCrest: React.FC<{ emblem?: string }> = ({ emblem }) => {
  const gradId = React.useId();
  const sym = (emblem || '⚔️').trim();
  if (sym === '⚔️' || !sym) {
    return (
      <svg viewBox="0 0 64 64" className="w-[74px] h-[74px] sm:w-[88px] sm:h-[88px] drop-shadow-[0_3px_8px_rgba(0,0,0,0.75)]" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="48%" stopColor="#dbeafe" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>
        </defs>
        <path d="M12 9L21 12L49 43L43 49L14 18L12 9Z" fill={`url(#${gradId})`} stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
        <path d="M39 51L53 37" stroke="#facc15" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M46 46L54 54" stroke="#a16207" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M52 9L43 12L15 43L21 49L50 18L52 9Z" fill={`url(#${gradId})`} stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
        <path d="M25 51L11 37" stroke="#facc15" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M18 46L10 54" stroke="#a16207" strokeWidth="4.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (sym === '⚓') {
    return (
      <svg viewBox="0 0 64 64" className="w-[74px] h-[74px] sm:w-[88px] sm:h-[88px] drop-shadow-[0_3px_8px_rgba(0,0,0,0.75)]" fill="none" aria-hidden="true">
        <circle cx="32" cy="17" r="6" stroke="#fde047" strokeWidth="4" />
        <path d="M32 23V50M20 30H44M15 39C15 49 23 53 32 53C41 53 49 49 49 39" stroke="#fde047" strokeWidth="4.2" strokeLinecap="round" />
      </svg>
    );
  }
  return <span className="text-[60px] sm:text-[72px] leading-none select-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.7)]">{sym}</span>;
};

const TRIBES_PER_PAGE = 8;

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  realPlayers,
  tribes = [],
  setTribes,
  currentTribeId = '',
  currentUser,
  currentGold = 0,
  currentGems = 0,
  leaderboardFilter,
  setLeaderboardFilter,
  leaderboardSearchQuery,
  setLeaderboardSearchQuery,
  handleOpenProfile,
  onVisitHarbor,
  setActiveTab,
  outgoingTribeJoinRequests = [],
  onJoinTribe,
  onCancelTribeJoin,
  language = 'ar',
}) => {
  const isEn = language === 'en';
  const DirChevron = isEn ? ChevronRight : ChevronLeft;
  const initialCategory: LeaderboardCategory =
    leaderboardFilter === 'tribes'
      ? 'tribes'
      : leaderboardFilter === 'gems'
      ? 'gems'
      : leaderboardFilter === 'xp' || leaderboardFilter === 'boom'
      ? 'boom'
      : 'gold';

  const [activeCategory, setActiveCategory] = useState<LeaderboardCategory>(initialCategory);
  const [tribesPage, setTribesPage] = useState<number>(0);
  const [joiningTribeId, setJoiningTribeId] = useState<string | null>(null);
  const [inspectedTribeId, setInspectedTribeId] = useState<string | null>(null);

  useEffect(() => {
    if (activeCategory !== 'tribes' || !setTribes) return;
    let cancelled = false;
    listTribes()
      .then((fresh) => {
        if (!cancelled && Array.isArray(fresh)) {
          setTribes(fresh);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeCategory, setTribes]);

  const handleSelectCategory = (cat: LeaderboardCategory) => {
    setActiveCategory(cat);
    if (cat === 'tribes') {
      setTribesPage(0);
    }
    if (cat === 'boom') {
      setLeaderboardFilter('xp');
    } else {
      setLeaderboardFilter(cat);
    }
  };

  const rankedPlayers = useMemo(() => {
    const processed = realPlayers
      .map((p, idx) => {
        const cleanUsername = resolveRealUsername(
          p.username,
          p.displayName,
          extractEmailUsername(p.email)
        );
        if (!cleanUsername) return null;

        const cleanClan = (p.tribeName || '').trim() || '-';

      const isSelf = currentUser?.uid && (p.userId === currentUser.uid || p.id === currentUser.uid);
      const goldVal = isSelf ? (typeof currentGold === 'number' ? currentGold : (p.gold || 0)) : (typeof p.gold === 'number' ? p.gold : 0);
      const gemsVal = isSelf ? (typeof currentGems === 'number' ? currentGems : (p.gems || 0)) : (typeof p.gems === 'number' ? p.gems : 0);

      const boomVal =
        typeof p.boomPoints === 'number'
          ? p.boomPoints
          : typeof p.boomScore === 'number'
          ? p.boomScore
          : typeof p.exp === 'number'
          ? p.exp
          : 0;

      const countryInfo = getCountryLabel(p.country);

      return {
        ...p,
        id: p.id || p.userId || `rp-${idx}`,
        userId: p.userId || p.id,
        username: cleanUsername,
        clan: cleanClan,
        countryFlag: countryInfo.flag,
        countryName: countryInfo.name,
        avatar: p.avatar || '⚓',
        gold: goldVal,
        gems: gemsVal,
        boom: boomVal,
        isCurrentUser: Boolean(isSelf),
      };
    }).filter((item): item is NonNullable<typeof item> => item !== null);

    processed.sort((a, b) => {
      if (activeCategory === 'gold') {
        return b.gold - a.gold || b.gems - a.gems;
      }
      if (activeCategory === 'gems') {
        return b.gems - a.gems || b.gold - a.gold;
      }
      return b.boom - a.boom || b.gold - a.gold;
    });

    return processed.map((item, idx) => ({
      ...item,
      rank: idx + 1,
    }));
  }, [realPlayers, currentUser, currentGold, currentGems, activeCategory]);

  const getMetricValue = (player: any): number => {
    if (activeCategory === 'gold') return player.gold || 0;
    if (activeCategory === 'gems') return player.gems || 0;
    return player.boom || 0;
  };

  const formatFullNumber = (val: number): string => {
    if (!val || isNaN(val)) return '0';
    return Math.floor(val).toLocaleString('en-US');
  };

  const normalizedSearch = leaderboardSearchQuery.trim().toLowerCase();
  const isSearching = normalizedSearch.length > 0;

  const rankedTribes = useMemo(() => {
    const normalized = (Array.isArray(tribes) ? tribes : [])
      .filter((t) => t && t.id && String(t.name || '').trim().length > 0)
      .map((t) => {
        const points = Math.max(0, Number(t.power ?? t.donations ?? 0) || 0);
        const level = Math.max(1, Number(t.level) || getTribeLevelFromPower(points));
        const maxMembers = Math.max(1, Number(t.maxMembers) || getTribeMaxMembers(level));
        const membersCount = Math.max(
          0,
          Number(t.membersCount ?? (Array.isArray(t.members) ? t.members.length : 0)) || 0
        );
        return {
          ...t,
          id: String(t.id),
          name: String(t.name || '').trim(),
          leaderName: resolveRealUsername(t.leaderName) || String(t.leaderName || '').trim(),
          emblem: String(t.emblem || '⚔️').trim() || '⚔️',
          points,
          level,
          maxMembers,
          membersCount,
          isMyTribe: Boolean(currentTribeId && String(t.id) === String(currentTribeId)),
        };
      });

    normalized.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.membersCount !== a.membersCount) return b.membersCount - a.membersCount;
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return aTime - bTime;
    });

    return normalized.map((item, idx) => ({
      ...item,
      rank: idx + 1,
    }));
  }, [tribes, currentTribeId]);

  const filteredTribes = useMemo(() => {
    if (!isSearching) return rankedTribes;
    return rankedTribes.filter((t) => {
      const nameMatch = t.name.toLowerCase().includes(normalizedSearch);
      const leaderMatch = t.leaderName.toLowerCase().includes(normalizedSearch);
      return nameMatch || leaderMatch;
    });
  }, [rankedTribes, isSearching, normalizedSearch]);

  const totalTribePages = Math.max(1, Math.ceil(filteredTribes.length / TRIBES_PER_PAGE));
  const safeTribesPage = Math.min(tribesPage, totalTribePages - 1);
  const pagedTribes = filteredTribes.slice(
    safeTribesPage * TRIBES_PER_PAGE,
    safeTribesPage * TRIBES_PER_PAGE + TRIBES_PER_PAGE
  );
  const tribeRangeStart = filteredTribes.length === 0 ? 0 : safeTribesPage * TRIBES_PER_PAGE + 1;
  const tribeRangeEnd = safeTribesPage * TRIBES_PER_PAGE + pagedTribes.length;

  useEffect(() => {
    setTribesPage(0);
  }, [normalizedSearch]);

  const inspectedTribe = useMemo(() => {
    if (!inspectedTribeId) return null;
    return rankedTribes.find((t) => String(t.id) === String(inspectedTribeId)) || null;
  }, [inspectedTribeId, rankedTribes]);

  const searchResults = useMemo(() => {
    if (!isSearching) return [];
    return rankedPlayers.filter((player) => {
      const nameMatch = (player.username || '').toLowerCase().includes(normalizedSearch);
      const clanMatch = player.clan && player.clan !== '-' && player.clan.toLowerCase().includes(normalizedSearch);
      const countryMatch = (player.countryName || '').toLowerCase().includes(normalizedSearch);
      return nameMatch || clanMatch || countryMatch;
    });
  }, [rankedPlayers, isSearching, normalizedSearch]);

  const top1 = rankedPlayers[0];
  const top2 = rankedPlayers[1];
  const top3 = rankedPlayers[2];
  const remainingPlayers = rankedPlayers.slice(3);

  const hideAmountValues = activeCategory === 'gold' || activeCategory === 'gems' || activeCategory === 'boom';

  const categoryMeta = {
    tribes: {
      title: isEn ? 'Alliance Rankings' : 'ترتيب التحالفات',
      subtitle: isEn ? 'Top tribes & alliances ranked by tribe points' : 'أقوى القبائل والتحالفات حسب نقاط القبيلة من الأعلى',
      columnLabel: isEn ? 'Tribe Points' : 'نقاط القبيلة',
      modalSubtitle: isEn ? 'Alliance Rankings' : 'ترتيب التحالفات',
      modalTag: isEn ? 'Alliances' : 'التحالفات',
      icon: '⚔️',
      accentText: 'text-amber-300',
      bannerBorder: 'border-amber-500/45',
      pillBorder: 'border-amber-500/55',
      pillText: 'text-amber-300',
      buttonBg: 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950',
    },
    gold: {
      title: isEn ? 'Gold Kings Ranking' : 'ترتيب ملوك الذهب',
      subtitle: isEn ? 'The richest sea captains in Coral Knights' : 'أغنى قباطنة البحار في عالم فرسان المرجان',
      columnLabel: isEn ? 'Gold Wealth' : 'ثروة الذهب',
      modalSubtitle: isEn ? 'Gold Kings Ranking' : 'ترتيب ملوك الذهب',
      modalTag: isEn ? 'Gold' : 'الذهب',
      icon: '🪙',
      accentText: 'text-amber-300',
      bannerBorder: 'border-amber-500/40',
      pillBorder: 'border-amber-500/55',
      pillText: 'text-amber-300',
      buttonBg: 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950',
    },
    gems: {
      title: isEn ? 'Gems Kings Ranking' : 'ترتيب ملوك الجواهر',
      subtitle: isEn ? 'Masters of rare crystal treasures' : 'أصحاب الكنوز الكريستالية النادرة',
      columnLabel: isEn ? 'Gems (Full Number)' : 'الجواهر (الرقم الكامل)',
      modalSubtitle: isEn ? 'Gems Kings Ranking' : 'ترتيب ملوك الجواهر',
      modalTag: isEn ? 'Gems' : 'الجواهر',
      icon: '💎',
      accentText: 'text-sky-300',
      bannerBorder: 'border-sky-500/40',
      pillBorder: 'border-sky-500/55',
      pillText: 'text-sky-300',
      buttonBg: 'bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white',
    },
    boom: {
      title: isEn ? 'BOOM Kings Ranking' : 'ترتيب ملوك التفجير BOOM',
      subtitle: isEn ? 'Most destructive commanders in naval battles' : 'أقوى القادة تدميراً في المعارك البحرية',
      columnLabel: isEn ? 'BOOM Points (Full)' : 'نقاط BOOM (الرقم الكامل)',
      modalSubtitle: isEn ? 'BOOM Kings Ranking' : 'ترتيب ملوك التفجير BOOM',
      modalTag: 'BOOM',
      icon: '🔥',
      accentText: 'text-red-400',
      bannerBorder: 'border-red-500/40',
      pillBorder: 'border-red-500/55',
      pillText: 'text-orange-400',
      buttonBg: 'bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-400 hover:to-red-500 text-white',
    },
  }[activeCategory];

  return (
    <div
      className="fixed inset-0 z-[120] w-full h-full text-slate-100 flex flex-col items-center select-none overflow-y-auto overflow-x-hidden"
      style={{
        background:
          'linear-gradient(180deg, #051c20 0%, #041517 100%)',
        direction: isEn ? 'ltr' : 'rtl',
        overscrollBehavior: 'none',
        overscrollBehaviorX: 'none',
        touchAction: 'pan-y',
      }}
    >
      {/* New Coral Citadel Hall of Champions backdrop */}
      <div
        className="fixed inset-0 pointer-events-none bg-cover bg-center"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(4, 21, 23, 0.54) 0%, rgba(4, 21, 23, 0.84) 100%), url('${CLIENT_BG_LEADERBOARD_HALL}')`,
        }}
      />

      {/* Centered Content Container - Sized generously for desktop & mobile */}
      <div
        className={`w-full ${
          activeCategory === 'tribes' ? 'max-w-[1060px]' : 'max-w-[960px]'
        } px-3.5 sm:px-6 pt-5 pb-28 flex flex-col gap-5 relative z-10`}
      >

        {/* 1. TOP HEADER BAR (Title + Live Gold & Gems Balances) */}
        <div
          className="w-full rounded-3xl border border-[#2dd4bf]/45 px-5 py-5 shadow-2xl backdrop-blur-md"
          style={{
            background: 'linear-gradient(180deg, rgba(7, 36, 41, 0.9) 0%, rgba(4, 21, 23, 0.94) 100%)',
          }}
        >
          <div className="flex flex-col items-center justify-center mb-4">
            <div className="flex items-center justify-center gap-3.5">
              <span className="text-[#ffd5bd] text-3xl sm:text-[42px] leading-tight font-black tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
                {isEn ? 'Hall of Champions' : 'قاعة أبطال المرجان'}
              </span>
              <span className="text-3xl sm:text-[42px]">🔱</span>
            </div>
            <span className="text-xs sm:text-sm font-bold text-[#99f6e4]/90 tracking-wider mt-0.5">
              {CLIENT_BRAND_NAME}
            </span>
          </div>

          <div className="grid grid-cols-[1.45fr_0.95fr] gap-3.5 sm:gap-4">
            {/* Gold Balance */}
            <div className="flex items-center justify-between gap-2.5 bg-[#041517]/90 border border-[#f07c4a]/60 rounded-2xl px-4 sm:px-5 py-3.5 shadow-inner min-w-0">
              <span dir="ltr" className="text-[#ffd5bd] font-black text-xl sm:text-[27px] leading-none tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
                {formatFullNumber(currentGold)}
              </span>
              <GoldCoinBadge className="w-8 h-8 sm:w-10 sm:h-10" />
            </div>

            {/* Gems Balance */}
            <div className="flex items-center justify-between gap-2.5 bg-[#041517]/90 border border-[#2dd4bf]/60 rounded-2xl px-4 sm:px-5 py-3.5 shadow-inner min-w-0">
              <span dir="ltr" className="text-[#5eead4] font-black text-xl sm:text-[27px] leading-none tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
                {formatFullNumber(currentGems)}
              </span>
              <span className="text-2xl sm:text-4xl shrink-0 leading-none">💎</span>
            </div>
          </div>
        </div>

        {/* 2. FOUR CATEGORY SELECTOR CARDS (تحالفك | الذهب | الجواهر | تفجير BOOM) */}
        <div className="grid grid-cols-4 gap-2 sm:gap-3.5">
          {/* Alliances / Tribes Tab */}
          <button
            type="button"
            onClick={() => handleSelectCategory('tribes')}
            className={`h-[78px] sm:h-[94px] rounded-2xl px-2 sm:px-3 flex items-center justify-center gap-1.5 sm:gap-2.5 font-black text-base sm:text-[28px] transition-all duration-150 cursor-pointer active:scale-[0.98] ${
              activeCategory === 'tribes'
                ? 'border-2 border-amber-400 text-amber-200 shadow-[0_0_25px_rgba(245,158,11,0.42)]'
                : 'border-2 border-slate-600/85 text-slate-100 hover:border-amber-500/55'
            }`}
            style={{
              background:
                activeCategory === 'tribes'
                  ? 'linear-gradient(180deg, rgba(132, 82, 12, 0.85) 0%, rgba(32, 24, 16, 0.96) 100%)'
                  : 'linear-gradient(180deg, rgba(20, 34, 56, 0.94) 0%, rgba(11, 20, 34, 0.98) 100%)',
            }}
          >
            <span className="whitespace-nowrap">{isEn ? 'Alliance' : 'تحالفك'}</span>
          </button>

          {/* Gold Tab */}
          <button
            type="button"
            onClick={() => handleSelectCategory('gold')}
            className={`h-[78px] sm:h-[94px] rounded-2xl px-2 sm:px-3 flex items-center justify-center gap-1.5 sm:gap-2.5 font-black text-base sm:text-[28px] transition-all duration-150 cursor-pointer active:scale-[0.98] ${
              activeCategory === 'gold'
                ? 'border-2 border-amber-400 text-amber-200 shadow-[0_0_25px_rgba(245,158,11,0.42)]'
                : 'border-2 border-slate-600/85 text-slate-100 hover:border-amber-500/55'
            }`}
            style={{
              background:
                activeCategory === 'gold'
                  ? 'linear-gradient(180deg, rgba(132, 82, 12, 0.85) 0%, rgba(32, 24, 16, 0.96) 100%)'
                  : 'linear-gradient(180deg, rgba(20, 34, 56, 0.94) 0%, rgba(11, 20, 34, 0.98) 100%)',
            }}
          >
            <GoldCoinBadge className="w-6 h-6 sm:w-9 sm:h-9" />
            <span className="whitespace-nowrap">{isEn ? 'Gold' : 'الذهب'}</span>
          </button>

          {/* Gems Tab */}
          <button
            type="button"
            onClick={() => handleSelectCategory('gems')}
            className={`h-[78px] sm:h-[94px] rounded-2xl px-2 sm:px-3 flex items-center justify-center gap-1.5 sm:gap-2.5 font-black text-sm sm:text-[26px] transition-all duration-150 cursor-pointer active:scale-[0.98] ${
              activeCategory === 'gems'
                ? 'border-2 border-sky-400 text-white shadow-[0_0_25px_rgba(56,189,248,0.45)]'
                : 'border-2 border-slate-600/85 text-slate-100 hover:border-sky-500/55'
            }`}
            style={{
              background:
                activeCategory === 'gems'
                  ? 'linear-gradient(180deg, rgba(20, 102, 196, 0.9) 0%, rgba(12, 46, 108, 0.96) 100%)'
                  : 'linear-gradient(180deg, rgba(20, 34, 56, 0.94) 0%, rgba(11, 20, 34, 0.98) 100%)',
            }}
          >
            <span className="text-xl sm:text-4xl shrink-0 leading-none">💎</span>
            <span className="whitespace-nowrap">{isEn ? 'Gems' : 'الجواهر'}</span>
          </button>

          {/* BOOM Tab */}
          <button
            type="button"
            onClick={() => handleSelectCategory('boom')}
            className={`h-[78px] sm:h-[94px] rounded-2xl px-2 sm:px-3 flex items-center justify-center gap-1.5 sm:gap-2.5 font-black text-sm sm:text-[23px] transition-all duration-150 cursor-pointer active:scale-[0.98] ${
              activeCategory === 'boom'
                ? 'border-2 border-red-500 text-white shadow-[0_0_25px_rgba(239,68,68,0.48)]'
                : 'border-2 border-slate-600/85 text-slate-100 hover:border-red-500/55'
            }`}
            style={{
              background:
                activeCategory === 'boom'
                  ? 'linear-gradient(180deg, rgba(175, 42, 22, 0.9) 0%, rgba(82, 16, 14, 0.96) 100%)'
                  : 'linear-gradient(180deg, rgba(20, 34, 56, 0.94) 0%, rgba(11, 20, 34, 0.98) 100%)',
            }}
          >
            <span className="text-xl sm:text-4xl shrink-0 leading-none">🔥</span>
            <div className={`flex flex-col leading-tight whitespace-nowrap ${isEn ? 'text-left' : 'text-right'}`}>
              <span>{isEn ? 'Strike' : 'تفجير'}</span>
              <span className="tracking-wider font-black">BOOM</span>
            </div>
          </button>
        </div>

        {/* 3. SECTION TITLE BANNER */}
        <div
          className={`w-full rounded-3xl border border-[#2dd4bf]/45 px-6 py-5 text-center shadow-xl backdrop-blur-md`}
          style={{
            background:
              activeCategory === 'gold' || activeCategory === 'tribes'
                ? 'linear-gradient(180deg, rgba(16, 48, 52, 0.88) 0%, rgba(4, 21, 23, 0.94) 100%)'
                : activeCategory === 'gems'
                ? 'linear-gradient(180deg, rgba(8, 46, 56, 0.88) 0%, rgba(4, 21, 23, 0.94) 100%)'
                : 'linear-gradient(180deg, rgba(56, 26, 22, 0.88) 0%, rgba(8, 22, 24, 0.94) 100%)',
          }}
        >
          <div className={`flex items-center justify-center gap-3.5 text-2xl sm:text-[38px] leading-tight font-black ${categoryMeta.accentText}`}>
            {activeCategory === 'gold' ? <GoldCoinBadge className="w-8 h-8 sm:w-10 sm:h-10" /> : <span>{categoryMeta.icon}</span>}
            <span>{categoryMeta.title}</span>
            {activeCategory === 'gold' ? <GoldCoinBadge className="w-8 h-8 sm:w-10 sm:h-10" /> : <span>{categoryMeta.icon}</span>}
          </div>
          <p className="text-lg sm:text-[23px] text-[#e6faf7] font-bold mt-2">
            {categoryMeta.subtitle}
          </p>
        </div>

        {/* 3.5 SEARCH BAR */}
        <div
          className="w-full rounded-2xl border border-[#2dd4bf]/50 bg-[#051d21]/90 backdrop-blur-md px-4 sm:px-6 py-3 sm:py-3.5 flex items-center gap-3.5 shadow-lg focus-within:border-[#f07c4a] transition-colors"
        >
          <Search className="w-7 h-7 sm:w-9 sm:h-9 text-amber-300 shrink-0" />
          <input
            type="text"
            value={leaderboardSearchQuery}
            onChange={(e) => setLeaderboardSearchQuery(e.target.value)}
            placeholder={
              activeCategory === 'tribes'
                ? (isEn ? 'Search tribe name or leader...' : 'ابحث عن اسم القبيلة أو القائد...')
                : (isEn ? 'Search captain or alliance...' : 'ابحث عن اسم القبطان أو التحالف...')
            }
            aria-label={
              activeCategory === 'tribes'
                ? (isEn ? 'Search for a tribe in alliance rankings' : 'ابحث عن قبيلة في ترتيب التحالفات')
                : (isEn ? 'Search for a player in the leaderboard' : 'ابحث عن لاعب في قائمة الترتيب')
            }
            className="w-full bg-transparent text-white placeholder:text-slate-300/80 text-xl sm:text-[27px] font-black focus:outline-none py-1.5"
          />
          {isSearching && (
            <button
              type="button"
              onClick={() => setLeaderboardSearchQuery('')}
              aria-label={isEn ? 'Clear search' : 'مسح البحث'}
              className="p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-7 h-7" />
            </button>
          )}
        </div>

        {/* 4. ALLIANCE RANKINGS OR PLAYER RANKINGS */}
        {activeCategory === 'tribes' ? (
          <div className="w-full flex flex-col gap-5">
            {/* Range Header */}
            <div className="text-center text-2xl sm:text-[34px] font-black text-[#f3cf76] tracking-wide tabular-nums drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
              {filteredTribes.length > 0
                ? (isEn ? `Rank ${tribeRangeStart} to ${tribeRangeEnd}` : `الترتيب من ${tribeRangeStart} إلى ${tribeRangeEnd}`)
                : isSearching
                ? (isEn ? `No tribes match "${leaderboardSearchQuery.trim()}"` : `لا توجد قبائل مطابقة للبحث "${leaderboardSearchQuery.trim()}"`)
                : (isEn ? 'No tribes registered yet' : 'لا توجد قبائل مسجلة حالياً')}
            </div>

            {pagedTribes.length > 0 ? (
              <div className="flex flex-col gap-4 sm:gap-5">
                {pagedTribes.map((tribe) => {
                  const isRank1 = tribe.rank === 1;
                  const isRank2 = tribe.rank === 2;
                  const isRank3 = tribe.rank === 3;
                  const cardBorder = isRank1
                    ? 'border-[#d4a84f] shadow-[0_0_24px_rgba(212,168,79,0.24)]'
                    : isRank2
                    ? 'border-[#94a3b8] shadow-[0_0_20px_rgba(148,163,184,0.18)]'
                    : isRank3
                    ? 'border-[#b86b3a] shadow-[0_0_20px_rgba(184,107,58,0.2)]'
                    : 'border-[#5a4e3f]';
                  const rankBadgeStyle = isRank1
                    ? 'bg-gradient-to-b from-[#fef08a] via-[#d99f3c] to-[#8a5713] text-[#1f1304] border-[#fde68a] shadow-[0_0_20px_rgba(250,204,21,0.58)]'
                    : isRank2
                    ? 'bg-gradient-to-b from-[#f1f5f9] via-[#94a3b8] to-[#475569] text-[#0f172a] border-[#e2e8f0] shadow-[0_0_18px_rgba(203,213,225,0.48)]'
                    : isRank3
                    ? 'bg-gradient-to-b from-[#fdba74] via-[#b45309] to-[#6b2f0b] text-[#fff7ed] border-[#fed7aa] shadow-[0_0_18px_rgba(217,119,6,0.48)]'
                    : 'bg-gradient-to-b from-[#333d4b] to-[#192029] text-[#cbd5e1] border-[#64748b] shadow-inner';

                  const myUid = String(currentUser?.uid || '').trim();
                  const isMember = Boolean(
                    tribe.isMyTribe || (myUid && Array.isArray(tribe.members) && tribe.members.includes(myUid))
                  );
                  const pendingReq = !isMember
                    ? outgoingTribeJoinRequests.find(
                        (r) => String(r.tribeId) === String(tribe.id) && r.status === 'PENDING'
                      )
                    : undefined;
                  const isFull = !isMember && tribe.membersCount >= tribe.maxMembers;
                  const isBusy = joiningTribeId === tribe.id;

                  return (
                    <div
                      key={tribe.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setInspectedTribeId(tribe.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setInspectedTribeId(tribe.id);
                        }
                      }}
                      className={`relative w-full min-h-[130px] sm:min-h-[154px] ${isEn ? 'text-left' : 'text-right'} rounded-2xl border-2 ${cardBorder} px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-3 sm:gap-5 transition-all duration-150 cursor-pointer hover:border-amber-400/95 hover:brightness-105 active:scale-[0.99]`}
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(28, 38, 56, 0.97) 0%, rgba(14, 20, 32, 0.98) 100%)',
                      }}
                    >
                      {/* Top Center Diamond Accent */}
                      <span
                        aria-hidden="true"
                        className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rotate-45 border-2 border-[#d4a84f] bg-[#2a2319]"
                      />

                      {/* Right Side (in RTL): Rank Circle + LV */}
                      <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
                        <span
                          className={`w-14 h-14 sm:w-[74px] sm:h-[74px] rounded-full border-2 font-black text-2xl sm:text-[38px] flex items-center justify-center tabular-nums shrink-0 ${rankBadgeStyle}`}
                        >
                          {tribe.rank}
                        </span>
                        <span className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-slate-900/90 border border-amber-400/40 text-lg sm:text-[25px] font-black text-amber-200 tabular-nums whitespace-nowrap shadow-inner">
                          LV {tribe.level}
                        </span>
                      </div>

                      {/* Middle: Tribe Name + Members & Points */}
                      <div className="min-w-0 flex-1 flex flex-col justify-center gap-2 sm:gap-2.5 px-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`text-2xl sm:text-[40px] leading-tight font-black truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${isMember ? 'text-amber-300' : 'text-white'}`}>
                            {tribe.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-3.5 sm:gap-5 text-base sm:text-[25px] font-black text-slate-100 tabular-nums flex-wrap">
                          <span className="inline-flex items-center gap-1.5 text-sky-200">
                            <Users className="w-5 h-5 sm:w-7 sm:h-7 text-sky-300 shrink-0" />
                            <span>
                              {tribe.membersCount}/{tribe.maxMembers}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-amber-300">
                            <span aria-hidden="true" className="text-lg sm:text-[26px] leading-none">🏅</span>
                            <span>{formatFullNumber(tribe.points)} {isEn ? 'pts' : 'نقطة'}</span>
                          </span>
                        </div>
                      </div>

                      {/* Left Side (in RTL): Join/Status Button + Framed Emblem + Chevron */}
                      <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
                        {isMember ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveTab('tribes');
                            }}
                            className="px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl border-2 border-emerald-300/85 bg-gradient-to-b from-emerald-500 to-emerald-800 hover:brightness-110 text-white font-black text-base sm:text-[24px] flex items-center gap-1.5 shadow-[0_4px_14px_rgba(16,185,129,0.38)] cursor-pointer active:scale-95 transition-all whitespace-nowrap"
                          >
                            <span>{isEn ? 'Your Tribe' : 'قبيلتك'}</span>
                            <DirChevron className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                          </button>
                        ) : pendingReq ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (!onCancelTribeJoin || isBusy) return;
                              setJoiningTribeId(tribe.id);
                              try {
                                await onCancelTribeJoin(pendingReq);
                              } finally {
                                setJoiningTribeId(null);
                              }
                            }}
                            title={isEn ? 'Tap to cancel join request' : 'اضغط لإلغاء طلب الانضمام'}
                            className="px-3 sm:px-5 py-2.5 sm:py-3 rounded-xl border-2 border-sky-300/85 bg-gradient-to-b from-sky-600 to-slate-900 hover:brightness-110 text-sky-50 font-black text-sm sm:text-[20px] shadow-lg cursor-pointer disabled:opacity-60 active:scale-95 transition-all whitespace-nowrap"
                          >
                            {isBusy ? (isEn ? 'Working...' : 'جاري...') : (isEn ? '⏳ Pending' : '⏳ بانتظار الشيخ')}
                          </button>
                        ) : isFull ? (
                          <span className="px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-xl border-2 border-slate-500/80 bg-slate-800/95 text-slate-200 font-black text-sm sm:text-[22px] whitespace-nowrap">
                            {isEn ? 'Full' : 'مكتملة'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (isBusy) return;
                              if (!onJoinTribe) {
                                setActiveTab('tribes');
                                return;
                              }
                              setJoiningTribeId(tribe.id);
                              try {
                                const joined = await onJoinTribe(tribe);
                                if (joined) {
                                  setActiveTab('tribes');
                                }
                              } finally {
                                setJoiningTribeId(null);
                              }
                            }}
                            className="px-4 sm:px-7 py-2.5 sm:py-3 rounded-xl border-2 border-[#fde68a] bg-gradient-to-b from-[#fb923c] via-[#d95809] to-[#9a3412] hover:brightness-110 text-white font-black text-base sm:text-[25px] shadow-[0_4px_16px_rgba(234,88,12,0.45)] cursor-pointer disabled:opacity-60 active:scale-95 transition-all whitespace-nowrap"
                          >
                            {isBusy ? (isEn ? 'Joining...' : 'جاري...') : (isEn ? 'Join' : 'انضمام')}
                          </button>
                        )}
                        <div
                          className="w-20 h-20 sm:w-[116px] sm:h-[116px] rounded-2xl border-2 border-[#d4a84f] shadow-[inset_0_0_20px_rgba(56,189,248,0.16),0_4px_14px_rgba(0,0,0,0.6)] flex items-center justify-center overflow-hidden shrink-0"
                          style={{
                            background: 'radial-gradient(circle at center, #2f4568 0%, #152134 72%, #0b121f 100%)',
                          }}
                        >
                          <TribeSquareCrest emblem={tribe.emblem} />
                        </div>
                        <DirChevron className="w-6 h-6 sm:w-8 sm:h-8 text-amber-200/85 shrink-0" />
                      </div>
                    </div>
                  );
                })}
                <div className="text-center text-base sm:text-[22px] text-slate-200 font-bold pt-1">
                  {isEn ? '👆 Tap any tribe to view its details and members before joining' : '👆 اضغط على أي قبيلة لعرض بياناتها وأعضائها قبل الانضمام'}
                </div>
              </div>
            ) : (
              <div className="w-full py-14 text-center bg-[#0d192b]/90 border-2 border-slate-700/70 rounded-2xl px-6 text-slate-100 font-bold text-xl sm:text-3xl">
                {isSearching
                  ? (isEn ? 'Try searching with another tribe name.' : 'جرب البحث باسم قبيلة آخر.')
                  : (isEn ? 'No tribes created yet. Create yours to lead the rankings! ⚔️' : 'لا توجد قبائل منشأة حتى الآن. أنشئ قبيلتك لتتصدر ترتيب التحالفات! ⚔️')}
              </div>
            )}

            {/* Pagination Row: السابق / التالي */}
            <div className="grid grid-cols-2 gap-4 sm:gap-5 pt-1">
              <button
                type="button"
                disabled={safeTribesPage === 0}
                onClick={() => setTribesPage((p) => Math.max(0, p - 1))}
                className="h-16 sm:h-[76px] rounded-2xl border-2 border-[#9a8158] text-2xl sm:text-[30px] font-black text-[#fff3d1] transition-opacity cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
                style={{
                  background: 'linear-gradient(180deg, #243045 0%, #121824 100%)',
                }}
              >
                {isEn ? 'Previous' : 'السابق'}
              </button>
              <button
                type="button"
                disabled={safeTribesPage + 1 >= totalTribePages}
                onClick={() => setTribesPage((p) => Math.min(totalTribePages - 1, p + 1))}
                className="h-16 sm:h-[76px] rounded-2xl border-2 border-[#9a8158] text-2xl sm:text-[30px] font-black text-[#fff3d1] transition-opacity cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
                style={{
                  background: 'linear-gradient(180deg, #243045 0%, #121824 100%)',
                }}
              >
                {isEn ? 'Next' : 'التالي'}
              </button>
            </div>
          </div>
        ) : isSearching ? (
          <div className="w-full rounded-3xl border-2 border-amber-400/45 bg-[#0d1728]/95 overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b-2 border-slate-700/65 bg-[#122036]/95 text-xl sm:text-2xl font-black text-amber-300">
              <span>{isEn ? `Search Results (${searchResults.length})` : `نتائج البحث (${searchResults.length})`}</span>
              <button
                type="button"
                onClick={() => setLeaderboardSearchQuery('')}
                className="text-base sm:text-lg text-sky-300 hover:text-sky-200 font-bold cursor-pointer"
              >
                {isEn ? 'Show Full Ranking' : 'عرض الترتيب الكامل'}
              </button>
            </div>
            <div className="divide-y-2 divide-slate-800/80">
              {searchResults.length > 0 ? (
                searchResults.map((player, idx) => (
                  <button
                    key={player.id || idx}
                    type="button"
                    onClick={() => {
                      if (!player.isCurrentUser) handleOpenProfile(player);
                    }}
                    className={`w-full flex items-center justify-between gap-5 px-6 py-6 text-right transition-colors duration-150 hover:bg-slate-800/55 active:bg-slate-800/85 cursor-pointer ${
                      player.isCurrentUser ? 'bg-amber-950/25' : ''
                    }`}
                  >
                    <div className="flex items-center gap-5 min-w-0 flex-1">
                      <div className="relative shrink-0">
                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#0b1322] border-2 border-amber-400/85 flex items-center justify-center overflow-hidden shadow-lg">
                          {renderPlayerAvatar(player.avatar, 'text-5xl sm:text-6xl')}
                        </div>
                        <span className="absolute -top-3 -right-3 min-w-[40px] h-[40px] px-2 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 font-black text-lg sm:text-xl flex items-center justify-center border-2 border-amber-100 shadow-md tabular-nums">
                          {player.rank}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-3">
                          <span className={`text-[28px] sm:text-[32px] leading-tight font-black truncate drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] ${player.isCurrentUser ? 'text-amber-300' : 'text-white'}`}>
                            {player.username}
                          </span>
                          <span className="text-2xl sm:text-3xl shrink-0">{player.countryFlag}</span>
                        </div>
                        {(player.clan && player.clan !== '-') || player.countryName ? (
                          <div className="text-lg sm:text-xl text-sky-200/85 font-bold truncate mt-1">
                            {player.clan && player.clan !== '-' ? player.clan : player.countryName}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </button>
                ))
              ) : (
                <div className="py-12 px-6 text-center text-xl sm:text-2xl text-slate-300 font-bold">
                  {isEn
                    ? `No captain matches "${leaderboardSearchQuery.trim()}" in this ranking.`
                    : `لا يوجد قبطان يطابق "${leaderboardSearchQuery.trim()}" في الترتيب حالياً.`}
                </div>
              )}
            </div>
            <div className="px-5 py-3.5 border-t-2 border-slate-800/80 bg-[#0a1322]/95 text-center text-sm sm:text-base text-slate-300 font-bold">
              {isEn ? '👆 Tap any player to visit their harbor' : '👆 اضغط على أي لاعب لزيارة مينائه'}
            </div>
          </div>
        ) : (
        <>
        {rankedPlayers.length > 0 ? (
          activeCategory === 'gold' ? (
            /* GOLD LAYOUT: 3 Stacked Full-Width Cards so huge exact gold numbers fit cleanly & prominently */
            <div className="flex flex-col gap-4">
              {/* Rank #1 Card */}
              {top1 && (
                <button
                  type="button"
                  onClick={() => {
                    if (!top1.isCurrentUser) handleOpenProfile(top1);
                  }}
                  className="w-full text-right rounded-3xl border-2 border-amber-400/80 p-5 sm:p-6 transition-transform duration-150 hover:scale-[1.01] active:scale-[0.99] cursor-pointer shadow-[0_8px_28px_rgba(245,158,11,0.22)]"
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(72, 48, 14, 0.88) 0%, rgba(20, 28, 44, 0.96) 65%, rgba(14, 22, 36, 0.98) 100%)',
                  }}
                >
                  <div className="flex items-center justify-between gap-5">
                    <div className="flex items-center gap-5 min-w-0 flex-1">
                      <div className="relative shrink-0">
                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#0b1322] border-2 border-amber-400/85 flex items-center justify-center overflow-hidden shadow-lg">
                          {renderPlayerAvatar(top1.avatar, 'text-5xl sm:text-6xl')}
                        </div>
                        <span className="absolute -top-2.5 -right-2.5 w-9 h-9 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 font-black text-lg flex items-center justify-center border-2 border-amber-100 shadow-md">
                          1
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-3">
                          <span className="text-[36px] sm:text-[42px] leading-tight font-black text-white truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                            {top1.username}
                          </span>
                          <span className="text-3xl shrink-0">{top1.countryFlag}</span>
                        </div>
                        <div className="text-xl sm:text-2xl font-black text-amber-300 mt-1.5 flex items-center gap-2">
                          <span>👑</span>
                          <span>{isEn ? 'Gold Champion #1' : 'ملك الذهب الأول'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              )}

              {/* Rank #2 Card */}
              {top2 && (
                <button
                  type="button"
                  onClick={() => {
                    if (!top2.isCurrentUser) handleOpenProfile(top2);
                  }}
                  className={`w-full ${isEn ? 'text-left' : 'text-right'} rounded-3xl border-2 border-slate-400/50 px-6 py-5 flex items-center justify-between gap-5 transition-transform duration-150 hover:scale-[1.01] active:scale-[0.99] cursor-pointer shadow-xl`}
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(34, 46, 66, 0.88) 0%, rgba(14, 23, 38, 0.96) 100%)',
                  }}
                >
                  <div className="flex items-center gap-5 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#0b1322] border-2 border-slate-300/65 flex items-center justify-center overflow-hidden">
                        {renderPlayerAvatar(top2.avatar, 'text-4xl sm:text-5xl')}
                      </div>
                      <span className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-gradient-to-b from-slate-200 to-slate-400 text-slate-950 font-black text-base flex items-center justify-center border-2 border-white shadow">
                        2
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-3">
                        <span className="text-[32px] sm:text-[36px] leading-tight font-black text-white truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                          {top2.username}
                        </span>
                        <span className="text-2xl shrink-0">{top2.countryFlag}</span>
                      </div>
                      <div className="text-lg sm:text-xl font-bold text-slate-200 mt-1">{isEn ? 'Silver Runner-Up' : 'الوصيف الفضي'}</div>
                    </div>
                  </div>
                </button>
              )}

              {/* Rank #3 Card */}
              {top3 && (
                <button
                  type="button"
                  onClick={() => {
                    if (!top3.isCurrentUser) handleOpenProfile(top3);
                  }}
                  className={`w-full ${isEn ? 'text-left' : 'text-right'} rounded-3xl border-2 border-amber-700/70 px-6 py-5 flex items-center justify-between gap-5 transition-transform duration-150 hover:scale-[1.01] active:scale-[0.99] cursor-pointer shadow-xl`}
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(62, 34, 18, 0.85) 0%, rgba(14, 22, 36, 0.96) 100%)',
                  }}
                >
                  <div className="flex items-center gap-5 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#0b1322] border-2 border-amber-600/75 flex items-center justify-center overflow-hidden">
                        {renderPlayerAvatar(top3.avatar, 'text-4xl sm:text-5xl')}
                      </div>
                      <span className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-gradient-to-b from-amber-500 to-amber-800 text-amber-50 font-black text-base flex items-center justify-center border-2 border-amber-300 shadow">
                        3
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-3">
                        <span className="text-[32px] sm:text-[36px] leading-tight font-black text-white truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                          {top3.username}
                        </span>
                        <span className="text-2xl shrink-0">{top3.countryFlag}</span>
                      </div>
                      <div className="text-lg sm:text-xl font-bold text-amber-300 mt-1">{isEn ? 'Bronze Place' : 'المركز البرونزي'}</div>
                    </div>
                  </div>
                </button>
              )}
            </div>
          ) : (
            /* GEMS & BOOM LAYOUT: 3-Column Podium (#2 Right, #1 Elevated Center with Crown, #3 Left in RTL) */
            <div className="grid grid-cols-3 gap-3.5 sm:gap-5 items-end pt-4">
              {/* Column 1 (Right in RTL): Rank #2 */}
              {top2 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!top2.isCurrentUser) handleOpenProfile(top2);
                  }}
                  className={`rounded-3xl border-2 border-slate-400/55 p-3.5 sm:p-4 flex flex-col items-center ${
                    hideAmountValues ? 'justify-center gap-2 min-h-[175px] sm:min-h-[195px]' : 'justify-between min-h-[215px] sm:min-h-[235px]'
                  } transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] cursor-pointer shadow-xl`}
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(28, 42, 66, 0.94) 0%, rgba(12, 21, 36, 0.98) 100%)',
                  }}
                >
                  <div className="relative flex flex-col items-center mt-1">
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#091220] border-2 border-slate-300/75 flex items-center justify-center overflow-hidden shadow-md">
                      {renderPlayerAvatar(top2.avatar, 'text-4xl sm:text-5xl')}
                    </div>
                    <span className="-mt-3.5 w-8 h-8 rounded-full bg-slate-200 text-slate-950 font-black text-base flex items-center justify-center border-2 border-white shadow">
                      2
                    </span>
                  </div>

                  <span className="text-[26px] sm:text-[30px] leading-snug font-black text-white text-center line-clamp-2 break-words w-full my-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                    {top2.username}
                  </span>

                  {!hideAmountValues && (
                    <div className={`w-full rounded-xl bg-[#08101d] border-2 ${categoryMeta.pillBorder} px-2.5 py-2 flex items-center justify-center gap-1.5`}>
                      <span className={`text-base sm:text-xl font-black tabular-nums truncate ${categoryMeta.pillText}`}>
                        {formatFullNumber(getMetricValue(top2))}
                      </span>
                      <span className="text-base sm:text-lg shrink-0">{categoryMeta.icon}</span>
                    </div>
                  )}
                </button>
              ) : (
                <div />
              )}

              {/* Column 2 (Center): Rank #1 Elevated */}
              {top1 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!top1.isCurrentUser) handleOpenProfile(top1);
                  }}
                  className={`rounded-3xl border-2 ${
                    activeCategory === 'boom' ? 'border-red-500/85 shadow-[0_0_28px_rgba(239,68,68,0.32)]' : 'border-amber-400/85 shadow-[0_0_28px_rgba(245,158,11,0.28)]'
                  } p-4 sm:p-5 flex flex-col items-center ${
                    hideAmountValues ? 'justify-center gap-3 min-h-[225px] sm:min-h-[250px]' : 'justify-between min-h-[250px] sm:min-h-[275px]'
                  } transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] cursor-pointer relative`}
                  style={{
                    background:
                      activeCategory === 'boom'
                        ? 'linear-gradient(180deg, rgba(68, 22, 24, 0.96) 0%, rgba(16, 20, 34, 0.98) 100%)'
                        : 'linear-gradient(180deg, rgba(22, 56, 98, 0.96) 0%, rgba(12, 24, 42, 0.98) 100%)',
                  }}
                >
                  <div className="relative flex flex-col items-center">
                    <span className="text-4xl sm:text-5xl leading-none mb-1 drop-shadow">👑</span>
                    <div
                      className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#091220] border-2 ${
                        activeCategory === 'boom' ? 'border-red-400' : 'border-amber-400'
                      } flex items-center justify-center overflow-hidden shadow-lg`}
                    >
                      {renderPlayerAvatar(top1.avatar, 'text-5xl sm:text-6xl')}
                    </div>
                    <span className="-mt-4 w-9 h-9 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 font-black text-lg flex items-center justify-center border-2 border-amber-100 shadow">
                      1
                    </span>
                  </div>

                  <span className="text-[28px] sm:text-[34px] leading-snug font-black text-white text-center line-clamp-2 break-words w-full my-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                    {top1.username}
                  </span>

                  {!hideAmountValues && (
                    <div className={`w-full rounded-xl bg-[#08101d] border-2 ${categoryMeta.pillBorder} px-3 py-2 flex items-center justify-center gap-1.5`}>
                      <span className={`text-lg sm:text-2xl font-black tabular-nums truncate ${categoryMeta.pillText}`}>
                        {formatFullNumber(getMetricValue(top1))}
                      </span>
                      <span className="text-lg sm:text-xl shrink-0">{categoryMeta.icon}</span>
                    </div>
                  )}
                </button>
              ) : (
                <div />
              )}

              {/* Column 3 (Left in RTL): Rank #3 */}
              {top3 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!top3.isCurrentUser) handleOpenProfile(top3);
                  }}
                  className={`rounded-3xl border-2 border-amber-700/70 p-3.5 sm:p-4 flex flex-col items-center ${
                    hideAmountValues ? 'justify-center gap-2 min-h-[175px] sm:min-h-[195px]' : 'justify-between min-h-[215px] sm:min-h-[235px]'
                  } transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] cursor-pointer shadow-xl`}
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(52, 30, 18, 0.94) 0%, rgba(14, 21, 34, 0.98) 100%)',
                  }}
                >
                  <div className="relative flex flex-col items-center mt-1">
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#091220] border-2 border-amber-600/80 flex items-center justify-center overflow-hidden shadow-md">
                      {renderPlayerAvatar(top3.avatar, 'text-4xl sm:text-5xl')}
                    </div>
                    <span className="-mt-3.5 w-8 h-8 rounded-full bg-amber-700 text-amber-100 font-black text-base flex items-center justify-center border-2 border-amber-400 shadow">
                      3
                    </span>
                  </div>

                  <span className="text-[26px] sm:text-[30px] leading-snug font-black text-white text-center line-clamp-2 break-words w-full my-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                    {top3.username}
                  </span>

                  {!hideAmountValues && (
                    <div className={`w-full rounded-xl bg-[#08101d] border-2 ${categoryMeta.pillBorder} px-2.5 py-2 flex items-center justify-center gap-1.5`}>
                      <span className={`text-base sm:text-xl font-black tabular-nums truncate ${categoryMeta.pillText}`}>
                        {formatFullNumber(getMetricValue(top3))}
                      </span>
                      <span className="text-base sm:text-lg shrink-0">{categoryMeta.icon}</span>
                    </div>
                  )}
                </button>
              ) : (
                <div />
              )}
            </div>
          )
        ) : (
          <div className="w-full py-12 text-center bg-[#0d192b]/90 border-2 border-slate-700/70 rounded-3xl px-5 text-slate-200 font-bold text-lg sm:text-xl">
            {isEn
              ? 'No accounts registered in this ranking yet. Be the first captain to take the lead! ⚓'
              : 'لا توجد حسابات مسجلة في هذا الترتيب حالياً. كن أول قبطان يعتلي الصدارة! ⚓'}
          </div>
        )}

        {/* 5. PLAYERS TABLE (#4 and below) */}
        <div className="w-full rounded-3xl border-2 border-slate-700/75 bg-[#0d1728]/95 overflow-hidden shadow-2xl">
          {/* Header Row */}
          <div className="flex items-center justify-between px-6 py-4 border-b-2 border-slate-700/65 bg-[#122036]/95 text-xl sm:text-2xl font-black text-slate-100">
            <div className="flex items-center gap-3">
              <span>{isEn ? 'Player' : 'اللاعب'}</span>
            </div>
            {!hideAmountValues && <span>{categoryMeta.columnLabel}</span>}
          </div>

          {/* Player Rows */}
          <div className="divide-y-2 divide-slate-800/80">
            {remainingPlayers.length > 0 ? (
              remainingPlayers.slice(0, 50).map((player, idx) => {
                const rank = idx + 4;
                const metricVal = getMetricValue(player);
                return (
                  <button
                    key={player.id || idx}
                    type="button"
                    onClick={() => {
                      if (!player.isCurrentUser) handleOpenProfile(player);
                    }}
                    className={`w-full flex items-center justify-between gap-5 px-6 py-6 text-right transition-colors duration-150 hover:bg-slate-800/55 active:bg-slate-800/85 cursor-pointer ${
                      player.isCurrentUser ? 'bg-amber-950/25' : ''
                    }`}
                  >
                    <div className="flex items-center gap-5 min-w-0 flex-1">
                      <div className="relative shrink-0">
                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#0b1322] border-2 border-amber-400/85 flex items-center justify-center overflow-hidden shadow-lg">
                          {renderPlayerAvatar(player.avatar, 'text-5xl sm:text-6xl')}
                        </div>
                        <span className="absolute -top-3 -right-3 min-w-[40px] h-[40px] px-2 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 font-black text-lg sm:text-xl flex items-center justify-center border-2 border-amber-100 shadow-md tabular-nums">
                          {rank}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-3">
                          <span className={`text-[28px] sm:text-[32px] leading-tight font-black truncate drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] ${player.isCurrentUser ? 'text-amber-300' : 'text-white'}`}>
                            {player.username}
                          </span>
                          <span className="text-2xl sm:text-3xl shrink-0">{player.countryFlag}</span>
                        </div>
                        {(player.clan && player.clan !== '-') || player.countryName ? (
                          <div className="text-lg sm:text-xl text-sky-200/85 font-bold truncate mt-1">
                            {player.clan && player.clan !== '-' ? player.clan : player.countryName}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {!hideAmountValues && (
                      <div className={`rounded-2xl bg-[#091220] border-2 ${categoryMeta.pillBorder} px-4 py-2 flex items-center gap-2 shrink-0 max-w-[52%]`}>
                        <span className={`text-base sm:text-xl font-black tabular-nums truncate ${categoryMeta.pillText}`}>
                          {formatFullNumber(metricVal)}
                        </span>
                        <span className="text-lg sm:text-xl shrink-0">{categoryMeta.icon}</span>
                      </div>
                    )}
                  </button>
                );
              })
            ) : (
              <div className="py-7 px-5 text-center text-base sm:text-lg text-slate-400 font-bold">
                {rankedPlayers.length > 0
                  ? (isEn ? 'All registered players are displayed in the top 3 above.' : 'جميع اللاعبين المسجلين معروضون في المراكز الثلاثة الأولى أعلاه.')
                  : (isEn ? 'No other players in this category yet.' : 'لا يوجد لاعبون آخرون في هذا التصنيف حالياً.')}
              </div>
            )}
          </div>

          {/* Table Hint Footer */}
          <div className="px-5 py-3.5 border-t-2 border-slate-800/80 bg-[#0a1322]/95 text-center text-sm sm:text-base text-slate-300 font-bold">
            {isEn ? '👆 Tap any player to visit their harbor' : '👆 اضغط على أي لاعب لزيارة مينائه'}
          </div>
        </div>
        </>
        )}

        {/* 6. BOTTOM RETURN TO HARBOR BUTTON */}
        <div className="w-full pt-2 flex justify-center">
          {activeCategory === 'tribes' ? (
            <button
              type="button"
              onClick={() => setActiveTab('harbor')}
              className="w-full max-w-[380px] h-16 sm:h-[76px] px-8 rounded-2xl font-black text-2xl sm:text-[34px] text-[#f3cf76] border-2 border-[#d4a84f] shadow-[0_8px_24px_rgba(0,0,0,0.65)] hover:brightness-110 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center"
              style={{
                background: 'linear-gradient(180deg, #243045 0%, #111826 100%)',
              }}
            >
              {isEn ? 'Back' : 'عودة'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('harbor')}
              className="w-full py-4 sm:py-5 px-6 rounded-2xl font-black text-xl sm:text-2xl text-white border-2 border-sky-400/55 bg-[#132033]/95 hover:bg-[#1a2c46] transition-all active:scale-[0.99] cursor-pointer flex items-center justify-center gap-3 shadow-2xl"
            >
              <Anchor className="w-7 h-7 sm:w-8 sm:h-8 text-sky-400" />
              <span>{isEn ? 'Close & Return to Harbor' : 'إغلاق والعودة للميناء'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 7. FULL-SCREEN TRIBE DETAILS VIEW (بيانات القبيلة + الأعضاء قبل الانضمام) */}
      {inspectedTribe && (
        <TribePublicDetailsView
          tribe={inspectedTribe}
          tribes={tribes}
          setTribes={setTribes}
          realPlayers={realPlayers}
          currentUser={currentUser}
          currentTribeId={currentTribeId}
          outgoingTribeJoinRequests={outgoingTribeJoinRequests}
          onJoinTribe={onJoinTribe}
          onCancelTribeJoin={onCancelTribeJoin}
          onOpenMyTribe={() => setActiveTab('tribes')}
          onVisitPlayerHarbor={(player) => {
            if (onVisitHarbor) {
              onVisitHarbor(player);
            } else {
              handleOpenProfile(player);
            }
          }}
          onClose={() => setInspectedTribeId(null)}
          zIndex={160}
        />
      )}
    </div>
  );
};
