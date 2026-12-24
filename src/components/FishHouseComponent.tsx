import React, { useState, useMemo, useEffect } from 'react';
import {
  getFishHouseImageUrl,
  getFishHouseCapacity,
  getFishHouseUpgradeCost,
  getFishImageUrl,
  formatFishHouseUpgradeDuration,
  getFishHouseSkipGemCost,
  getLiveFishMarketQuote,
  getMarketWindowInfo,
  getSubmarineMarketWindowInfo,
  getAllMarketFishQuotes,
  getSubmarineMarketFishQuotes,
  formatMarketPrice,
  getFishUnitPrice,
  FISH_FREEZE_CARD_ICON,
  GOLD_COIN_ICON,
  WAREHOUSE_BG,
} from '../data';
import { CLIENT_BRAND_NAME, CLIENT_BG_WAREHOUSE_VAULT, getClientFishDisplayName } from '../utils/clientThemeAssets';
import { FishStorageUpgradeState, FishFreshnessState } from '../types';
import { formatFishingCountdown } from '../utils/fishingTimer';
import { preloadImageBatch } from '../utils/imagePreloader';
import {
  computeFishFreshnessMetrics,
  applyFreshnessToGoldValue,
  createDefaultFishFreshnessState,
  activateFishFreezeCard,
} from '../utils/fishFreshness';
import FishSaleResultModal, { FishSaleReceiptData } from './FishSaleResultModal';

interface FishHouseComponentProps {
  userLevel: number;
  fishStorageUpgrade?: FishStorageUpgradeState | null;
  fishFreshnessState?: FishFreshnessState | null;
  freezeCardCount?: number;
  gold: number;
  gems?: number;
  redGems?: number;
  fishInventory: Record<string, number>;
  onUpgrade: () => void;
  onSkipUpgrade?: () => void;
  onToggleFreezeFish?: () => void;
  onActivateFreezeCard?: () => void;
  onSellFish: (fishName: string, amount: number, totalGold: number) => void;
  onSellAllFish?: (totalGold: number) => void;
  onClose: () => void;
}

export const getFishHouseData = (level: number) => {
  const currentLevel = Math.max(1, Math.min(Number(level) || 1, 31));
  const capacity = getFishHouseCapacity(currentLevel);
  const imageUrl = getFishHouseImageUrl(currentLevel);
  const isMaxLevel = currentLevel >= 31;
  const cost = isMaxLevel ? 0 : getFishHouseUpgradeCost(currentLevel + 1);

  return {
    level: currentLevel,
    capacity,
    cost,
    imageUrl,
    isMaxLevel,
    nextCapacity: isMaxLevel ? capacity : getFishHouseCapacity(currentLevel + 1),
    durationText: isMaxLevel ? '' : formatFishHouseUpgradeDuration(currentLevel + 1),
  };
};

// RTL-safe countdown formatter (prevents "4ي 23:23:34" from flipping into "423:23:34 ي" inside dir="ltr")
const renderRtlSafeCountdown = (ms: number) => {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hms = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  if (days > 0) {
    const dayLabel = days === 1 ? 'يوم' : days === 2 ? 'يومان' : days <= 10 ? `${days} أيام` : `${days} يوماً`;
    return (
      <span className="inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap" dir="rtl">
        <span>{dayLabel}</span>
        <span className="opacity-70">•</span>
        <span dir="ltr" className="font-mono">
          {hms}
        </span>
      </span>
    );
  }
  return (
    <span dir="ltr" className="font-mono tabular-nums whitespace-nowrap">
      {hms}
    </span>
  );
};

// Visual characteristics for each fish card matching the royal warehouse aesthetic
const getFishVisualSpec = (name: string) => {
  const n = name.trim();
  if (n.includes('برق')) {
    return {
      symbol: '⚡🐟',
      rarity: 'أسطوري' as const,
      rarityStyle: 'bg-purple-900/90 border border-purple-400 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.7)]',
      cardBorder: 'border-2 border-purple-500 shadow-[0_0_18px_rgba(168,85,247,0.45)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(147, 51, 234, 0.35) 0%, rgba(10, 15, 35, 0.95) 75%)',
    };
  }
  if (n.includes('نار')) {
    return {
      symbol: '🔥🐟',
      rarity: 'أسطوري' as const,
      rarityStyle: 'bg-purple-900/90 border border-purple-400 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.7)]',
      cardBorder: 'border-2 border-purple-500 shadow-[0_0_18px_rgba(168,85,247,0.45)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(220, 38, 38, 0.35) 0%, rgba(20, 10, 25, 0.95) 75%)',
    };
  }
  if (n.includes('ذهبي') || n.includes('تنين')) {
    return {
      symbol: '👑🐉',
      rarity: 'أسطوري' as const,
      rarityStyle: 'bg-purple-900/90 border border-purple-400 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.7)]',
      cardBorder: 'border-2 border-purple-500 shadow-[0_0_18px_rgba(168,85,247,0.45)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(234, 179, 8, 0.35) 0%, rgba(20, 15, 30, 0.95) 75%)',
    };
  }
  if (n.includes('جليدي')) {
    return {
      symbol: '❄️🐉',
      rarity: 'أسطوري' as const,
      rarityStyle: 'bg-purple-900/90 border border-purple-400 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.7)]',
      cardBorder: 'border-2 border-purple-500 shadow-[0_0_18px_rgba(168,85,247,0.45)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(6, 182, 212, 0.35) 0%, rgba(10, 20, 40, 0.95) 75%)',
    };
  }
  if (n.includes('أزرق') && n.includes('حوت') || n.includes('حوت') || n.includes('أسطوري')) {
    return {
      symbol: '🐋',
      rarity: 'أسطوري' as const,
      rarityStyle: 'bg-purple-900/90 border border-purple-400 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.7)]',
      cardBorder: 'border-2 border-purple-500 shadow-[0_0_18px_rgba(168,85,247,0.45)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(59, 130, 246, 0.35) 0%, rgba(10, 15, 35, 0.95) 75%)',
    };
  }
  if (n.includes('سمكة الأعماق') || n.includes('شيطان البحر') || n.includes('الشيطان البحري')) {
    return {
      symbol: n.includes('شيطان') ? '🦈' : '🐡',
      rarity: 'ملحمي' as const,
      rarityStyle: 'bg-indigo-900/90 border border-indigo-400 text-indigo-200 shadow-[0_0_10px_rgba(99,102,241,0.7)]',
      cardBorder: 'border-2 border-indigo-500 shadow-[0_0_18px_rgba(99,102,241,0.45)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(99, 102, 241, 0.32) 0%, rgba(10, 15, 35, 0.95) 75%)',
    };
  }
  if (n.includes('قمر') || n.includes('أحمر')) {
    return {
      symbol: '🐠',
      rarity: 'نادر' as const,
      rarityStyle: 'bg-sky-600/90 border border-sky-300 text-white shadow-[0_0_8px_rgba(56,189,248,0.6)]',
      cardBorder: 'border-2 border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.35)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(239, 68, 68, 0.25) 0%, rgba(5, 20, 45, 0.95) 75%)',
    };
  }
  if (n.includes('قرش') || n.includes('مارلن') || n.includes('براكودا')) {
    return {
      symbol: '🦈',
      rarity: 'نادر' as const,
      rarityStyle: 'bg-sky-600/90 border border-sky-300 text-white shadow-[0_0_8px_rgba(56,189,248,0.6)]',
      cardBorder: 'border-2 border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.35)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(14, 165, 233, 0.25) 0%, rgba(3, 20, 45, 0.95) 75%)',
    };
  }
  if (n.includes('سيف')) {
    return {
      symbol: '🗡️🦈',
      rarity: 'نادر' as const,
      rarityStyle: 'bg-sky-600/90 border border-sky-300 text-white shadow-[0_0_8px_rgba(56,189,248,0.6)]',
      cardBorder: 'border-2 border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.35)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(14, 165, 233, 0.25) 0%, rgba(3, 20, 45, 0.95) 75%)',
    };
  }
  if (n.includes('شفنين')) {
    return {
      symbol: '🌊🐡',
      rarity: 'نادر' as const,
      rarityStyle: 'bg-sky-600/90 border border-sky-300 text-white shadow-[0_0_8px_rgba(56,189,248,0.6)]',
      cardBorder: 'border-2 border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.35)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(6, 182, 212, 0.25) 0%, rgba(3, 20, 45, 0.95) 75%)',
    };
  }
  if (n.includes('صفراء') || n.includes('ذهب')) {
    return {
      symbol: '🐟',
      rarity: 'نادر' as const,
      rarityStyle: 'bg-sky-600/90 border border-sky-300 text-white shadow-[0_0_8px_rgba(56,189,248,0.6)]',
      cardBorder: 'border-2 border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.35)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(234, 179, 8, 0.25) 0%, rgba(3, 20, 45, 0.95) 75%)',
    };
  }
  if (n.includes('هامور')) {
    return {
      symbol: '🐠',
      rarity: 'عادي' as const,
      rarityStyle: 'bg-slate-800/90 border border-slate-500 text-slate-200',
      cardBorder: 'border border-sky-500/40 hover:border-sky-400 shadow-[0_4px_12px_rgba(0,0,0,0.6)]',
      bgGlow: 'radial-gradient(circle at 50% 30%, rgba(51, 65, 85, 0.3) 0%, rgba(4, 15, 30, 0.95) 75%)',
    };
  }
  return {
    symbol: '🐟',
    rarity: 'عادي' as const,
    rarityStyle: 'bg-slate-800/90 border border-slate-500 text-slate-200',
    cardBorder: 'border border-sky-500/40 hover:border-sky-400 shadow-[0_4px_12px_rgba(0,0,0,0.6)]',
    bgGlow: 'radial-gradient(circle at 50% 30%, rgba(14, 165, 233, 0.15) 0%, rgba(4, 15, 30, 0.95) 75%)',
  };
};

const FishHouseComponent: React.FC<FishHouseComponentProps> = ({ 
  userLevel, 
  fishStorageUpgrade = null,
  fishFreshnessState = null,
  freezeCardCount = 0,
  gold = 0,
  fishInventory = {},
  onUpgrade,
  onSkipUpgrade,
  onToggleFreezeFish,
  onActivateFreezeCard,
  onSellFish,
  onSellAllFish,
  onClose
}) => {
  const building = getFishHouseData(userLevel);
  const [timerNow, setTimerNow] = useState<number>(() => Date.now());
  const [selectedFish, setSelectedFish] = useState<string | null>(null);
  const [sellAmount, setSellAmount] = useState<number>(0);
  const [localFreshnessState, setLocalFreshnessState] = useState<FishFreshnessState>(() =>
    createDefaultFishFreshnessState()
  );
  const [showConfirmUpgrade, setShowConfirmUpgrade] = useState<boolean>(false);
  const [showConfirmSellAll, setShowConfirmSellAll] = useState<boolean>(false);
  const [showMarketBoard, setShowMarketBoard] = useState<boolean>(false);
  const [marketSearch, setMarketSearch] = useState<string>('');
  const [showReceipt, setShowReceipt] = useState<boolean>(false);

  // Live 1-second tick for both twice-daily market reset (08:00 & 22:00) and Fish House upgrade timer
  useEffect(() => {
    setTimerNow(Date.now());
    const interval = setInterval(() => {
      if (!document.hidden) {
        setTimerNow(Date.now());
      }
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const marketWindow = useMemo(() => getMarketWindowInfo(timerNow, 6), [timerNow]);
  const marketWindowKey = marketWindow.windowKey;
  const submarineWindow = useMemo(() => getSubmarineMarketWindowInfo(timerNow, 6), [timerNow]);
  const submarineWindowKey = submarineWindow.windowKey;

  const [receiptData, setReceiptData] = useState<FishSaleReceiptData | null>(null);

  // Filter available fish strictly from actual inventory. If empty, it remains empty!
  const displayInventory = useMemo(() => {
    const validItems: Record<string, number> = {};
    if (fishInventory && typeof fishInventory === 'object') {
      Object.entries(fishInventory).forEach(([name, count]) => {
        if (typeof count === 'number' && count > 0) {
          validItems[name] = count;
        }
      });
    }
    return validItems;
  }, [fishInventory]);

  const totalFishCount = useMemo(() => {
    return Object.values(displayInventory).reduce((sum: number, val: number) => sum + val, 0);
  }, [displayInventory]);

  const effectiveFreshnessState = fishFreshnessState ?? localFreshnessState;
  const freshnessMetrics = useMemo(
    () => computeFishFreshnessMetrics(effectiveFreshnessState, totalFishCount, timerNow),
    [effectiveFreshnessState, totalFishCount, timerNow]
  );
  const isFrozen = freshnessMetrics.isFrozen;

  const handleToggleFreeze = () => {
    if (onActivateFreezeCard) {
      onActivateFreezeCard();
    } else if (onToggleFreezeFish) {
      onToggleFreezeFish();
    } else {
      setLocalFreshnessState((prev) => activateFishFreezeCard(prev, totalFishCount, Date.now()));
    }
  };

  useEffect(() => {
    const urls: string[] = [
      WAREHOUSE_BG,
      building.imageUrl,
      ...Object.keys(displayInventory).slice(0, 8).map((name) => getFishImageUrl(name)),
    ].filter((u): u is string => Boolean(u));
    preloadImageBatch(urls, 3, 'auto');
  }, [building.imageUrl, displayInventory]);

  // Live market price lookup synced to surge hours (08:00-09:00 AM & 10:00-11:00 PM)
  const getFishQuote = (name: string) => getLiveFishMarketQuote(name, undefined, timerNow);

  const getFishUnitVal = (name: string) => getFishUnitPrice(name, undefined, timerNow);

  // Total value for selling all fish in storage (recalculates on market window transition & freshness decay)
  const grossSellAllValue = useMemo(() => {
    return Object.entries(displayInventory).reduce((sum: number, [name, count]) => {
      return sum + Math.round((Number(count) || 0) * getFishUnitPrice(name, undefined, timerNow));
    }, 0);
  }, [displayInventory, marketWindowKey]);

  const sellAllPayout = useMemo(
    () => applyFreshnessToGoldValue(grossSellAllValue, freshnessMetrics.freshnessPct),
    [grossSellAllValue, freshnessMetrics.freshnessPct]
  );
  const totalSellAllValue = sellAllPayout.netGold;
  const sellAllPenalty = sellAllPayout.freshnessPenalty;

  const selectedQuote = useMemo(() => {
    if (!selectedFish) return null;
    return getLiveFishMarketQuote(selectedFish, undefined, timerNow, 15);
  }, [selectedFish, marketWindowKey, submarineWindowKey]);

  const allMarketQuotes = useMemo(() => {
    if (!showMarketBoard) return [];
    const list = getAllMarketFishQuotes(timerNow);
    const q = marketSearch.trim();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.name.includes(q) ||
        getClientFishDisplayName(item.name).includes(q) ||
        (item.shipLevelHint !== undefined && String(item.shipLevelHint).includes(q))
    );
  }, [showMarketBoard, marketWindowKey, marketSearch]);

  const submarineMarketQuotes = useMemo(() => {
    if (!showMarketBoard) return [];
    const list = getSubmarineMarketFishQuotes(timerNow);
    const q = marketSearch.trim();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.name.includes(q) ||
        getClientFishDisplayName(item.name).includes(q) ||
        item.tierLabel.includes(q) ||
        (item.shipLevelHint !== undefined && String(item.shipLevelHint).includes(q))
    );
  }, [showMarketBoard, submarineWindowKey, marketSearch]);

  // Handle clicking on a fish card to open Market Detail view
  const handleSelectFish = (fishName: string) => {
    const count = displayInventory[fishName] || 0;
    setSelectedFish(fishName);
    setSellAmount(count);
  };

  // Trigger sell process -> opens receipt modal
  const handleInitiateSell = () => {
    if (!selectedFish || sellAmount <= 0) return;
    const quote = getFishQuote(selectedFish);
    const currentPricePerUnit = quote.currentPrice;
    const basePrice = Math.round(sellAmount * currentPricePerUnit);
    const freshnessPct = freshnessMetrics.freshnessPct;
    const { netGold: finalIncome, freshnessPenalty } = applyFreshnessToGoldValue(
      basePrice,
      freshnessPct
    );

    const isHighQuality = freshnessPct >= 95;
    const isSurgeNow = quote.isSubmarineMarket
      ? submarineWindow.isSurgeActive
      : marketWindow.isSurgeActive;
    const isLowPrice = quote.isDynamicMarket && !quote.isPeak && !isSurgeNow;
    const outcome: 'win' | 'lose' = isHighQuality && !isLowPrice ? 'win' : 'lose';

    let stars = 1;
    let marketNote = '';

    if (outcome === 'win') {
      stars = 5;
      marketNote = !quote.isDynamicMarket
        ? `لقد قمت بصفقة رائعة! جودة ${freshnessPct}% وبالسعر الكامل (${formatMarketPrice(currentPricePerUnit)} 🪙).`
        : quote.isSubmarineMarket
        ? `لقد قمت بصفقة رائعة! جودة ${freshnessPct}% وأعلى سعر لسمك الغواصات (${formatMarketPrice(currentPricePerUnit)} 🪙) خلال ساعة الخميس.`
        : `لقد قمت بصفقة رائعة! جودة ${freshnessPct}% وأعلى سعر (${formatMarketPrice(currentPricePerUnit)} 🪙) خلال ساعة الذروة.`;
    } else if (isLowPrice && !isHighQuality) {
      stars = 1;
      marketNote = `لقد بعت بسعر سيء للغاية (${formatMarketPrice(currentPricePerUnit)} 🪙) وسمكك منخفض الصلاحية (${freshnessPct}%، خصم ${freshnessPenalty.toLocaleString()} 🪙).`;
    } else if (!isHighQuality) {
      stars = freshnessPct >= 50 ? 2 : 1;
      marketNote = `سمكك منخفض الصلاحية أو فاسد (${freshnessPct}%، خصم ${freshnessPenalty.toLocaleString()} 🪙) — فعّل بطاقة التجميد للحفاظ على جودة 95–100%!`;
    } else {
      stars = 1;
      marketNote = quote.isSubmarineMarket
        ? `لقد بعت بأقل سعر (${formatMarketPrice(currentPricePerUnit)} 🪙)! يرتفع سعر سمك الغواصات إلى (${formatMarketPrice(quote.maxPrice)} 🪙) كل خميس من 9–10 مساءً فقط.`
        : `لقد بعت بأقل سعر (${formatMarketPrice(currentPricePerUnit)} 🪙)! ترتفع الأسعار إلى (${formatMarketPrice(quote.maxPrice)} 🪙) من 8–9 صباحاً ومن 10–11 مساءً فقط.`;
    }

    setReceiptData({
      fishName: selectedFish,
      amount: sellAmount,
      basePrice,
      freshnessPenalty,
      freshnessPct,
      finalIncome,
      stars,
      outcome,
      marketNote,
    });
    setShowReceipt(true);
  };

  // Finalize sale after reviewing receipt -> back to Fish House storage grid
  const handleFinalizeSell = () => {
    if (receiptData && receiptData.fishName !== 'جميع أسماك المخزن') {
      onSellFish(receiptData.fishName, receiptData.amount, receiptData.finalIncome);
    }
    setShowReceipt(false);
    setReceiptData(null);
    setSelectedFish(null);
  };

  // Finalize sale after reviewing receipt -> back to Harbor / Ocean
  const handleFinalizeSellAndExit = () => {
    handleFinalizeSell();
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-[120] bg-[#041517] flex flex-col justify-between text-[#e6faf7] font-['Tajawal',_sans-serif] overflow-hidden select-none" 
      dir="rtl"
      style={{
        backgroundImage: `linear-gradient(rgba(4, 21, 23, 0.56), rgba(4, 21, 23, 0.84)), url("${CLIENT_BG_WAREHOUSE_VAULT}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
      }}
    >
      {/* Dynamic Aquamarine Caustic Overlay */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-30 z-0"
        style={{
          background: 'radial-gradient(circle at 50% 20%, rgba(45, 212, 191, 0.24) 0%, transparent 70%)',
        }}
      />

      {/* ------------------ TOP NAVIGATION HUD BAR ------------------ */}
      <div className="w-full max-w-4xl mx-auto px-3.5 sm:px-5 pt-4 pb-2 flex items-center justify-between gap-3 z-20 relative">
        {/* Storage Level & Capacity Card */}
        <div 
          className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl border-2 border-[#2dd4bf]/75 flex flex-col items-start justify-center shadow-xl"
          style={{
            background: 'linear-gradient(180deg, rgba(13, 59, 66, 0.95) 0%, rgba(4, 21, 23, 0.98) 100%)',
            boxShadow: '0 0 20px rgba(45, 212, 191, 0.28)'
          }}
        >
          <span className="text-[#99f6e4] font-black text-base sm:text-lg leading-tight drop-shadow">
            مخزن السمك {building.level}
          </span>
          <span
            className="text-sm sm:text-base text-[#ffd5bd] font-black tabular-nums mt-0.5 drop-shadow"
            dir="ltr"
          >
            {totalFishCount.toLocaleString()} / {building.capacity.toLocaleString()}
          </span>
        </div>

        {/* Exit Button */}
        <button 
          onClick={onClose} 
          className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl border-2 border-[#ffd5bd] text-white flex items-center gap-2 text-base sm:text-lg font-black transition-all active:scale-95 shadow-xl cursor-pointer shrink-0"
          style={{
            background: 'linear-gradient(180deg, #f07c4a 0%, #c2410c 100%)',
            boxShadow: '0 0 18px rgba(240, 124, 74, 0.42)'
          }}
          title="الرجوع إلى الميناء"
        >
          <span>خروج</span>
          <span className="text-lg sm:text-xl leading-none">➔</span>
        </button>
      </div>

      {/* ------------------ MAIN FISH STORAGE CONTENT (SCREEN 1) ------------------ */}
      {!selectedFish && (
        <div className="flex-1 overflow-y-auto px-3 sm:px-5 pb-2 flex flex-col justify-between max-w-4xl mx-auto w-full relative z-10 no-scrollbar">
          
          {/* 1. CORAL CITADEL SANCTUARY EMBLEM */}
          <div className="relative w-full flex flex-col items-center mb-3">
            <div className="relative flex flex-col items-center justify-center">
              <div 
                className="relative px-8 sm:px-14 py-2.5 sm:py-3 rounded-2xl flex flex-col items-center justify-center border-2 border-[#f07c4a] shadow-[0_8px_32px_rgba(0,0,0,0.85)]"
                style={{
                  background: 'radial-gradient(circle at center, #0f766e 0%, #0d3d43 48%, #041517 100%)',
                  boxShadow: '0 0 24px rgba(45, 212, 191, 0.35), inset 0 0 18px rgba(255, 213, 189, 0.16)'
                }}
              >
                <h1 
                  className="text-2xl sm:text-3xl font-black text-[#ffd5bd] tracking-wide"
                  style={{
                    fontFamily: "'Readex Pro', 'Tajawal', sans-serif",
                    textShadow: '0 3px 8px rgba(0,0,0,0.9)',
                  }}
                >
                  بيت السمك
                </h1>

                <div className="text-xs sm:text-sm font-bold text-[#99f6e4] tracking-wider flex items-center gap-1.5 mt-0.5">
                  <span>•</span>
                  <span>{CLIENT_BRAND_NAME}</span>
                  <span>•</span>
                </div>
              </div>
            </div>
          </div>

          {/* 1.5 EXACT SURGE HOURS MARKET SCHEDULE BANNER (8-9 AM & 10-11 PM) */}
          <div
            className={`w-full mb-3 px-4 sm:px-5 py-3 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 shadow-lg ${
              marketWindow.isSurgeActive ? 'border-amber-400' : 'border-sky-400/70'
            }`}
            style={{
              background: marketWindow.isSurgeActive
                ? 'linear-gradient(90deg, rgba(120, 53, 15, 0.94) 0%, rgba(14, 116, 144, 0.9) 55%, rgba(6, 78, 59, 0.92) 100%)'
                : 'linear-gradient(90deg, rgba(15, 23, 42, 0.94) 0%, rgba(12, 45, 82, 0.92) 55%, rgba(30, 41, 59, 0.94) 100%)',
            }}
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`font-black text-sm sm:text-base ${marketWindow.isSurgeActive ? 'text-amber-300' : 'text-sky-200'}`}>
                  {marketWindow.isSurgeActive
                    ? '🔥 الآن ساعة الذروة — جميع الأسماك بأعلى سعر!'
                    : '📉 الآن السعر الأساسي — جميع الأسماك بأقل سعر'}
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-slate-950/80 border border-amber-400/50 text-amber-200 text-xs font-extrabold">
                  أعلى سعر: 8–9 صباحاً و 10–11 مساءً
                </span>
              </div>
              <div className="text-sm sm:text-base text-amber-100/95 font-bold flex items-center gap-2 flex-wrap">
                <span>⏳ {marketWindow.nextActionLabel} خلال:</span>
                <span className="px-2.5 py-0.5 rounded-lg bg-slate-950/85 border border-amber-400/50 font-black text-amber-300 text-base sm:text-lg">
                  {renderRtlSafeCountdown(marketWindow.remainingMs)}
                </span>
              </div>
              <div className="text-sm sm:text-base font-black flex items-center gap-2 flex-wrap pt-1.5 mt-1 border-t border-white/15">
                <span className={submarineWindow.isSurgeActive ? 'text-emerald-300' : 'text-cyan-200'}>
                  {submarineWindow.isSurgeActive
                    ? '🤿 ذروة سمك الغواصات فعّالة الآن (9–10 م)!'
                    : '🤿 ارتفاع سمك الغواصات: كل خميس 9:00 – 10:00 مساءً (ساعة واحدة)'}
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-slate-950/85 border border-cyan-400/60 text-amber-300 text-sm sm:text-base font-black">
                  {renderRtlSafeCountdown(submarineWindow.remainingMs)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowMarketBoard(true)}
              className="px-4 sm:px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm sm:text-base border-2 border-amber-100 shadow-md transition-all active:scale-95 cursor-pointer shrink-0"
            >
              📊 جدول أسعار الأسماك
            </button>
          </div>

          {/* 1.6 FISH FRESHNESS & FREEZE CONTROL BAR (-1% EVERY 1 HOUR WHEN UNFROZEN) */}
          <div
            className={`w-full mb-3 px-4 sm:px-5 py-3 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 shadow-lg ${
              isFrozen
                ? 'border-cyan-400 bg-cyan-950/75'
                : freshnessMetrics.freshnessPct >= 70
                ? 'border-emerald-400/75 bg-slate-900/90'
                : freshnessMetrics.freshnessPct >= 40
                ? 'border-amber-400/80 bg-amber-950/65'
                : 'border-rose-500/85 bg-rose-950/70'
            }`}
          >
            <div className="flex-1 min-w-[230px] flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-black text-sm sm:text-base text-white flex items-center gap-1.5">
                  <span>{isFrozen ? '❄️' : '🐟'}</span>
                  <span>صلاحية السمك:</span>
                  <span
                    className={`font-black tabular-nums ${
                      isFrozen
                        ? 'text-cyan-300'
                        : freshnessMetrics.freshnessPct >= 70
                        ? 'text-emerald-300'
                        : freshnessMetrics.freshnessPct >= 40
                        ? 'text-amber-300'
                        : 'text-rose-300'
                    }`}
                  >
                    {freshnessMetrics.freshnessPct}%
                  </span>
                </span>
                <span className="text-xs sm:text-sm font-bold text-sky-100/90">
                  {isFrozen ? (
                    freshnessMetrics.freezeRemainingMs > 0 ? (
                      <span className="flex items-center gap-1.5 flex-wrap">
                        <span>❄️ مجمد — ينتهي خلال:</span>
                        <span className="font-mono font-black text-cyan-200 tabular-nums" dir="ltr">
                          {formatFishingCountdown(freshnessMetrics.freezeRemainingMs)}
                        </span>
                      </span>
                    ) : (
                      '❄️ مجمد — الصلاحية ثابتة لا تنقص'
                    )
                  ) : totalFishCount <= 0 ? (
                    'ينقص 1% كل ساعة عند وجود أسماك'
                  ) : freshnessMetrics.freshnessPct <= 0 ? (
                    '⚠️ انتهت الصلاحية (0%) — استخدم بطاقة التجميد'
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <span>⏳ ينقص 1% خلال:</span>
                      <span className="font-mono font-black text-amber-300 tabular-nums" dir="ltr">
                        {formatFishingCountdown(freshnessMetrics.nextDecayInMs)}
                      </span>
                    </span>
                  )}
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-700/80 p-0.5">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isFrozen
                      ? 'bg-gradient-to-r from-cyan-400 to-sky-300'
                      : freshnessMetrics.freshnessPct >= 70
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-300'
                      : freshnessMetrics.freshnessPct >= 40
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                      : 'bg-gradient-to-r from-rose-600 to-red-400'
                  }`}
                  style={{ width: `${freshnessMetrics.freshnessPct}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleFreeze}
              className={`px-3.5 sm:px-4 py-2 rounded-xl font-black text-xs sm:text-sm border-2 shadow-md transition-all active:scale-95 cursor-pointer shrink-0 flex items-center gap-2 ${
                isFrozen
                  ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 border-cyan-200 shadow-cyan-500/35'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-300'
              }`}
            >
              <img
                src={FISH_FREEZE_CARD_ICON}
                alt="بطاقة التجميد"
                className="w-7 h-7 rounded-lg object-cover border border-white/60 shrink-0"
              />
              <span>
                {isFrozen
                  ? `تمديد +24 ساعة (بطاقات: ${freezeCardCount})`
                  : `تجميد 24 ساعة (بطاقات: ${freezeCardCount})`}
              </span>
            </button>
          </div>

          {/* 2. FISH INVENTORY GRID */}
          <div className="w-full flex-1 mb-2">
            {Object.keys(displayInventory).length === 0 ? (
              <div className="w-full py-16 px-4 flex flex-col items-center justify-center text-center">
                <div 
                  className="w-20 h-20 rounded-full border-2 border-sky-400/40 flex items-center justify-center text-4xl mb-3 shadow-lg"
                  style={{
                    background: 'radial-gradient(circle, rgba(14, 116, 144, 0.3) 0%, rgba(2, 6, 23, 0.8) 100%)',
                    boxShadow: '0 0 25px rgba(56, 189, 248, 0.25)'
                  }}
                >
                  <span>🐟</span>
                </div>
                <h3 className="text-base sm:text-lg font-black text-sky-200 mb-1.5 drop-shadow">
                  مخزن الأسماك فارغ حالياً
                </h3>
                <p className="text-xs sm:text-sm text-sky-300/70 max-w-xs leading-relaxed">
                  لا توجد أسماك في المخزن الآن. أرسل سفنك في رحلات صيد في الميناء لجلب الأسماك وملء المخزن!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5">
                {Object.entries(displayInventory).map(([name, count]) => {
                  const spec = getFishVisualSpec(name);
                  const quote = getFishQuote(name);
                  const trendBadge = !quote.isDynamicMarket
                    ? null
                    : quote.trend === 'peak'
                    ? { label: '🔥 أعلى سعر', cls: 'bg-amber-500/90 text-slate-950 border-amber-200' }
                    : quote.trend === 'up'
                    ? { label: `📈 +${formatMarketPrice(quote.delta)}`, cls: 'bg-emerald-600/90 text-white border-emerald-300' }
                    : quote.trend === 'down'
                    ? { label: `📉 ${formatMarketPrice(quote.delta)}`, cls: 'bg-rose-700/90 text-rose-100 border-rose-300/70' }
                    : null;
                  return (
                    <div 
                      key={name}
                      onClick={() => handleSelectFish(name)}
                      className={`relative rounded-xl p-2.5 sm:p-3 flex flex-col items-center justify-between cursor-pointer transition-all duration-200 hover:scale-[1.03] active:scale-95 ${spec.cardBorder}`}
                      style={{
                        background: spec.bgGlow,
                        minHeight: '196px',
                      }}
                    >
                      {/* Top Rarity & Surge Row */}
                      <div className="w-full flex items-center justify-between gap-1">
                        <div className={`px-2 py-0.5 rounded-full text-[11px] font-black ${spec.rarityStyle}`}>
                          {spec.rarity}
                        </div>
                        {trendBadge && (
                          <div className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${trendBadge.cls}`}>
                            {trendBadge.label}
                          </div>
                        )}
                      </div>

                      {/* Fish Graphic / Image / Emoji Illustration */}
                      <div
                        className="my-2 w-full flex items-center justify-center h-24 rounded-xl border border-sky-300/20 px-2 py-1 text-4xl sm:text-5xl"
                        style={{
                          background: 'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(2,6,23,0.48) 82%)'
                        }}
                      >
                        {getFishImageUrl(name) ? (
                          <img
                            src={getFishImageUrl(name)}
                            alt={name}
                            width={144}
                            height={80}
                            loading="eager"
                            decoding="async"
                            className="w-36 h-20 object-contain pointer-events-none select-none"
                            style={{
                              width: '144px',
                              height: '80px',
                              filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.92)) drop-shadow(0 0 6px rgba(186,230,253,0.32)) contrast(1.08) saturate(1.1)'
                            }}
                          />
                        ) : (
                          <span>{spec.symbol}</span>
                        )}
                      </div>

                      {/* Fish Name */}
                      <div className="text-[#e6faf7] text-center text-sm sm:text-base font-black mb-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] truncate w-full">
                        {getClientFishDisplayName(name)}
                      </div>

                      {quote.isDynamicMarket && (
                        <div className="text-[11px] font-bold text-sky-300/85 mb-1 tabular-nums" dir="ltr">
                          [{formatMarketPrice(quote.minPrice)} - {formatMarketPrice(quote.maxPrice)}]
                        </div>
                      )}

                      {/* Bottom Quantity & Unit Price Bar */}
                      <div 
                        className="w-full py-1.5 px-2 rounded-lg flex items-center justify-between gap-1.5 border border-sky-400/30"
                        style={{
                          background: 'rgba(2, 6, 23, 0.75)',
                        }}
                      >
                        <div className="flex items-center gap-1">
                          <span className="text-sm">🐟</span>
                          <span className="text-xs sm:text-sm font-black text-sky-200">
                            x {count.toLocaleString()}
                          </span>
                        </div>
                        <span className="text-[11px] font-black text-amber-300 bg-amber-950/70 px-1.5 py-0.5 rounded border border-amber-500/40 tabular-nums">
                          {formatMarketPrice(quote.currentPrice)} 🪙
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. BOTTOM CAPACITY & ACTIONS CONTROL BAR */}
          <div className="w-full mt-auto pt-2 pb-3 flex flex-col gap-3">
            {/* Capacity Progress Subsection */}
            <div 
              className="w-full px-4 sm:px-5 py-3.5 sm:py-4 rounded-2xl border-2 border-sky-400/75 flex items-center justify-between gap-3.5 shadow-xl"
              style={{
                background: 'linear-gradient(90deg, rgba(12, 74, 130, 0.94) 0%, rgba(5, 28, 60, 0.98) 100%)',
                boxShadow: '0 6px 24px rgba(14, 165, 233, 0.28)'
              }}
            >
              {/* Chest Icon in Blue Frame */}
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-sky-950 border-2 border-sky-300/80 flex items-center justify-center text-2xl sm:text-3xl shadow-[0_0_14px_rgba(56,189,248,0.45)] shrink-0">
                📦
              </div>

              {/* Capacity Labels & Progress Bar */}
              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <div className="flex justify-between items-center gap-2 text-base sm:text-lg font-black">
                  <span className="text-white drop-shadow">سعة المخزن</span>
                  <span className="text-amber-300 tabular-nums drop-shadow" dir="ltr">
                    {totalFishCount.toLocaleString()} / {building.capacity.toLocaleString()}
                  </span>
                </div>
                <div className="w-full h-3.5 sm:h-4 bg-slate-950 rounded-full overflow-hidden border border-sky-400/50 p-0.5">
                  <div 
                    className="h-full bg-gradient-to-r from-sky-400 to-cyan-300 rounded-full transition-all duration-500 shadow-[0_0_10px_rgba(56,189,248,0.9)]"
                    style={{ width: `${Math.min(100, Math.max(0, (totalFishCount / building.capacity) * 100))}%` }}
                  />
                </div>
              </div>

              {/* Upgrade Capacity Button / Active Upgrade Status */}
              {fishStorageUpgrade ? (
                <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl font-black text-sm sm:text-base text-amber-100 bg-amber-900/85 border-2 border-amber-400 flex items-center gap-1.5 shrink-0 shadow-[0_0_14px_rgba(245,158,11,0.35)]">
                  <span>🔨</span>
                  <span>قيد الترقية</span>
                </div>
              ) : building.isMaxLevel ? (
                <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl font-black text-sm sm:text-base text-amber-200 bg-amber-900/80 border-2 border-amber-400/75 flex items-center gap-1.5 shrink-0">
                  <span>⭐</span>
                  <span>أقصى مستوى</span>
                </div>
              ) : (
                <button 
                  onClick={() => setShowConfirmUpgrade(true)}
                  className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl font-black text-sm sm:text-base text-slate-950 flex items-center gap-1.5 border-2 border-amber-200 shadow-lg transition-all active:scale-95 shrink-0 cursor-pointer"
                  style={{
                    background: 'linear-gradient(180deg, #fbbf24 0%, #d97706 100%)',
                    boxShadow: '0 0 18px rgba(245, 158, 11, 0.55)'
                  }}
                >
                  <span>⬆️</span>
                  <span>زيادة السعة</span>
                </button>
              )}
            </div>

            {/* Active Upgrade Timer & Skip Time Card */}
            {fishStorageUpgrade && (() => {
              const remainingMs = Math.max(0, fishStorageUpgrade.endTime - timerNow);
              const totalMs = fishStorageUpgrade.durationMs > 0 ? fishStorageUpgrade.durationMs : 1;
              const progressPct = Math.min(100, Math.max(0, Math.round(((totalMs - remainingMs) / totalMs) * 100)));
              const skipGemCost = getFishHouseSkipGemCost(fishStorageUpgrade.targetLevel);
              return (
                <div
                  className="w-full px-4 sm:px-5 py-4 sm:py-5 rounded-2xl border-2 border-amber-400 flex flex-col gap-3.5 shadow-2xl"
                  style={{
                    background: 'linear-gradient(180deg, rgba(23, 37, 68, 0.97) 0%, rgba(7, 13, 29, 0.99) 100%)',
                    boxShadow: '0 8px 28px rgba(245, 158, 11, 0.35)'
                  }}
                >
                  <div className="flex items-center justify-between gap-2.5 flex-wrap">
                    <span className="text-amber-200 font-black text-base sm:text-lg flex items-center gap-2 drop-shadow">
                      <span className="text-xl">🔨</span>
                      <span>جاري ترقية بيت السمك للمستوى {fishStorageUpgrade.targetLevel}</span>
                    </span>
                    <span
                      className="px-3.5 py-1.5 rounded-xl border-2 border-amber-400/80 bg-amber-950/90 text-white font-black text-sm sm:text-base tabular-nums shadow-[0_0_12px_rgba(245,158,11,0.3)]"
                      style={{ direction: 'ltr' }}
                    >
                      ⏳ {remainingMs <= 0 ? 'تكتمل الآن...' : formatFishingCountdown(remainingMs)}
                    </span>
                  </div>

                  <div className="w-full h-3.5 sm:h-4 bg-slate-950 rounded-full overflow-hidden border border-amber-400/45 p-0.5">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${progressPct}%`,
                        background: 'linear-gradient(to right, #facc15, #22c55e)'
                      }}
                    />
                  </div>

                  {remainingMs > 0 && onSkipUpgrade && (
                    <button
                      onClick={onSkipUpgrade}
                      className="w-full py-3.5 sm:py-4 px-5 rounded-2xl font-black text-base sm:text-lg text-white border-2 border-sky-300 flex items-center justify-center gap-3 shadow-xl transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer"
                      style={{
                        background: 'linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%)',
                        boxShadow: '0 6px 22px rgba(59, 130, 246, 0.55)'
                      }}
                    >
                      <span>⚡ تخطي الوقت فوراً</span>
                      <span className="bg-slate-950/65 border border-sky-300/60 px-3.5 py-1 rounded-xl text-sky-100 font-black text-sm sm:text-base tabular-nums">
                        💎 {skipGemCost.toLocaleString('en-US')}
                      </span>
                    </button>
                  )}
                </div>
              );
            })()}

            {/* Bottom Twin Royal Action Buttons */}
            <div className="w-full grid grid-cols-2 gap-3">
              {/* Button 1: بيع الأسماك (Blue Gradient) */}
              <button 
                onClick={() => {
                  if (totalFishCount > 0) setShowConfirmSellAll(true);
                }}
                disabled={totalFishCount <= 0}
                className={`py-3.5 px-4 rounded-xl font-black text-base sm:text-lg flex items-center justify-center gap-2 border-2 text-white shadow-xl transition-all ${
                  totalFishCount > 0 
                    ? 'border-sky-400 active:scale-[0.98] cursor-pointer' 
                    : 'border-slate-700 opacity-40 cursor-not-allowed'
                }`}
                style={{
                  background: totalFishCount > 0 
                    ? 'linear-gradient(180deg, #0284c7 0%, #0369a1 100%)' 
                    : 'rgba(30, 41, 59, 0.6)',
                  boxShadow: totalFishCount > 0 ? '0 4px 16px rgba(2, 132, 199, 0.45)' : 'none'
                }}
              >
                <span className="text-xl">🗑️</span>
                <span>بيع الأسماك</span>
              </button>

              {/* Button 2: إدارة المخزن (Gold Gradient) */}
              <button 
                onClick={() => {
                  const first = Object.keys(displayInventory)[0];
                  if (first) handleSelectFish(first);
                }}
                disabled={totalFishCount <= 0}
                className={`py-3.5 px-4 rounded-xl font-black text-base sm:text-lg flex items-center justify-center gap-2 border-2 text-slate-950 shadow-xl transition-all ${
                  totalFishCount > 0 
                    ? 'border-amber-300 active:scale-[0.98] cursor-pointer' 
                    : 'border-slate-700 opacity-40 cursor-not-allowed text-slate-400'
                }`}
                style={{
                  background: totalFishCount > 0 
                    ? 'linear-gradient(180deg, #f59e0b 0%, #d97706 100%)' 
                    : 'rgba(30, 41, 59, 0.6)',
                  boxShadow: totalFishCount > 0 ? '0 4px 16px rgba(245, 158, 11, 0.45)' : 'none'
                }}
              >
                <span className="text-lg">🐟</span>
                <span>إدارة المخزن</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------ SCREEN 2: FISH MARKET & PRICE GRAPH ------------------ */}
      {selectedFish && !showReceipt && (
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3 flex flex-col items-center justify-between max-w-3xl mx-auto w-full relative z-10">
          
          {/* Header Close Button (X) */}
          <button 
            onClick={() => setSelectedFish(null)}
            className="absolute top-2 right-3 z-30 bg-rose-600 hover:bg-rose-500 text-white w-9 h-9 rounded-full border-2 border-white/70 font-bold flex items-center justify-center shadow-lg transition-all active:scale-90 cursor-pointer"
          >
            ✕
          </button>

          {/* Top Fish Badge */}
          <div className="w-full bg-gradient-to-r from-sky-900/90 via-sky-800/90 to-sky-900/90 border-2 border-sky-400/60 rounded-3xl p-4 sm:p-5 text-center mt-5 shadow-xl relative overflow-hidden">
            <div
              className="w-56 h-30 sm:h-32 mx-auto border-2 border-sky-300/80 rounded-2xl flex items-center justify-center text-6xl shadow-inner mb-3 overflow-hidden p-3"
              style={{
                background: 'radial-gradient(circle, rgba(56,189,248,0.26) 0%, rgba(2,6,23,0.9) 85%)'
              }}
            >
              {getFishImageUrl(selectedFish) ? (
                <img
                  src={getFishImageUrl(selectedFish)}
                  alt={selectedFish}
                  width={200}
                  height={112}
                  loading="eager"
                  decoding="async"
                  className="w-full h-full object-contain"
                  style={{
                    filter: 'drop-shadow(0 5px 12px rgba(0,0,0,0.92)) drop-shadow(0 0 8px rgba(186,230,253,0.38)) contrast(1.08) saturate(1.1)'
                  }}
                />
              ) : (
                getFishVisualSpec(selectedFish).symbol
              )}
            </div>
            <div className="bg-[#062227]/95 text-[#99f6e4] border border-[#2dd4bf]/65 inline-block px-7 py-1.5 rounded-full font-black text-lg shadow-sm">
              {getClientFishDisplayName(selectedFish)}
            </div>
          </div>

          {/* Status Row — Enlarged & High-Clarity Surge Banner + Action Buttons */}
          <div className="w-full flex flex-col gap-3 my-3">
            {selectedQuote?.isSubmarineMarket ? (
              <div
                className={`w-full border-2 px-4 sm:px-5 py-3.5 sm:py-4 rounded-2xl shadow-lg flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-right ${
                  submarineWindow.isSurgeActive
                    ? 'bg-emerald-950/95 border-emerald-400 shadow-emerald-500/25'
                    : 'bg-gradient-to-l from-indigo-950/95 via-slate-900/95 to-cyan-950/95 border-cyan-400/80 shadow-cyan-500/20'
                }`}
              >
                <span className="text-base sm:text-xl font-black text-white leading-snug">
                  {submarineWindow.isSurgeActive
                    ? '🤿 ذروة سمك الغواصات فعّالة الآن (الخميس 9:00 – 10:00 م)!'
                    : '🤿 سمك الغواصات يرتفع كل خميس 9:00 – 10:00 مساءً فقط'}
                </span>
                <span className="px-3.5 py-1.5 rounded-xl bg-slate-950/90 border-2 border-amber-400/70 text-amber-300 text-sm sm:text-lg font-black shrink-0">
                  ⏳ {renderRtlSafeCountdown(submarineWindow.remainingMs)}
                </span>
              </div>
            ) : (
              <div
                className={`w-full border-2 px-4 sm:px-5 py-3.5 sm:py-4 rounded-2xl shadow-lg flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-right ${
                  marketWindow.isSurgeActive
                    ? 'bg-amber-950/95 border-amber-400 shadow-amber-500/25'
                    : 'bg-gradient-to-l from-sky-950/95 via-slate-900/95 to-sky-950/95 border-sky-400/80 shadow-sky-500/20'
                }`}
              >
                <span className="text-base sm:text-xl font-black text-white leading-snug">
                  {marketWindow.isSurgeActive
                    ? '🔥 ساعة الذروة (أعلى سعر): 8–9 ص و 10–11 م'
                    : `📉 ${marketWindow.slotLabel} • أعلى سعر: 8–9 ص و 10–11 م`}
                </span>
                <span className="px-3.5 py-1.5 rounded-xl bg-slate-950/90 border-2 border-amber-400/70 text-amber-300 text-sm sm:text-lg font-black shrink-0">
                  ⏳ {renderRtlSafeCountdown(marketWindow.remainingMs)}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 w-full">
              <button
                type="button"
                onClick={() => setShowMarketBoard(true)}
                className="w-full px-4 py-3.5 sm:py-4 rounded-2xl text-base sm:text-xl font-black bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-amber-100 shadow-xl transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                <span className="text-xl sm:text-2xl leading-none">📊</span>
                <span>جدول الأسعار</span>
              </button>
              <button
                type="button"
                onClick={handleToggleFreeze}
                className={`w-full px-4 py-3.5 sm:py-4 rounded-2xl text-base sm:text-xl font-black transition-all border-2 active:scale-95 shadow-xl cursor-pointer flex items-center justify-center gap-2 ${
                  isFrozen
                    ? 'bg-cyan-500 hover:bg-cyan-400 border-cyan-100 text-slate-950 shadow-cyan-500/40'
                    : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-200 text-white shadow-emerald-600/35'
                }`}
              >
                <img
                  src={FISH_FREEZE_CARD_ICON}
                  alt=""
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover border-2 border-white/70 shrink-0"
                />
                <span>
                  {isFrozen
                    ? `مجمد (${freshnessMetrics.freshnessPct}%)`
                    : `تجميد 24س (${freezeCardCount})`}
                </span>
              </button>
            </div>
          </div>

          {/* Price Market Chart — Enlarged & High-Clarity Light Parchment & Royal-Blue Chart */}
          {selectedQuote && (() => {
            const pts = selectedQuote.history;
            const minV = selectedQuote.minPrice;
            const maxV = Math.max(selectedQuote.maxPrice, minV + 0.2);
            const midV = Number(((minV + maxV) / 2).toFixed(2));
            const leftX = 72;
            const endPlotX = 348; // "0" (now)
            const rightGridX = 404; // "4" (next slot zone)
            const topY = 50;
            const midY = 125;
            const bottomY = 200;
            const axisBottomY = 216;

            const mapped = pts.map((pt, idx) => {
              const x = pts.length <= 1 ? endPlotX : leftX + (idx / (pts.length - 1)) * (endPlotX - leftX);
              const ratio = maxV > minV ? (pt.price - minV) / (maxV - minV) : 0.5;
              const y = bottomY - ratio * (bottomY - topY);
              return { ...pt, x: Math.round(x), y: Math.round(y) };
            });

            // Keep clean vertex dots without repeating identical min/max pill boxes; highlight only the current price at "0"
            const labeledPoints = mapped.map((pt, i) => {
              const isLast = i === mapped.length - 1;
              const placeAbove = pt.y > topY + 28;
              return { ...pt, placeAbove, showLabel: isLast };
            });

            const lineD = mapped.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
            const xTicks = [
              { x: 72, label: '-20' },
              { x: 127, label: '-16' },
              { x: 182, label: '-12' },
              { x: 238, label: '-8' },
              { x: 293, label: '-4' },
              { x: 348, label: '0' },
              { x: 404, label: '4' },
            ];

            return (
              <div
                className="w-full rounded-3xl p-4 sm:p-6 shadow-2xl border-[3px] border-[#d4c392] my-3"
                style={{ backgroundColor: '#f9f1d8' }}
              >
                {/* White Chart Frame with Bold Blue Border */}
                <div className="w-full bg-[#fcfbf7] border-[3px] border-[#2563eb] rounded-2xl p-3 sm:p-4 shadow-md">
                  <div className="w-full aspect-[440/270]" dir="ltr">
                    <svg className="w-full h-full overflow-visible" viewBox="0 0 440 272">
                      {/* Grid Lines */}
                      {[topY, midY, bottomY].map((gy, idx) => (
                        <line
                          key={`hg-${idx}`}
                          x1={leftX}
                          y1={gy}
                          x2={rightGridX}
                          y2={gy}
                          stroke="#cbd5e1"
                          strokeWidth="1.6"
                        />
                      ))}
                      {xTicks.map((xt) => (
                        <line
                          key={`vg-${xt.label}`}
                          x1={xt.x}
                          y1={30}
                          x2={xt.x}
                          y2={axisBottomY}
                          stroke="#cbd5e1"
                          strokeWidth="1.6"
                        />
                      ))}

                      {/* Axis Lines with Dark Arrowheads */}
                      <line x1={leftX} y1={axisBottomY} x2={leftX} y2={26} stroke="#334155" strokeWidth="3.2" />
                      <polygon points={`${leftX},16 ${leftX - 6.5},29 ${leftX + 6.5},29`} fill="#334155" />

                      <line x1={leftX} y1={axisBottomY} x2={418} y2={axisBottomY} stroke="#334155" strokeWidth="3.2" />
                      <polygon points={`428,${axisBottomY} 415,${axisBottomY - 6.5} 415,${axisBottomY + 6.5}`} fill="#334155" />

                      {/* Y-Axis Title & Ticks */}
                      <text
                        x="20"
                        y="125"
                        fill="#1e293b"
                        fontSize="18"
                        fontWeight="900"
                        textAnchor="middle"
                        transform="rotate(-90 20 125)"
                      >
                        السعر
                      </text>
                      <text x={leftX - 10} y={topY + 6} fill="#334155" fontSize="17" fontWeight="900" textAnchor="end">
                        {formatMarketPrice(maxV)}
                      </text>
                      <text x={leftX - 10} y={midY + 6} fill="#334155" fontSize="17" fontWeight="900" textAnchor="end">
                        {formatMarketPrice(midV)}
                      </text>
                      <text x={leftX - 10} y={bottomY + 6} fill="#334155" fontSize="17" fontWeight="900" textAnchor="end">
                        {formatMarketPrice(minV)}
                      </text>

                      {/* X-Axis Ticks & Title */}
                      {xTicks.map((xt) => (
                        <text
                          key={`xl-${xt.label}`}
                          x={xt.x}
                          y={axisBottomY + 23}
                          fill="#334155"
                          fontSize="16"
                          fontWeight="800"
                          textAnchor="middle"
                        >
                          {xt.label}
                        </text>
                      ))}
                      <text x="238" y="264" fill="#1e293b" fontSize="18" fontWeight="900" textAnchor="middle">
                        الوقت
                      </text>

                      {/* Main Zigzag Price Line */}
                      {lineD && (
                        <path
                          d={lineD}
                          fill="none"
                          stroke="#1649a3"
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}

                      {/* Dots & Single Non-Repeating Current Price Pill at "0" */}
                      {labeledPoints.map((pt, i) => {
                        const isLast = i === labeledPoints.length - 1;
                        const boxW = 48;
                        const boxH = 26;
                        const boxX = Math.max(leftX + 3, Math.min(384, pt.x - boxW / 2));
                        const boxY = pt.placeAbove
                          ? Math.max(10, pt.y - 35)
                          : Math.min(axisBottomY - boxH - 4, pt.y + 12);
                        return (
                          <g key={`${pt.windowKey}_${i}`}>
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={isLast ? '7' : '4'}
                              fill={isLast ? '#2563eb' : '#1649a3'}
                              stroke="#ffffff"
                              strokeWidth={isLast ? '2.2' : '1.4'}
                            />
                            {pt.showLabel && (
                              <>
                                <rect
                                  x={boxX}
                                  y={boxY}
                                  width={boxW}
                                  height={boxH}
                                  rx="7"
                                  fill="#eff6ff"
                                  stroke="#1d4ed8"
                                  strokeWidth="2.5"
                                />
                                <text
                                  x={boxX + boxW / 2}
                                  y={boxY + 18}
                                  fill="#0f172a"
                                  fontSize="16"
                                  fontWeight="900"
                                  textAnchor="middle"
                                >
                                  {formatMarketPrice(pt.price)}
                                </text>
                              </>
                            )}
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>

                {/* Enlarged & Clear 3-Row Market Summary Below Chart */}
                <div className="mt-4 sm:mt-5 px-1 space-y-2.5 text-lg sm:text-2xl font-black" dir="rtl">
                  <div className="flex items-center justify-between gap-3 bg-white/75 border-2 border-[#d4c392]/90 rounded-2xl px-4 py-3 shadow-sm">
                    <span className="text-slate-900 font-black">السعر الحالي:</span>
                    <span className="text-sky-700 font-black tabular-nums">
                      {formatMarketPrice(selectedQuote.currentPrice)} قطعة ذهبية{' '}
                      {selectedQuote.isDynamicMarket && (
                        <span className={selectedQuote.isPeak ? 'text-amber-700' : 'text-slate-700'}>
                          ({selectedQuote.isPeak ? 'أعلى سعر 🔥' : 'أقل سعر'})
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 bg-white/75 border-2 border-[#d4c392]/90 rounded-2xl px-4 py-3 shadow-sm flex-wrap">
                    <span className="text-slate-900 font-black">
                      {selectedQuote.isSubmarineMarket ? 'موعد الارتفاع القادم:' : 'الصفقة التالية:'}
                    </span>
                    <span className="text-sky-700 font-black flex items-center gap-2 flex-wrap" dir="rtl">
                      {selectedQuote.isSubmarineMarket ? (
                        <>
                          {renderRtlSafeCountdown(submarineWindow.remainingMs)}
                          <span className="text-sm sm:text-base text-slate-700">({submarineWindow.nextSlotLabel})</span>
                        </>
                      ) : (
                        <>
                          {renderRtlSafeCountdown(marketWindow.remainingMs)}
                          <span className="text-sm sm:text-base text-slate-700">({marketWindow.nextSlotLabel})</span>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 bg-white/75 border-2 border-[#d4c392]/90 rounded-2xl px-4 py-3 shadow-sm flex-wrap">
                    <span className="text-slate-900 font-black">صلاحية السمك:</span>
                    <span
                      className={`font-black flex items-center gap-2 ${
                        isFrozen
                          ? 'text-sky-700'
                          : freshnessMetrics.freshnessPct >= 70
                          ? 'text-emerald-700'
                          : freshnessMetrics.freshnessPct >= 40
                          ? 'text-amber-700'
                          : 'text-rose-700'
                      }`}
                    >
                      <span>{freshnessMetrics.freshnessPct}%</span>
                      {isFrozen ? (
                        freshnessMetrics.freezeRemainingMs > 0 ? (
                          <span className="text-sm sm:text-base text-sky-700" dir="ltr">
                            (❄️ {formatFishingCountdown(freshnessMetrics.freezeRemainingMs)})
                          </span>
                        ) : (
                          <span className="text-sm sm:text-base text-sky-700">(مجمد ❄️)</span>
                        )
                      ) : totalFishCount > 0 && freshnessMetrics.freshnessPct > 0 ? (
                        <span className="text-sm sm:text-base text-slate-700" dir="ltr">
                          (-1% / {formatFishingCountdown(freshnessMetrics.nextDecayInMs)})
                        </span>
                      ) : null}
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Quantity Controls & Earned Gold Display */}
          {(() => {
            const selectedGross = Math.round(sellAmount * getFishUnitVal(selectedFish));
            const selectedPayout = applyFreshnessToGoldValue(selectedGross, freshnessMetrics.freshnessPct);
            return (
              <div className="w-full bg-slate-900/98 border-2 border-sky-400/65 rounded-2xl p-5 sm:p-6 my-2.5 shadow-[0_8px_28px_rgba(14,165,233,0.2)]">
                <div className="flex justify-between items-center gap-3 mb-3.5">
                  <span className="text-lg sm:text-xl font-black text-white drop-shadow">كمية البيع:</span>
                  <span
                    className="text-lg sm:text-xl font-black text-sky-100 bg-sky-950 px-4 sm:px-5 py-2 rounded-xl border-2 border-sky-400/65 tabular-nums shadow-inner"
                    dir="ltr"
                  >
                    {sellAmount.toLocaleString()} / {(displayInventory[selectedFish] || 0).toLocaleString()}
                  </span>
                </div>

                <input 
                  type="range"
                  min="1"
                  max={displayInventory[selectedFish] || 1}
                  value={sellAmount}
                  onChange={(e) => setSellAmount(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer h-4 bg-slate-950 rounded-lg my-3"
                />

                <div className="flex justify-between items-center mt-3.5 pt-3.5 border-t border-slate-700/80 gap-2 flex-wrap">
                  <div className="flex flex-col">
                    <span className="text-lg sm:text-xl text-slate-100 font-black">العائد المتوقع:</span>
                    {selectedPayout.freshnessPenalty > 0 && (
                      <span className="text-xs sm:text-sm text-rose-400 font-bold">
                        خصم الصلاحية ({freshnessMetrics.freshnessPct}%): -{selectedPayout.freshnessPenalty.toLocaleString()} 🪙
                      </span>
                    )}
                  </div>
                  <span className="text-2xl sm:text-3xl font-black text-amber-300 flex items-center gap-2 tabular-nums drop-shadow">
                    <span className="text-2xl sm:text-3xl">🪙</span>
                    <span>{selectedPayout.netGold.toLocaleString()}</span>
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Sell Button */}
          <button 
            onClick={handleInitiateSell}
            className="w-full py-4 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black rounded-2xl shadow-xl border-2 border-amber-300 text-2xl transition-all active:scale-95"
          >
            بيع
          </button>
        </div>
      )}

      {/* ------------------ SCREEN 3: FINAL SALE RESULT MODAL ------------------ */}
      {showReceipt && receiptData && (
        <FishSaleResultModal
          receiptData={receiptData}
          onReturnToStorage={handleFinalizeSell}
          onReturnToHarbor={handleFinalizeSellAndExit}
        />
      )}

      {/* ------------------ SELL ALL CONFIRMATION MODAL ------------------ */}
      {showConfirmSellAll && (
        <div className="fixed inset-0 z-[150] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border-3 border-amber-400/90 rounded-3xl p-6 sm:p-7 max-w-md w-[95%] text-center shadow-2xl font-['Cairo',_sans-serif] animate-in zoom-in-95" dir="rtl">
            <div className="w-18 h-18 mx-auto bg-amber-500/20 border-2 border-amber-400 rounded-full flex items-center justify-center text-4xl mb-3 shadow-inner">
              💰
            </div>
            <h4 className="text-amber-400 font-black text-2xl mb-2">بيع كل الأسماك</h4>
            <p className="text-slate-200 text-base mb-4 font-bold">
              هل أنت متأكد من رغبتك في بيع جميع الأسماك الموجودة بالمخزن دفعة واحدة؟
            </p>
            
            <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 text-base flex flex-col gap-2.5 mb-5">
              <div className="flex justify-between items-center text-slate-300">
                <span>إجمالي الأسماك:</span>
                <span className="font-black text-sky-300 text-lg">{totalFishCount.toLocaleString()} سمكة</span>
              </div>
              <div className="flex justify-between items-center text-slate-300">
                <span>أنواع الأسماك:</span>
                <span className="font-black text-amber-200 text-lg">{Object.keys(displayInventory).length} أنواع</span>
              </div>
              <div className="flex justify-between items-center text-slate-300">
                <span>صلاحية السمك:</span>
                <span
                  className={`font-black text-lg ${
                    isFrozen
                      ? 'text-cyan-300'
                      : freshnessMetrics.freshnessPct >= 70
                      ? 'text-emerald-300'
                      : freshnessMetrics.freshnessPct >= 40
                      ? 'text-amber-300'
                      : 'text-rose-400'
                  }`}
                >
                  {freshnessMetrics.freshnessPct}% {isFrozen ? '❄️ (مجمد)' : ''}
                </span>
              </div>
              {sellAllPenalty > 0 && (
                <>
                  <div className="flex justify-between items-center text-slate-300">
                    <span>السعر قبل الصلاحية:</span>
                    <span className="font-black text-amber-200 text-lg">{grossSellAllValue.toLocaleString()} 🪙</span>
                  </div>
                  <div className="flex justify-between items-center text-rose-400">
                    <span>خصم صلاحية السمك:</span>
                    <span className="font-black text-lg">-{sellAllPenalty.toLocaleString()} 🪙</span>
                  </div>
                </>
              )}
              <div className="flex justify-between items-center pt-2.5 border-t border-slate-800 text-lg font-black">
                <span className="text-slate-200">العائد الإجمالي:</span>
                <span className="text-emerald-400 text-2xl font-black flex items-center gap-1.5">
                  <span>+{totalSellAllValue.toLocaleString()}</span>
                  <span className="text-amber-300 text-xl">🪙</span>
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowConfirmSellAll(false);
                  if (onSellAllFish) {
                    onSellAllFish(totalSellAllValue);
                  } else {
                    Object.entries(displayInventory).forEach(([fName, count]) => {
                      const numericCount = Number(count) || 0;
                      const grossItem = Math.round(numericCount * getFishUnitVal(fName));
                      const netItem = applyFreshnessToGoldValue(grossItem, freshnessMetrics.freshnessPct).netGold;
                      onSellFish(fName, numericCount, netItem);
                    });
                  }
                  const freshnessPct = freshnessMetrics.freshnessPct;
                  const hasLowPricedFish = Object.keys(displayInventory).some((fName) => {
                    const q = getFishQuote(fName);
                    const isSurgeNow = q.isSubmarineMarket
                      ? submarineWindow.isSurgeActive
                      : marketWindow.isSurgeActive;
                    return q.isDynamicMarket && !q.isPeak && !isSurgeNow;
                  });
                  const isHighQuality = freshnessPct >= 95;
                  const outcome: 'win' | 'lose' = isHighQuality && !hasLowPricedFish ? 'win' : 'lose';

                  let marketNote = '';
                  if (outcome === 'win') {
                    marketNote = `لقد قمت بصفقة رائعة! تم بيع جميع الأسماك بجودة ${freshnessPct}% وأفضل سعر.`;
                  } else if (hasLowPricedFish && !isHighQuality) {
                    marketNote = `لقد بعت بسعر سيء للغاية وسمكك منخفض الصلاحية (${freshnessPct}%، خصم ${sellAllPenalty.toLocaleString()} 🪙).`;
                  } else if (!isHighQuality) {
                    marketNote = `سمكك منخفض الصلاحية أو فاسد (${freshnessPct}%، خصم ${sellAllPenalty.toLocaleString()} 🪙) — فعّل بطاقة التجميد لحماية أسماكك!`;
                  } else {
                    marketNote = `لقد بعت بأقل سعر! ترتفع الأسماك العادية من 8–9 ص و 10–11 م، وترتفع أسماك الغواصات كل خميس 9–10 م فقط.`;
                  }

                  setReceiptData({
                    fishName: 'جميع أسماك المخزن',
                    amount: totalFishCount,
                    basePrice: grossSellAllValue,
                    freshnessPenalty: sellAllPenalty,
                    freshnessPct,
                    finalIncome: totalSellAllValue,
                    stars: outcome === 'win' ? 5 : freshnessPct >= 50 && !hasLowPricedFish ? 2 : 1,
                    outcome,
                    marketNote,
                  });
                  setShowReceipt(true);
                }}
                className="flex-1 py-3.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-black rounded-2xl shadow-lg transition-all active:scale-95 text-lg flex items-center justify-center gap-2"
              >
                <span>تأكيد البيع</span>
                <span>💰</span>
              </button>
              <button
                onClick={() => setShowConfirmSellAll(false)}
                className="flex-1 py-3.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-2xl transition-all active:scale-95 text-lg"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------ UPGRADE CONFIRMATION MODAL ------------------ */}
      {showConfirmUpgrade && !fishStorageUpgrade && !building.isMaxLevel && (
        <div className="fixed inset-0 z-[150] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border-3 border-amber-400 rounded-3xl p-6 sm:p-8 max-w-md w-[95%] text-center shadow-2xl font-['Cairo',_sans-serif]" dir="rtl">
            <h4 className="text-amber-300 font-black text-2xl sm:text-3xl mb-3">ترقية بيت السمك</h4>
            <p className="text-slate-200 text-base sm:text-lg mb-4 font-bold leading-relaxed">
              هل تريد بدء ترقية بيت السمك إلى المستوى {building.level + 1}؟
            </p>
            <div className="text-sm sm:text-base font-black text-amber-200 bg-amber-950/60 p-4 rounded-2xl border-2 border-amber-500/40 mb-6 shadow-inner flex flex-col gap-2">
              <div>التكلفة: {building.cost.toLocaleString()} 🪙 ذهب | السعة الجديدة: {building.nextCapacity.toLocaleString()}</div>
              <div className="text-sky-200">⏳ الوقت المستغرق: {building.durationText}</div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowConfirmUpgrade(false);
                  onUpgrade();
                }}
                className="flex-1 py-3.5 sm:py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-2xl shadow-lg transition-all active:scale-95 text-lg sm:text-xl cursor-pointer"
              >
                بدء الترقية
              </button>
              <button
                onClick={() => setShowConfirmUpgrade(false)}
                className="flex-1 py-3.5 sm:py-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-2xl transition-all active:scale-95 text-lg sm:text-xl cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------ ENLARGED & CLEAR FULL MARKET PRICE BOARD MODAL ------------------ */}
      {showMarketBoard && (
        <div
          className="fixed inset-0 z-[155] bg-black/90 flex items-center justify-center p-2 sm:p-4"
          onClick={() => setShowMarketBoard(false)}
        >
          <div
            className="bg-slate-950 border-[3px] border-amber-400 rounded-3xl p-3.5 sm:p-6 max-w-5xl w-full sm:w-[98%] max-h-[96vh] flex flex-col shadow-[0_0_50px_rgba(245,158,11,0.35)] font-['Cairo',_sans-serif]"
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b-2 border-slate-800 pb-3.5 mb-3.5">
              <div>
                <h4 className="text-amber-300 font-black text-2xl sm:text-3xl drop-shadow">
                  📊 جدول أسعار الأسماك الكامل
                </h4>
                <p className="text-sm sm:text-lg text-sky-100 font-bold mt-1 leading-relaxed">
                  أقل سعر وأعلى سعر والسعر المباشر الآن لجميع الأسماك ({allMarketQuotes.length + submarineMarketQuotes.length} نوع)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMarketBoard(false)}
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-black text-2xl flex items-center justify-center border-2 border-white/80 cursor-pointer shrink-0 shadow-lg"
                title="إغلاق جدول الأسعار"
              >
                ✕
              </button>
            </div>

            {/* Clear Two-Window Schedule Explanation + Live Status */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
              <div
                className={`rounded-2xl px-4 py-3.5 border-2 transition-all ${
                  marketWindow.isSurgeActive
                    ? 'bg-amber-950/85 border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.28)]'
                    : 'bg-slate-900/95 border-amber-500/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                  <span className="text-amber-300 font-black text-base sm:text-lg">
                    🔥 ساعات الذروة (الأسماك العادية)
                  </span>
                  {marketWindow.isSurgeActive && (
                    <span className="px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs sm:text-sm font-black">
                      فعّالة الآن
                    </span>
                  )}
                </div>
                <div className="text-white font-black text-base sm:text-xl leading-snug">
                  8:00 – 9:00 صباحاً &nbsp;|&nbsp; 10:00 – 11:00 مساءً
                </div>
              </div>

              <div
                className={`rounded-2xl px-4 py-3.5 border-2 transition-all ${
                  !marketWindow.isSurgeActive
                    ? 'bg-sky-950/90 border-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.22)]'
                    : 'bg-slate-900/95 border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                  <span className="text-sky-200 font-black text-sm sm:text-base">
                    ⏳ {marketWindow.nextActionLabel}
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-slate-950/90 border-2 border-amber-400/70 text-amber-300 font-black text-lg sm:text-2xl leading-none">
                    {renderRtlSafeCountdown(marketWindow.remainingMs)}
                  </span>
                </div>
                <div className="text-slate-100 font-bold text-xs sm:text-base leading-snug">
                  باقي الأوقات: أقل سعر للأسماك العادية
                </div>
              </div>
            </div>

            {/* Submarine Thursday Weekly Surge Banner — Enlarged & High-Contrast */}
            <div
              className={`rounded-2xl px-4 py-3.5 mb-3.5 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                submarineWindow.isSurgeActive
                  ? 'bg-emerald-950/90 border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.3)]'
                  : 'bg-gradient-to-l from-indigo-950/95 via-slate-900/95 to-cyan-950/95 border-cyan-400/80 shadow-[0_0_18px_rgba(34,211,238,0.18)]'
              }`}
            >
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-white font-black text-base sm:text-xl leading-snug">
                    🤿 ذروة سمك الغواصات: كل خميس 9:00 – 10:00 مساءً
                  </span>
                  {submarineWindow.isSurgeActive && (
                    <span className="px-3 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-xs sm:text-sm font-black">
                      مرتفع الآن
                    </span>
                  )}
                </div>
                <div className="text-cyan-100 font-bold text-sm sm:text-base">
                  ساعة واحدة فقط أسبوعياً • أقل سعر 21 ⭐ وأعلى سعر 36
                </div>
              </div>
              <div className="flex flex-col items-center sm:items-end gap-1 shrink-0 bg-slate-950/85 border-2 border-amber-400/70 rounded-2xl px-4 py-2.5">
                <span className="text-xs sm:text-sm font-black text-cyan-200">
                  {submarineWindow.isSurgeActive ? 'ينتهي الارتفاع خلال:' : 'المتبقي ليوم الخميس 9:00 م:'}
                </span>
                <span className="font-black text-amber-300 text-xl sm:text-2xl leading-none">
                  {renderRtlSafeCountdown(submarineWindow.remainingMs)}
                </span>
              </div>
            </div>

            {/* Large Search Input */}
            <input
              type="text"
              value={marketSearch}
              onChange={(e) => setMarketSearch(e.target.value)}
              placeholder="🔍 ابحث باسم السمكة أو رقم المستوى (مثل: مرجان الظل، سلطان الجبابرة، حوت القلعة)..."
              className="w-full mb-3.5 px-4 sm:px-5 py-3.5 rounded-2xl bg-slate-900 border-2 border-sky-400/60 text-white text-base sm:text-lg font-bold placeholder:text-slate-300 focus:outline-none focus:border-amber-400 shadow-inner"
            />

            {/* Large Spacious Table */}
            <div className="flex-1 overflow-y-auto pr-0.5 space-y-3">
              {/* Dedicated Submarine Fish Section */}
              {submarineMarketQuotes.length > 0 && (
                <div className="mb-5 space-y-2.5">
                  <div className="px-4 py-3 rounded-2xl bg-gradient-to-l from-indigo-900 to-cyan-900 border-2 border-cyan-300/80 flex items-center justify-between gap-2 flex-wrap shadow-md">
                    <span className="text-amber-300 font-black text-lg sm:text-2xl">
                      🤿 أسعار سمك الغواصات
                    </span>
                    <span
                      className={`px-3 py-1 rounded-xl text-xs sm:text-base font-black border ${
                        submarineWindow.isSurgeActive
                          ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                          : 'bg-slate-950/85 text-cyan-200 border-cyan-400/60'
                      }`}
                    >
                      {submarineWindow.isSurgeActive ? '🔥 أعلى سعر الآن' : '📉 أقل سعر حالياً (خميس 9–10 م)'}
                    </span>
                  </div>
                  <div className="grid grid-cols-12 gap-2 sm:gap-3 px-2.5 sm:px-5 py-3 rounded-2xl bg-slate-900 border-2 border-cyan-400/50 text-sm sm:text-lg font-black text-white">
                    <div className="col-span-5">نوع السمكة / المستوى</div>
                    <div className="col-span-2 text-center text-emerald-300">أقل سعر</div>
                    <div className="col-span-2 text-center text-rose-300">أعلى سعر</div>
                    <div className="col-span-3 text-center text-amber-300">السعر الآن</div>
                  </div>
                  {submarineMarketQuotes.map((item) => (
                    <div
                      key={item.id}
                      className={`grid grid-cols-12 gap-2 sm:gap-3 items-center px-2.5 sm:px-5 py-3.5 rounded-2xl border-2 transition-colors ${
                        item.isPeak
                          ? 'bg-gradient-to-l from-emerald-950/75 via-slate-900 to-indigo-950/75 border-emerald-400 shadow-[0_2px_16px_rgba(16,185,129,0.22)]'
                          : 'bg-indigo-950/55 border-cyan-400/50'
                      }`}
                    >
                      <div className="col-span-5 flex items-center gap-2.5 sm:gap-4 min-w-0">
                        <div className="w-14 h-14 sm:w-[72px] sm:h-[72px] rounded-2xl bg-slate-950 border-2 border-cyan-400/60 flex items-center justify-center shrink-0 p-1 overflow-hidden shadow-inner">
                          <img
                            src={item.image}
                            alt={item.name}
                            loading="lazy"
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0 flex flex-col gap-0.5">
                          <span className="text-[#e6faf7] font-black text-base sm:text-xl leading-tight break-words">
                            {getClientFishDisplayName(item.name)}
                          </span>
                          <span className="text-xs sm:text-base font-black text-amber-300">
                            {item.tierLabel}
                          </span>
                        </div>
                      </div>
                      <div className="col-span-2 flex justify-center">
                        <span className="min-w-[44px] sm:min-w-[58px] text-center px-2 sm:px-3.5 py-2 rounded-xl bg-emerald-950 border-2 border-emerald-400/70 text-emerald-300 font-black text-lg sm:text-2xl tabular-nums">
                          {formatMarketPrice(item.minPrice)}
                        </span>
                      </div>
                      <div className="col-span-2 flex justify-center">
                        <span className="min-w-[44px] sm:min-w-[58px] text-center px-2 sm:px-3.5 py-2 rounded-xl bg-rose-950 border-2 border-rose-400/70 text-rose-300 font-black text-lg sm:text-2xl tabular-nums">
                          {formatMarketPrice(item.maxPrice)}
                        </span>
                      </div>
                      <div className="col-span-3 flex flex-col items-center justify-center gap-1">
                        <span
                          className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl font-black text-lg sm:text-2xl tabular-nums border-2 shadow-md ${
                            item.isPeak
                              ? 'bg-emerald-400 text-slate-950 border-emerald-100'
                              : 'bg-slate-950 text-amber-300 border-cyan-400/70'
                          }`}
                        >
                          <span>{formatMarketPrice(item.currentPrice)}</span>
                          <img src={GOLD_COIN_ICON} alt="" className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0" />
                        </span>
                        <span
                          className={`text-xs sm:text-sm font-black ${
                            item.isPeak ? 'text-emerald-300' : 'text-cyan-200'
                          }`}
                        >
                          {item.isPeak ? '🔥 أعلى سعر' : 'أقل سعر'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Regular Ships Fish Section Header */}
              <div className="sticky top-0 z-10 grid grid-cols-12 gap-2 sm:gap-3 px-2.5 sm:px-5 py-3.5 rounded-2xl bg-slate-900 border-2 border-sky-400/70 text-sm sm:text-lg font-black text-white shadow-lg">
                <div className="col-span-5">نوع السمكة</div>
                <div className="col-span-2 text-center text-rose-300">أقل سعر</div>
                <div className="col-span-2 text-center text-emerald-300">أعلى سعر</div>
                <div className="col-span-3 text-center text-amber-300">السعر الآن</div>
              </div>

              {allMarketQuotes.length === 0 ? (
                <div className="py-12 text-center text-slate-300 font-bold text-lg sm:text-xl">
                  لا توجد أسماك مطابقة للبحث.
                </div>
              ) : (
                allMarketQuotes.map((item, idx) => {
                  const thumbUrl = getFishImageUrl(item.name, item.shipLevelHint);
                  return (
                    <div
                      key={item.id}
                      className={`grid grid-cols-12 gap-2 sm:gap-3 items-center px-2.5 sm:px-5 py-3.5 rounded-2xl border-2 transition-colors ${
                        item.isPeak
                          ? 'bg-gradient-to-l from-amber-950/70 via-slate-900 to-slate-900 border-amber-400 shadow-[0_2px_14px_rgba(245,158,11,0.22)]'
                          : idx % 2 === 0
                          ? 'bg-slate-900/95 border-slate-700'
                          : 'bg-slate-900/75 border-slate-800'
                      }`}
                    >
                      {/* Fish Image + Name + Level */}
                      <div className="col-span-5 flex items-center gap-2.5 sm:gap-4 min-w-0">
                        <div className="w-14 h-14 sm:w-[72px] sm:h-[72px] rounded-2xl bg-slate-950 border-2 border-sky-400/50 flex items-center justify-center shrink-0 p-1 overflow-hidden">
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={item.name}
                              loading="lazy"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <span className="text-3xl sm:text-4xl">🐟</span>
                          )}
                        </div>
                        <div className="min-w-0 flex flex-col gap-0.5">
                          <span className="text-[#e6faf7] font-black text-base sm:text-xl leading-tight break-words">
                            {getClientFishDisplayName(item.name)}
                          </span>
                          {item.shipLevelHint !== undefined && (
                            <span className="text-xs sm:text-base font-bold text-sky-300">
                              سفينة مستوى {item.shipLevelHint}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Min Price */}
                      <div className="col-span-2 flex justify-center">
                        <span className="min-w-[44px] sm:min-w-[58px] text-center px-2 sm:px-3.5 py-2 rounded-xl bg-rose-950 border-2 border-rose-400/60 text-rose-200 font-black text-lg sm:text-2xl tabular-nums">
                          {formatMarketPrice(item.minPrice)}
                        </span>
                      </div>

                      {/* Max Price */}
                      <div className="col-span-2 flex justify-center">
                        <span className="min-w-[44px] sm:min-w-[58px] text-center px-2 sm:px-3.5 py-2 rounded-xl bg-emerald-950 border-2 border-emerald-400/60 text-emerald-200 font-black text-lg sm:text-2xl tabular-nums">
                          {formatMarketPrice(item.maxPrice)}
                        </span>
                      </div>

                      {/* Current Live Price + Status */}
                      <div className="col-span-3 flex flex-col items-center justify-center gap-1">
                        <span
                          className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl font-black text-lg sm:text-2xl tabular-nums border-2 shadow-md ${
                            item.isPeak
                              ? 'bg-amber-400 text-slate-950 border-amber-100'
                              : 'bg-slate-950 text-amber-300 border-sky-400/60'
                          }`}
                        >
                          <span>{formatMarketPrice(item.currentPrice)}</span>
                          <img src={GOLD_COIN_ICON} alt="" className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0" />
                        </span>
                        <span
                          className={`text-xs sm:text-sm font-black ${
                            item.isPeak ? 'text-amber-300' : 'text-sky-200'
                          }`}
                        >
                          {item.isPeak ? '🔥 أعلى سعر' : 'أقل سعر'}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FishHouseComponent;
