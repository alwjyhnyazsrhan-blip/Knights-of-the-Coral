import { getLiveFishMarketQuote } from './utils/fishMarket';
import {
  CLIENT_BG_SHOP_MARKET,
  CLIENT_BG_WAREHOUSE_VAULT,
  CORAL_CARD_BG_MEDIA_BOMB,
  CORAL_CARD_BG_ATOMIC_BOMB,
  CORAL_CARD_BG_SMALL_MISSILE,
  CORAL_CARD_BG_MEDIUM_MISSILE,
  CORAL_CARD_BG_LARGE_MISSILE,
  CORAL_CARD_BG_THIEF,
  CORAL_CARD_BG_GUIDE,
  CORAL_CARD_BG_LUCK,
  CORAL_CARD_BG_GUARDIAN,
  CORAL_CARD_BG_SAILOR,
  CORAL_CARD_BG_FIXER_SM,
  CORAL_CARD_BG_FIXER_MD,
  CORAL_CARD_BG_FIXER_LG,
  CORAL_CARD_BG_FIXER_EPIC,
  CORAL_CARD_BG_HUNTER,
  CORAL_CARD_BG_MARKET,
  getClientFishHouseImageUrl,
  getClientShipHouseImageUrl,
  getClientFishDisplayName,
  toClientFishImageUrl,
  NEW_GOLD_COIN_ICON,
  NEW_GEM_ICON,
} from './utils/clientThemeAssets';

export {
  getMarketWindowInfo,
  getSubmarineMarketWindowInfo,
  getFishPriceBounds,
  getLiveFishMarketQuote,
  getSubmarineMarketFishQuotes,
  getAllMarketFishQuotes,
  formatMarketPrice,
  FISH_MARKET_SPECS,
  SUBMARINE_FISH_MARKET_SPECS,
} from './utils/fishMarket';
export type {
  FishMarketQuote,
  MarketWindowInfo,
  SubmarineMarketWindowInfo,
  FishPriceBounds,
  SubmarineFishMarketSpec,
} from './utils/fishMarket';
import {
  SHIP_HOUSE_UPGRADE_COSTS,
  getShipHouseUpgradeCost,
  SHIP_HOUSE_UPGRADE_DURATION_MINUTES,
  getShipHouseUpgradeDurationMinutes,
  getShipHouseUpgradeDurationMs,
  SHIP_HOUSE_SKIP_GEM_COSTS,
  getShipHouseSkipGemCost,
  FISH_HOUSE_UPGRADE_COSTS,
  getFishHouseUpgradeCost,
  getFishHouseUpgradeDurationMinutes,
  getFishHouseUpgradeDurationMs,
  getFishHouseSkipGemCost,
} from './shared/progressionRules';
export {
  MAX_BUILDING_LEVEL,
  SUBMARINE_REQUIRED_TOWER_LEVEL,
  SUBMARINE_BASE_LEVEL,
  SUBMARINE_MAX_LEVEL,
  MAX_OWNED_PER_SHIP_TYPE,
  isSubmarineLevel,
  getRequiredTowerLevelForShip,
  countOwnedShipsBySpec,
  clampBuildingLevel,
  resolveMonotonicBuildingLevel,
  SHIP_HOUSE_UPGRADE_COSTS,
  getShipHouseUpgradeCost,
  SHIP_HOUSE_UPGRADE_DURATION_MINUTES,
  getShipHouseUpgradeDurationMinutes,
  getShipHouseUpgradeDurationMs,
  SHIP_HOUSE_SKIP_GEM_COSTS,
  getShipHouseSkipGemCost,
  FISH_HOUSE_UPGRADE_COSTS,
  getFishHouseUpgradeCost,
  getFishHouseUpgradeDurationMinutes,
  getFishHouseUpgradeDurationMs,
  getFishHouseSkipGemCost,
} from './shared/progressionRules';

export interface ShopShipSpec {
  level: number;
  name: string;
  subName: string;
  hook: number;
  cargo: number;
  heart: number;
  durationStr: string;
  power: number;
  armor: number;
  fishTypes: string[];
  price: number;
  emoji: string;
  image: string;
  rarity?: string;
  attackStat?: number;
  defenseStat?: number;
  speedStat?: number;
  capacityStat?: number;
  description?: string;
}

export interface HarborLevel {
  level: number;
  capacity: string;
  x: number;
  y: number;
}

export const HARBOR_BASE_URL = "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/Aamaaq/refs/heads/main/level-";

export const getHarborImageUrl = (level: number) => {
  return getClientShipHouseImageUrl(level);
};

export const isHarborNightTime = (nowMs: number = Date.now()): boolean => {
  const hour = new Date(Number.isFinite(nowMs) ? nowMs : Date.now()).getHours();
  return hour >= 18 || hour < 6;
};

export interface HarborBackgroundOption {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  nightImage?: string;
  priceGold: number;
  priceGems?: number;
  isFree: boolean;
  rarity: string;
}

export const DEFAULT_BG_THEME = 'london_day';

export const HARBOR_BACKGROUNDS: HarborBackgroundOption[] = [
  {
    id: 'london_day',
    title: 'لندن التاريخية — النهار ☀️',
    subtitle: 'إطلالة ساحرة على ساعة بيغ بن وجسر البرج تحت سماء النهار',
    image: '/assets/aistudio/IMG-20261221-WA0037_3ff34379.webp',
    priceGold: 0,
    priceGems: 0,
    isFree: true,
    rarity: 'نهارية • رئيسية',
  },
  {
    id: 'london_night',
    title: 'لندن التاريخية — الليل 🌙',
    subtitle: 'أضواء بيغ بن وجسر البرج المنعكسة على المياه تحت ضوء القمر',
    image: '/assets/aistudio/IMG-20261221-WA0038_7f332416.webp',
    priceGold: 0,
    priceGems: 1000,
    isFree: false,
    rarity: 'ليلية • نادرة',
  },
  {
    id: 'green_coast_day',
    title: 'الساحل الجبلي الأخضر — النهار ☀️',
    subtitle: 'مدرجات جبلية خضراء وشاطئ فيروزي صافٍ بضوء النهار',
    image: '/assets/aistudio/IMG-20261221-WA0035_eaa8a107.webp',
    priceGold: 0,
    priceGems: 1000,
    isFree: false,
    rarity: 'نهارية • نادرة',
  },
  {
    id: 'green_coast_night',
    title: 'الساحل الجبلي الأخضر — الليل 🌙',
    subtitle: 'أضواء القرى الجبلية وضباب المساء الساحر فوق الخليج الهادئ',
    image: '/assets/aistudio/IMG-20261221-WA0034_65f55afc.webp',
    priceGold: 0,
    priceGems: 1000,
    isFree: false,
    rarity: 'ليلية • نادرة',
  },
  {
    id: 'moonlit_bay',
    title: 'الخليج الجبلي القمري — الليل 🌙',
    subtitle: 'خليج ساحلي هادئ مضاء بنور القمر وأنوار الطرق الجبلية والرصيف الخشبي',
    image: '/assets/aistudio/IMG-20261222-WA0002_4e6daa0c.webp',
    priceGold: 0,
    priceGems: 1000,
    isFree: false,
    rarity: 'ليلية • نادرة',
  },
  {
    id: 'statue_of_liberty_day',
    title: 'تمثال الحرية الثلجي 🗽',
    subtitle: 'تعاقب تلقائي: خلفية النهار (6:00 ص – 6:00 م) وخلفية الليل (6:00 م – 6:00 ص)',
    image: '/assets/aistudio/IMG-20261222-WA0007_845c704d.webp?v=2',
    nightImage: '/assets/aistudio/IMG-20261222-WA0006_8e7b653d.webp?v=2',
    priceGold: 0,
    priceGems: 1000,
    isFree: false,
    rarity: 'نهار / ليل • نادرة',
  },
  {
    id: 'tokyo_bay',
    title: 'خليج طوكيو الساحلي 🗼',
    subtitle: 'تعاقب تلقائي: خلفية النهار (6:00 ص – 6:00 م) وخلفية الليل (6:00 م – 6:00 ص)',
    image: '/assets/aistudio/IMG-20261226-WA0015_07ec94e8.jpg',
    nightImage: '/assets/aistudio/IMG-20261226-WA0008_b96f3464.jpg',
    priceGold: 0,
    priceGems: 1000,
    isFree: false,
    rarity: 'نهار / ليل • نادرة',
  },
];

export const VALID_BG_THEMES = [
  'london_day',
  'london_night',
  'green_coast_day',
  'green_coast_night',
  'moonlit_bay',
  'statue_of_liberty_day',
  'statue_of_liberty_night',
  'tokyo_bay',
  'destroyed',
];

export const resolveCanonicalHarborBgId = (bgTheme?: string): string => {
  if (bgTheme === 'statue_of_liberty_night') return 'statue_of_liberty_day';
  return bgTheme && HARBOR_BACKGROUNDS.some((bg) => bg.id === bgTheme)
    ? bgTheme
    : DEFAULT_BG_THEME;
};

export const isHarborBackgroundOwned = (
  bg: HarborBackgroundOption,
  ownedBackgrounds: string[]
): boolean => {
  const priceGems = Math.max(0, Number(bg.priceGems) || 0);
  const priceGold = Math.max(0, Number(bg.priceGold) || 0);
  if (bg.isFree || (priceGems === 0 && priceGold === 0)) return true;
  if (ownedBackgrounds.includes(bg.id)) return true;
  if (bg.id === 'statue_of_liberty_day' && ownedBackgrounds.includes('statue_of_liberty_night')) {
    return true;
  }
  return false;
};

export const getHarborBackgroundUrl = (
  bgTheme?: string,
  nightOverride?: boolean
): string => {
  const isNight = typeof nightOverride === 'boolean' ? nightOverride : isHarborNightTime();
  const canonicalId = bgTheme === 'statue_of_liberty_night' ? 'statue_of_liberty_day' : bgTheme;
  const found = HARBOR_BACKGROUNDS.find((bg) => bg.id === canonicalId);
  if (found) {
    return isNight && found.nightImage ? found.nightImage : found.image;
  }
  return HARBOR_BACKGROUNDS[0].image;
};

export interface HarborSpotCoord {
  l: string;
  t: string;
}

export interface HarborThemeLayout {
  fishHouse: { left: string; top: string };
  shipTowerOwn: { left: string; top: string };
  shipTowerVisited: { left: string; top: string };
  woodenSign: { left: string; top: string };
  docks: Record<string, HarborSpotCoord>;
  fishSpots: Record<string, HarborSpotCoord>;
}

const LONDON_HARBOR_LAYOUT: HarborThemeLayout = {
  fishHouse: { left: '8%', top: '36%' },
  shipTowerOwn: { left: '66%', top: '23%' },
  shipTowerVisited: { left: '68%', top: '19%' },
  woodenSign: { left: '27.8%', top: '39.5%' },
  docks: {
    s1: { l: '29%', t: '33%' },
    s2: { l: '28%', t: '45.5%' },
    s3: { l: '29%', t: '58%' },
    s4: { l: '36%', t: '69.5%' },
    s5: { l: '44%', t: '79%' },
  },
  fishSpots: {
    s1: { l: '54%', t: '33%' },
    s2: { l: '57%', t: '45.5%' },
    s3: { l: '57%', t: '58%' },
    s4: { l: '59%', t: '69.5%' },
    s5: { l: '63%', t: '79%' },
  },
};

const GREEN_COAST_HARBOR_LAYOUT: HarborThemeLayout = {
  fishHouse: { left: '8%', top: '36%' },
  shipTowerOwn: { left: '66%', top: '23%' },
  shipTowerVisited: { left: '68%', top: '19%' },
  woodenSign: { left: '27.8%', top: '39.5%' },
  docks: {
    s1: { l: '35%', t: '39.5%' },
    s2: { l: '28%', t: '50.5%' },
    s3: { l: '31%', t: '61.5%' },
    s4: { l: '37%', t: '71%' },
    s5: { l: '45%', t: '79%' },
  },
  fishSpots: {
    s1: { l: '58%', t: '39.5%' },
    s2: { l: '58%', t: '50.5%' },
    s3: { l: '58%', t: '61.5%' },
    s4: { l: '60%', t: '71%' },
    s5: { l: '63%', t: '79%' },
  },
};

const MOONLIT_BAY_HARBOR_LAYOUT: HarborThemeLayout = {
  fishHouse: { left: '8%', top: '36%' },
  shipTowerOwn: { left: '66%', top: '23%' },
  shipTowerVisited: { left: '68%', top: '19%' },
  woodenSign: { left: '27.8%', top: '39.5%' },
  docks: {
    s1: { l: '37%', t: '35%' },
    s2: { l: '28%', t: '46.5%' },
    s3: { l: '30%', t: '58%' },
    s4: { l: '36%', t: '69%' },
    s5: { l: '44%', t: '79%' },
  },
  fishSpots: {
    s1: { l: '61%', t: '35%' },
    s2: { l: '58%', t: '46.5%' },
    s3: { l: '58%', t: '58%' },
    s4: { l: '59%', t: '69%' },
    s5: { l: '63%', t: '79%' },
  },
};

const STATUE_OF_LIBERTY_HARBOR_LAYOUT: HarborThemeLayout = {
  fishHouse: { left: '8%', top: '42%' },
  shipTowerOwn: { left: '29%', top: '31%' },
  shipTowerVisited: { left: '29%', top: '29.5%' },
  woodenSign: { left: '27.8%', top: '46%' },
  docks: {
    s1: { l: '31%', t: '45%' },
    s2: { l: '29%', t: '54.5%' },
    s3: { l: '30%', t: '64%' },
    s4: { l: '37%', t: '73.5%' },
    s5: { l: '45%', t: '81.5%' },
  },
  fishSpots: {
    s1: { l: '58%', t: '45%' },
    s2: { l: '58%', t: '54.5%' },
    s3: { l: '58%', t: '64%' },
    s4: { l: '60%', t: '73.5%' },
    s5: { l: '63%', t: '81.5%' },
  },
};

const TOKYO_BAY_HARBOR_LAYOUT: HarborThemeLayout = {
  fishHouse: { left: '7%', top: '37%' },
  shipTowerOwn: { left: '65%', top: '24%' },
  shipTowerVisited: { left: '67%', top: '22%' },
  woodenSign: { left: '27%', top: '42%' },
  docks: {
    s1: { l: '37%', t: '38%' },
    s2: { l: '28%', t: '49%' },
    s3: { l: '29%', t: '60%' },
    s4: { l: '38%', t: '71%' },
    s5: { l: '46%', t: '81%' },
  },
  fishSpots: {
    s1: { l: '60%', t: '38%' },
    s2: { l: '59%', t: '49%' },
    s3: { l: '59%', t: '60%' },
    s4: { l: '62%', t: '71%' },
    s5: { l: '66%', t: '81%' },
  },
};

export const getHarborThemeLayout = (
  bgTheme?: string,
  _portDestroyed?: boolean
): HarborThemeLayout => {
  if (bgTheme === 'london_day' || bgTheme === 'london_night') {
    return LONDON_HARBOR_LAYOUT;
  }
  if (bgTheme === 'green_coast_day' || bgTheme === 'green_coast_night') {
    return GREEN_COAST_HARBOR_LAYOUT;
  }
  if (bgTheme === 'moonlit_bay') {
    return MOONLIT_BAY_HARBOR_LAYOUT;
  }
  if (bgTheme === 'statue_of_liberty_day' || bgTheme === 'statue_of_liberty_night') {
    return STATUE_OF_LIBERTY_HARBOR_LAYOUT;
  }
  if (bgTheme === 'tokyo_bay') {
    return TOKYO_BAY_HARBOR_LAYOUT;
  }
  return LONDON_HARBOR_LAYOUT;
};

export const FISH_HOUSE_CAPACITY_BY_LEVEL: Record<number, number> = {
  1: 100_000,
  2: 200_000,
  3: 300_000,
  4: 400_000,
  5: 500_000,
  6: 600_000,
  7: 700_000,
  8: 800_000,
  9: 900_000,
  10: 1_000_000,
  11: 1_100_000,
  12: 1_200_000,
  13: 1_300_000,
  14: 1_400_000,
  15: 1_500_000,
  16: 1_600_000,
  17: 1_700_000,
  18: 1_800_000,
  19: 1_900_000,
  20: 2_000_000,
  21: 4_000_000,
  22: 6_000_000,
  23: 8_000_000,
  24: 10_000_000,
  25: 12_000_000,
  26: 14_000_000,
  27: 16_000_000,
  28: 18_000_000,
  29: 20_000_000,
  30: 22_000_000,
  31: 24_000_000,
};

export const SHIP_CAPACITY_BY_LEVEL: Record<number, number> = {
  1: 500,
  2: 1_000,
  3: 4_000,
  4: 5_000,
  5: 6_000,
  6: 7_000,
  7: 8_000,
  8: 9_000,
  9: 10_000,
  10: 12_000,
  11: 14_000,
  12: 16_000,
  13: 18_000,
  14: 20_000,
  15: 23_000,
  16: 26_000,
  17: 29_000,
  18: 32_000,
  19: 36_000,
  20: 40_000,
  21: 45_000,
  22: 50_000,
  23: 55_000,
  24: 60_000,
  25: 65_000,
  26: 70_000,
  27: 75_000,
  28: 80_000,
  29: 85_000,
  30: 90_000,
};

export const getFishHouseCapacity = (level: number): number => {
  const currentLvl = Math.max(1, Math.min(Number(level) || 1, 31));
  return FISH_HOUSE_CAPACITY_BY_LEVEL[currentLvl] || 100_000;
};

export const SUBMARINE_CAPACITY_BY_LEVEL: Record<number, number> = {
  32: 100_000,
  33: 108_000,
  34: 117_000,
  35: 127_000,
  36: 138_000,
  37: 150_000,
};

export const getShipCapacity = (level: number): number => {
  const numericLvl = Number(level);
  const currentLvl = Math.max(1, Math.min(numericLvl > 0 ? numericLvl : 1, 37));
  if (currentLvl >= 32) {
    return SUBMARINE_CAPACITY_BY_LEVEL[currentLvl] || 100_000;
  }
  if (currentLvl === 31) {
    return SHIP_CAPACITY_BY_LEVEL[30] || 90_000;
  }
  return SHIP_CAPACITY_BY_LEVEL[currentLvl] || 500;
};

export const getSubmarineDisplayTier = (level: number): string => {
  const tier = (Number(level) || 32) - 32;
  if (tier <= 0) return 'المستوى الأساسي 0';
  if (tier === 1) return 'المستوى 1';
  if (tier === 2) return 'المستوى 2';
  if (tier === 3) return 'المستوى 3';
  if (tier === 4) return 'المستوى 4';
  return 'المستوى Max ⭐';
};

export const getSubmarineTag = (level: number): string => {
  const tier = (Number(level) || 32) - 32;
  if (tier <= 0) return 'الأساسي 0';
  if (tier === 1) return 'المستوى 1';
  if (tier === 2) return 'المستوى 2';
  if (tier === 3) return 'المستوى 3';
  if (tier === 4) return 'المستوى 4';
  return 'Max ⭐';
};

export interface SubmarineFishTierInfo {
  level: number;
  stars: number;
  starLabel: string;
  fishName: string;
  image: string;
  emoji: string;
  minPrice: number;
  maxPrice: number;
  priceTiers: number[];
  priceLabel: string;
  priceNote?: string;
}

export const SUBMARINE_FISH_BY_LEVEL: Record<number, SubmarineFishTierInfo> = {
  32: {
    level: 32,
    stars: 0,
    starLabel: 'بدون ترقية',
    fishName: 'سمكة الشيطان البحري',
    image: '/fish_coral/sea_devil_ray.webp',
    emoji: '🦈',
    minPrice: 21,
    maxPrice: 32,
    priceTiers: [32],
    priceLabel: '21 – 32 ذهب',
    priceNote: 'أقل سعر 21 | أعلى سعر 32 (الخميس 9–10 م)',
  },
  33: {
    level: 33,
    stars: 1,
    starLabel: 'النجمة الأولى ⭐',
    fishName: 'سمكة الشيطان البحري',
    image: '/fish_coral/sea_devil_ray.webp',
    emoji: '🦈',
    minPrice: 22,
    maxPrice: 33,
    priceTiers: [33],
    priceLabel: '22 – 33 ذهب',
    priceNote: 'أقل سعر 22 | أعلى سعر 33 (الخميس 9–10 م)',
  },
  34: {
    level: 34,
    stars: 2,
    starLabel: 'النجمة الثانية ⭐⭐',
    fishName: 'سمكة الشيطان البحري',
    image: '/fish_coral/sea_devil_ray.webp',
    emoji: '🦈',
    minPrice: 22,
    maxPrice: 34,
    priceTiers: [34],
    priceLabel: '22 – 34 ذهب',
    priceNote: 'أقل سعر 22 | أعلى سعر 34 (الخميس 9–10 م)',
  },
  35: {
    level: 35,
    stars: 3,
    starLabel: 'النجمة الثالثة ⭐⭐⭐',
    fishName: 'سمكة الأعماق',
    image: '/fish_coral/deep_sea_fish.webp',
    emoji: '🐡',
    minPrice: 23,
    maxPrice: 35,
    priceTiers: [35],
    priceLabel: '23 – 35 ذهب',
    priceNote: 'أقل سعر 23 | أعلى سعر 35 (الخميس 9–10 م)',
  },
  36: {
    level: 36,
    stars: 4,
    starLabel: 'النجمة الرابعة ⭐⭐⭐⭐',
    fishName: 'سمكة الأعماق',
    image: '/fish_coral/deep_sea_fish.webp',
    emoji: '🐡',
    minPrice: 23,
    maxPrice: 35,
    priceTiers: [35],
    priceLabel: '23 – 35 ذهب',
    priceNote: 'أقل سعر 23 | أعلى سعر 35 (الخميس 9–10 م)',
  },
  37: {
    level: 37,
    stars: 5,
    starLabel: 'النجمة الخامسة ⭐⭐⭐⭐⭐ MAX',
    fishName: 'الحوت الصيني',
    image: '/fish_coral/chinese_whale.webp',
    emoji: '🐋',
    minPrice: 23,
    maxPrice: 36,
    priceTiers: [36],
    priceLabel: '23 – 36 ذهب',
    priceNote: 'أقل سعر 23 | أعلى سعر 36 (الخميس 9–10 م)',
  },
};

export const getSubmarineFishInfo = (shipLevel?: number): SubmarineFishTierInfo | null => {
  if (typeof shipLevel !== 'number' || shipLevel < 32) return null;
  const clamped = Math.max(32, Math.min(37, shipLevel));
  return SUBMARINE_FISH_BY_LEVEL[clamped] || SUBMARINE_FISH_BY_LEVEL[32];
};

export const rollSubmarineFishCatch = (shipLevel: number): FishRewardItem => {
  const tier = getSubmarineFishInfo(shipLevel) || SUBMARINE_FISH_BY_LEVEL[32];
  const rolledPrice = tier.priceTiers[Math.floor(Math.random() * tier.priceTiers.length)] ?? tier.minPrice;
  const fullName = `${tier.fishName} (${rolledPrice} 🪙) ${tier.emoji}`;
  return {
    fullName,
    valPerFish: rolledPrice,
    emoji: tier.emoji,
    image: tier.image,
  };
};

export interface SubmarineUpgradeRule {
  fromLevel: number;
  toLevel: number;
  stepNumber: number;
  title: string;
  cost: number;
  failRate: number;
  successRate: number;
  isMax: boolean;
}

export const SUBMARINE_UPGRADE_RULES: SubmarineUpgradeRule[] = [
  {
    fromLevel: 32,
    toLevel: 33,
    stepNumber: 1,
    title: 'الترقية الأولى',
    cost: 150_000_000,
    failRate: 50,
    successRate: 50,
    isMax: false,
  },
  {
    fromLevel: 33,
    toLevel: 34,
    stepNumber: 2,
    title: 'الترقية الثانية',
    cost: 175_000_000,
    failRate: 40,
    successRate: 60,
    isMax: false,
  },
  {
    fromLevel: 34,
    toLevel: 35,
    stepNumber: 3,
    title: 'الترقية الثالثة',
    cost: 175_000_000,
    failRate: 50,
    successRate: 50,
    isMax: false,
  },
  {
    fromLevel: 35,
    toLevel: 36,
    stepNumber: 4,
    title: 'الترقية الرابعة',
    cost: 175_000_000,
    failRate: 60,
    successRate: 40,
    isMax: false,
  },
  {
    fromLevel: 36,
    toLevel: 37,
    stepNumber: 5,
    title: 'الترقية الخامسة (MAX)',
    cost: 175_000_000,
    failRate: 75,
    successRate: 25,
    isMax: true,
  },
];

export const getSubmarineUpgradeRule = (currentLevel: number): SubmarineUpgradeRule | null => {
  return SUBMARINE_UPGRADE_RULES.find((r) => r.fromLevel === currentLevel) || null;
};

export interface ShipData {
  level: number;
  name: string;
  description?: string;
  storageCapacity: number;
  storageWithLucky: number;
  withoutCrewFishing: number;
  sailorFishing: number;
  withoutCrewFill: string;
  withoutCrewPlusLucky: string;
  sailor: string;
  sailorPlusLucky: string;
  fishTypes: string[];
}

export const SHIP_FISHING_MINUTES_BY_LEVEL: Record<number, { normal: number; sailor: number }> = {
  1: { normal: 4, sailor: 2 },
  2: { normal: 6, sailor: 3 },
  3: { normal: 8, sailor: 4 },
  4: { normal: 10, sailor: 5 },
  5: { normal: 12, sailor: 6 },
  6: { normal: 14, sailor: 7 },
  7: { normal: 16, sailor: 8 },
  8: { normal: 18, sailor: 9 },
  9: { normal: 20, sailor: 10 },
  10: { normal: 22, sailor: 11 },
  11: { normal: 24, sailor: 12 },
  12: { normal: 26, sailor: 13 },
  13: { normal: 28, sailor: 14 },
  14: { normal: 30, sailor: 15 },
  15: { normal: 32, sailor: 16 },
  16: { normal: 34, sailor: 17 },
  17: { normal: 36, sailor: 18 },
  18: { normal: 38, sailor: 19 },
  19: { normal: 40, sailor: 20 },
  20: { normal: 42, sailor: 21 },
  21: { normal: 44, sailor: 22 },
  22: { normal: 46, sailor: 23 },
  23: { normal: 48, sailor: 24 },
  24: { normal: 50, sailor: 25 },
  25: { normal: 52, sailor: 26 },
  26: { normal: 54, sailor: 27 },
  27: { normal: 56, sailor: 28 },
  28: { normal: 58, sailor: 29 },
  29: { normal: 60, sailor: 30 },
  30: { normal: 65, sailor: 32.5 },
  31: { normal: 65, sailor: 32.5 },
  // الغواصة الأسطورية وترقياتها (0: 70د/35د، 1: 75د/37.5د، 2: 80د/40د، 3-4: 85د/42.5د، MAX: 90د/45د)
  32: { normal: 70, sailor: 35 },
  33: { normal: 75, sailor: 37.5 },
  34: { normal: 80, sailor: 40 },
  35: { normal: 85, sailor: 42.5 },
  36: { normal: 85, sailor: 42.5 },
  37: { normal: 90, sailor: 45 },
};

const formatMinutesLabel = (mins: number): string => {
  const whole = Math.floor(mins);
  const secs = Math.round((mins - whole) * 60);
  if (secs > 0) {
    return `${whole}د ${secs}ث`;
  }
  return `${whole}د`;
};

export const shipsData: ShipData[] = [
  { level: 1, name: "قارب", storageCapacity: 500, storageWithLucky: 1000, withoutCrewFishing: 4, sailorFishing: 2, withoutCrewFill: "4د", withoutCrewPlusLucky: "4د", sailor: "2د", sailorPlusLucky: "2د", fishTypes: ["هامور"] },
  { level: 2, name: "الشوعي", storageCapacity: 1000, storageWithLucky: 2000, withoutCrewFishing: 6, sailorFishing: 3, withoutCrewFill: "6د", withoutCrewPlusLucky: "6د", sailor: "3د", sailorPlusLucky: "3د", fishTypes: ["شعري"] },
  { level: 3, name: "الربان", storageCapacity: 4000, storageWithLucky: 8000, withoutCrewFishing: 8, sailorFishing: 4, withoutCrewFill: "8د", withoutCrewPlusLucky: "8د", sailor: "4د", sailorPlusLucky: "4د", fishTypes: ["ناجل", "صافي"] },
  { level: 4, name: "اليخت", storageCapacity: 5000, storageWithLucky: 10000, withoutCrewFishing: 10, sailorFishing: 5, withoutCrewFill: "10د", withoutCrewPlusLucky: "10د", sailor: "5د", sailorPlusLucky: "5د", fishTypes: ["كنعد", "بياض"] },
  { level: 5, name: "الشراعي", storageCapacity: 6000, storageWithLucky: 12000, withoutCrewFishing: 12, sailorFishing: 6, withoutCrewFill: "12د", withoutCrewPlusLucky: "12د", sailor: "6د", sailorPlusLucky: "6د", fishTypes: ["بدح", "حريد"] },
  { level: 6, name: "السندباد", storageCapacity: 7000, storageWithLucky: 14000, withoutCrewFishing: 14, sailorFishing: 7, withoutCrewFill: "14د", withoutCrewPlusLucky: "14د", sailor: "7د", sailorPlusLucky: "7د", fishTypes: ["تونة", "باراكودا"] },
  { level: 7, name: "العاصفة", storageCapacity: 8000, storageWithLucky: 16000, withoutCrewFishing: 16, sailorFishing: 8, withoutCrewFill: "16د", withoutCrewPlusLucky: "16د", sailor: "8د", sailorPlusLucky: "8د", fishTypes: ["سلطان إبراهيم", "سبيطي"] },
  { level: 8, name: "ترولر الأعماق", storageCapacity: 9000, storageWithLucky: 18000, withoutCrewFishing: 18, sailorFishing: 9, withoutCrewFill: "18د", withoutCrewPlusLucky: "18د", sailor: "9د", sailorPlusLucky: "9د", fishTypes: ["أبو سيف", "لقز"] },
  { level: 9, name: "واحة البحار", storageCapacity: 10000, storageWithLucky: 20000, withoutCrewFishing: 20, sailorFishing: 10, withoutCrewFill: "20د", withoutCrewPlusLucky: "20د", sailor: "10د", sailorPlusLucky: "10د", fishTypes: ["ماكريل", "دولفين"] },
  { level: 10, name: "المقدام", storageCapacity: 12000, storageWithLucky: 24000, withoutCrewFishing: 22, sailorFishing: 11, withoutCrewFill: "22د", withoutCrewPlusLucky: "22د", sailor: "11د", sailorPlusLucky: "11د", fishTypes: ["روبيان", "سلطعون"] },
  { level: 11, name: "سفينة أسطورية", storageCapacity: 14000, storageWithLucky: 28000, withoutCrewFishing: 24, sailorFishing: 12, withoutCrewFill: "24د", withoutCrewPlusLucky: "24د", sailor: "12د", sailorPlusLucky: "12د", fishTypes: ["ناجل", "صافي"] },
  { level: 12, name: "سفينة التنين", storageCapacity: 16000, storageWithLucky: 32000, withoutCrewFishing: 26, sailorFishing: 13, withoutCrewFill: "26د", withoutCrewPlusLucky: "26د", sailor: "13د", sailorPlusLucky: "13د", fishTypes: ["شعري", "سلمون بحري"] },
  { level: 13, name: "شاهين البحر", storageCapacity: 18000, storageWithLucky: 36000, withoutCrewFishing: 28, sailorFishing: 14, withoutCrewFill: "28د", withoutCrewPlusLucky: "28د", sailor: "14د", sailorPlusLucky: "14د", fishTypes: ["سبيطي عميق", "أبو الشص"] },
  { level: 14, name: "الحفارة", storageCapacity: 20000, storageWithLucky: 40000, withoutCrewFishing: 30, sailorFishing: 15, withoutCrewFill: "30د", withoutCrewPlusLucky: "30د", sailor: "15د", sailorPlusLucky: "15د", fishTypes: ["أخطبوط", "قرش"] },
  { level: 15, name: "سفينة الأبحاث", storageCapacity: 23000, storageWithLucky: 46000, withoutCrewFishing: 32, sailorFishing: 16, withoutCrewFill: "32د", withoutCrewPlusLucky: "32د", sailor: "16د", sailorPlusLucky: "16د", fishTypes: ["سمك موسى", "الأفعى السمكية"] },
  { level: 16, name: "باخرة", storageCapacity: 26000, storageWithLucky: 52000, withoutCrewFishing: 34, sailorFishing: 17, withoutCrewFill: "34د", withoutCrewPlusLucky: "34د", sailor: "17د", sailorPlusLucky: "17د", fishTypes: ["سمك سردين", "سمك الترس"] },
  { level: 17, name: "سفينة حربية", storageCapacity: 29000, storageWithLucky: 58000, withoutCrewFishing: 36, sailorFishing: 18, withoutCrewFill: "36د", withoutCrewPlusLucky: "36د", sailor: "18د", sailorPlusLucky: "18د", fishTypes: ["دولفين", "قنفذ البحر"] },
  { level: 18, name: "سفينة الصقر", storageCapacity: 32000, storageWithLucky: 64000, withoutCrewFishing: 38, sailorFishing: 19, withoutCrewFill: "38د", withoutCrewPlusLucky: "38د", sailor: "19د", sailorPlusLucky: "19د", fishTypes: ["قد", "فرس البحر"] },
  { level: 19, name: "سفينة الأفق الملكي", storageCapacity: 36000, storageWithLucky: 72000, withoutCrewFishing: 40, sailorFishing: 20, withoutCrewFill: "40د", withoutCrewPlusLucky: "40د", sailor: "20د", sailorPlusLucky: "20د", fishTypes: ["الفراشة الملكية", "حبار الأعماق"] },
  { level: 20, name: "سفينة الجحيم", storageCapacity: 40000, storageWithLucky: 80000, withoutCrewFishing: 42, sailorFishing: 21, withoutCrewFill: "42د", withoutCrewPlusLucky: "42د", sailor: "21د", sailorPlusLucky: "21د", fishTypes: ["سمكة التنين", "سمكة الشيطان الأسود"] },
  { level: 21, name: "سفينة درع المحيط", storageCapacity: 45000, storageWithLucky: 90000, withoutCrewFishing: 44, sailorFishing: 22, withoutCrewFill: "44د", withoutCrewPlusLucky: "44د", sailor: "22د", sailorPlusLucky: "22د", fishTypes: ["سمكة الموج الذهبي", "سمكة الدرع الأزرق"] },
  { level: 22, name: "سفينة السلطعون", storageCapacity: 50000, storageWithLucky: 100000, withoutCrewFishing: 46, sailorFishing: 23, withoutCrewFill: "46د", withoutCrewPlusLucky: "46د", sailor: "23د", sailorPlusLucky: "23د", fishTypes: ["سمكة الرمل الذهبي", "سمكة المرجان"] },
  { level: 23, name: "سفينة الأفعى البحرية", storageCapacity: 55000, storageWithLucky: 110000, withoutCrewFishing: 48, sailorFishing: 24, withoutCrewFill: "48د", withoutCrewPlusLucky: "48د", sailor: "24د", sailorPlusLucky: "24د", fishTypes: ["سمكة المانتا الملكية", "سمكة الزرقاء"] },
  { level: 24, name: "سفينة شمس المحيط", storageCapacity: 60000, storageWithLucky: 120000, withoutCrewFishing: 50, sailorFishing: 25, withoutCrewFill: "50د", withoutCrewPlusLucky: "50د", sailor: "25د", sailorPlusLucky: "25د", fishTypes: ["سمكة القمر البنفسجي", "سمكة الزمرد الأزرق"] },
  { level: 25, name: "سفينة الدلفين الأزرق", storageCapacity: 65000, storageWithLucky: 130000, withoutCrewFishing: 52, sailorFishing: 26, withoutCrewFill: "52د", withoutCrewPlusLucky: "52د", sailor: "26د", sailorPlusLucky: "26د", fishTypes: ["سمكة الأسد البحرية", "سمكة السييلاكانت"] },
  { level: 26, name: "سفينة الكراكن", storageCapacity: 70000, storageWithLucky: 140000, withoutCrewFishing: 54, sailorFishing: 27, withoutCrewFill: "54د", withoutCrewPlusLucky: "54د", sailor: "27د", sailorPlusLucky: "27د", fishTypes: ["الأطوم", "سمكة زهرة القرن"] },
  { level: 27, name: "سفينة تنين البحر", storageCapacity: 75000, storageWithLucky: 150000, withoutCrewFishing: 56, sailorFishing: 28, withoutCrewFill: "56د", withoutCrewPlusLucky: "56د", sailor: "28د", sailorPlusLucky: "28د", fishTypes: ["سمكة اللهيب الأحمر", "سمكة الزعنفة الحديدية"] },
  { level: 28, name: "السفينة الإمبراطورية", storageCapacity: 80000, storageWithLucky: 160000, withoutCrewFishing: 58, sailorFishing: 29, withoutCrewFill: "58د", withoutCrewPlusLucky: "58د", sailor: "29د", sailorPlusLucky: "29د", fishTypes: ["سمك الدايموند الأحمر", "سمك التاج الملكي"] },
  { level: 29, name: "المدمرة الملكية", storageCapacity: 85000, storageWithLucky: 170000, withoutCrewFishing: 60, sailorFishing: 30, withoutCrewFill: "60د", withoutCrewPlusLucky: "60د", sailor: "30د", sailorPlusLucky: "30د", fishTypes: ["سمكة البلور الملكية", "سمكة الشراع الجليدية"] },
  { level: 30, name: "طوفان البحر", storageCapacity: 90000, storageWithLucky: 180000, withoutCrewFishing: 65, sailorFishing: 32.5, withoutCrewFill: "65د", withoutCrewPlusLucky: "65د", sailor: "32د 30ث", sailorPlusLucky: "32د 30ث", fishTypes: ["تمساح البحر", "تنين الأرض"] },
  { level: 31, name: "طوفان البحر الأسطوري", storageCapacity: 90000, storageWithLucky: 180000, withoutCrewFishing: 65, sailorFishing: 32.5, withoutCrewFill: "65د", withoutCrewPlusLucky: "65د", sailor: "32د 30ث", sailorPlusLucky: "32د 30ث", fishTypes: ["تمساح البحر", "تنين الأرض"] }
];

export const getShipDataByLevel = (level: number): ShipData | undefined => {
  if (level >= 32 && level <= 37) {
    const subSpec = SHOP_SHIPS.find((s) => s.level === level);
    const storageCapacity = subSpec?.cargo || getShipCapacity(level);
    const timing = SHIP_FISHING_MINUTES_BY_LEVEL[level] || { normal: 70, sailor: 35 };
    const normalLabel = formatMinutesLabel(timing.normal);
    const sailorLabel = formatMinutesLabel(timing.sailor);
    return {
      level,
      name: subSpec?.name || 'غواصة الأعماق الأسطورية',
      storageCapacity,
      storageWithLucky: storageCapacity * 2,
      withoutCrewFishing: timing.normal,
      sailorFishing: timing.sailor,
      withoutCrewFill: normalLabel,
      withoutCrewPlusLucky: normalLabel,
      sailor: sailorLabel,
      sailorPlusLucky: sailorLabel,
      fishTypes: subSpec?.fishTypes || ['سمكة الشيطان البحري'],
    };
  }
  return shipsData.find((ship) => ship.level === level);
};

export const SHOP_SHIPS: ShopShipSpec[] = [
  { level: 1, name: 'قارب', subName: 'قارب صيد خشبي تقليدي', hook: 50, cargo: 500, heart: 500, durationStr: '4د', power: 10, armor: 10, fishTypes: ['هامور'], price: 1000, emoji: '🛶', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship_01.png" },
  { level: 2, name: 'الشوعي', subName: 'قارب شراعي خفيف سريع', hook: 100, cargo: 1000, heart: 1000, durationStr: '6د', power: 20, armor: 20, fishTypes: ['شعري'], price: 1500, emoji: '⛵', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship_02.png" },
  { level: 3, name: 'الربان', subName: 'مركب شراعي متين للبحار القريبة', hook: 200, cargo: 4000, heart: 2000, durationStr: '8د', power: 40, armor: 40, fishTypes: ['ناجل', 'صافي'], price: 3000, emoji: '⛵', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship_03.png" },
  { level: 4, name: 'اليخت', subName: 'مركب شراعي عريض ومستقر', hook: 400, cargo: 5000, heart: 4000, durationStr: '10د', power: 80, armor: 80, fishTypes: ['كنعد', 'بياض'], price: 5500, emoji: '⛵', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship_04.png" },
  { level: 5, name: 'الشراعي', subName: 'سفينة تجارية بحجم مدمج للربح السريع', hook: 800, cargo: 6000, heart: 8000, durationStr: '12د', power: 160, armor: 160, fishTypes: ['بدح', 'حريد'], price: 18000, emoji: '🚢', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship_05.png" },
  { level: 6, name: 'السندباد', subName: 'سفينة تجارية بسعة تخزين مضاعفة', hook: 1500, cargo: 7000, heart: 15000, durationStr: '14د', power: 300, armor: 300, fishTypes: ['تونة', 'باراكودا'], price: 36000, emoji: '🚢', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship_06.png" },
  { level: 7, name: 'العاصفة', subName: 'حراقة سريعة ومسلحة بمدافع خفيفة', hook: 3000, cargo: 8000, heart: 30000, durationStr: '16د', power: 600, armor: 600, fishTypes: ['سلطان إبراهيم', 'سبيطي'], price: 70000, emoji: '⚔️', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship_07.png" },
  { level: 8, name: 'ترولر الأعماق', subName: 'فرقاطة حديدية للهجوم والدفاع المتوازن', hook: 6000, cargo: 9000, heart: 60000, durationStr: '18د', power: 1200, armor: 1200, fishTypes: ['أبو سيف', 'لقز'], price: 90000, emoji: '⚔️', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship_08.png" },
  { level: 9, name: 'واحة البحار', subName: 'سفينة التاج المزينة بأفخم الأخشاب', hook: 10000, cargo: 10000, heart: 100000, durationStr: '20د', power: 2000, armor: 2000, fishTypes: ['ماكريل', 'دولفين'], price: 135000, emoji: '👑', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship_09.png" },
  { level: 10, name: 'المقدام', subName: 'سفينة قيادة الأساطيل البحرية الكبرى', hook: 20000, cargo: 12000, heart: 200000, durationStr: '22د', power: 4000, armor: 4000, fishTypes: ['روبيان', 'سلطعون'], price: 200000, emoji: '⚓', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship_10.png" },
  { level: 11, name: 'سفينة أسطورية', subName: 'سفينة خارقة يتردد صداها في البحار السبعة', hook: 40000, cargo: 14000, heart: 400000, durationStr: '24د', power: 8000, armor: 8000, fishTypes: ['ناجل', 'صافي'], price: 1300000, emoji: '🌌', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship_11.png" },
  { level: 12, name: 'سفينة التنين', subName: 'مدمرة مصممة على شكل رأس تنين مهيب', hook: 80000, cargo: 16000, heart: 800000, durationStr: '26د', power: 16000, armor: 16000, fishTypes: ['شعري', 'سلمون بحري'], price: 2000000, emoji: '🐉', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship_12.png" },
  { level: 13, name: 'شاهين البحر', subName: 'سفينة الحرب والسطوة الإمبراطورية العظمى', hook: 160000, cargo: 18000, heart: 1600000, durationStr: '28د', power: 32000, armor: 32000, fishTypes: ['سبيطي عميق', 'أبو الشص'], price: 3500000, emoji: '🔱', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/13_ship.png" },
  { level: 14, name: 'الحفارة', subName: 'جبل عائم من الفولاذ الحربي المدمر', hook: 320000, cargo: 20000, heart: 3200000, durationStr: '30د', power: 64000, armor: 64000, fishTypes: ['أخطبوط', 'قرش'], price: 4800000, emoji: '🏛️', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/14_ship.png" },
  { level: 15, name: 'سفينة الأبحاث', subName: 'حاكمة المحيطات العميقة والرياح العاتية', hook: 640000, cargo: 23000, heart: 6400000, durationStr: '32د', power: 128000, armor: 128000, fishTypes: ['سمك موسى', 'الأفعى السمكية'], price: 6000000, emoji: '🌊', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship-15.png" },
  { level: 16, name: 'باخرة', subName: 'درع الأساطير الحصين ضد كافة المخاطر', hook: 1280000, cargo: 26000, heart: 12800000, durationStr: '34د', power: 256000, armor: 256000, fishTypes: ['سمك سردين', 'سمك الترس'], price: 8000000, emoji: '🛡️', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship-16.png" },
  { level: 17, name: 'سفينة حربية', subName: 'جوهرة الأسطول المخصصة لملوك السلالات البحرية', hook: 2560000, cargo: 29000, heart: 25600000, durationStr: '36د', power: 512000, armor: 512000, fishTypes: ['دولفين', 'قنفذ البحر'], price: 10000000, emoji: '👑', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/17_ship.png" },
  { level: 18, name: 'سفينة الصقر', subName: 'سفينة الصقر الأسطورية', hook: 5120000, cargo: 32000, heart: 51200000, durationStr: '38د', power: 102400, armor: 102400, fishTypes: ['قد', 'فرس البحر'], price: 16000000, emoji: '🎖️', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/18_alfateh.png", rarity: 'ملحمي', description: 'سفينة الصقر المهيبة، تقود طلائع الحرب لفتح الممرات البحرية المغلقة وتأمين مسارات الصيد...' },
  { level: 19, name: 'سفينة الأفق الملكي', subName: 'سفينة الأفق الملكي التي لا تُقهر في معركة', hook: 10240000, cargo: 36000, heart: 102400000, durationStr: '40د', power: 204800, armor: 204800, fishTypes: ['الفراشة الملكية', 'حبار الأعماق'], price: 22000000, emoji: '🏆', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/19_alnasr.png", rarity: 'ملحمي', description: 'سفينة الأفق الملكي، ترفع راية الفوز في كافة المعارك وتجلب غنائم طائلة للحاكم.' },
  { level: 20, name: 'سفينة الجحيم', subName: 'لهيب الجحيم المشتعل في أعالي البحار', hook: 20480000, cargo: 40000, heart: 204800000, durationStr: '42د', power: 409600, armor: 409600, fishTypes: ['سمكة التنين', 'سمكة الشيطان الأسود'], price: 30000000, emoji: '✨', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/20_alhaymana.png", rarity: 'ملحمي', description: 'سفينة الجحيم المتوهجة بنيران الأعماق، ترهب وحوش المحيط السحيق وتملك متانة لا تضاهى لتخزين الذهب.' },
  { level: 21, name: 'سفينة درع المحيط', subName: 'سفينة درع المحيط المصفحة الأسطورية', hook: 40960000, cargo: 45000, heart: 409600000, durationStr: '44د', power: 819200, armor: 819200, fishTypes: ['سمكة الموج الذهبي', 'سمكة الدرع الأزرق'], price: 50000000, emoji: '🛡️', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/21_ali3sar.png", rarity: 'ملحمي', description: 'سفينة درع المحيط المهيبة، تحتمي بدرع السلاحف البحرية الصلب وتصطاد أندر الأسماك المدرعة.' },
  { level: 22, name: 'سفينة السلطعون', subName: 'سفينة السلطعون الحديدي الجبار', hook: 81920000, cargo: 50000, heart: 819200000, durationStr: '46د', power: 1638400, armor: 1638400, fishTypes: ['سمكة الرمل الذهبي', 'سمكة المرجان'], price: 80000000, emoji: '🦀', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/22_althalam.png", rarity: 'ملحمي', description: 'سفينة السلطعون المدرعة بكماشات الفولاذ الأحمر، تكتسح الأعماق البحرية المظلمة...' },
  { level: 23, name: 'سفينة الأفعى البحرية', subName: 'حامية الأعماق وسفينة الأفعى البحرية السريعة', hook: 163840000, cargo: 55000, heart: 1638400000, durationStr: '48د', power: 3276800, armor: 3276800, fishTypes: ['سمكة المانتا الملكية', 'سمكة الزرقاء'], price: 110000000, emoji: '🐍', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/23_almalakiya.png", rarity: 'ملحمي', description: 'سفينة الأفعى البحرية الانسيابية، تناور بين التيارات وتصطاد أسماك المانتا والزرقاء...' },
  { level: 24, name: 'سفينة شمس المحيط', subName: 'سفينة شمس المحيط المتألقة', hook: 327680000, cargo: 60000, heart: 3276800000, durationStr: '50د', power: 6553600, armor: 6553600, fishTypes: ['سمكة القمر البنفسجي', 'سمكة الزمرد الأزرق'], price: 140000000, emoji: '☀️', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/24_almuheet.png", rarity: 'أسطوري', description: 'سفينة شمس المحيط الأسطورية، تجوب المياه الزمردية وتصمد أمام أكبر الوحوش البحرية...' },
  { level: 25, name: 'سفينة الدلفين الأزرق', subName: 'سفينة الدلفين الأزرق السريعة الرشيقة', hook: 655360000, cargo: 65000, heart: 6553600000, durationStr: '52د', power: 13107200, armor: 13107200, fishTypes: ['سمكة الأسد البحرية', 'سمكة السييلاكانت'], price: 160000000, emoji: '🐬', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship-25.png", rarity: 'أسطوري', description: 'تنطلق برشاقة الدلفين الأزرق في أعالي البحار وتجلب أندر مخلوقات المحيط...' },
  { level: 26, name: 'سفينة الكراكن', subName: 'سفينة الكراكن حارسة الكنوز السحيقة', hook: 1310720000, cargo: 70000, heart: 13107200000, durationStr: '54د', power: 26214400, armor: 26214400, fishTypes: ['الأطوم', 'سمكة زهرة القرن'], price: 190000000, emoji: '🐙', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship-26.png", rarity: 'أسطوري', description: 'سفينة الكراكن المهيبة بأذرعها العملاقة، تحرس الكنوز العظيمة وتتمتع بسعة تخزين عملاقة...' },
  { level: 27, name: 'سفينة تنين البحر', subName: 'سفينة تنين البحر الزمردي المشتعل', hook: 2621440000, cargo: 75000, heart: 26214400000, durationStr: '56د', power: 52428800, armor: 52428800, fishTypes: ['سمكة اللهيب الأحمر', 'سمكة الزعنفة الحديدية'], price: 220000000, emoji: '🐉', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship-27.png", rarity: 'أسطوري', description: 'سفينة تنين البحر المصفحة بحراشف التنين، تمخر الأعاصير دون تردد...' },
  { level: 28, name: 'السفينة الإمبراطورية', subName: 'الحصن الإمبراطوري الملكي المصفح', hook: 5242880000, cargo: 80000, heart: 52428800000, durationStr: '58د', power: 104857600, armor: 104857600, fishTypes: ['سمك الدايموند الأحمر', 'سمك التاج الملكي'], price: 250000000, emoji: '👑', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship-28.png", rarity: 'أسطوري', description: 'السفينة الإمبراطورية الفاخرة غير القابلة للاختراق، تحمي كنوز الإمبراطورية وتجمع الذهب بلا حدود...' },
  { level: 29, name: 'المدمرة الملكية', subName: 'المدمرة الملكية الحربية الفائقة', hook: 10485760000, cargo: 85000, heart: 104857600000, durationStr: '60د', power: 209715200, armor: 209715200, fishTypes: ['سمكة البلور الملكية', 'سمكة الشراع الجليدية'], price: 280000000, emoji: '🔱', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship-29.png", rarity: 'أسطوري', description: 'المدمرة الملكية المزودة بمدافع الطاقة الزرقاء، تكتسح مياه المحيط وتجذب أندر الأسماك البلورية والجليدية...' },
  { level: 30, name: 'طوفان البحر', subName: 'طوفان البحر الكاسح الحاكم لأعماق المحيط', hook: 20971520000, cargo: 90000, heart: 209715200000, durationStr: '65د', power: 419430400, armor: 419430400, fishTypes: ['تمساح البحر', 'تنين الأرض'], price: 300000000, emoji: '🌊', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/ship-30.png", rarity: 'أسطوري', description: 'يرتجف المحيط خوفاً من طوفان البحر الكاسح وقوته التدميرية المطلقة وسعته العملاقة للذهب...' },
  { level: 32, name: 'غواصة الأعماق الأسطورية (المستوى الأساسي 0)', subName: 'الغواصة الحربية الخارقة حارسة الهاوية والأعماق السحيقة (المستوى الأساسي 0)', hook: 83886080000, cargo: 100000, heart: 838860800000, durationStr: '70د', power: 1677721600, armor: 1677721600, fishTypes: ['سمكة الشيطان البحري'], price: 350000000, emoji: '🤿', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/submarine_6_saudi_classic.png", rarity: 'أسطورة', description: 'غواصة الأعماق السحيقة التكتيكية الفائقة (المستوى الأساسي 0)، تصطاد سمكة الشيطان البحري بسعر 21 إلى 32 ذهب (ترتفع كل خميس 9–10 م).' },
  { level: 33, name: 'غواصة الأعماق الأسطورية (المستوى 1)', subName: 'غواصة الأعماق الأسطورية المطورة بهالة الذهب الناري (المستوى 1)', hook: 167772160000, cargo: 108000, heart: 1677721600000, durationStr: '75د', power: 3355443200, armor: 3355443200, fishTypes: ['سمكة الشيطان البحري'], price: 150000000, emoji: '🤿', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/submarine_1_gold_saudi%20(1).png", rarity: 'أسطورة', description: 'النجمة الأولى ⭐ لغواصة الأعماق الأسطورية، تصطاد سمكة الشيطان البحري بسعر 22 إلى 33 ذهب (ترتفع كل خميس 9–10 م).' },
  { level: 34, name: 'غواصة الأعماق الأسطورية (المستوى 2)', subName: 'غواصة الأعماق الأسطورية المشعة بهالة الزمرد الأخضر (المستوى 2)', hook: 335544320000, cargo: 117000, heart: 3355443200000, durationStr: '80د', power: 6710886400, armor: 6710886400, fishTypes: ['سمكة الشيطان البحري'], price: 175000000, emoji: '🤿', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/submarine_2_green_aura.png", rarity: 'أسطورة', description: 'النجمة الثانية ⭐⭐ لغواصة الأعماق، تصطاد سمكة الشيطان البحري بسعر 22 إلى 34 ذهب (ترتفع كل خميس 9–10 م).' },
  { level: 35, name: 'غواصة الأعماق الأسطورية (المستوى 3)', subName: 'غواصة الأعماق الأسطورية المشعة بهالة البلازما الزرقاء (المستوى 3)', hook: 671088640000, cargo: 127000, heart: 6710886400000, durationStr: '85د', power: 13421772800, armor: 13421772800, fishTypes: ['سمكة الأعماق'], price: 175000000, emoji: '🤿', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/submarine_3_blue_aura.png", rarity: 'أسطورة', description: 'النجمة الثالثة ⭐⭐⭐ لغواصة الأعماق، تفتح صيد سمكة الأعماق بسعر 23 إلى 35 ذهب (ترتفع كل خميس 9–10 م).' },
  { level: 36, name: 'غواصة الأعماق الأسطورية (المستوى 4)', subName: 'غواصة الأعماق الأسطورية المشعة بهالة الطاقة الوردية الخارقة (المستوى 4)', hook: 1342177280000, cargo: 138000, heart: 13421772800000, durationStr: '85د', power: 26843545600, armor: 26843545600, fishTypes: ['سمكة الأعماق'], price: 175000000, emoji: '🤿', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/submarine_4_pink_aura.png", rarity: 'أسطورة', description: 'النجمة الرابعة ⭐⭐⭐⭐ لغواصة الأعماق، تصطاد سمكة الأعماق بسعر 23 إلى 35 ذهب (ترتفع كل خميس 9–10 م).' },
  { level: 37, name: 'غواصة الأعماق الأسطورية (المستوى Max ⭐)', subName: 'قمة التطور المطلق - تنين الأعماق الأحمر الأسطوري الخارق (المستوى Max ⭐)', hook: 2684354560000, cargo: 150000, heart: 26843545600000, durationStr: '90د', power: 53687091200, armor: 53687091200, fishTypes: ['الحوت الصيني'], price: 175000000, emoji: '🤿', image: "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/my-game-assets/refs/heads/main/submarine_5_red_dragon.png", rarity: 'أسطورة', description: 'النجمة الخامسة MAX ⭐⭐⭐⭐⭐ لغواصة الأعماق، تفتح صيد الحوت الصيني بسعر 23 إلى 36 ذهب (أعلى ارتفاع في اللعبة كل خميس 9–10 م).' }
];

export const formatShipHouseUpgradeDuration = (targetLevel: number): string => {
  const totalMinutes = getShipHouseUpgradeDurationMinutes(targetLevel);
  const days = Math.floor(totalMinutes / 1440);
  const remainingMinutesAfterDays = totalMinutes % 1440;
  const hours = Math.floor(remainingMinutesAfterDays / 60);
  const minutes = remainingMinutesAfterDays % 60;

  const formatDays = (d: number): string => {
    if (d === 1) return 'يوم';
    if (d === 2) return 'يومين';
    return `${d} أيام`;
  };

  const formatHours = (h: number): string => {
    if (h === 1) return 'ساعة';
    if (h === 2) return 'ساعتان';
    if (h >= 3 && h <= 10) return `${h} ساعات`;
    return `${h} ساعة`;
  };

  const formatMinutes = (m: number): string => {
    if (m === 1) return 'دقيقة';
    if (m === 2) return 'دقيقتان';
    if (m >= 3 && m <= 10) return `${m} دقائق`;
    return `${m} دقيقة`;
  };

  const parts: string[] = [];
  if (days > 0) parts.push(formatDays(days));
  if (hours > 0) parts.push(formatHours(hours));
  if (minutes > 0) parts.push(formatMinutes(minutes));

  return parts.join(' و') || '5 دقائق';
};

export const formatFishHouseUpgradeDuration = (targetLevel: number): string => {
  return formatShipHouseUpgradeDuration(targetLevel);
};



export interface FishHouseLevel {
  level: number;
  capacity: number;
  cost: number;
}

export const FISH_HOUSE_BASE_URL = "https://raw.githubusercontent.com/alwjyhnyazsrhan-blip/FISH/refs/heads/main/level-";

export const getFishHouseImageUrl = (level: number) => {
  return getClientFishHouseImageUrl(level);
};

export const FISH_HOUSE_LEVELS: FishHouseLevel[] = Array.from({ length: 31 }, (_, i) => {
  const lvl = i + 1;
  return {
    level: lvl,
    capacity: getFishHouseCapacity(lvl),
    cost: getFishHouseUpgradeCost(lvl),
  };
});

export const GOLD_COIN_ICON = NEW_GOLD_COIN_ICON;
export const GEM_ICON = NEW_GEM_ICON;
export const PIRATE_SHOP_BG = CLIENT_BG_SHOP_MARKET;
export const WAREHOUSE_BG = CLIENT_BG_WAREHOUSE_VAULT;
export const SHIP_BACKGROUND_IMAGE = CLIENT_BG_WAREHOUSE_VAULT;
export const WEAPON_SMALL_MISSILE_ICON = "/images/weapon_coral_small_missile.webp";
export const WEAPON_SMALL_MISSILE_BG = CORAL_CARD_BG_SMALL_MISSILE;
export const WEAPON_MEDIUM_MISSILE_ICON = "/images/weapon_coral_medium_missile.webp";
export const WEAPON_MEDIUM_MISSILE_BG = CORAL_CARD_BG_MEDIUM_MISSILE;
export const WEAPON_LARGE_MISSILE_ICON = "/images/weapon_coral_large_missile.webp";
export const WEAPON_LARGE_MISSILE_BG = CORAL_CARD_BG_LARGE_MISSILE;
export const WEAPON_MEDIA_BOMB_ICON = "/images/weapon_coral_media_bomb.webp";
export const WEAPON_MEDIA_BOMB_BG = CORAL_CARD_BG_MEDIA_BOMB;
export const WEAPON_ATOMIC_BOMB_ICON = "/images/weapon_coral_atomic_bomb.webp";
export const WEAPON_ATOMIC_BOMB_BG = CORAL_CARD_BG_ATOMIC_BOMB;

export const getShipBaseCapacity = (
  ship: { level?: number; cargo?: number; capacityLevel?: number; isCargoShip?: boolean } | null | undefined
): number => {
  if (!ship) return 500;
  if (ship.isCargoShip && typeof ship.cargo === 'number' && ship.cargo > 0) {
    const capLevel = typeof ship.capacityLevel === 'number' && ship.capacityLevel > 1 ? ship.capacityLevel : 1;
    return Math.max(1, Math.round(ship.cargo * (1 + (capLevel - 1) * 0.15)));
  }
  const lvl = typeof ship.level === 'number' && !isNaN(ship.level) && ship.level > 0 ? ship.level : 1;
  const spec = SHOP_SHIPS.find((sp) => sp.level === lvl);
  const shipData = getShipDataByLevel(lvl);
  const baseCargo =
    shipData?.storageCapacity ||
    spec?.cargo ||
    (typeof ship.cargo === 'number' && ship.cargo > 0 ? ship.cargo : getShipCapacity(lvl));
  const capLevel = typeof ship.capacityLevel === 'number' && ship.capacityLevel > 1 ? ship.capacityLevel : 1;
  return Math.max(1, Math.round(baseCargo * (1 + (capLevel - 1) * 0.15)));
};

export const getShipMaxHeart = (
  ship: { maxHeart?: number; level?: number; heart?: number; cargo?: number; capacityLevel?: number; isCargoShip?: boolean } | null | undefined
): number => {
  return getShipBaseCapacity(ship);
};

export interface ShipEnergyCatchStats {
  maxCapacity: number;
  maxHeart: number;
  currentHeart: number;
  energyRatio: number;
  energyPct: number;
  effectiveBaseCapacity: number;
  effectiveMaxCatch: number;
  fullMaxCatch: number;
  isReducedByEnergy: boolean;
}

export const getShipEnergyCatchStats = (
  ship: { maxHeart?: number; level?: number; heart?: number; cargo?: number; capacityLevel?: number; isCargoShip?: boolean } | null | undefined,
  isLuckActive = false
): ShipEnergyCatchStats => {
  const maxCapacity = getShipBaseCapacity(ship);
  const maxHeart = getShipMaxHeart(ship);
  const currentHeart =
    ship && typeof ship.heart === 'number' && !isNaN(ship.heart)
      ? Math.max(0, Math.min(maxHeart, Math.round(ship.heart)))
      : maxHeart;
  const energyRatio = maxHeart > 0 ? Math.min(1, Math.max(0, currentHeart / maxHeart)) : 1;
  const energyPct =
    currentHeart <= 0
      ? 0
      : currentHeart >= maxHeart
      ? 100
      : Math.max(1, Math.min(99, Math.round(energyRatio * 100)));
  const effectiveBaseCapacity = Math.max(
    0,
    Math.min(maxCapacity, Math.round(maxCapacity * energyRatio))
  );
  const effectiveMaxCatch = isLuckActive ? effectiveBaseCapacity * 2 : effectiveBaseCapacity;
  const fullMaxCatch = isLuckActive ? maxCapacity * 2 : maxCapacity;
  const isReducedByEnergy = currentHeart < maxHeart;

  return {
    maxCapacity,
    maxHeart,
    currentHeart,
    energyRatio,
    energyPct,
    effectiveBaseCapacity,
    effectiveMaxCatch,
    fullMaxCatch,
    isReducedByEnergy,
  };
};

export const normalizeShipEnergyToCargo = <T extends Record<string, any>>(
  ship: T,
  fallbackDestroyed?: boolean
): T => {
  if (!ship) return ship;
  const lvl = typeof ship.level === 'number' && !isNaN(ship.level) && ship.level > 0 ? ship.level : 1;
  const spec = SHOP_SHIPS.find((sp) => sp.level === lvl);
  const baseCargo =
    ship.isCargoShip && typeof ship.cargo === 'number' && ship.cargo > 0
      ? ship.cargo
      : spec?.cargo || (typeof ship.cargo === 'number' && ship.cargo > 0 ? ship.cargo : getShipCapacity(lvl));
  const newMax = getShipMaxHeart({ ...ship, level: lvl, cargo: baseCargo });

  if (fallbackDestroyed) {
    return {
      ...ship,
      cargo: baseCargo,
      maxHeart: newMax,
      heart: 0,
      moving: false,
      status: 'docked',
      energySyncedToCargo: true,
    };
  }

  if (ship.energySyncedToCargo && ship.maxHeart === newMax) {
    const clampedHeart =
      typeof ship.heart === 'number'
        ? Math.max(0, Math.min(newMax, Math.round(ship.heart)))
        : newMax;
    return {
      ...ship,
      cargo: baseCargo,
      maxHeart: newMax,
      heart: clampedHeart,
      energySyncedToCargo: true,
      ...(clampedHeart <= 0 ? { moving: false, status: 'docked' } : {}),
    };
  }

  const oldMax =
    typeof ship.maxHeart === 'number' && ship.maxHeart > 0
      ? ship.maxHeart
      : (spec?.heart && spec.heart > 0 ? spec.heart : newMax);

  let migratedHeart = newMax;
  if (typeof ship.heart === 'number') {
    if (ship.heart <= 0) {
      migratedHeart = 0;
    } else {
      const ratio = Math.min(1, Math.max(0, ship.heart / oldMax));
      migratedHeart = Math.max(1, Math.min(newMax, Math.round(newMax * ratio)));
    }
  }

  return {
    ...ship,
    cargo: baseCargo,
    maxHeart: newMax,
    heart: migratedHeart,
    energySyncedToCargo: true,
    ...(migratedHeart <= 0 ? { moving: false, status: 'docked' } : {}),
  };
};

export const calculateWeaponShipDamage = (maxHeart: number, damagePercent: number): number => {
  const safeMax = Math.max(1, maxHeart);
  const pct = Math.max(0, Math.min(100, damagePercent));
  return Math.max(1, Math.round((safeMax * pct) / 100));
};

export interface WeaponItemData {
  id: string;
  key: string;
  name: string;
  damage: number;
  damagePercent?: number;
  splashDamagePercent?: number;
  price: number;
  costType: 'gems' | 'gold';
  icon: string;
  image: string;
  bgImage?: string;
  desc: string;
}

export const WEAPONS_DATA: WeaponItemData[] = [
  {
    id: 'adBomb',
    key: 'adBomb',
    name: 'برقية الدمار',
    damage: 45000,
    price: 100,
    costType: 'gems',
    icon: '📡',
    image: WEAPON_MEDIA_BOMB_ICON,
    bgImage: WEAPON_MEDIA_BOMB_BG,
    desc: 'برقية دمار فتاكة تنقص 45,000 من طاقة كل سفن العدو وتحرق خلفية الميناء مع بث رسالة وتثبيتها',
  },
  {
    id: 'atomicBomb',
    key: 'atomicBomb',
    name: 'قنبلة جحيم الأعماق',
    damage: 70000,
    price: 200,
    costType: 'gems',
    icon: '💣',
    image: WEAPON_ATOMIC_BOMB_ICON,
    bgImage: WEAPON_ATOMIC_BOMB_BG,
    desc: 'قنبلة جحيم الأعماق الكاسحة تنقص 70,000 من طاقة كل سفينة في الأسطول وتحرق وتدمر خلفية الميناء بقنبلة واحدة',
  },
  {
    id: 'smallRocket',
    key: 'smallRocket',
    name: 'صاروخ صغير',
    damage: 1000,
    price: 100000,
    costType: 'gold',
    icon: '🚀',
    image: WEAPON_SMALL_MISSILE_ICON,
    bgImage: WEAPON_SMALL_MISSILE_BG,
    desc: 'صاروخ صغير وسريع لتوجيه ضربة مباشرة بضرر 1,000 نقطة',
  },
  {
    id: 'mediumRocket',
    key: 'mediumRocket',
    name: 'صاروخ المتوسط',
    damage: 5000,
    price: 200000,
    costType: 'gold',
    icon: '🚀',
    image: WEAPON_MEDIUM_MISSILE_ICON,
    bgImage: WEAPON_MEDIUM_MISSILE_BG,
    desc: 'صاروخ متوسط القوة يخترق الدروع ويلحق ضرر 5,000 نقطة',
  },
  {
    id: 'largeRocket',
    key: 'largeRocket',
    name: 'صاروخ كبير',
    damage: 10000,
    price: 300000,
    costType: 'gold',
    icon: '🚀',
    image: WEAPON_LARGE_MISSILE_ICON,
    bgImage: WEAPON_LARGE_MISSILE_BG,
    desc: 'صاروخ كبير فتاك يوجه ضربة مدمرة بضرر 10,000 نقطة للسفينة المستهدفة',
  },
];
export const SHIP_GUARDIAN_ICON = "/images/crew_coral_guardian.webp";
export const SHIP_GUARDIAN_BG = CORAL_CARD_BG_GUARDIAN;
export const FIXER_SMALL_ICON = "/images/crew_coral_fixer_sm.webp";
export const FIXER_SMALL_BG = CORAL_CARD_BG_FIXER_SM;
export const FIXER_MEDIUM_ICON = "/images/crew_coral_fixer_md.webp";
export const FIXER_MEDIUM_BG = CORAL_CARD_BG_FIXER_MD;
export const FIXER_LARGE_ICON = "/images/crew_coral_fixer_lg.webp";
export const FIXER_LARGE_BG = CORAL_CARD_BG_FIXER_LG;
export const FIXER_LEGENDARY_ICON = "/images/crew_coral_fixer_epic.webp";
export const FIXER_LEGENDARY_BG = CORAL_CARD_BG_FIXER_EPIC;
export const SAILOR_ICON = "/images/crew_coral_sailor.webp";
export const SAILOR_BG = CORAL_CARD_BG_SAILOR;
export const GOLDEN_HUNTER_ICON = "/images/crew_coral_golden_hunter.webp";
export const GOLDEN_HUNTER_BG = CORAL_CARD_BG_HUNTER;
export const MARKET_EXPERT_ICON = "/images/crew_coral_market_expert.webp";
export const MARKET_EXPERT_BG = CORAL_CARD_BG_MARKET;
export const LUCK_PIRATE_ICON = "/images/crew_coral_luck.webp";
export const LUCK_PIRATE_BG = CORAL_CARD_BG_LUCK;
export const SHIP_PILOT_ICON = "/images/crew_coral_guide.webp";
export const SHIP_PILOT_BG = CORAL_CARD_BG_GUIDE;
export const SHIP_THIEF_ICON = "/images/crew_coral_thief.webp";
export const SHIP_THIEF_BG = CORAL_CARD_BG_THIEF;

export interface CrewMemberSpec {
  id: string;
  title: string;
  desc: string;
  price: number;
  costType: 'gold' | 'gems';
  icon: string;
  image?: string;
  bgImage?: string;
}

export const CREW_SHOP_ITEMS: CrewMemberSpec[] = [
  {
    id: 'thief',
    title: 'السارق (حرامي السفن)',
    desc: 'يمكّن سفنك من التسلل وسرقة الأسماك فقط من أساطيل الآخرين، إلا إذا كان الهدف يمتلك شرطياً لحمايته',
    price: 30,
    costType: 'gems',
    icon: '🥷',
    image: SHIP_THIEF_ICON,
    bgImage: SHIP_THIEF_BG,
  },
  {
    id: 'guide',
    title: 'مرشد السفينة',
    desc: 'يتوقع ويوجه السفينة لصيد نوع سمك محدد بدقة 100%، مع إمكانية تحديد نوع السمك المتوقع المطلوب من قائمة أسماك السفينة',
    price: 600000,
    costType: 'gold',
    icon: '🧭',
    image: SHIP_PILOT_ICON,
    bgImage: SHIP_PILOT_BG,
  },
  {
    id: 'luck',
    title: 'الحظ السعيد',
    desc: 'يضاعف صيد السفينة من الأسماك بنسبة 100% (مثال: صيد 2,000 يصبح 4,000 سمكة)',
    price: 60,
    costType: 'gems',
    icon: '🍀',
    image: LUCK_PIRATE_ICON,
    bgImage: LUCK_PIRATE_BG,
  },
  {
    id: 'cop',
    title: 'الشرطي (حامي السفن)',
    desc: 'يحمي سفنك وأسطولك بالكامل من سرقة أي شخص آخر ويحبط محاولات التسلل بنسبة 100%',
    price: 35,
    costType: 'gems',
    icon: '👮‍♂️',
    image: SHIP_GUARDIAN_ICON,
    bgImage: SHIP_GUARDIAN_BG,
  },
  {
    id: 'sailor',
    title: 'البحار',
    desc: 'يسرع صيد السفن ويقلص مدة رحلات الصيد بنسبة 50% (مثال: 50 دقيقة تصبح 25 دقيقة)',
    price: 550000,
    costType: 'gold',
    icon: '⚓',
    image: SAILOR_ICON,
    bgImage: SAILOR_BG,
  },
  {
    id: 'fixer_sm',
    title: 'مصلح صغير',
    desc: 'يصلح ويزيد 500 نقطة طاقة وهيكل للسفينة مباشرة من الصفر',
    price: 200000,
    costType: 'gold',
    icon: '🛠️',
    image: FIXER_SMALL_ICON,
    bgImage: FIXER_SMALL_BG,
  },
  {
    id: 'fixer_md',
    title: 'مصلح وسط',
    desc: 'يصلح نصف طاقة السفينة (50%)، أو يعطي 1,000 نقطة مباشرة إذا كانت طاقة السفينة 0',
    price: 700000,
    costType: 'gold',
    icon: '🔨',
    image: FIXER_MEDIUM_ICON,
    bgImage: FIXER_MEDIUM_BG,
  },
  {
    id: 'fixer_lg',
    title: 'مصلح كبير',
    desc: 'يصلح سفينة واحدة بالكامل 100% ويعيد كامل طاقتها وهيكلها مهما كان الضرر',
    price: 1200000,
    costType: 'gold',
    icon: '⚙️',
    image: FIXER_LARGE_ICON,
    bgImage: FIXER_LARGE_BG,
  },
  {
    id: 'fixer_epic',
    title: 'مصلح يصلح جميع سفن أسطول الظلام',
    desc: 'يصلح ويرفع كامل طاقة وهيكل جميع سفن الأسطول دفعة واحدة 100% بنقرة واحدة',
    price: 300,
    costType: 'gems',
    icon: '👑',
    image: FIXER_LEGENDARY_ICON,
    bgImage: FIXER_LEGENDARY_BG,
  },

  {
    id: 'golden_hunter',
    title: 'الصياد الذهبي',
    desc: 'صيد وجمع تلقائي ذكي ومستمر للأسماك على مدار الساعة دون توقف!',
    price: 1000,
    costType: 'gems',
    icon: '🔱',
    image: GOLDEN_HUNTER_ICON,
    bgImage: GOLDEN_HUNTER_BG,
  },
];

export const FISH_FREEZE_CARD_ID = 'freeze_24h';
export const FISH_FREEZE_CARD_ICON = '/assets/aistudio/IMG-20261218-WA0061_fc050fa9.webp';
export const FISH_FREEZE_CARD_GOLD_PRICE = 10_000_000;
export const FISH_FREEZE_CARD_GEMS_PRICE = 1000;
export const FISH_FREEZE_CARD_DURATION_MS = 24 * 60 * 60 * 1000;

export interface FishRewardItem {
  fullName: string;
  valPerFish: number;
  emoji: string;
  image?: string;
}

export const FISH_REWARD_DATA: Record<string, FishRewardItem> = {
  // المستوى 0
  'السردين': { fullName: 'السردين 🐟', valPerFish: 1, emoji: '🐟' },
  'ساردين': { fullName: 'السردين 🐟', valPerFish: 1, emoji: '🐟' },
  'سردين': { fullName: 'السردين 🐟', valPerFish: 1, emoji: '🐟' },
  'سمك السردين': { fullName: 'سمك السردين 🐟', valPerFish: 1, emoji: '🐟' },

  // المستوى 1
  'الهامور': { fullName: 'الهامور 🐠', valPerFish: 1, emoji: '🐠', image: '/fish/hamour.webp' },
  'هامور': { fullName: 'الهامور 🐠', valPerFish: 1, emoji: '🐠', image: '/fish/hamour.webp' },
  'سمك الهامور': { fullName: 'سمك الهامور 🐠', valPerFish: 1, emoji: '🐠', image: '/fish/hamour.webp' },

  // المستوى 2 - 12 (شعري: لفل 2 = 2، لفل 12 = 12)
  'الشعري': { fullName: 'الشعري 🐟', valPerFish: 12, emoji: '🐟', image: '/fish/shaeri.webp' },
  'شعري': { fullName: 'الشعري 🐟', valPerFish: 12, emoji: '🐟', image: '/fish/shaeri.webp' },

  // المستوى 3 - 11 (ناجل: لفل 3 = 3، لفل 11 = 11 | صافي: لفل 3 = 4، لفل 11 = 12)
  'الناجل': { fullName: 'الناجل 🐠', valPerFish: 11, emoji: '🐠', image: '/fish/najal.webp' },
  'ناجل': { fullName: 'الناجل 🐠', valPerFish: 11, emoji: '🐠', image: '/fish/najal.webp' },
  'الصافي': { fullName: 'الصافي 🐟', valPerFish: 12, emoji: '🐟', image: '/fish/safi.webp' },
  'صافي': { fullName: 'الصافي 🐟', valPerFish: 12, emoji: '🐟', image: '/fish/safi.webp' },

  // المستوى 4
  'الكنعد': { fullName: 'الكنعد 🐟', valPerFish: 4, emoji: '🐟', image: '/fish/kanaad.webp' },
  'كنعد': { fullName: 'الكنعد 🐟', valPerFish: 4, emoji: '🐟', image: '/fish/kanaad.webp' },
  'البياض': { fullName: 'البياض 🐟', valPerFish: 5, emoji: '🐟', image: '/fish/bayad.webp' },
  'بياض': { fullName: 'البياض 🐟', valPerFish: 5, emoji: '🐟', image: '/fish/bayad.webp' },

  // المستوى 5
  'بدح': { fullName: 'البدح 🐟', valPerFish: 5, emoji: '🐟', image: '/fish/badah.webp' },
  'البدح': { fullName: 'البدح 🐟', valPerFish: 5, emoji: '🐟', image: '/fish/badah.webp' },
  'الحريد': { fullName: 'الحريد 🐠', valPerFish: 6, emoji: '🐠', image: '/fish/hareed.webp' },
  'حريد': { fullName: 'الحريد 🐠', valPerFish: 6, emoji: '🐠', image: '/fish/hareed.webp' },

  // المستوى 6
  'التونة': { fullName: 'التونة 🐟', valPerFish: 6, emoji: '🐟', image: '/fish/tuna.webp' },
  'تونة': { fullName: 'التونة 🐟', valPerFish: 6, emoji: '🐟', image: '/fish/tuna.webp' },
  'باراكودا': { fullName: 'باراكودا 🦈', valPerFish: 7, emoji: '🦈', image: '/fish/barracuda.webp' },
  'الباراكودا': { fullName: 'باراكودا 🦈', valPerFish: 7, emoji: '🦈', image: '/fish/barracuda.webp' },
  'البراكودا': { fullName: 'باراكودا 🦈', valPerFish: 7, emoji: '🦈', image: '/fish/barracuda.webp' },
  'براكودا': { fullName: 'باراكودا 🦈', valPerFish: 7, emoji: '🦈', image: '/fish/barracuda.webp' },

  // المستوى 7
  'سلطان إبراهيم': { fullName: 'سلطان إبراهيم 🐠', valPerFish: 7, emoji: '🐠', image: '/fish/sultan_ibrahim.webp' },
  'سلطان ابراهيم': { fullName: 'سلطان إبراهيم 🐠', valPerFish: 7, emoji: '🐠', image: '/fish/sultan_ibrahim.webp' },
  'السلطان إبراهيم': { fullName: 'سلطان إبراهيم 🐠', valPerFish: 7, emoji: '🐠', image: '/fish/sultan_ibrahim.webp' },
  'سبيطي': { fullName: 'سبيطي 🐟', valPerFish: 8, emoji: '🐟', image: '/fish/subaity.webp' },
  'السبيطي': { fullName: 'سبيطي 🐟', valPerFish: 8, emoji: '🐟', image: '/fish/subaity.webp' },
  'السيبيطي': { fullName: 'سبيطي 🐟', valPerFish: 8, emoji: '🐟', image: '/fish/subaity.webp' },
  'سيبيطي': { fullName: 'سبيطي 🐟', valPerFish: 8, emoji: '🐟', image: '/fish/subaity.webp' },

  // المستوى 8
  'أبو سيف': { fullName: 'أبو سيف ⚔️', valPerFish: 8, emoji: '⚔️', image: '/fish/swordfish.webp' },
  'سمك أبو سيف': { fullName: 'أبو سيف ⚔️', valPerFish: 8, emoji: '⚔️', image: '/fish/swordfish.webp' },
  'لقز': { fullName: 'لقز 🐠', valPerFish: 9, emoji: '🐠', image: '/fish/laqaz.webp' },
  'اللقز': { fullName: 'لقز 🐠', valPerFish: 9, emoji: '🐠', image: '/fish/laqaz.webp' },

  // المستوى 9 - 17 (دولفين: لفل 9 = 10، لفل 17 = 17)
  'الماكريل': { fullName: 'الماكريل 🐟', valPerFish: 9, emoji: '🐟', image: '/fish/mackerel.webp' },
  'ماكريل': { fullName: 'الماكريل 🐟', valPerFish: 9, emoji: '🐟', image: '/fish/mackerel.webp' },
  'دولفين': { fullName: 'دولفين 🐬', valPerFish: 17, emoji: '🐬', image: '/fish/dolphin.webp' },
  'الدولفين': { fullName: 'دولفين 🐬', valPerFish: 17, emoji: '🐬', image: '/fish/dolphin.webp' },

  // المستوى 10
  'روبيان': { fullName: 'روبيان 🦐', valPerFish: 10, emoji: '🦐', image: '/fish/shrimp.webp' },
  'الروبيان': { fullName: 'روبيان 🦐', valPerFish: 10, emoji: '🦐', image: '/fish/shrimp.webp' },
  'سلطعون': { fullName: 'سلطعون 🦀', valPerFish: 11, emoji: '🦀', image: '/fish/crab.webp' },
  'السلطعون': { fullName: 'سلطعون 🦀', valPerFish: 11, emoji: '🦀', image: '/fish/crab.webp' },

  // المستوى 11-12
  'أبو منشار': { fullName: 'أبو منشار 🦈', valPerFish: 12, emoji: '🦈', image: '/fish/shaeri.webp' },
  'ابو منشار': { fullName: 'أبو منشار 🦈', valPerFish: 12, emoji: '🦈', image: '/fish/shaeri.webp' },
  // المستوى 12
  'سلمون بحري': { fullName: 'سلمون بحري 🐟', valPerFish: 13, emoji: '🐟', image: '/fish/sea_salmon.webp' },
  'السلمون البحري': { fullName: 'سلمون بحري 🐟', valPerFish: 13, emoji: '🐟', image: '/fish/sea_salmon.webp' },

  // المستوى 13
  'سبيطي عميق': { fullName: 'سبيطي عميق 🐠', valPerFish: 13, emoji: '🐠', image: '/fish/deep_subaity.webp' },
  'سييطي عميق': { fullName: 'سبيطي عميق 🐠', valPerFish: 13, emoji: '🐠', image: '/fish/deep_subaity.webp' },
  'أبو الشص': { fullName: 'أبو الشص 🏮', valPerFish: 14, emoji: '🏮', image: '/fish/angler_abushas.webp' },

  // أسماك سفن الشحن الحصرية (لكل سفينة نوع خاص بها)
  'سمكة الوحش الجليدي': { fullName: 'سمكة الوحش الجليدي', valPerFish: 14, emoji: '❄️', image: '/assets/aistudio/ice_monster_fish.webp' },
  'الوحش الجليدي': { fullName: 'سمكة الوحش الجليدي', valPerFish: 14, emoji: '❄️', image: '/assets/aistudio/ice_monster_fish.webp' },
  'سمكة الوحش البركاني': { fullName: 'سمكة الوحش البركاني', valPerFish: 15, emoji: '🌋', image: '/assets/aistudio/volcanic_monster_fish.webp' },
  'الوحش البركاني': { fullName: 'سمكة الوحش البركاني', valPerFish: 15, emoji: '🌋', image: '/assets/aistudio/volcanic_monster_fish.webp' },
  'سمكة الوحش الملكي': { fullName: 'سمكة الوحش الملكي', valPerFish: 16, emoji: '👑', image: '/assets/aistudio/royal_monster_fish.webp' },
  'الوحش الملكي': { fullName: 'سمكة الوحش الملكي', valPerFish: 16, emoji: '👑', image: '/assets/aistudio/royal_monster_fish.webp' },
  'سمكة الوحش العملاق': { fullName: 'سمكة الوحش العملاق', valPerFish: 14, emoji: '🐉', image: '/assets/aistudio/giant_monster_fish_v2.webp' },
  'الوحش العملاق': { fullName: 'سمكة الوحش العملاق', valPerFish: 14, emoji: '🐉', image: '/assets/aistudio/giant_monster_fish_v2.webp' },

  // المستوى 14
  'أخطبوط': { fullName: 'أخطبوط 🐙', valPerFish: 14, emoji: '🐙', image: '/fish/octopus.webp' },
  'الأخطبوط': { fullName: 'أخطبوط 🐙', valPerFish: 14, emoji: '🐙', image: '/fish/octopus.webp' },
  'قرش': { fullName: 'قرش 🦈', valPerFish: 15, emoji: '🦈', image: '/fish/shark.webp' },
  'القرش': { fullName: 'قرش 🦈', valPerFish: 15, emoji: '🦈', image: '/fish/shark.webp' },

  // المستوى 15
  'سمك موسى': { fullName: 'سمك موسى 🐠', valPerFish: 15, emoji: '🐠', image: '/fish/moses_fish.webp' },
  'الأفعى السمكية': { fullName: 'الأفعى السمكية 🐍', valPerFish: 16, emoji: '🐍', image: '/fish/sea_snake.webp' },
  'أفعى سمكية': { fullName: 'الأفعى السمكية 🐍', valPerFish: 16, emoji: '🐍', image: '/fish/sea_snake.webp' },

  // المستوى 16
  'سمك سردين': { fullName: 'سمك سردين 🐟', valPerFish: 16, emoji: '🐟', image: '/fish/sardine_16.webp' },
  'سمك الترس': { fullName: 'سمك الترس 🐠', valPerFish: 17, emoji: '🐠', image: '/fish/trigger_turs.webp' },

  // المستوى 17
  'قنفذ البحر': { fullName: 'قنفذ البحر 🐡', valPerFish: 18, emoji: '🐡', image: '/fish/sea_urchin.webp' },

  // المستوى 18
  'قد': { fullName: 'قد 🐟', valPerFish: 18, emoji: '🐟', image: '/fish/qad.webp' },
  'القد': { fullName: 'قد 🐟', valPerFish: 18, emoji: '🐟', image: '/fish/qad.webp' },
  'فرس البحر': { fullName: 'فرس البحر 🐠', valPerFish: 19, emoji: '🐠', image: '/fish/seahorse.webp' },

  // المستوى 19
  'الفراشة الملكية': { fullName: 'الفراشة الملكية 🐠', valPerFish: 19, emoji: '🐠', image: '/fish/royal_butterfly.webp' },
  'فراشة ملكية': { fullName: 'الفراشة الملكية 🐠', valPerFish: 19, emoji: '🐠', image: '/fish/royal_butterfly.webp' },
  'حبار الأعماق': { fullName: 'حبار الأعماق 🦑', valPerFish: 20, emoji: '🦑', image: '/fish/deep_squid.webp' },

  // المستوى 20
  'سمكة التنين': { fullName: 'سمكة التنين 🐉', valPerFish: 20, emoji: '🐉', image: '/fish/dragon_fish.webp' },
  'سمكة الشيطان الأسود': { fullName: 'سمكة الشيطان الأسود 🐡', valPerFish: 21, emoji: '🐡', image: '/fish/black_devil_fish.webp' },

  // المستوى 21
  'سمكة الموج الذهبي': { fullName: 'سمكة الموج الذهبي 🐠', valPerFish: 21, emoji: '🐠', image: '/fish/golden_wave_fish.webp' },
  'سمكة الدرع الأزرق': { fullName: 'سمكة الدرع الأزرق 🐟', valPerFish: 22, emoji: '🐟', image: '/fish/blue_shield_fish.webp' },

  // المستوى 22
  'سمكة الرمل الذهبي': { fullName: 'سمكة الرمل الذهبي 🐟', valPerFish: 22, emoji: '🐟', image: '/fish/golden_sand_fish.webp' },
  'سمكة المرجان': { fullName: 'تاج الأعماق 🐠', valPerFish: 23, emoji: '🐠', image: '/fish/coral_fish.webp' },

  // المستوى 23
  'سمكة المانتا الملكية': { fullName: 'سمكة المانتا الملكية 🐠', valPerFish: 23, emoji: '🐠', image: '/fish/royal_manta.webp' },
  'سمكة الزرقاء': { fullName: 'سمكة الزرقاء 🐟', valPerFish: 24, emoji: '🐟', image: '/fish/blue_zarkaa_fish.webp' },

  // المستوى 24
  'سمكة القمر البنفسجي': { fullName: 'سمكة القمر البنفسجي 🐠', valPerFish: 24, emoji: '🐠', image: '/fish/purple_moon_fish.webp' },
  'سمكة الزمرد الأزرق': { fullName: 'سمكة الزمرد الأزرق 🐟', valPerFish: 25, emoji: '🐟', image: '/fish/blue_emerald_fish.webp' },

  // المستوى 25
  'سمكة الأسد البحرية': { fullName: 'سمكة الأسد البحرية 🐠', valPerFish: 25, emoji: '🐠', image: '/fish/lionfish.webp' },
  'سمكة السييلاكانت': { fullName: 'سمكة السييلاكانت 🐟', valPerFish: 26, emoji: '🐟', image: '/fish/coelacanth.webp' },
  'سمكة السيلا كانت': { fullName: 'سمكة السييلاكانت 🐟', valPerFish: 26, emoji: '🐟', image: '/fish/coelacanth.webp' },

  // المستوى 26
  'الأطوم': { fullName: 'الأطوم 🐋', valPerFish: 26, emoji: '🐋', image: '/fish/dugong.webp' },
  'أطوم': { fullName: 'الأطوم 🐋', valPerFish: 26, emoji: '🐋', image: '/fish/dugong.webp' },
  'سمكة زهرة القرن': { fullName: 'سمكة زهرة القرن 🐠', valPerFish: 27, emoji: '🐠', image: '/fish/flowerhorn.webp' },

  // المستوى 27
  'سمكة اللهيب الأحمر': { fullName: 'سمكة اللهيب الأحمر 🐠', valPerFish: 27, emoji: '🐠', image: '/fish/red_flame_fish.webp' },
  'سمكة الزعنفة الحديدية': { fullName: 'سمكة الزعنفة الحديدية 🐟', valPerFish: 28, emoji: '🐟', image: '/fish/iron_fin_fish.webp' },

  // المستوى 28
  'سمك الدايموند الأحمر': { fullName: 'سمك الدايموند الأحمر 🐠', valPerFish: 28, emoji: '🐠', image: '/fish/red_diamond_fish.webp' },
  'سمكة الدايموند الأحمر': { fullName: 'سمك الدايموند الأحمر 🐠', valPerFish: 28, emoji: '🐠', image: '/fish/red_diamond_fish.webp' },
  'سمك التاج الملكي': { fullName: 'سمك التاج الملكي 🐟', valPerFish: 29, emoji: '🐟', image: '/fish/royal_crown_fish.webp' },
  'سمكة التاج الملكي': { fullName: 'سمك التاج الملكي 🐟', valPerFish: 29, emoji: '🐟', image: '/fish/royal_crown_fish.webp' },

  // المستوى 29
  'سمكة البلور الملكية': { fullName: 'سمكة البلور الملكية 🐠', valPerFish: 29, emoji: '🐠', image: '/fish/royal_crystal_fish.webp' },
  'سمكة الشراع الجليدية': { fullName: 'سمكة الشراع الجليدية 🐟', valPerFish: 30, emoji: '🐟', image: '/fish/ice_sail_fish.webp' },

  // المستوى 30
  'تمساح البحر': { fullName: 'تمساح البحر 🐊', valPerFish: 30, emoji: '🐊', image: '/fish/sea_crocodile.webp' },
  'تنين الأرض': { fullName: 'تنين الأرض 🦎', valPerFish: 31, emoji: '🦎', image: '/fish/land_dragon.webp' },
  'تنين البحر': { fullName: 'تنين البحر 🐉', valPerFish: 31, emoji: '🐉', image: '/fish/land_dragon.webp' },

  // الغواصات (32-37)
  'سمكة الشيطان البحري': { fullName: 'سمكة الشيطان البحري 🦈', valPerFish: 32, emoji: '🦈', image: '/fish/sea_devil_ray.webp' },
  'الشيطان البحري': { fullName: 'سمكة الشيطان البحري 🦈', valPerFish: 32, emoji: '🦈', image: '/fish/sea_devil_ray.webp' },
  'سمكة الأعماق': { fullName: 'سمكة الأعماق 🐡', valPerFish: 35, emoji: '🐡', image: '/fish/deep_sea_fish.webp' },
  'الحوت الصيني': { fullName: 'الحوت الصيني 🐋', valPerFish: 36, emoji: '🐋', image: '/fish/chinese_whale.webp' },

  // أسماك قديمة احتياطية للتوافق مع المخازن القديمة
  'الأنشوجة': { fullName: 'الأنشوجة 🐟', valPerFish: 2, emoji: '🐟' },
  'أنشوجة': { fullName: 'الأنشوجة 🐟', valPerFish: 2, emoji: '🐟' },
  'البلطي': { fullName: 'البلطي 🐟', valPerFish: 4, emoji: '🐟' },
  'بلطي': { fullName: 'البلطي 🐟', valPerFish: 4, emoji: '🐟' },
  'السلمون': { fullName: 'السلمون 🐟', valPerFish: 8, emoji: '🐟' },
  'سلمون': { fullName: 'السلمون 🐟', valPerFish: 8, emoji: '🐟' },
  'سمك القمر': { fullName: 'سمك القمر 🐠', valPerFish: 15, emoji: '🐠' },
  'قرش البحر': { fullName: 'قرش البحر 🦈', valPerFish: 25, emoji: '🦈' },
  'الشفنين المائي': { fullName: 'الشفنين المائي 🐡', valPerFish: 22, emoji: '🐡' },
  'عناقة البرق': { fullName: 'عناقة البرق ⚡', valPerFish: 50, emoji: '⚡' },
  'عناقة النار': { fullName: 'عناقة النار 🔥', valPerFish: 65, emoji: '🔥' },
  'التنين الذهبي': { fullName: 'التنين الذهبي 🐉', valPerFish: 100, emoji: '🐉' },
  'التنين الجليدي': { fullName: 'التنين الجليدي ❄️', valPerFish: 120, emoji: '❄️' },
  'البوري': { fullName: 'البوري 🐟', valPerFish: 10, emoji: '🐟' },
  'بوري': { fullName: 'البوري 🐟', valPerFish: 10, emoji: '🐟' },
  'السيجان': { fullName: 'السيجان 🐠', valPerFish: 11, emoji: '🐠' },
  'سيجان': { fullName: 'السيجان 🐠', valPerFish: 11, emoji: '🐠' },
  'القاروص': { fullName: 'القاروص 🐟', valPerFish: 13, emoji: '🐟' },
  'قاروص': { fullName: 'القاروص 🐟', valPerFish: 13, emoji: '🐟' },
  'الحمرا': { fullName: 'الحمرا 🐟', valPerFish: 13, emoji: '🐟' },
  'حمرا': { fullName: 'الحمرا 🐟', valPerFish: 13, emoji: '🐟' },
  'النهاش': { fullName: 'النهاش 🐟', valPerFish: 15, emoji: '🐟' },
  'نهاش': { fullName: 'النهاش 🐟', valPerFish: 15, emoji: '🐟' },
  'الشعم': { fullName: 'الشعم 🐟', valPerFish: 15, emoji: '🐟' },
  'شعم': { fullName: 'الشعم 🐟', valPerFish: 15, emoji: '🐟' },
  'القرفان': { fullName: 'القرفان 🐠', valPerFish: 16, emoji: '🐠' },
  'قرفان': { fullName: 'القرفان 🐠', valPerFish: 16, emoji: '🐠' },
  'الطرباني': { fullName: 'الطرباني 🐟', valPerFish: 16, emoji: '🐟' },
  'طرباني': { fullName: 'الطرباني 🐟', valPerFish: 16, emoji: '🐟' },
  'الكوفر': { fullName: 'الكوفر 🐟', valPerFish: 17, emoji: '🐟' },
  'كوفر': { fullName: 'الكوفر 🐟', valPerFish: 17, emoji: '🐟' },
  'العقام': { fullName: 'العقام 🐟', valPerFish: 17, emoji: '🐟' },
  'عقام': { fullName: 'العقام 🐟', valPerFish: 17, emoji: '🐟' },
  'الجش': { fullName: 'الجش 🐟', valPerFish: 18, emoji: '🐟' },
  'جش': { fullName: 'الجش 🐟', valPerFish: 18, emoji: '🐟' },
  'الدراك': { fullName: 'الدراك 🐟', valPerFish: 18, emoji: '🐟' },
  'دراك': { fullName: 'الدراك 🐟', valPerFish: 18, emoji: '🐟' },
  'الزبيدي': { fullName: 'الزبيدي 🐠', valPerFish: 19, emoji: '🐠' },
  'زبيدي': { fullName: 'الزبيدي 🐠', valPerFish: 19, emoji: '🐠' },
  'الناجل الأحمر': { fullName: 'الناجل الأحمر 🐠', valPerFish: 19, emoji: '🐠' },
  'التونة الزرقاء': { fullName: 'التونة الزرقاء 🐟', valPerFish: 20, emoji: '🐟' },
  'ماهي ماهي': { fullName: 'ماهي ماهي 🐠', valPerFish: 19, emoji: '🐠' },
  'الوقار': { fullName: 'الوقار 🐟', valPerFish: 21, emoji: '🐟' },
  'وقار': { fullName: 'الوقار 🐟', valPerFish: 21, emoji: '🐟' },
  'الهلبوت': { fullName: 'الهلبوت 🐠', valPerFish: 20, emoji: '🐠' },
  'هلبوت': { fullName: 'الهلبوت 🐠', valPerFish: 20, emoji: '🐠' },
  'التونة الصفراء': { fullName: 'التونة الصفراء 🐟', valPerFish: 21, emoji: '🐟' },
  'المارلن الأبيض': { fullName: 'المارلن الأبيض 🦈', valPerFish: 22, emoji: '🦈' },
  'الشفنين': { fullName: 'الشفنين 🐡', valPerFish: 21, emoji: '🐡' },
  'شفنين': { fullName: 'الشفنين 🐡', valPerFish: 21, emoji: '🐡' },
  'المارلن الأسود': { fullName: 'المارلن الأسود 🦈', valPerFish: 22, emoji: '🦈' },
  'المارلن الأزرق': { fullName: 'المارلن الأزرق 🦈', valPerFish: 23, emoji: '🦈' },
  'سمكة نابليون': { fullName: 'سمكة نابليون 🐠', valPerFish: 22, emoji: '🐠' },
  'التونة كبيرة العين': { fullName: 'التونة كبيرة العين 🐟', valPerFish: 23, emoji: '🐟' },
  'سمكة الشراع': { fullName: 'سمكة الشراع ⛵', valPerFish: 24, emoji: '⛵' },
  'قرش الشعاب': { fullName: 'قرش الشعاب 🦈', valPerFish: 23, emoji: '🦈' },
  'قرش الليمون': { fullName: 'قرش الليمون 🦈', valPerFish: 24, emoji: '🦈' },
  'قرش المطرقة': { fullName: 'قرش المطرقة 🦈', valPerFish: 25, emoji: '🦈' },
  'القرش الأزرق': { fullName: 'القرش الأزرق 🦈', valPerFish: 24, emoji: '🦈' },
  'قرش الثور': { fullName: 'قرش الثور 🦈', valPerFish: 25, emoji: '🦈' },
  'قرش النمر': { fullName: 'قرش النمر 🦈', valPerFish: 26, emoji: '🦈' },
  'قرش ماكو': { fullName: 'قرش ماكو 🦈', valPerFish: 25, emoji: '🦈' },
  'القرش المحيطي': { fullName: 'القرش المحيطي 🦈', valPerFish: 26, emoji: '🦈' },
  'القرش الأبيض': { fullName: 'القرش الأبيض 🦈', valPerFish: 27, emoji: '🦈' },
  'شيطان البحر': { fullName: 'شيطان البحر 🐡', valPerFish: 26, emoji: '🐡' },
  'سمكة الشمس': { fullName: 'سمكة الشمس ☀️', valPerFish: 27, emoji: '☀️' },
  'قرش الحوت': { fullName: 'قرش الحوت 🐋', valPerFish: 28, emoji: '🐋' },
  'الحوت الأبيض': { fullName: 'الحوت الأبيض 🐋', valPerFish: 27, emoji: '🐋' },
  'الحوت الأحدب': { fullName: 'الحوت الأحدب 🐋', valPerFish: 28, emoji: '🐋' },
  'حوت العنبر': { fullName: 'حوت العنبر 🐋', valPerFish: 29, emoji: '🐋' },
  'الحوت الرمادي': { fullName: 'الحوت الرمادي 🐋', valPerFish: 28, emoji: '🐋' },
  'الحوت مقوس الرأس': { fullName: 'الحوت مقوس الرأس 🐋', valPerFish: 29, emoji: '🐋' },
  'الحوت الأزرق': { fullName: 'الحوت الأزرق 🐋', valPerFish: 30, emoji: '🐋' },
  'الحوت القاتل': { fullName: 'الحوت القاتل 🐬', valPerFish: 29, emoji: '🐬' },
  'الحوت الأسطوري': { fullName: 'الحوت الأسطوري 🌌', valPerFish: 30, emoji: '🌌' },
};

const LOW_LEVEL_SHARED_FISH: Record<string, { valPerFish: number; fullName: string; emoji: string; image: string }> = {
  'شعري': { fullName: 'الشعري (2 🪙) 🐟', valPerFish: 2, emoji: '🐟', image: '/fish_coral/shaeri_2.webp' },
  'ناجل': { fullName: 'الناجل (3 🪙) 🐠', valPerFish: 3, emoji: '🐠', image: '/fish_coral/najal_3.webp' },
  'صافي': { fullName: 'الصافي (4 🪙) 🐟', valPerFish: 4, emoji: '🐟', image: '/fish_coral/safi_3.webp' },
  'دولفين': { fullName: 'دولفين (10 🪙) 🐬', valPerFish: 10, emoji: '🐬', image: '/fish_coral/dolphinfish_9.webp' },
};

export const getFishRewardForShip = (fishName: string, shipLevel?: number, nowMs: number = Date.now()): FishRewardItem => {
  const trimmed = (fishName || '').trim();
  const noAl = trimmed.replace(/^ال/, '').trim();
  if (trimmed.includes('الوحش الجليدي')) {
    return FISH_REWARD_DATA['سمكة الوحش الجليدي'];
  }
  if (trimmed.includes('الوحش البركاني')) {
    return FISH_REWARD_DATA['سمكة الوحش البركاني'];
  }
  if (trimmed.includes('الوحش الملكي')) {
    return FISH_REWARD_DATA['سمكة الوحش الملكي'];
  }
  if (trimmed.includes('الوحش العملاق')) {
    return FISH_REWARD_DATA['سمكة الوحش العملاق'];
  }
  if (typeof shipLevel === 'number' && shipLevel >= 32) {
    return rollSubmarineFishCatch(shipLevel);
  }
  const liveQuote = getLiveFishMarketQuote(trimmed, shipLevel, nowMs);
  if (typeof shipLevel === 'number' && shipLevel >= 1 && shipLevel <= 10 && LOW_LEVEL_SHARED_FISH[noAl]) {
    return {
      ...LOW_LEVEL_SHARED_FISH[noAl],
      valPerFish: liveQuote.currentPrice,
    };
  }
  const base = FISH_REWARD_DATA[trimmed] || FISH_REWARD_DATA[noAl] || FISH_REWARD_DATA[`ال${noAl}`];
  if (base) {
    return {
      ...base,
      valPerFish: liveQuote.isDynamicMarket ? liveQuote.currentPrice : base.valPerFish,
    };
  }
  return {
    fullName: `${trimmed || 'هامور'} 🐟`,
    valPerFish: liveQuote.currentPrice || 1,
    emoji: '🐟',
  };
};

export const getFishUnitPrice = (fishName: string, shipLevel?: number, nowMs: number = Date.now()): number => {
  const trimmed = (fishName || '').trim();
  if (trimmed.includes('الوحش الجليدي')) {
    return FISH_REWARD_DATA['سمكة الوحش الجليدي'].valPerFish;
  }
  if (trimmed.includes('الوحش البركاني')) {
    return FISH_REWARD_DATA['سمكة الوحش البركاني'].valPerFish;
  }
  if (trimmed.includes('الوحش الملكي')) {
    return FISH_REWARD_DATA['سمكة الوحش الملكي'].valPerFish;
  }
  if (trimmed.includes('الوحش العملاق')) {
    return FISH_REWARD_DATA['سمكة الوحش العملاق'].valPerFish;
  }
  const liveQuote = getLiveFishMarketQuote(trimmed, shipLevel, nowMs);
  if (liveQuote.isDynamicMarket) {
    return liveQuote.currentPrice;
  }
  const noAl = trimmed.replace(/^ال/, '').trim();
  if (typeof shipLevel === 'number' && shipLevel >= 1 && shipLevel <= 10 && LOW_LEVEL_SHARED_FISH[noAl]) {
    return LOW_LEVEL_SHARED_FISH[noAl].valPerFish;
  }
  const base = FISH_REWARD_DATA[trimmed] || FISH_REWARD_DATA[noAl] || FISH_REWARD_DATA[`ال${noAl}`];
  return base?.valPerFish ?? liveQuote.currentPrice ?? 1;
};

export const getFishImageUrl = (fishName?: string, shipLevel?: number): string | undefined => {
  if (!fishName) return undefined;
  const trimmed = fishName.trim();
  if (trimmed.includes('الوحش الجليدي')) {
    return FISH_REWARD_DATA['سمكة الوحش الجليدي'].image;
  }
  if (trimmed.includes('الوحش البركاني')) {
    return FISH_REWARD_DATA['سمكة الوحش البركاني'].image;
  }
  if (trimmed.includes('الوحش الملكي')) {
    return FISH_REWARD_DATA['سمكة الوحش الملكي'].image;
  }
  if (trimmed.includes('الوحش العملاق')) {
    return FISH_REWARD_DATA['سمكة الوحش العملاق'].image;
  }
  const inlinePriceMatch = trimmed.match(/\((\d+)\s*🪙?\)/);
  const inlinePrice = inlinePriceMatch ? Number(inlinePriceMatch[1]) : undefined;
  const stripped = trimmed
    .replace(/\([^)]*\)/g, '')
    .replace(/⭐+/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  const noAl = stripped.replace(/^ال/, '').trim();

  // Level-specific fish artwork overrides for ships 1-10 vs 11-20 sharing the same Arabic names
  if (
    (shipLevel !== undefined && shipLevel >= 1 && shipLevel <= 10) ||
    (inlinePrice !== undefined &&
      ((noAl === 'شعري' && (inlinePrice === 2 || inlinePrice === 3)) ||
        (noAl === 'ناجل' && inlinePrice === 3) ||
        (noAl === 'صافي' && inlinePrice === 4) ||
        (noAl === 'دولفين' && inlinePrice === 10)))
  ) {
    if (noAl === 'شعري') return '/fish_coral/shaeri_2.webp';
    if (noAl === 'صافي') return '/fish_coral/safi_3.webp';
    if (noAl === 'ناجل') return '/fish_coral/najal_3.webp';
    if (noAl === 'دولفين') return '/fish_coral/dolphinfish_9.webp';
  }

  if (FISH_REWARD_DATA[trimmed]?.image) return toClientFishImageUrl(FISH_REWARD_DATA[trimmed].image);
  if (FISH_REWARD_DATA[stripped]?.image) return toClientFishImageUrl(FISH_REWARD_DATA[stripped].image);
  if (FISH_REWARD_DATA[noAl]?.image) return toClientFishImageUrl(FISH_REWARD_DATA[noAl].image);

  const withAl = `ال${noAl}`;
  if (FISH_REWARD_DATA[withAl]?.image) return toClientFishImageUrl(FISH_REWARD_DATA[withAl].image);

  return undefined;
};

export interface FleetPokedexFish {
  id: string;
  name: string;
  shipName: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
  rarityLabel: string;
  rarityColor: string;
  bgGradient: string;
  priceGold: number;
  minLevel: number;
  habitat: string;
  emoji: string;
  image?: string;
  description: string;
}

const getPokedexRarityMeta = (shipLevel: number): Pick<FleetPokedexFish, 'rarity' | 'rarityLabel' | 'rarityColor' | 'bgGradient'> => {
  if (shipLevel <= 5) {
    return {
      rarity: 'common',
      rarityLabel: 'شائع',
      rarityColor: '#94a3b8',
      bgGradient: 'linear-gradient(135deg, #1e293b, #0f172a)',
    };
  }
  if (shipLevel <= 12) {
    return {
      rarity: 'uncommon',
      rarityLabel: 'غير شائع',
      rarityColor: '#38bdf8',
      bgGradient: 'linear-gradient(135deg, #0c4a6e, #0369a1)',
    };
  }
  if (shipLevel <= 19) {
    return {
      rarity: 'rare',
      rarityLabel: 'نادر',
      rarityColor: '#a855f7',
      bgGradient: 'linear-gradient(135deg, #581c87, #3b0764)',
    };
  }
  if (shipLevel <= 25) {
    return {
      rarity: 'epic',
      rarityLabel: 'ملحمي',
      rarityColor: '#f97316',
      bgGradient: 'linear-gradient(135deg, #7c2d12, #431407)',
    };
  }
  if (shipLevel <= 30) {
    return {
      rarity: 'legendary',
      rarityLabel: 'أسطوري',
      rarityColor: '#facc15',
      bgGradient: 'linear-gradient(135deg, #713f12, #361a04)',
    };
  }
  return {
    rarity: 'mythic',
    rarityLabel: 'أسطوري سحيق',
    rarityColor: '#ec4899',
    bgGradient: 'linear-gradient(135deg, #831843, #500724)',
  };
};

export const FLEET_POKEDEX_CATALOG: FleetPokedexFish[] = (() => {
  const entries: FleetPokedexFish[] = [];
  const seenKeys = new Set<string>();

  for (const spec of SHOP_SHIPS) {
    const subFishInfo = getSubmarineFishInfo(spec.level);
    const fishNames = spec.fishTypes && spec.fishTypes.length > 0 ? spec.fishTypes : [];

    for (const rawFishName of fishNames) {
      const fishName = subFishInfo ? subFishInfo.fishName : rawFishName;
      const image = subFishInfo?.image || getFishImageUrl(fishName, spec.level);
      const dedupeKey = image || `${fishName}_${spec.level}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const cleanStem = image
        ? image.replace(/^\/fish(?:_coral)?\//, '').replace(/\.[^.]+$/, '')
        : `${fishName}_${spec.level}`;
      const priceGold = subFishInfo
        ? subFishInfo.minPrice
        : getFishUnitPrice(fishName, spec.level);
      const noAl = fishName.replace(/^ال/, '').trim();
      const emoji =
        subFishInfo?.emoji ||
        FISH_REWARD_DATA[fishName]?.emoji ||
        FISH_REWARD_DATA[noAl]?.emoji ||
        '🐟';
      const rarityMeta = getPokedexRarityMeta(spec.level);
      const displayFishName = getClientFishDisplayName(fishName);

      entries.push({
        id: cleanStem,
        name: displayFishName,
        shipName: spec.name,
        ...rarityMeta,
        priceGold,
        minLevel: spec.level,
        habitat: `${spec.name} (مستوى ${spec.level})`,
        emoji,
        image,
        description: `كائن بحري يُصطاد عبر سفينة [${spec.name}] من المستوى ${spec.level} في أعماق أسطول الظلام.`,
      });
    }
  }

  // أسماك سفن الشحن الحصرية (نوع خاص لكل سفينة)
  entries.push(
    {
      id: 'ice_monster_fish',
      name: 'سمكة الوحش الجليدي',
      shipName: 'سفينة الشحن الجليدية',
      rarity: 'legendary',
      rarityLabel: 'حصري للسفينة الجليدية',
      rarityColor: '#38bdf8',
      bgGradient: 'linear-gradient(135deg, #0c4a6e, #082f49)',
      priceGold: 14,
      minLevel: 1,
      habitat: 'أعماق الجليد — سفينة الشحن الجليدية',
      emoji: '❄️',
      image: '/assets/aistudio/ice_monster_fish.webp',
      description: 'سمكة الوحش الجليدي الحصرية التي تصطادها سفينة الشحن الجليدية فقط بسعر 14 للسمكة وسعة 30,000 سمكة (60,000 مع الحظ).',
    },
    {
      id: 'volcanic_monster_fish',
      name: 'سمكة الوحش البركاني',
      shipName: 'سفينة الشحن البركانية',
      rarity: 'legendary',
      rarityLabel: 'حصري للسفينة البركانية',
      rarityColor: '#fb923c',
      bgGradient: 'linear-gradient(135deg, #7c2d12, #431407)',
      priceGold: 15,
      minLevel: 1,
      habitat: 'فوهات الحمم — سفينة الشحن البركانية',
      emoji: '🌋',
      image: '/assets/aistudio/volcanic_monster_fish.webp',
      description: 'سمكة الوحش البركاني الحصرية التي تصطادها سفينة الشحن البركانية فقط بسعر 15 للسمكة وسعة 30,000 سمكة (60,000 مع الحظ).',
    },
    {
      id: 'royal_monster_fish',
      name: 'سمكة الوحش الملكي',
      shipName: 'سفينة الشحن الملكية',
      rarity: 'legendary',
      rarityLabel: 'حصري للسفينة الملكية',
      rarityColor: '#a855f7',
      bgGradient: 'linear-gradient(135deg, #581c87, #2e1065)',
      priceGold: 16,
      minLevel: 1,
      habitat: 'العرش الملكي — سفينة الشحن الملكية',
      emoji: '👑',
      image: '/assets/aistudio/royal_monster_fish.webp',
      description: 'سمكة الوحش الملكي الحصرية التي تصطادها سفينة الشحن الملكية فقط بسعر 16 للسمكة وسعة 30,000 سمكة (60,000 مع الحظ).',
    },
    {
      id: 'giant_monster_fish',
      name: 'سمكة الوحش العملاق',
      shipName: 'سفن الشحن الأسطورية (القديمة)',
      rarity: 'legendary',
      rarityLabel: 'إرث سفن الشحن',
      rarityColor: '#facc15',
      bgGradient: 'linear-gradient(135deg, #27272a, #09090b)',
      priceGold: 14,
      minLevel: 1,
      habitat: 'أسطول سفن الشحن الخاصة',
      emoji: '🐉',
      image: '/assets/aistudio/giant_monster_fish_v2.webp',
      description: 'سمكة الوحش العملاق القديمة من باقة سفن الشحن السابقة بسعر 14 للسمكة الواحدة.',
    }
  );

  return entries;
})();

export const resolvePokedexFishId = (fishName?: string, shipLevel?: number): string | null => {
  if (!fishName) return null;
  if (fishName.includes('الوحش الجليدي')) return 'ice_monster_fish';
  if (fishName.includes('الوحش البركاني')) return 'volcanic_monster_fish';
  if (fishName.includes('الوحش الملكي')) return 'royal_monster_fish';
  if (fishName.includes('الوحش العملاق')) {
    return 'giant_monster_fish';
  }
  const img = getFishImageUrl(fishName, shipLevel);
  if (img) {
    const byImg = FLEET_POKEDEX_CATALOG.find((entry) => entry.image === img);
    if (byImg) return byImg.id;
  }

  const stripped = fishName
    .trim()
    .replace(/\([^)]*\)/g, '')
    .replace(/⭐+/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  const noAl = stripped.replace(/^ال/, '').trim();

  if (typeof shipLevel === 'number') {
    const exactLevelMatch = FLEET_POKEDEX_CATALOG.find(
      (entry) => entry.minLevel === shipLevel && entry.name.replace(/^ال/, '').trim() === noAl
    );
    if (exactLevelMatch) return exactLevelMatch.id;
  }

  const byName = FLEET_POKEDEX_CATALOG.find(
    (entry) => entry.name === stripped || entry.name.replace(/^ال/, '').trim() === noAl
  );
  return byName ? byName.id : null;
};

