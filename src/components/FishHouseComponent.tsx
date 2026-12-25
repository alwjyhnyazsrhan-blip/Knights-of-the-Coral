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

type InventorySortMode = 'value' | 'qty' | 'name';
type MarketBoardFilter = 'all' | 'regular' | 'submarine' | 'peak';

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

// RTL-safe countdown formatter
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
        <span className="opacity-50">·</span>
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

// Refined maritime rarity tokens matching Dark Fleet's obsidian + rose-copper + teal language
const getFishVisualSpec = (name: string) => {
  const n = name.trim();
  if (
    n.includes('برق') ||
    n.includes('نار') ||
    n.includes('ذهبي') ||
    n.includes('تنين') ||
    n.includes('جليدي') ||
    n.includes('حوت') ||
    n.includes('أسطوري')
  ) {
    return {
      symbol: n.includes('حوت') ? '🐋' : '👑',
      rarity: 'أسطوري' as const,
      accentHex: '#f5b942',
      topStripe: 'bg-[#f5b942]',
      rarityText: 'text-[#fde68a]',
      borderClass: 'border-[#f5b942]/35 hover:border-[#f5b942]/80',
      chamberBg: 'radial-gradient(circle at 50% 55%, rgba(245, 185, 66, 0.22) 0%, rgba(4, 17, 20, 0.68) 76%)',
    };
  }
  if (n.includes('سمكة الأعماق') || n.includes('شيطان البحر') || n.includes('الشيطان البحري')) {
    return {
      symbol: '🦈',
      rarity: 'ملحمي' as const,
      accentHex: '#f07c4a',
      topStripe: 'bg-[#f07c4a]',
      rarityText: 'text-[#ffd5bd]',
      borderClass: 'border-[#f07c4a]/50 hover:border-[#f07c4a]/90',
      chamberBg: 'radial-gradient(circle at 50% 55%, rgba(240, 124, 74, 0.22) 0%, rgba(4, 17, 20, 0.68) 76%)',
    };
  }
  if (
    n.includes('قمر') ||
    n.includes('أحمر') ||
    n.includes('قرش') ||
    n.includes('مارلن') ||
    n.includes('براكودا') ||
    n.includes('سيف') ||
    n.includes('شفنين') ||
    n.includes('صفراء') ||
    n.includes('ذهب')
  ) {
    return {
      symbol: '🐠',
      rarity: 'نادر' as const,
      accentHex: '#2dd4bf',
      topStripe: 'bg-[#2dd4bf]',
      rarityText: 'text-[#99f6e4]',
      borderClass: 'border-[#2dd4bf]/45 hover:border-[#2dd4bf]/90',
      chamberBg: 'radial-gradient(circle at 50% 55%, rgba(45, 212, 191, 0.20) 0%, rgba(4, 17, 20, 0.68) 76%)',
    };
  }
  return {
    symbol: '🐟',
    rarity: 'عادي' as const,
    accentHex: '#64748b',
    topStripe: 'bg-[#4f7c82]',
    rarityText: 'text-[#b8d8dc]',
    borderClass: 'border-[#2f5b62]/75 hover:border-[#5eead4]/70',
    chamberBg: 'radial-gradient(circle at 50% 55%, rgba(45, 212, 191, 0.14) 0%, rgba(4, 17, 20, 0.70) 78%)',
  };
};

// Reusable mini horizontal position gauge showing where currentPrice sits between min and max
const PriceRangeBar: React.FC<{ min: number; max: number; current: number; isPeak: boolean }> = ({
  min,
  max,
  current,
  isPeak,
}) => {
  const span = Math.max(0.01, max - min);
  const pct = Math.max(0, Math.min(100, ((current - min) / span) * 100));
  return (
    <div className="w-full h-2.5 rounded-full bg-[#072025]/90 border border-white/10 relative overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-300 ${
          isPeak ? 'bg-[#f5b942]' : 'bg-[#2dd4bf]/85'
        }`}
        style={{ width: `${Math.max(10, pct)}%` }}
      />
    </div>
  );
};

const FishHouseComponent: React.FC<FishHouseComponentProps> = ({
  userLevel,
  fishStorageUpgrade = null,
  fishFreshnessState = null,
  freezeCardCount = 0,
  fishInventory = {},
  onUpgrade,
  onSkipUpgrade,
  onToggleFreezeFish,
  onActivateFreezeCard,
  onSellFish,
  onSellAllFish,
  onClose,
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
  const [marketFilter, setMarketFilter] = useState<MarketBoardFilter>('all');
  const [sortMode, setSortMode] = useState<InventorySortMode>('value');
  const [hoveredChartIdx, setHoveredChartIdx] = useState<number | null>(null);
  const [showReceipt, setShowReceipt] = useState<boolean>(false);

  // Live 1-second tick for both market windows and upgrade timer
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

  const totalFishCount = useMemo(
    () => Object.values(displayInventory).reduce((sum: number, val: number) => sum + val, 0),
    [displayInventory]
  );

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

  const getFishQuote = (name: string) => getLiveFishMarketQuote(name, undefined, timerNow);
  const getFishUnitVal = (name: string) => getFishUnitPrice(name, undefined, timerNow);

  const sortedInventoryEntries = useMemo(() => {
    const entries = Object.entries(displayInventory);
    if (sortMode === 'qty') {
      return entries.sort((a, b) => b[1] - a[1]);
    }
    if (sortMode === 'name') {
      return entries.sort((a, b) =>
        getClientFishDisplayName(a[0]).localeCompare(getClientFishDisplayName(b[0]), 'ar')
      );
    }
    return entries.sort(
      (a, b) =>
        b[1] * getFishUnitPrice(b[0], undefined, timerNow) -
        a[1] * getFishUnitPrice(a[0], undefined, timerNow)
    );
  }, [displayInventory, sortMode, marketWindowKey, submarineWindowKey]);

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
    const filtered = !q
      ? list
      : list.filter(
          (item) =>
            item.name.includes(q) ||
            getClientFishDisplayName(item.name).includes(q) ||
            (item.shipLevelHint !== undefined && String(item.shipLevelHint).includes(q))
        );
    if (marketFilter === 'submarine') return [];
    if (marketFilter === 'peak') return filtered.filter((item) => item.isPeak);
    return filtered;
  }, [showMarketBoard, marketWindowKey, marketSearch, marketFilter]);

  const submarineMarketQuotes = useMemo(() => {
    if (!showMarketBoard) return [];
    const list = getSubmarineMarketFishQuotes(timerNow);
    const q = marketSearch.trim();
    const filtered = !q
      ? list
      : list.filter(
          (item) =>
            item.name.includes(q) ||
            getClientFishDisplayName(item.name).includes(q) ||
            item.tierLabel.includes(q) ||
            (item.shipLevelHint !== undefined && String(item.shipLevelHint).includes(q))
        );
    if (marketFilter === 'regular') return [];
    if (marketFilter === 'peak') return filtered.filter((item) => item.isPeak);
    return filtered;
  }, [showMarketBoard, submarineWindowKey, marketSearch, marketFilter]);

  const totalBoardCount = useMemo(() => {
    if (!showMarketBoard) return 0;
    return getAllMarketFishQuotes(timerNow).length + getSubmarineMarketFishQuotes(timerNow).length;
  }, [showMarketBoard, marketWindowKey, submarineWindowKey]);

  const handleSelectFish = (fishName: string) => {
    const count = displayInventory[fishName] || 0;
    setSelectedFish(fishName);
    setHoveredChartIdx(null);
    setSellAmount(count);
  };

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

  const handleFinalizeSell = () => {
    if (receiptData && receiptData.fishName !== 'جميع أسماك المخزن') {
      onSellFish(receiptData.fishName, receiptData.amount, receiptData.finalIncome);
    }
    setShowReceipt(false);
    setReceiptData(null);
    setSelectedFish(null);
  };

  const handleFinalizeSellAndExit = () => {
    handleFinalizeSell();
    onClose();
  };

  const capacityRatio = Math.min(100, Math.max(0, (totalFishCount / Math.max(1, building.capacity)) * 100));
  const freshnessBarColor = isFrozen
    ? 'bg-gradient-to-l from-[#67e8f9] to-[#0891b2]'
    : freshnessMetrics.freshnessPct >= 70
    ? 'bg-gradient-to-l from-[#5eead4] to-[#0d9488]'
    : freshnessMetrics.freshnessPct >= 40
    ? 'bg-gradient-to-l from-[#fde047] to-[#d97706]'
    : 'bg-gradient-to-l from-[#fb7185] to-[#be123c]';
  const freshnessTextColor = isFrozen
    ? 'text-[#67e8f9]'
    : freshnessMetrics.freshnessPct >= 70
    ? 'text-[#5eead4]'
    : freshnessMetrics.freshnessPct >= 40
    ? 'text-[#fde047]'
    : 'text-[#fb7185]';

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#031013] flex flex-col justify-between text-[#eefaf8] font-['Tajawal',_sans-serif] overflow-hidden select-none"
      dir="rtl"
      style={{
        backgroundImage: `linear-gradient(180deg, rgba(2, 14, 18, 0.34) 0%, rgba(2, 13, 17, 0.42) 55%, rgba(2, 10, 14, 0.56) 100%), url("${CLIENT_BG_WAREHOUSE_VAULT}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {/* Top Architectural Header Bar */}
      <header className="w-full border-b border-[#2dd4bf]/30 bg-[#031418]/74 backdrop-blur-md z-20 shrink-0 shadow-lg">
        <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 h-[76px] sm:h-[84px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
            <img
              src={building.imageUrl}
              alt="مخزن السمك"
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover border-2 border-[#f07c4a]/60 shrink-0 bg-[#072126] shadow-md"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-[#fef3eb] truncate whitespace-nowrap drop-shadow">
                  مخزن السمك
                </h1>
                <span className="text-sm sm:text-base font-extrabold text-[#99f6e4] whitespace-nowrap">
                  مستوى {building.level}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs sm:text-sm text-[#c1dde0] font-bold whitespace-nowrap">
                <span>{CLIENT_BRAND_NAME}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-[#ffd5bd] font-extrabold" dir="ltr">
                  {totalFishCount.toLocaleString()} / {building.capacity.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {selectedFish ? (
              <button
                type="button"
                onClick={() => setSelectedFish(null)}
                className="px-3.5 sm:px-5 py-2.5 rounded-xl border border-[#2dd4bf]/55 bg-[#07252b]/85 hover:bg-[#0d3b44] text-[#ccfbf1] text-sm sm:text-base font-black transition-colors whitespace-nowrap cursor-pointer shadow-md"
              >
                العودة للمخزن
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowMarketBoard(true)}
                className="px-3.5 sm:px-5 py-2.5 rounded-xl border border-[#f5b942]/65 bg-[#261d08]/88 hover:bg-[#382b0c] text-[#fde68a] text-sm sm:text-base font-black transition-colors whitespace-nowrap cursor-pointer shadow-md"
              >
                جدول الأسعار
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 sm:px-5 py-2.5 rounded-xl bg-[#c2410c] hover:bg-[#ea580c] border border-[#ffd5bd]/55 text-white text-sm sm:text-base font-black transition-colors whitespace-nowrap cursor-pointer shadow-md"
              title="الرجوع إلى الميناء"
            >
              خروج
            </button>
          </div>
        </div>
      </header>

      {/* ================== SCREEN 1: MAIN FISH STORAGE VAULT ================== */}
      {!selectedFish && (
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 max-w-6xl mx-auto w-full relative z-10 flex flex-col gap-4">
          {/* Exchange Schedule & Freshness Unified Command Panel */}
          <section className="rounded-2xl bg-[#04161a]/72 backdrop-blur-md border border-[#2dd4bf]/30 overflow-hidden shadow-2xl">
            {/* Two-Column Live Exchange Schedule */}
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[#2dd4bf]/20">
              {/* Regular Fish Market Window */}
              <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base font-bold text-[#c1dde0] mb-1">
                    <span>بورصة الأسماك العادية</span>
                    <span aria-hidden="true">·</span>
                    <span className={marketWindow.isSurgeActive ? 'text-[#f5b942] font-black' : 'text-[#5eead4] font-black'}>
                      {marketWindow.isSurgeActive ? 'ذروة مفعّلة' : 'السعر الأساسي'}
                    </span>
                  </div>
                  <div className="text-base sm:text-lg font-black text-[#fef3eb] leading-snug">
                    {marketWindow.isSurgeActive
                      ? 'أعلى سعر متاح الآن'
                      : 'الارتفاع: 8–9 ص · 10–11 م'}
                  </div>
                </div>
                <div className="text-left shrink-0">
                  <div className="text-xs sm:text-sm font-bold text-[#b8d8dc] mb-0.5">
                    {marketWindow.nextActionLabel}
                  </div>
                  <div className={`text-lg sm:text-xl font-black ${marketWindow.isSurgeActive ? 'text-[#fde68a]' : 'text-[#5eead4]'}`}>
                    {renderRtlSafeCountdown(marketWindow.remainingMs)}
                  </div>
                </div>
              </div>

              {/* Submarine Weekly Market Window */}
              <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base font-bold text-[#c1dde0] mb-1">
                    <span>بورصة سمك الغواصات</span>
                    <span aria-hidden="true">·</span>
                    <span className={submarineWindow.isSurgeActive ? 'text-[#5eead4] font-black' : 'text-[#ff9e6d] font-black'}>
                      {submarineWindow.isSurgeActive ? 'ذروة مفعّلة' : 'خميس 9–10 م'}
                    </span>
                  </div>
                  <div className="text-base sm:text-lg font-black text-[#fef3eb] leading-snug">
                    {submarineWindow.isSurgeActive
                      ? 'أعلى سعر للغواصات الآن'
                      : 'ساعة واحدة أسبوعياً'}
                  </div>
                </div>
                <div className="text-left shrink-0">
                  <div className="text-xs sm:text-sm font-bold text-[#b8d8dc] mb-0.5">
                    {submarineWindow.isSurgeActive ? 'تنتهي خلال' : 'الموعد القادم'}
                  </div>
                  <div className={`text-lg sm:text-xl font-black ${submarineWindow.isSurgeActive ? 'text-[#5eead4]' : 'text-[#ffd5bd]'}`}>
                    {renderRtlSafeCountdown(submarineWindow.remainingMs)}
                  </div>
                </div>
              </div>
            </div>

            {/* Freshness & Freeze Rail */}
            <div className="px-4 sm:px-5 py-4 border-t border-[#2dd4bf]/20 bg-[#031216]/60 flex flex-wrap items-center justify-between gap-4">
              <div className="flex-1 min-w-[220px] flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-3 text-base sm:text-lg font-bold">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[#eefaf8] font-black">صلاحية المخزون</span>
                    <span className={`font-black tabular-nums ${freshnessTextColor}`}>
                      {freshnessMetrics.freshnessPct}%
                    </span>
                    <span aria-hidden="true" className="text-[#5a848a]">·</span>
                    <span className="text-sm font-bold text-[#c1dde0]">
                      {isFrozen ? 'مجمّد وثابت' : 'ينقص 1% كل ساعة'}
                    </span>
                  </div>
                  <span className="text-sm sm:text-base font-black text-[#d4ece9] tabular-nums">
                    {isFrozen ? (
                      freshnessMetrics.freezeRemainingMs > 0 ? (
                        <span dir="ltr" className="font-mono text-[#67e8f9]">
                          {formatFishingCountdown(freshnessMetrics.freezeRemainingMs)}
                        </span>
                      ) : (
                        'نشط'
                      )
                    ) : totalFishCount > 0 && freshnessMetrics.freshnessPct > 0 ? (
                      <span dir="ltr" className="font-mono text-[#fde68a]">
                        -{formatFishingCountdown(freshnessMetrics.nextDecayInMs)}
                      </span>
                    ) : totalFishCount <= 0 ? (
                      'المخزن فارغ'
                    ) : (
                      'منتهية'
                    )}
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-[#072025]/90 border border-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${freshnessBarColor}`}
                    style={{ width: `${freshnessMetrics.freshnessPct}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleFreeze}
                className={`px-4 sm:px-5 py-2.5 rounded-xl font-black text-base border-2 transition-colors cursor-pointer shrink-0 flex items-center gap-3 whitespace-nowrap shadow-lg ${
                  isFrozen
                    ? 'bg-[#08384a]/90 hover:bg-[#0e4e66] border-[#67e8f9]/70 text-[#cffafe]'
                    : 'bg-[#0a3b35]/90 hover:bg-[#10534a] border-[#2dd4bf]/65 text-[#ccfbf1]'
                }`}
              >
                <img
                  src={FISH_FREEZE_CARD_ICON}
                  alt="بطاقة التجميد"
                  className="w-8 h-8 rounded-lg object-cover border border-white/30 shrink-0"
                />
                <span>
                  {isFrozen ? 'تمديد التجميد +24س' : 'تجميد 24 ساعة'} ({freezeCardCount})
                </span>
              </button>
            </div>
          </section>

          {/* Inventory Toolbar (Sort Controls + Total Estimated Payout) */}
          {Object.keys(displayInventory).length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#04161a]/74 backdrop-blur-md border border-[#2dd4bf]/30 shadow-lg">
                {(
                  [
                    { id: 'value', label: 'الأعلى قيمة' },
                    { id: 'qty', label: 'الأكثر كمية' },
                    { id: 'name', label: 'الاسم' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortMode(opt.id)}
                    className={`px-3.5 sm:px-4 py-2 rounded-lg text-sm sm:text-base font-black transition-colors whitespace-nowrap cursor-pointer ${
                      sortMode === opt.id
                        ? 'bg-[#12515c] text-[#fef3eb] border border-[#5eead4]/40'
                        : 'text-[#c1dde0] hover:text-[#fef3eb]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#04161a]/74 backdrop-blur-md border border-[#f5b942]/35 text-base sm:text-lg font-bold text-[#d4ece9] shadow-lg">
                <span>إجمالي قيمة المخزون:</span>
                <span className="inline-flex items-center gap-2 text-[#fde68a] text-lg sm:text-xl font-black tabular-nums">
                  <span>{totalSellAllValue.toLocaleString()}</span>
                  <img src={GOLD_COIN_ICON} alt="ذهب" className="w-6 h-6 object-contain" />
                </span>
              </div>
            </div>
          )}

          {/* Inventory Grid — Large Readable Auction Lot Cards */}
          <section className="w-full flex-1">
            {sortedInventoryEntries.length === 0 ? (
              <div className="w-full py-16 px-6 rounded-2xl bg-[#04161a]/68 backdrop-blur-md border border-dashed border-[#2dd4bf]/45 flex flex-col items-center justify-center text-center shadow-2xl">
                <div className="w-20 h-20 rounded-full border-2 border-[#2dd4bf]/45 bg-[#092e36]/80 flex items-center justify-center text-4xl mb-4">
                  🐟
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-[#fef3eb] mb-2">
                  مخزن الأسماك فارغ حالياً
                </h3>
                <p className="text-base text-[#c1dde0] max-w-md leading-relaxed font-bold">
                  أرسل سفنك في رحلات الصيد داخل الميناء لجمع الأسماك وعرضها هنا للبيع بأفضل سعر في البورصة.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {sortedInventoryEntries.map(([name, count]) => {
                  const spec = getFishVisualSpec(name);
                  const quote = getFishQuote(name);
                  const lotTotal = applyFreshnessToGoldValue(
                    Math.round(count * quote.currentPrice),
                    freshnessMetrics.freshnessPct
                  ).netGold;
                  return (
                    <button
                      type="button"
                      key={name}
                      onClick={() => handleSelectFish(name)}
                      className={`group text-right relative rounded-2xl overflow-hidden bg-[#04161a]/76 backdrop-blur-md border-2 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer flex flex-col shadow-xl ${spec.borderClass}`}
                    >
                      {/* Top Rarity Hairline */}
                      <div className={`w-full h-1.5 ${spec.topStripe}`} />

                      {/* Specimen Display Chamber */}
                      <div
                        className="relative w-full h-36 sm:h-40 flex items-center justify-center px-3 py-2"
                        style={{ background: spec.chamberBg }}
                      >
                        {getFishImageUrl(name) ? (
                          <img
                            src={getFishImageUrl(name)}
                            alt={getClientFishDisplayName(name)}
                            loading="eager"
                            decoding="async"
                            className="w-full h-28 sm:h-32 object-contain pointer-events-none select-none transition-transform duration-200 group-hover:scale-105"
                            style={{
                              filter: 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.9)) contrast(1.08)',
                            }}
                          />
                        ) : (
                          <span className="text-5xl">{spec.symbol}</span>
                        )}
                      </div>

                      {/* Clear Metadata & Price Ledger */}
                      <div className="p-3.5 sm:p-4 flex flex-col gap-2.5 flex-1 justify-between border-t border-[#2dd4bf]/20">
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-black mb-1">
                            <span className={spec.rarityText}>{spec.rarity}</span>
                            {quote.isDynamicMarket && quote.isPeak && (
                              <span className="text-[#f5b942]">ذروة الآن</span>
                            )}
                            {quote.isDynamicMarket && !quote.isPeak && quote.trend === 'up' && (
                              <span className="text-[#5eead4] tabular-nums" dir="ltr">
                                +{formatMarketPrice(quote.delta)}
                              </span>
                            )}
                            {quote.isDynamicMarket && !quote.isPeak && quote.trend === 'down' && (
                              <span className="text-[#fb7185] tabular-nums" dir="ltr">
                                {formatMarketPrice(quote.delta)}
                              </span>
                            )}
                          </div>
                          <div className="text-base sm:text-lg font-black text-[#fef3eb] truncate leading-snug">
                            {getClientFishDisplayName(name)}
                          </div>
                          {quote.isDynamicMarket && (
                            <div className="text-xs sm:text-sm font-bold text-[#a9cbcf] tabular-nums mt-0.5" dir="ltr">
                              {formatMarketPrice(quote.minPrice)} – {formatMarketPrice(quote.maxPrice)}
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          {quote.isDynamicMarket && (
                            <PriceRangeBar
                              min={quote.minPrice}
                              max={quote.maxPrice}
                              current={quote.currentPrice}
                              isPeak={quote.isPeak}
                            />
                          )}
                          <div className="flex items-center justify-between gap-2 pt-1 text-sm sm:text-base font-black">
                            <span className="text-[#e6faf7] tabular-nums" dir="ltr">
                              ×{count.toLocaleString()}
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-[#fde68a] text-base sm:text-lg font-black tabular-nums">
                              <span>{formatMarketPrice(quote.currentPrice)}</span>
                              <img src={GOLD_COIN_ICON} alt="" className="w-5 h-5 object-contain shrink-0" />
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs sm:text-sm text-[#b8d8dc] font-bold tabular-nums border-t border-[#2dd4bf]/15 pt-1.5">
                            <span>القيمة</span>
                            <span className="text-[#fef3eb] font-black">{lotTotal.toLocaleString()}</span>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Bottom Capacity & Upgrade Console */}
          <section className="rounded-2xl bg-[#04161a]/76 backdrop-blur-md border border-[#2dd4bf]/30 p-4 sm:p-5 flex flex-col gap-3.5 mt-1 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex-1 min-w-[200px] flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-3 text-base sm:text-lg font-black">
                  <span className="text-[#fef3eb]">سعة المخزن</span>
                  <span className="text-[#ffd5bd] tabular-nums" dir="ltr">
                    {totalFishCount.toLocaleString()} / {building.capacity.toLocaleString()}
                    <span className="text-sm text-[#b8d8dc] mr-2 font-bold"> ({Math.round(capacityRatio)}%)</span>
                  </span>
                </div>
                <div className="w-full h-3.5 rounded-full bg-[#072025]/90 border border-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      capacityRatio >= 95
                        ? 'bg-gradient-to-l from-[#fb7185] to-[#e11d48]'
                        : capacityRatio >= 75
                        ? 'bg-gradient-to-l from-[#f5b942] to-[#d97706]'
                        : 'bg-gradient-to-l from-[#5eead4] to-[#0f766e]'
                    }`}
                    style={{ width: `${capacityRatio}%` }}
                  />
                </div>
              </div>

              {fishStorageUpgrade ? (
                <div className="px-4 py-2.5 rounded-xl border border-[#f5b942]/55 bg-[#261d08]/88 text-[#fde68a] text-base font-black whitespace-nowrap">
                  جاري الترقية لمستوى {fishStorageUpgrade.targetLevel}
                </div>
              ) : building.isMaxLevel ? (
                <div className="px-4 py-2.5 rounded-xl border border-[#2dd4bf]/50 bg-[#093238]/88 text-[#99f6e4] text-base font-black whitespace-nowrap">
                  أقصى مستوى
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowConfirmUpgrade(true)}
                  className="px-6 py-3 rounded-xl bg-[#f07c4a] hover:bg-[#fb923c] text-[#1c0902] font-black text-base sm:text-lg transition-colors cursor-pointer whitespace-nowrap shadow-lg"
                >
                  ترقية السعة
                </button>
              )}
            </div>

            {fishStorageUpgrade && (() => {
              const remainingMs = Math.max(0, fishStorageUpgrade.endTime - timerNow);
              const totalMs = fishStorageUpgrade.durationMs > 0 ? fishStorageUpgrade.durationMs : 1;
              const progressPct = Math.min(100, Math.max(0, Math.round(((totalMs - remainingMs) / totalMs) * 100)));
              const skipGemCost = getFishHouseSkipGemCost(fishStorageUpgrade.targetLevel);
              return (
                <div className="pt-3 border-t border-[#2dd4bf]/20 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2 text-base font-bold">
                    <span className="text-[#fde68a] font-black">
                      تقدم الترقية للمستوى {fishStorageUpgrade.targetLevel} ({progressPct}%)
                    </span>
                    <span className="font-mono text-[#fef3eb] font-black tabular-nums" dir="ltr">
                      {remainingMs <= 0 ? 'تكتمل الآن...' : formatFishingCountdown(remainingMs)}
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-[#072025]/90 border border-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-[#fde047] to-[#f07c4a] transition-all duration-500"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  {remainingMs > 0 && onSkipUpgrade && (
                    <button
                      type="button"
                      onClick={onSkipUpgrade}
                      className="self-start px-5 py-2.5 rounded-xl bg-[#0d3b43]/90 hover:bg-[#13525d] border border-[#2dd4bf]/55 text-[#ccfbf1] text-base font-black transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shadow-md"
                    >
                      <span>تخطي الوقت الآن</span>
                      <span className="text-[#5eead4] tabular-nums">💎 {skipGemCost.toLocaleString('en-US')}</span>
                    </button>
                  )}
                </div>
              );
            })()}

            {/* Bottom Twin Action Row */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#2dd4bf]/20">
              <button
                type="button"
                onClick={() => {
                  if (totalFishCount > 0) setShowConfirmSellAll(true);
                }}
                disabled={totalFishCount <= 0}
                className={`py-3.5 px-4 rounded-xl font-black text-base sm:text-lg border-2 transition-colors whitespace-nowrap inline-flex items-center justify-center gap-2 shadow-lg ${
                  totalFishCount > 0
                    ? 'bg-[#0d9488] hover:bg-[#14b8a6] border-[#99f6e4]/55 text-[#031918] cursor-pointer'
                    : 'bg-[#0b2024]/75 border-[#1e4047] text-[#6d9498] cursor-not-allowed'
                }`}
              >
                <span>بيع الكل ({totalSellAllValue.toLocaleString()})</span>
                <img src={GOLD_COIN_ICON} alt="" className="w-5 h-5 object-contain shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const first = sortedInventoryEntries[0]?.[0];
                  if (first) handleSelectFish(first);
                }}
                disabled={totalFishCount <= 0}
                className={`py-3.5 px-4 rounded-xl font-black text-base sm:text-lg border-2 transition-colors whitespace-nowrap shadow-lg ${
                  totalFishCount > 0
                    ? 'bg-[#10353d]/90 hover:bg-[#174c57] border-[#f07c4a]/65 text-[#ffd5bd] cursor-pointer'
                    : 'bg-[#0b2024]/75 border-[#1e4047] text-[#6d9498] cursor-not-allowed'
                }`}
              >
                فتح بورصة الصيد
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ================== SCREEN 2: FISH EXCHANGE & NEW DARK AREA CHART ================== */}
      {selectedFish && !showReceipt && (
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 max-w-5xl mx-auto w-full relative z-10 flex flex-col gap-4">
          {/* Specimen Exchange Header */}
          <section className="rounded-2xl bg-[#04161a]/74 backdrop-blur-md border border-[#2dd4bf]/30 p-4 sm:p-6 flex flex-col sm:flex-row items-center gap-4 sm:gap-6 shadow-2xl">
            <div
              className="w-48 h-36 sm:w-56 sm:h-40 rounded-2xl border-2 border-[#2dd4bf]/40 flex items-center justify-center p-3 shrink-0 shadow-inner"
              style={{ background: getFishVisualSpec(selectedFish).chamberBg }}
            >
              {getFishImageUrl(selectedFish) ? (
                <img
                  src={getFishImageUrl(selectedFish)}
                  alt={getClientFishDisplayName(selectedFish)}
                  loading="eager"
                  decoding="async"
                  className="w-full h-full object-contain"
                  style={{ filter: 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.9))' }}
                />
              ) : (
                <span className="text-6xl">{getFishVisualSpec(selectedFish).symbol}</span>
              )}
            </div>

            <div className="flex-1 w-full flex flex-col gap-2.5 text-center sm:text-right">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-sm sm:text-base font-black">
                <span className={getFishVisualSpec(selectedFish).rarityText}>
                  {getFishVisualSpec(selectedFish).rarity}
                </span>
                <span aria-hidden="true" className="text-[#5a848a]">·</span>
                <span className="text-[#c1dde0]">
                  متوفر: <span className="text-[#fef3eb] tabular-nums">{(displayInventory[selectedFish] || 0).toLocaleString()}</span>
                </span>
                {selectedQuote?.isDynamicMarket && (
                  <>
                    <span aria-hidden="true" className="text-[#5a848a]">·</span>
                    <span className={selectedQuote.isPeak ? 'text-[#f5b942]' : 'text-[#5eead4]'}>
                      {selectedQuote.isPeak ? 'ذروة السعر الآن' : 'السعر الأساسي'}
                    </span>
                  </>
                )}
              </div>

              <h2 className="text-3xl sm:text-4xl font-black text-[#fef3eb] drop-shadow">
                {getClientFishDisplayName(selectedFish)}
              </h2>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-base sm:text-lg font-bold">
                <span className="inline-flex items-center gap-2 text-[#fde68a] text-2xl sm:text-3xl font-black tabular-nums">
                  <span>{formatMarketPrice(selectedQuote?.currentPrice ?? getFishUnitVal(selectedFish))}</span>
                  <img src={GOLD_COIN_ICON} alt="ذهب" className="w-7 h-7 object-contain" />
                </span>
                {selectedQuote?.isDynamicMarket && (
                  <span className="text-[#b8d8dc] font-bold tabular-nums" dir="ltr">
                    [{formatMarketPrice(selectedQuote.minPrice)} – {formatMarketPrice(selectedQuote.maxPrice)}]
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMarketBoard(true)}
                  className="px-4 sm:px-5 py-2.5 rounded-xl bg-[#261d08]/90 hover:bg-[#382b0c] border-2 border-[#f5b942]/60 text-[#fde68a] text-sm sm:text-base font-black transition-colors cursor-pointer whitespace-nowrap shadow-md"
                >
                  كل أسعار البورصة
                </button>
                <button
                  type="button"
                  onClick={handleToggleFreeze}
                  className={`px-4 sm:px-5 py-2.5 rounded-xl border-2 text-sm sm:text-base font-black transition-colors cursor-pointer inline-flex items-center gap-2.5 whitespace-nowrap shadow-md ${
                    isFrozen
                      ? 'bg-[#08384a]/90 border-[#67e8f9]/70 text-[#cffafe]'
                      : 'bg-[#0a3b35]/90 hover:bg-[#10534a] border-[#2dd4bf]/60 text-[#ccfbf1]'
                  }`}
                >
                  <img
                    src={FISH_FREEZE_CARD_ICON}
                    alt=""
                    className="w-7 h-7 rounded-lg object-cover border border-white/25 shrink-0"
                  />
                  <span>
                    {isFrozen
                      ? `مجمّد (${freshnessMetrics.freshnessPct}%)`
                      : `تجميد 24س (${freezeCardCount})`}
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* Brand-New Abyssal Area Chart */}
          {selectedQuote && (() => {
            const pts = selectedQuote.history;
            const minV = selectedQuote.minPrice;
            const maxV = Math.max(selectedQuote.maxPrice, minV + 0.2);
            const midV = Number(((minV + maxV) / 2).toFixed(2));
            const vbW = 680;
            const vbH = 295;
            const padLeft = 82;
            const padRight = 40;
            const padTop = 48;
            const padBottom = 48;
            const plotW = vbW - padLeft - padRight;
            const plotH = vbH - padTop - padBottom;
            const endNowX = padLeft + plotW * 0.88;

            const mapped = pts.map((pt, idx) => {
              const x =
                pts.length <= 1
                  ? endNowX
                  : padLeft + (idx / (pts.length - 1)) * (endNowX - padLeft);
              const ratio = maxV > minV ? (pt.price - minV) / (maxV - minV) : 0.5;
              const y = padTop + plotH - ratio * plotH;
              return { ...pt, x, y };
            });

            // Build smooth cubic Bézier path for a refined trading-terminal curve
            const buildSmoothPath = (arr: typeof mapped) => {
              if (arr.length === 0) return '';
              if (arr.length === 1) return `M ${arr[0].x} ${arr[0].y}`;
              let d = `M ${arr[0].x.toFixed(1)} ${arr[0].y.toFixed(1)}`;
              for (let i = 1; i < arr.length; i++) {
                const prev = arr[i - 1];
                const curr = arr[i];
                const cpX = (prev.x + curr.x) / 2;
                d += ` C ${cpX.toFixed(1)} ${prev.y.toFixed(1)}, ${cpX.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
              }
              return d;
            };

            const lineD = buildSmoothPath(mapped);
            const baselineY = padTop + plotH;
            const areaD =
              mapped.length > 1
                ? `${lineD} L ${mapped[mapped.length - 1].x.toFixed(1)} ${baselineY} L ${mapped[0].x.toFixed(1)} ${baselineY} Z`
                : '';

            const isPeak = selectedQuote.isPeak;
            const strokeColor = isPeak ? '#f5b942' : '#2dd4bf';
            const glowColor = isPeak ? 'rgba(245, 185, 66, 0.42)' : 'rgba(45, 212, 191, 0.38)';
            const gradId = isPeak ? 'abyssAreaPeak' : 'abyssAreaBase';

            const activeIdx =
              hoveredChartIdx !== null && mapped[hoveredChartIdx]
                ? hoveredChartIdx
                : Math.max(0, mapped.length - 1);
            const activePt = mapped[activeIdx];
            const calloutW = 96;
            const calloutH = 36;
            const calloutX = activePt
              ? Math.max(padLeft, Math.min(vbW - padRight - calloutW, activePt.x - calloutW / 2))
              : padLeft;
            const calloutY = activePt
              ? activePt.y > padTop + 44
                ? activePt.y - calloutH - 14
                : activePt.y + 14
              : padTop;

            const xLabels = [
              { x: padLeft, label: '-20' },
              { x: padLeft + (endNowX - padLeft) * 0.2, label: '-16' },
              { x: padLeft + (endNowX - padLeft) * 0.4, label: '-12' },
              { x: padLeft + (endNowX - padLeft) * 0.6, label: '-8' },
              { x: padLeft + (endNowX - padLeft) * 0.8, label: '-4' },
              { x: endNowX, label: 'الآن' },
              { x: vbW - padRight, label: '+4' },
            ];

            return (
              <section className="rounded-2xl bg-[#041519]/76 backdrop-blur-md border border-[#2dd4bf]/30 overflow-hidden shadow-2xl">
                {/* Chart Header */}
                <div className="px-4 sm:px-6 py-4 border-b border-[#2dd4bf]/20 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg sm:text-xl font-black text-[#fef3eb]">
                      مؤشر سعر السوق
                    </h3>
                    <div className="text-sm sm:text-base font-bold text-[#b8d8dc]">
                      {selectedQuote.isSubmarineMarket
                        ? 'تحديث أسبوعي · ذروة الخميس 9–10 م'
                        : 'تحديث يومي · الذروة 8–9 ص و 10–11 م'}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-sm sm:text-base font-black">
                    <span className="text-[#c1dde0]">
                      أدنى:{' '}
                      <span className="text-[#fef3eb] tabular-nums" dir="ltr">
                        {formatMarketPrice(minV)}
                      </span>
                    </span>
                    <span className="text-[#c1dde0]">
                      أعلى:{' '}
                      <span className="text-[#fde68a] tabular-nums" dir="ltr">
                        {formatMarketPrice(maxV)}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Responsive Dark SVG Area Chart */}
                <div className="px-2 sm:px-4 pt-4 pb-2" dir="ltr">
                  <svg
                    viewBox={`0 0 ${vbW} ${vbH}`}
                    className="w-full h-auto max-h-[320px] overflow-visible select-none"
                    onMouseLeave={() => setHoveredChartIdx(null)}
                  >
                    <defs>
                      <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={strokeColor} stopOpacity="0.42" />
                        <stop offset="72%" stopColor={strokeColor} stopOpacity="0.08" />
                        <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal Reference Gridlines (Floor / Mid / Ceiling) */}
                    {[
                      { y: padTop, label: formatMarketPrice(maxV), color: '#fde68a', dash: '5 5', op: 0.45 },
                      { y: padTop + plotH / 2, label: formatMarketPrice(midV), color: '#5eead4', dash: '3 6', op: 0.28 },
                      { y: baselineY, label: formatMarketPrice(minV), color: '#b8d8dc', dash: '4 5', op: 0.35 },
                    ].map((row, idx) => (
                      <g key={idx}>
                        <line
                          x1={padLeft}
                          y1={row.y}
                          x2={vbW - padRight}
                          y2={row.y}
                          stroke={row.color}
                          strokeOpacity={row.op}
                          strokeWidth="1.4"
                          strokeDasharray={row.dash}
                        />
                        <text
                          x={padLeft - 14}
                          y={row.y + 6}
                          fill={row.color}
                          fillOpacity="0.96"
                          fontSize="17"
                          fontWeight="900"
                          textAnchor="end"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {row.label}
                        </text>
                      </g>
                    ))}

                    {/* Vertical Guide at "Now" */}
                    <line
                      x1={endNowX}
                      y1={padTop}
                      x2={endNowX}
                      y2={baselineY}
                      stroke={strokeColor}
                      strokeOpacity="0.38"
                      strokeWidth="1.8"
                      strokeDasharray="4 4"
                    />

                    {/* Area Fill */}
                    {areaD && <path d={areaD} fill={`url(#${gradId})`} />}

                    {/* Smooth Glowing Price Line */}
                    {lineD && (
                      <path
                        d={lineD}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ filter: `drop-shadow(0 0 10px ${glowColor})` }}
                      />
                    )}

                    {/* X-Axis Labels */}
                    {xLabels.map((xl) => (
                      <text
                        key={xl.label}
                        x={xl.x}
                        y={vbH - 12}
                        fill={xl.label === 'الآن' ? strokeColor : '#b8d8dc'}
                        fontSize="16.5"
                        fontWeight={xl.label === 'الآن' ? '900' : '800'}
                        textAnchor="middle"
                      >
                        {xl.label}
                      </text>
                    ))}

                    {/* Interactive Data Nodes */}
                    {mapped.map((pt, i) => {
                      const isActive = i === activeIdx;
                      return (
                        <g
                          key={`${pt.windowKey}_${i}`}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredChartIdx(i)}
                          onClick={() => setHoveredChartIdx(i)}
                        >
                          <circle cx={pt.x} cy={pt.y} r="18" fill="transparent" />
                          {isActive && (
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r="14"
                              fill={strokeColor}
                              fillOpacity="0.24"
                            />
                          )}
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isActive ? '7.5' : '4.5'}
                            fill={isActive ? strokeColor : '#071d21'}
                            stroke={strokeColor}
                            strokeWidth={isActive ? '3' : '2.2'}
                          />
                        </g>
                      );
                    })}

                    {/* Single Anchored Price Callout */}
                    {activePt && (
                      <g pointerEvents="none">
                        <rect
                          x={calloutX}
                          y={calloutY}
                          width={calloutW}
                          height={calloutH}
                          rx="8"
                          fill="#0a282f"
                          stroke={strokeColor}
                          strokeWidth="2"
                        />
                        <text
                          x={calloutX + calloutW / 2}
                          y={calloutY + 24}
                          fill="#fef3eb"
                          fontSize="18"
                          fontWeight="900"
                          textAnchor="middle"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {formatMarketPrice(activePt.price)}
                        </text>
                      </g>
                    )}
                  </svg>
                </div>

                {/* 3-Column KPI Summary Strip Below Chart */}
                <div className="grid grid-cols-3 divide-x divide-x-reverse divide-[#2dd4bf]/20 border-t border-[#2dd4bf]/20 bg-[#031216]/72">
                  <div className="p-3.5 sm:p-4 text-center">
                    <div className="text-xs sm:text-sm font-bold text-[#b8d8dc] mb-1">
                      السعر الحالي
                    </div>
                    <div className={`inline-flex items-center justify-center gap-1.5 text-lg sm:text-2xl font-black tabular-nums ${isPeak ? 'text-[#fde68a]' : 'text-[#5eead4]'}`}>
                      <span>{formatMarketPrice(selectedQuote.currentPrice)}</span>
                      <img src={GOLD_COIN_ICON} alt="ذهب" className="w-5 h-5 sm:w-6 sm:h-6 object-contain" />
                    </div>
                  </div>
                  <div className="p-3.5 sm:p-4 text-center">
                    <div className="text-xs sm:text-sm font-bold text-[#b8d8dc] mb-1">
                      {selectedQuote.isSubmarineMarket ? 'موعد الارتفاع' : 'الموعد القادم'}
                    </div>
                    <div className="text-sm sm:text-xl font-black text-[#fef3eb]">
                      {selectedQuote.isSubmarineMarket
                        ? renderRtlSafeCountdown(submarineWindow.remainingMs)
                        : renderRtlSafeCountdown(marketWindow.remainingMs)}
                    </div>
                  </div>
                  <div className="p-3.5 sm:p-4 text-center">
                    <div className="text-xs sm:text-sm font-bold text-[#b8d8dc] mb-1">
                      صلاحية السمك
                    </div>
                    <div className={`text-lg sm:text-2xl font-black tabular-nums ${freshnessTextColor}`}>
                      {freshnessMetrics.freshnessPct}%
                    </div>
                  </div>
                </div>
              </section>
            );
          })()}

          {/* Order Execution Slip (Quantity Selector + Presets + Net Payout) */}
          {(() => {
            const maxQty = displayInventory[selectedFish] || 1;
            const selectedGross = Math.round(sellAmount * getFishUnitVal(selectedFish));
            const selectedPayout = applyFreshnessToGoldValue(
              selectedGross,
              freshnessMetrics.freshnessPct
            );
            return (
              <section className="rounded-2xl bg-[#04161a]/76 backdrop-blur-md border border-[#2dd4bf]/30 p-4 sm:p-6 flex flex-col gap-4 shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-lg sm:text-xl font-black text-[#fef3eb]">تحديد كمية البيع</span>
                  <div className="flex items-center gap-2">
                    {[
                      { label: '25%', frac: 0.25 },
                      { label: '50%', frac: 0.5 },
                      { label: '75%', frac: 0.75 },
                      { label: 'الكل', frac: 1 },
                    ].map((preset) => {
                      const target = Math.max(1, Math.round(maxQty * preset.frac));
                      const active = sellAmount === target;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setSellAmount(target)}
                          className={`px-3.5 py-1.5 rounded-lg text-sm sm:text-base font-black border-2 transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#f07c4a] border-[#ffd5bd]/70 text-[#1c0902]'
                              : 'bg-[#09282e]/90 border-[#2dd4bf]/35 text-[#d4ece9] hover:border-[#5eead4]/70'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <input
                    type="range"
                    min="1"
                    max={maxQty}
                    value={sellAmount}
                    onChange={(e) => setSellAmount(Number(e.target.value))}
                    className="flex-1 accent-[#f07c4a] cursor-pointer h-3.5 bg-[#0a2a30] rounded-lg"
                  />
                  <span
                    className="min-w-[125px] text-center text-base sm:text-lg font-black text-[#fef3eb] bg-[#041316]/90 border border-[#2dd4bf]/35 rounded-xl px-3.5 py-2 tabular-nums"
                    dir="ltr"
                  >
                    {sellAmount.toLocaleString()} / {maxQty.toLocaleString()}
                  </span>
                </div>

                <div className="pt-3 border-t border-[#2dd4bf]/20 flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-base sm:text-lg font-bold text-[#c1dde0]">صافي العائد المتوقع</span>
                    {selectedPayout.freshnessPenalty > 0 && (
                      <span className="text-sm font-black text-[#fb7185] tabular-nums">
                        خصم الصلاحية ({freshnessMetrics.freshnessPct}%): -{selectedPayout.freshnessPenalty.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <div className="inline-flex items-center gap-2.5 text-3xl sm:text-4xl font-black text-[#fde68a] tabular-nums">
                    <span>{selectedPayout.netGold.toLocaleString()}</span>
                    <img src={GOLD_COIN_ICON} alt="ذهب" className="w-8 h-8 object-contain" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleInitiateSell}
                  className="w-full py-4 rounded-xl bg-gradient-to-l from-[#f07c4a] to-[#ea580c] hover:brightness-110 border-2 border-[#ffd5bd]/55 text-white font-black text-xl sm:text-2xl transition-all active:scale-[0.99] cursor-pointer shadow-xl"
                >
                  تنفيذ عملية البيع
                </button>
              </section>
            );
          })()}
        </div>
      )}

      {/* ================== SCREEN 3: RECEIPT MODAL ================== */}
      {showReceipt && receiptData && (
        <FishSaleResultModal
          receiptData={receiptData}
          onReturnToStorage={handleFinalizeSell}
          onReturnToHarbor={handleFinalizeSellAndExit}
        />
      )}

      {/* ================== SELL ALL CONFIRMATION MODAL ================== */}
      {showConfirmSellAll && (
        <div
          className="fixed inset-0 z-[150] bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowConfirmSellAll(false)}
        >
          <div
            className="border-2 border-[#f07c4a]/65 rounded-2xl p-6 max-w-md w-full shadow-2xl"
            dir="rtl"
            style={{
              backgroundImage: `linear-gradient(180deg, rgba(3, 18, 22, 0.72) 0%, rgba(3, 14, 18, 0.82) 100%), url("${CLIENT_BG_WAREHOUSE_VAULT}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-[#fef3eb] font-black text-2xl sm:text-3xl mb-1.5 drop-shadow">
              تأكيد بيع جميع الأسماك
            </h4>
            <p className="text-[#d4ece9] text-base font-bold mb-5">
              سيتم بيع كامل محتويات المخزن بالأسعار المباشرة الحالية.
            </p>

            <div className="divide-y divide-[#2dd4bf]/20 border-y border-[#2dd4bf]/25 text-base font-bold mb-6 bg-[#031216]/45 rounded-xl px-4">
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#c1dde0]">إجمالي الأسماك</span>
                <span className="text-[#fef3eb] font-black tabular-nums">
                  {totalFishCount.toLocaleString()} سمكة
                </span>
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#c1dde0]">عدد الأنواع</span>
                <span className="text-[#fef3eb] font-black tabular-nums">
                  {Object.keys(displayInventory).length}
                </span>
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#c1dde0]">صلاحية المخزون</span>
                <span className={`font-black tabular-nums ${freshnessTextColor}`}>
                  {freshnessMetrics.freshnessPct}% {isFrozen ? '(مجمّد)' : ''}
                </span>
              </div>
              {sellAllPenalty > 0 && (
                <>
                  <div className="py-3 flex justify-between items-center">
                    <span className="text-[#c1dde0]">قبل الخصم</span>
                    <span className="text-[#fef3eb] font-black tabular-nums">
                      {grossSellAllValue.toLocaleString()}
                    </span>
                  </div>
                  <div className="py-3 flex justify-between items-center text-[#fb7185] font-black">
                    <span>خصم الصلاحية</span>
                    <span className="tabular-nums">-{sellAllPenalty.toLocaleString()}</span>
                  </div>
                </>
              )}
              <div className="py-3.5 flex justify-between items-center text-lg font-black">
                <span className="text-[#fef3eb]">الصافي المستلم</span>
                <span className="inline-flex items-center gap-2 text-[#fde68a] text-2xl tabular-nums">
                  <span>+{totalSellAllValue.toLocaleString()}</span>
                  <img src={GOLD_COIN_ICON} alt="ذهب" className="w-6 h-6 object-contain" />
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowConfirmSellAll(false);
                  if (onSellAllFish) {
                    onSellAllFish(totalSellAllValue);
                  } else {
                    Object.entries(displayInventory).forEach(([fName, count]) => {
                      const numericCount = Number(count) || 0;
                      const grossItem = Math.round(numericCount * getFishUnitVal(fName));
                      const netItem = applyFreshnessToGoldValue(
                        grossItem,
                        freshnessMetrics.freshnessPct
                      ).netGold;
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
                className="flex-1 py-3.5 rounded-xl bg-[#0d9488] hover:bg-[#14b8a6] text-[#031918] font-black text-lg transition-colors cursor-pointer shadow-lg"
              >
                تأكيد البيع
              </button>
              <button
                type="button"
                onClick={() => setShowConfirmSellAll(false)}
                className="flex-1 py-3.5 rounded-xl bg-[#0a2a30]/90 hover:bg-[#11424a] border border-[#2dd4bf]/35 text-[#e6faf7] font-black text-lg transition-colors cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================== UPGRADE CONFIRMATION MODAL ================== */}
      {showConfirmUpgrade && !fishStorageUpgrade && !building.isMaxLevel && (
        <div
          className="fixed inset-0 z-[150] bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowConfirmUpgrade(false)}
        >
          <div
            className="border-2 border-[#f5b942]/65 rounded-2xl p-6 max-w-md w-full shadow-2xl"
            dir="rtl"
            style={{
              backgroundImage: `linear-gradient(180deg, rgba(3, 18, 22, 0.72) 0%, rgba(3, 14, 18, 0.82) 100%), url("${CLIENT_BG_WAREHOUSE_VAULT}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-[#fef3eb] font-black text-2xl sm:text-3xl mb-1.5 drop-shadow">
              ترقية مخزن السمك
            </h4>
            <p className="text-[#d4ece9] text-base font-bold mb-5">
              ترقية المبنى إلى المستوى {building.level + 1} لزيادة الطاقة التخزينية.
            </p>

            <div className="divide-y divide-[#2dd4bf]/20 border-y border-[#2dd4bf]/25 text-base font-bold mb-6 bg-[#031216]/45 rounded-xl px-4">
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#c1dde0]">السعة الجديدة</span>
                <span className="text-[#5eead4] font-black tabular-nums">
                  {building.nextCapacity.toLocaleString()} سمكة
                </span>
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-[#c1dde0]">مدة الترقية</span>
                <span className="text-[#fef3eb] font-black">{building.durationText}</span>
              </div>
              <div className="py-3.5 flex justify-between items-center text-lg font-black">
                <span className="text-[#fef3eb]">التكلفة</span>
                <span className="inline-flex items-center gap-2 text-[#fde68a] text-2xl tabular-nums">
                  <span>{building.cost.toLocaleString()}</span>
                  <img src={GOLD_COIN_ICON} alt="ذهب" className="w-6 h-6 object-contain" />
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowConfirmUpgrade(false);
                  onUpgrade();
                }}
                className="flex-1 py-3.5 rounded-xl bg-[#f07c4a] hover:bg-[#fb923c] text-[#1c0902] font-black text-lg transition-colors cursor-pointer shadow-lg"
              >
                بدء الترقية
              </button>
              <button
                type="button"
                onClick={() => setShowConfirmUpgrade(false)}
                className="flex-1 py-3.5 rounded-xl bg-[#0a2a30]/90 hover:bg-[#11424a] border border-[#2dd4bf]/35 text-[#e6faf7] font-black text-lg transition-colors cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================== FULL MARKET EXCHANGE BOARD MODAL ================== */}
      {showMarketBoard && (
        <div
          className="fixed inset-0 z-[155] bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
          onClick={() => setShowMarketBoard(false)}
        >
          <div
            className="border-2 border-[#f07c4a]/55 rounded-2xl w-full max-w-6xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden"
            dir="rtl"
            style={{
              backgroundImage: `linear-gradient(180deg, rgba(2, 14, 18, 0.56) 0%, rgba(2, 13, 17, 0.68) 55%, rgba(2, 10, 14, 0.78) 100%), url("${CLIENT_BG_WAREHOUSE_VAULT}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-[#2dd4bf]/25 bg-[#031418]/72 backdrop-blur-md flex items-center justify-between gap-4 shrink-0">
              <div>
                <h4 className="text-[#fef3eb] font-black text-2xl sm:text-3xl drop-shadow">
                  بورصة أسعار الأسماك
                </h4>
                <p className="text-sm sm:text-base text-[#c1dde0] font-bold mt-0.5">
                  متابعة الحد الأدنى والأعلى والسعر المباشر لجميع الأنواع ({totalBoardCount})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMarketBoard(false)}
                className="w-12 h-12 rounded-xl bg-[#0e2d33]/90 hover:bg-[#c2410c] border-2 border-[#2dd4bf]/45 text-[#fef3eb] font-black text-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-md"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            {/* Compact Two-Window Ticker Strip */}
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[#2dd4bf]/20 border-b border-[#2dd4bf]/25 bg-[#04181d]/68 backdrop-blur-md shrink-0">
              <div className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
                <div className="text-sm sm:text-base font-bold">
                  <div className="text-[#fef3eb] font-black">ذروة الأسماك العادية · 8–9 ص و 10–11 م</div>
                  <div className={marketWindow.isSurgeActive ? 'text-[#f5b942] font-black' : 'text-[#b8d8dc]'}>
                    {marketWindow.isSurgeActive ? 'فعّالة الآن' : marketWindow.nextActionLabel}
                  </div>
                </div>
                <div className="text-lg sm:text-xl font-black text-[#fde68a]">
                  {renderRtlSafeCountdown(marketWindow.remainingMs)}
                </div>
              </div>

              <div className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
                <div className="text-sm sm:text-base font-bold">
                  <div className="text-[#fef3eb] font-black">ذروة الغواصات · كل خميس 9–10 م</div>
                  <div className={submarineWindow.isSurgeActive ? 'text-[#5eead4] font-black' : 'text-[#b8d8dc]'}>
                    {submarineWindow.isSurgeActive ? 'فعّالة الآن' : 'الموعد القادم'}
                  </div>
                </div>
                <div className="text-lg sm:text-xl font-black text-[#5eead4]">
                  {renderRtlSafeCountdown(submarineWindow.remainingMs)}
                </div>
              </div>
            </div>

            {/* Search & Category Filter Bar */}
            <div className="px-4 sm:px-6 py-3.5 border-b border-[#2dd4bf]/25 bg-[#031418]/60 backdrop-blur-md flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <input
                type="text"
                value={marketSearch}
                onChange={(e) => setMarketSearch(e.target.value)}
                placeholder="ابحث باسم السمكة أو رقم المستوى..."
                className="flex-1 px-4 py-3 rounded-xl bg-[#072026]/85 border-2 border-[#2dd4bf]/35 text-[#fef3eb] text-base font-bold placeholder:text-[#89adb1] focus:outline-none focus:border-[#5eead4]"
              />
              <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#072026]/85 border border-[#2dd4bf]/30 overflow-x-auto">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'regular', label: 'العادية' },
                    { id: 'submarine', label: 'الغواصات' },
                    { id: 'peak', label: 'المرتفعة' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMarketFilter(tab.id)}
                    className={`px-4 py-2 rounded-lg text-sm sm:text-base font-black transition-colors whitespace-nowrap cursor-pointer ${
                      marketFilter === tab.id
                        ? 'bg-[#12515c] text-[#fef3eb] border border-[#5eead4]/40'
                        : 'text-[#c1dde0] hover:text-[#fef3eb]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Clean Exchange Ledger Rows */}
            <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-3">
              {/* Column Labels */}
              <div className="grid grid-cols-12 gap-2 px-2.5 py-3 border-b-2 border-[#2dd4bf]/35 text-sm sm:text-base font-black text-[#d4ece9] sticky top-0 bg-[#031418]/92 backdrop-blur-md z-10 rounded-t-xl">
                <div className="col-span-5">النوع</div>
                <div className="col-span-3 text-center">النطاق</div>
                <div className="col-span-2 text-center">المؤشر</div>
                <div className="col-span-2 text-left">الآن</div>
              </div>

              {submarineMarketQuotes.length === 0 && allMarketQuotes.length === 0 ? (
                <div className="py-16 text-center text-[#c1dde0] font-black text-lg">
                  لا توجد أسماك مطابقة للبحث أو التصفية الحالية.
                </div>
              ) : (
                <div className="divide-y divide-[#2dd4bf]/15">
                  {/* Submarine Rows */}
                  {submarineMarketQuotes.map((item) => (
                    <div
                      key={item.id}
                      className={`grid grid-cols-12 gap-2 items-center px-2.5 py-3.5 transition-colors backdrop-blur-xs ${
                        item.isPeak ? 'bg-[#0b3a3a]/62' : 'bg-[#04161a]/48 hover:bg-[#082a30]/65'
                      }`}
                    >
                      <div className="col-span-5 flex items-center gap-3 min-w-0">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#07242a]/90 border-2 border-[#2dd4bf]/45 flex items-center justify-center shrink-0 p-1 overflow-hidden shadow-md">
                          <img
                            src={item.image}
                            alt={getClientFishDisplayName(item.name)}
                            loading="lazy"
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-base sm:text-lg font-black text-[#fef3eb] truncate leading-snug">
                            {getClientFishDisplayName(item.name)}
                          </div>
                          <div className="text-xs sm:text-sm font-black text-[#5eead4] truncate">
                            غواصة · {item.tierLabel}
                          </div>
                        </div>
                      </div>

                      <div className="col-span-3 text-center text-sm sm:text-base font-black text-[#e6faf7] tabular-nums" dir="ltr">
                        {formatMarketPrice(item.minPrice)} – {formatMarketPrice(item.maxPrice)}
                      </div>

                      <div className="col-span-2 px-1">
                        <PriceRangeBar
                          min={item.minPrice}
                          max={item.maxPrice}
                          current={item.currentPrice}
                          isPeak={item.isPeak}
                        />
                      </div>

                      <div className="col-span-2 flex flex-col items-end">
                        <span
                          className={`inline-flex items-center gap-1.5 text-base sm:text-lg font-black tabular-nums ${
                            item.isPeak ? 'text-[#5eead4]' : 'text-[#fde68a]'
                          }`}
                        >
                          <span>{formatMarketPrice(item.currentPrice)}</span>
                          <img src={GOLD_COIN_ICON} alt="" className="w-5 h-5 object-contain shrink-0" />
                        </span>
                        <span className={`text-xs sm:text-sm font-black ${item.isPeak ? 'text-[#5eead4]' : 'text-[#b8d8dc]'}`}>
                          {item.isPeak ? 'ذروة' : 'أساسي'}
                        </span>
                      </div>
                    </div>
                  ))}

                  {/* Regular Fish Rows */}
                  {allMarketQuotes.map((item) => {
                    const thumbUrl = getFishImageUrl(item.name, item.shipLevelHint);
                    return (
                      <div
                        key={item.id}
                        className={`grid grid-cols-12 gap-2 items-center px-2.5 py-3.5 transition-colors backdrop-blur-xs ${
                          item.isPeak ? 'bg-[#2c2108]/64' : 'bg-[#04161a]/48 hover:bg-[#082a30]/65'
                        }`}
                      >
                        <div className="col-span-5 flex items-center gap-3 min-w-0">
                          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#07242a]/90 border-2 border-[#2dd4bf]/30 flex items-center justify-center shrink-0 p-1 overflow-hidden shadow-md">
                            {thumbUrl ? (
                              <img
                                src={thumbUrl}
                                alt={getClientFishDisplayName(item.name)}
                                loading="lazy"
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <span className="text-2xl">🐟</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-base sm:text-lg font-black text-[#fef3eb] truncate leading-snug">
                              {getClientFishDisplayName(item.name)}
                            </div>
                            {item.shipLevelHint !== undefined && (
                              <div className="text-xs sm:text-sm font-bold text-[#b8d8dc]">
                                سفينة مستوى {item.shipLevelHint}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="col-span-3 text-center text-sm sm:text-base font-black text-[#e6faf7] tabular-nums" dir="ltr">
                          {formatMarketPrice(item.minPrice)} – {formatMarketPrice(item.maxPrice)}
                        </div>

                        <div className="col-span-2 px-1">
                          <PriceRangeBar
                            min={item.minPrice}
                            max={item.maxPrice}
                            current={item.currentPrice}
                            isPeak={item.isPeak}
                          />
                        </div>

                        <div className="col-span-2 flex flex-col items-end">
                          <span
                            className={`inline-flex items-center gap-1.5 text-base sm:text-lg font-black tabular-nums ${
                              item.isPeak ? 'text-[#f5b942]' : 'text-[#fef3eb]'
                            }`}
                          >
                            <span>{formatMarketPrice(item.currentPrice)}</span>
                            <img src={GOLD_COIN_ICON} alt="" className="w-5 h-5 object-contain shrink-0" />
                          </span>
                          <span className={`text-xs sm:text-sm font-black ${item.isPeak ? 'text-[#f5b942]' : 'text-[#b8d8dc]'}`}>
                            {item.isPeak ? 'ذروة' : 'أساسي'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FishHouseComponent;
