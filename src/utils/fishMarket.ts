export interface FishPriceBounds {
  id: string;
  name: string;
  minPrice: number;
  maxPrice: number;
  shipLevelHint?: number;
  isDynamicMarket: boolean;
  isSubmarineMarket?: boolean;
}

export interface MarketWindowSlot {
  windowKey: string;
  slotHour: 8 | 9 | 22 | 23;
  isSurgeWindow: boolean;
  dateStr: string;
  slotLabel: string;
  shortLabel: string;
  startAtMs: number;
  endAtMs: number;
}

export interface MarketWindowInfo extends MarketWindowSlot {
  isSurgeActive: boolean;
  prevWindowKey: string;
  nextUpdateAtMs: number;
  remainingMs: number;
  nextSlotHour: 8 | 9 | 22 | 23;
  nextSlotLabel: string;
  nextActionLabel: string;
  recentSlots: MarketWindowSlot[];
}

export interface FishMarketHistoryPoint {
  windowKey: string;
  label: string;
  shortLabel: string;
  price: number;
  isCurrent: boolean;
}

export interface FishMarketQuote {
  id: string;
  name: string;
  shipLevelHint?: number;
  minPrice: number;
  maxPrice: number;
  currentPrice: number;
  previousPrice: number;
  delta: number;
  trend: 'peak' | 'up' | 'down' | 'flat';
  isPeak: boolean;
  isBottom: boolean;
  isDynamicMarket: boolean;
  isSubmarineMarket?: boolean;
  surgePercent: number;
  history: FishMarketHistoryPoint[];
}

export interface SubmarineMarketSlot {
  windowKey: string;
  isSurgeWindow: boolean;
  dateStr: string;
  slotLabel: string;
  shortLabel: string;
  startAtMs: number;
  endAtMs: number;
}

export interface SubmarineMarketWindowInfo extends SubmarineMarketSlot {
  isSurgeActive: boolean;
  nextUpdateAtMs: number;
  remainingMs: number;
  nextSlotLabel: string;
  nextActionLabel: string;
  recentSlots: SubmarineMarketSlot[];
}

export interface SubmarineFishMarketSpec {
  id: string;
  tierLabel: string;
  name: string;
  shipLevel: number;
  minPrice: number;
  maxPrice: number;
  image: string;
}

export const SUBMARINE_FISH_MARKET_SPECS: SubmarineFishMarketSpec[] = [
  { id: 'sub_lvl32', tierLabel: 'المستوى 0', name: 'سمكة الشيطان البحري', shipLevel: 32, minPrice: 21, maxPrice: 32, image: '/fish/sea_devil_ray.webp' },
  { id: 'sub_lvl33', tierLabel: 'المستوى 1', name: 'سمكة الشيطان البحري', shipLevel: 33, minPrice: 22, maxPrice: 33, image: '/fish/sea_devil_ray.webp' },
  { id: 'sub_lvl34', tierLabel: 'المستوى 2', name: 'سمكة الشيطان البحري', shipLevel: 34, minPrice: 22, maxPrice: 34, image: '/fish/sea_devil_ray.webp' },
  { id: 'sub_lvl35', tierLabel: 'المستوى 3', name: 'سمكة الأعماق', shipLevel: 35, minPrice: 23, maxPrice: 35, image: '/fish/deep_sea_fish.webp' },
  { id: 'sub_lvl36', tierLabel: 'المستوى 4', name: 'سمكة الأعماق', shipLevel: 36, minPrice: 23, maxPrice: 35, image: '/fish/deep_sea_fish.webp' },
  { id: 'sub_lvl37', tierLabel: 'MAX', name: 'الحوت الصيني', shipLevel: 37, minPrice: 23, maxPrice: 36, image: '/fish/chinese_whale.webp' },
];

export const FISH_MARKET_SCHEDULE_HOURS: readonly [8, 9, 22, 23] = [8, 9, 22, 23];

interface CatalogSpec {
  id: string;
  name: string;
  aliases: string[];
  minPrice: number;
  maxPrice: number;
  shipLevelHint?: number;
  tier?: 'low' | 'high';
}

export const FISH_MARKET_SPECS: CatalogSpec[] = [
  { id: 'sardine_0', name: 'السردين', aliases: ['ساردين', 'سردين', 'السردين', 'سمك السردين'], minPrice: 0.8, maxPrice: 1, shipLevelHint: 0 },
  { id: 'hamour_1', name: 'هامور', aliases: ['هامور', 'الهامور', 'سمك الهامور'], minPrice: 1, maxPrice: 2, shipLevelHint: 1 },
  { id: 'shaeri_2', name: 'شعري (مستوى 2)', aliases: ['شعري', 'الشعري'], minPrice: 1, maxPrice: 3, shipLevelHint: 2, tier: 'low' },
  { id: 'najal_3', name: 'ناجل (مستوى 3)', aliases: ['ناجل', 'الناجل'], minPrice: 1, maxPrice: 3, shipLevelHint: 3, tier: 'low' },
  { id: 'safi_3', name: 'صافي (مستوى 3)', aliases: ['صافي', 'الصافي'], minPrice: 1.5, maxPrice: 4, shipLevelHint: 3, tier: 'low' },
  { id: 'kanaad_4', name: 'كنعد', aliases: ['كنعد', 'الكنعد'], minPrice: 1.5, maxPrice: 4, shipLevelHint: 4 },
  { id: 'bayad_4', name: 'بياض', aliases: ['بياض', 'البياض'], minPrice: 2, maxPrice: 5, shipLevelHint: 4 },
  { id: 'badah_5', name: 'بدح', aliases: ['بدح', 'البدح'], minPrice: 2, maxPrice: 5, shipLevelHint: 5 },
  { id: 'hareed_5', name: 'حريد', aliases: ['حريد', 'الحريد'], minPrice: 2, maxPrice: 6, shipLevelHint: 5 },
  { id: 'tuna_6', name: 'تونة', aliases: ['تونة', 'التونة'], minPrice: 2, maxPrice: 6, shipLevelHint: 6 },
  { id: 'barracuda_6', name: 'باراكودا', aliases: ['باراكودا', 'الباراكودا', 'براكودا', 'البراكودا'], minPrice: 2.5, maxPrice: 7, shipLevelHint: 6 },
  { id: 'sultan_ibrahim_7', name: 'سلطان إبراهيم', aliases: ['سلطان إبراهيم', 'سلطان ابراهيم', 'السلطان إبراهيم', 'سلطان الراهيم'], minPrice: 2.5, maxPrice: 7, shipLevelHint: 7 },
  { id: 'subaity_7', name: 'سبيطي', aliases: ['سبيطي', 'السبيطي', 'سيبيطي', 'السيبيطي'], minPrice: 2, maxPrice: 8, shipLevelHint: 7 },
  { id: 'swordfish_8', name: 'أبو سيف', aliases: ['أبو سيف', 'ابو سيف', 'سمك أبو سيف', 'سمك ابو سيف'], minPrice: 2, maxPrice: 8, shipLevelHint: 8 },
  { id: 'laqaz_8', name: 'لقز', aliases: ['لقز', 'اللقز'], minPrice: 3, maxPrice: 9, shipLevelHint: 8 },
  { id: 'mackerel_9', name: 'ماكريل', aliases: ['ماكريل', 'الماكريل'], minPrice: 3, maxPrice: 9, shipLevelHint: 9 },
  { id: 'dolphin_9', name: 'دولفين (مستوى 9)', aliases: ['دولفين', 'الدولفين'], minPrice: 3, maxPrice: 10, shipLevelHint: 9, tier: 'low' },
  { id: 'shrimp_10', name: 'روبيان', aliases: ['روبيان', 'الروبيان'], minPrice: 4, maxPrice: 10, shipLevelHint: 10 },
  { id: 'crab_10', name: 'سلطعون', aliases: ['سلطعون', 'السلطعون'], minPrice: 4, maxPrice: 11, shipLevelHint: 10 },
  { id: 'najal_11', name: 'ناجل (مستوى 11)', aliases: ['ناجل', 'الناجل'], minPrice: 4, maxPrice: 11, shipLevelHint: 11, tier: 'high' },
  { id: 'safi_11', name: 'صافي (مستوى 11)', aliases: ['صافي', 'الصافي'], minPrice: 3.5, maxPrice: 12, shipLevelHint: 11, tier: 'high' },
  { id: 'sawfish_11', name: 'أبو منشار', aliases: ['أبو منشار', 'ابو منشار'], minPrice: 3.5, maxPrice: 12, shipLevelHint: 11 },
  { id: 'shaeri_12', name: 'شعري (مستوى 12)', aliases: ['شعري', 'الشعري'], minPrice: 3.5, maxPrice: 12, shipLevelHint: 12, tier: 'high' },
  { id: 'sea_salmon_12', name: 'سلمون بحري', aliases: ['سلمون بحري', 'السلمون البحري'], minPrice: 4, maxPrice: 13, shipLevelHint: 12 },
  { id: 'deep_subaity_13', name: 'سبيطي عميق', aliases: ['سبيطي عميق', 'سييطي عميق'], minPrice: 4, maxPrice: 13, shipLevelHint: 13 },
  { id: 'angler_13', name: 'أبو الشص', aliases: ['أبو الشص', 'ابو الشص'], minPrice: 3, maxPrice: 14, shipLevelHint: 13 },
  { id: 'octopus_14', name: 'أخطبوط', aliases: ['أخطبوط', 'الأخطبوط', 'اخطبوط', 'الاخطبوط'], minPrice: 3, maxPrice: 14, shipLevelHint: 14 },
  { id: 'shark_14', name: 'قرش', aliases: ['قرش', 'القرش'], minPrice: 2, maxPrice: 15, shipLevelHint: 14 },
  { id: 'moses_fish_15', name: 'سمك موسى', aliases: ['سمك موسى', 'سمك موسي'], minPrice: 2, maxPrice: 15, shipLevelHint: 15 },
  { id: 'sea_snake_15', name: 'الأفعى السمكية', aliases: ['الأفعى السمكية', 'أفعى سمكية', 'الافعى السمكية', 'افعى سمكية'], minPrice: 5, maxPrice: 16, shipLevelHint: 15 },
  { id: 'sardine_16', name: 'سمك سردين', aliases: ['سمك سردين'], minPrice: 5, maxPrice: 16, shipLevelHint: 16 },
  { id: 'trigger_turs_16', name: 'سمك الترس', aliases: ['سمك الترس'], minPrice: 7, maxPrice: 17, shipLevelHint: 16 },
  { id: 'dolphin_17', name: 'دولفين (مستوى 17)', aliases: ['دولفين', 'الدولفين', 'يحدد لاحقا'], minPrice: 7, maxPrice: 17, shipLevelHint: 17, tier: 'high' },
  { id: 'sea_urchin_17', name: 'قنفذ البحر', aliases: ['قنفذ البحر'], minPrice: 6, maxPrice: 18, shipLevelHint: 17 },
  { id: 'qad_18', name: 'قد', aliases: ['قد', 'القد'], minPrice: 6, maxPrice: 18, shipLevelHint: 18 },
  { id: 'seahorse_18', name: 'فرس البحر', aliases: ['فرس البحر'], minPrice: 8, maxPrice: 19, shipLevelHint: 18 },
  { id: 'royal_butterfly_19', name: 'الفراشة الملكية', aliases: ['الفراشة الملكية', 'فراشة ملكية'], minPrice: 8, maxPrice: 19, shipLevelHint: 19 },
  { id: 'deep_squid_19', name: 'حبار الأعماق', aliases: ['حبار الأعماق', 'حبار الاعماق'], minPrice: 7, maxPrice: 20, shipLevelHint: 19 },
  { id: 'dragon_fish_20', name: 'سمكة التنين', aliases: ['سمكة التنين'], minPrice: 7, maxPrice: 20, shipLevelHint: 20 },
  { id: 'black_devil_20', name: 'سمكة الشيطان الأسود', aliases: ['سمكة الشيطان الأسود', 'سمكة الشيطان الاسود'], minPrice: 6, maxPrice: 21, shipLevelHint: 20 },
  { id: 'golden_wave_21', name: 'سمكة الموج الذهبي', aliases: ['سمكة الموج الذهبي'], minPrice: 6, maxPrice: 21, shipLevelHint: 21 },
  { id: 'blue_shield_21', name: 'سمكة الدرع الأزرق', aliases: ['سمكة الدرع الأزرق', 'سمكة الدرع الازرق'], minPrice: 8, maxPrice: 22, shipLevelHint: 21 },
  { id: 'golden_sand_22', name: 'سمكة الرمل الذهبي', aliases: ['سمكة الرمل الذهبي'], minPrice: 8, maxPrice: 22, shipLevelHint: 22 },
  { id: 'coral_fish_22', name: 'تاج الأعماق', aliases: ['تاج الأعماق', 'سمكة المرجان'], minPrice: 9, maxPrice: 23, shipLevelHint: 22 },
  { id: 'royal_manta_23', name: 'سمكة المانتا الملكية', aliases: ['سمكة المانتا الملكية'], minPrice: 9, maxPrice: 23, shipLevelHint: 23 },
  { id: 'blue_zarkaa_23', name: 'سمكة الزرقاء', aliases: ['سمكة الزرقاء'], minPrice: 8, maxPrice: 24, shipLevelHint: 23 },
  { id: 'purple_moon_24', name: 'سمكة القمر البنفسجي', aliases: ['سمكة القمر البنفسجي'], minPrice: 8, maxPrice: 24, shipLevelHint: 24 },
  { id: 'blue_emerald_24', name: 'سمكة الزمرد الأزرق', aliases: ['سمكة الزمرد الأزرق', 'سمكة الزمرد الازرق'], minPrice: 10, maxPrice: 25, shipLevelHint: 24 },
  { id: 'lionfish_25', name: 'سمكة الأسد البحرية', aliases: ['سمكة الأسد البحرية', 'سمكة الاسد البحرية'], minPrice: 10, maxPrice: 25, shipLevelHint: 25 },
  { id: 'coelacanth_25', name: 'سمكة السييلاكانت', aliases: ['سمكة السييلاكانت', 'سمكة السيلا كانت'], minPrice: 12, maxPrice: 26, shipLevelHint: 25 },
  { id: 'dugong_26', name: 'الأطوم', aliases: ['الأطوم', 'أطوم', 'الاطوم', 'اطوم'], minPrice: 12, maxPrice: 26, shipLevelHint: 26 },
  { id: 'flowerhorn_26', name: 'سمكة زهرة القرن', aliases: ['سمكة زهرة القرن'], minPrice: 13, maxPrice: 27, shipLevelHint: 26 },
  { id: 'red_flame_27', name: 'سمكة اللهيب الأحمر', aliases: ['سمكة اللهيب الأحمر', 'سمكة اللهيب الاحمر'], minPrice: 13, maxPrice: 27, shipLevelHint: 27 },
  { id: 'iron_fin_27', name: 'سمكة الزعنفة الحديدية', aliases: ['سمكة الزعنفة الحديدية'], minPrice: 15, maxPrice: 28, shipLevelHint: 27 },
  { id: 'red_diamond_28', name: 'سمك الدايموند الأحمر', aliases: ['سمك الدايموند الأحمر', 'سمكة الدايموند الأحمر', 'سمك الدايموند الاحمر', 'سمكة الدايموند الاحمر'], minPrice: 15, maxPrice: 28, shipLevelHint: 28 },
  { id: 'royal_crown_28', name: 'سمك التاج الملكي', aliases: ['سمك التاج الملكي', 'سمكة التاج الملكي'], minPrice: 16, maxPrice: 29, shipLevelHint: 28 },
  { id: 'royal_crystal_29', name: 'سمكة البلور الملكية', aliases: ['سمكة البلور الملكية'], minPrice: 16, maxPrice: 29, shipLevelHint: 29 },
  { id: 'ice_sail_29', name: 'سمكة الشراع الجليدية', aliases: ['سمكة الشراع الجليدية'], minPrice: 18, maxPrice: 30, shipLevelHint: 29 },
  { id: 'sea_crocodile_30', name: 'تمساح البحر', aliases: ['تمساح البحر'], minPrice: 18, maxPrice: 30, shipLevelHint: 30 },
  { id: 'sea_dragon_30', name: 'تنين البحر', aliases: ['تنين الأرض', 'تنين الارض', 'تنين البحر'], minPrice: 21, maxPrice: 31, shipLevelHint: 30 },
];

const normalizeArabicText = (value: string): string =>
  value
    .trim()
    .replace(/\([^)]*\)/g, '')
    .replace(/⭐+/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();

const formatLocalDate = (localDate: Date): string => {
  const y = localDate.getFullYear();
  const m = String(localDate.getMonth() + 1).padStart(2, '0');
  const d = String(localDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const localWallToEpochMs = (year: number, monthIndex0: number, day: number, hour: number): number => {
  return new Date(year, monthIndex0, day, hour, 0, 0, 0).getTime();
};

const createSlotForLocalDayHour = (
  year: number,
  monthIndex0: number,
  day: number,
  slotHour: 8 | 9 | 22 | 23
): MarketWindowSlot => {
  const startAtMs = localWallToEpochMs(year, monthIndex0, day, slotHour);
  let endAtMs: number;
  if (slotHour === 8) {
    endAtMs = localWallToEpochMs(year, monthIndex0, day, 9);
  } else if (slotHour === 9) {
    endAtMs = localWallToEpochMs(year, monthIndex0, day, 22);
  } else if (slotHour === 22) {
    endAtMs = localWallToEpochMs(year, monthIndex0, day, 23);
  } else {
    endAtMs = localWallToEpochMs(year, monthIndex0, day + 1, 8);
  }

  const startLocal = new Date(startAtMs);
  const dateStr = formatLocalDate(startLocal);
  const slotTag = String(slotHour).padStart(2, '0');
  const isSurgeWindow = slotHour === 8 || slotHour === 22;

  const slotLabel =
    slotHour === 8
      ? 'ساعة الذروة الصباحية (8:00 – 9:00 ص)'
      : slotHour === 9
      ? 'الفترة العادية (9:00 ص – 10:00 م)'
      : slotHour === 22
      ? 'ساعة الذروة المسائية (10:00 – 11:00 م)'
      : 'الفترة الليلية (11:00 م – 8:00 ص)';

  const shortLabel =
    slotHour === 8
      ? '8 ص'
      : slotHour === 9
      ? '9 ص'
      : slotHour === 22
      ? '10 م'
      : '11 م';

  return {
    windowKey: `${dateStr}_${slotTag}`,
    slotHour,
    isSurgeWindow,
    dateStr,
    slotLabel,
    shortLabel,
    startAtMs,
    endAtMs,
  };
};

const getPreviousSlot = (slot: MarketWindowSlot): MarketWindowSlot => {
  const d = new Date(slot.startAtMs);
  if (slot.slotHour === 23) {
    return createSlotForLocalDayHour(d.getFullYear(), d.getMonth(), d.getDate(), 22);
  }
  if (slot.slotHour === 22) {
    return createSlotForLocalDayHour(d.getFullYear(), d.getMonth(), d.getDate(), 9);
  }
  if (slot.slotHour === 9) {
    return createSlotForLocalDayHour(d.getFullYear(), d.getMonth(), d.getDate(), 8);
  }
  // slotHour === 8 -> previous day 23:00
  return createSlotForLocalDayHour(d.getFullYear(), d.getMonth(), d.getDate() - 1, 23);
};

export const getMarketWindowInfo = (nowMs: number = Date.now(), historyCount = 6): MarketWindowInfo => {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const localNow = new Date(safeNow);
  const year = localNow.getFullYear();
  const month = localNow.getMonth();
  const day = localNow.getDate();
  const hour = localNow.getHours();

  let currentSlot: MarketWindowSlot;
  if (hour >= 23) {
    currentSlot = createSlotForLocalDayHour(year, month, day, 23);
  } else if (hour >= 22) {
    currentSlot = createSlotForLocalDayHour(year, month, day, 22);
  } else if (hour >= 9) {
    currentSlot = createSlotForLocalDayHour(year, month, day, 9);
  } else if (hour >= 8) {
    currentSlot = createSlotForLocalDayHour(year, month, day, 8);
  } else {
    // 00:00 - 07:59 -> yesterday's 23:00 low window until 08:00 AM
    currentSlot = createSlotForLocalDayHour(year, month, day - 1, 23);
  }

  const prevSlot = getPreviousSlot(currentSlot);
  const recentSlots: MarketWindowSlot[] = [currentSlot];
  let cursor = currentSlot;
  for (let i = 1; i < Math.max(2, historyCount); i++) {
    cursor = getPreviousSlot(cursor);
    recentSlots.unshift(cursor);
  }

  let nextSlotHour: 8 | 9 | 22 | 23;
  let nextSlotLabel: string;
  let nextActionLabel: string;

  if (currentSlot.slotHour === 8) {
    nextSlotHour = 9;
    nextSlotLabel = '9:00 صباحاً';
    nextActionLabel = 'عودة إلى أقل سعر الساعة 9:00 صباحاً';
  } else if (currentSlot.slotHour === 9) {
    nextSlotHour = 22;
    nextSlotLabel = '10:00 مساءً';
    nextActionLabel = 'ارتفاع إلى أعلى سعر الساعة 10:00 مساءً';
  } else if (currentSlot.slotHour === 22) {
    nextSlotHour = 23;
    nextSlotLabel = '11:00 مساءً';
    nextActionLabel = 'عودة إلى أقل سعر الساعة 11:00 مساءً';
  } else {
    nextSlotHour = 8;
    nextSlotLabel = '8:00 صباحاً';
    nextActionLabel = 'ارتفاع إلى أعلى سعر الساعة 8:00 صباحاً';
  }

  return {
    ...currentSlot,
    isSurgeActive: currentSlot.isSurgeWindow,
    prevWindowKey: prevSlot.windowKey,
    nextUpdateAtMs: currentSlot.endAtMs,
    remainingMs: Math.max(0, currentSlot.endAtMs - safeNow),
    nextSlotHour,
    nextSlotLabel,
    nextActionLabel,
    recentSlots,
  };
};

export const getSubmarineMarketWindowInfo = (
  nowMs: number = Date.now(),
  historyCount = 6
): SubmarineMarketWindowInfo => {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const localNow = new Date(safeNow);
  const year = localNow.getFullYear();
  const month = localNow.getMonth();
  const day = localNow.getDate();
  const dayOfWeek = localNow.getDay(); // 4 = Thursday
  const hour = localNow.getHours();

  const isThursdaySurge = dayOfWeek === 4 && hour === 21;

  // Compute the Thursday 21:00 -> 22:00 slot covering or most recently preceding safeNow
  const daysSinceThursday = (dayOfWeek - 4 + 7) % 7;
  let lastThuDayOffset = -daysSinceThursday;
  if (dayOfWeek === 4 && hour < 21) {
    lastThuDayOffset = -7;
  }

  const lastThuStartMs = localWallToEpochMs(year, month, day + lastThuDayOffset, 21);
  const lastThuEndMs = localWallToEpochMs(year, month, day + lastThuDayOffset, 22);
  const nextThuStartMs = localWallToEpochMs(year, month, day + lastThuDayOffset + 7, 21);

  const buildSubSlot = (startAtMs: number, endAtMs: number, isSurgeWindow: boolean): SubmarineMarketSlot => {
    const startLocal = new Date(startAtMs);
    const dateStr = formatLocalDate(startLocal);
    return {
      windowKey: `sub_${dateStr}_${isSurgeWindow ? 'peak' : 'low'}`,
      isSurgeWindow,
      dateStr,
      slotLabel: isSurgeWindow
        ? 'ساعة ذروة الغواصات (الخميس 9:00 – 10:00 م)'
        : 'السعر الأساسي للغواصات (الذروة كل خميس 9:00 – 10:00 م)',
      shortLabel: isSurgeWindow ? 'خميس 9م' : 'عادي',
      startAtMs,
      endAtMs,
    };
  };

  const currentSlot = isThursdaySurge
    ? buildSubSlot(lastThuStartMs, lastThuEndMs, true)
    : buildSubSlot(lastThuEndMs, nextThuStartMs, false);

  // Build alternating history of prior Thursday surge windows & non-surge periods for chart clarity
  const recentSlots: SubmarineMarketSlot[] = [];
  const totalSlots = Math.max(2, historyCount);
  let cursorThuStart = new Date(lastThuStartMs);
  if (isThursdaySurge) {
    recentSlots.push(currentSlot);
    while (recentSlots.length < totalSlots) {
      const prevThuStartMs = localWallToEpochMs(
        cursorThuStart.getFullYear(),
        cursorThuStart.getMonth(),
        cursorThuStart.getDate() - 7,
        21
      );
      const prevThuEndMs = localWallToEpochMs(
        cursorThuStart.getFullYear(),
        cursorThuStart.getMonth(),
        cursorThuStart.getDate() - 7,
        22
      );
      const currStartMs = cursorThuStart.getTime();
      recentSlots.unshift(buildSubSlot(prevThuEndMs, currStartMs, false));
      if (recentSlots.length < totalSlots) {
        recentSlots.unshift(buildSubSlot(prevThuStartMs, prevThuEndMs, true));
      }
      cursorThuStart = new Date(prevThuStartMs);
    }
  } else {
    recentSlots.push(currentSlot);
    while (recentSlots.length < totalSlots) {
      const thuStartMs = cursorThuStart.getTime();
      const thuEndMs = localWallToEpochMs(
        cursorThuStart.getFullYear(),
        cursorThuStart.getMonth(),
        cursorThuStart.getDate(),
        22
      );
      recentSlots.unshift(buildSubSlot(thuStartMs, thuEndMs, true));
      const prevThuEndMs = localWallToEpochMs(
        cursorThuStart.getFullYear(),
        cursorThuStart.getMonth(),
        cursorThuStart.getDate() - 7,
        22
      );
      if (recentSlots.length < totalSlots) {
        recentSlots.unshift(buildSubSlot(prevThuEndMs, thuStartMs, false));
      }
      cursorThuStart = new Date(
        localWallToEpochMs(
          cursorThuStart.getFullYear(),
          cursorThuStart.getMonth(),
          cursorThuStart.getDate() - 7,
          21
        )
      );
    }
  }

  const nextUpdateAtMs = isThursdaySurge ? lastThuEndMs : nextThuStartMs;
  const remainingMs = Math.max(0, nextUpdateAtMs - safeNow);

  return {
    ...currentSlot,
    isSurgeActive: isThursdaySurge,
    nextUpdateAtMs,
    remainingMs,
    nextSlotLabel: isThursdaySurge ? 'الخميس 10:00 م' : 'الخميس 9:00 م',
    nextActionLabel: isThursdaySurge
      ? 'عودة إلى أقل سعر الساعة 10:00 مساءً'
      : 'ارتفاع سمك الغواصات كل خميس 9:00 مساءً',
    recentSlots: recentSlots.slice(-totalSlots),
  };
};

// Dynamic regular fish hit exact maxPrice during 08:00-09:00 and 22:00-23:00, and return to minPrice otherwise;
// Submarine fish hit exact maxPrice only on Thursdays 21:00-22:00 local time.
const rollWindowPrice = (slot: { isSurgeWindow: boolean }, bounds: FishPriceBounds): number => {
  if (!bounds.isDynamicMarket || bounds.maxPrice <= bounds.minPrice) {
    return bounds.minPrice;
  }
  return slot.isSurgeWindow ? bounds.maxPrice : bounds.minPrice;
};

export const getFishPriceBounds = (fishName: string, shipLevel?: number): FishPriceBounds => {
  const raw = (fishName || '').trim();
  if (!raw) {
    return { id: 'hamour_1', name: 'هامور', minPrice: 1, maxPrice: 2, shipLevelHint: 1, isDynamicMarket: true };
  }

  if (raw.includes('الوحش الجليدي')) {
    return { id: 'ice_monster_fish', name: 'سمكة الوحش الجليدي', minPrice: 14, maxPrice: 14, isDynamicMarket: false };
  }
  if (raw.includes('الوحش البركاني')) {
    return { id: 'volcanic_monster_fish', name: 'سمكة الوحش البركاني', minPrice: 15, maxPrice: 15, isDynamicMarket: false };
  }
  if (raw.includes('الوحش الملكي')) {
    return { id: 'royal_monster_fish', name: 'سمكة الوحش الملكي', minPrice: 16, maxPrice: 16, isDynamicMarket: false };
  }
  if (raw.includes('الوحش العملاق')) {
    return { id: 'giant_monster_fish', name: 'سمكة الوحش العملاق', minPrice: 14, maxPrice: 14, isDynamicMarket: false };
  }

  const inlinePriceMatch = raw.match(/\((\d+(?:\.\d+)?)\s*🪙?\)/);
  const inlinePrice = inlinePriceMatch ? Number(inlinePriceMatch[1]) : undefined;

  // Submarine upgrade tier fish (levels 32..37) — surge once weekly on Thursdays 21:00-22:00
  if (
    (typeof shipLevel === 'number' && shipLevel >= 32) ||
    raw.includes('الشيطان البحري') ||
    raw.includes('سمكة الأعماق') ||
    raw.includes('الحوت الصيني')
  ) {
    let matchedSpec: SubmarineFishMarketSpec | undefined;

    if (typeof shipLevel === 'number' && shipLevel >= 32) {
      const clampedLevel = Math.max(32, Math.min(37, shipLevel));
      matchedSpec = SUBMARINE_FISH_MARKET_SPECS.find((s) => s.shipLevel === clampedLevel);
    }

    if (!matchedSpec && inlinePrice !== undefined) {
      matchedSpec = SUBMARINE_FISH_MARKET_SPECS.find(
        (s) => s.maxPrice === inlinePrice || s.minPrice === inlinePrice
      );
      if (inlinePrice === 35 && raw.includes('سمكة الأعماق')) {
        matchedSpec = SUBMARINE_FISH_MARKET_SPECS.find((s) => s.shipLevel === 35);
      }
    }

    if (!matchedSpec) {
      if (raw.includes('الحوت الصيني')) {
        matchedSpec = SUBMARINE_FISH_MARKET_SPECS.find((s) => s.shipLevel === 37);
      } else if (raw.includes('سمكة الأعماق')) {
        matchedSpec = SUBMARINE_FISH_MARKET_SPECS.find((s) => s.shipLevel === 35);
      } else {
        matchedSpec = SUBMARINE_FISH_MARKET_SPECS.find((s) => s.shipLevel === 32);
      }
    }

    const spec = matchedSpec || SUBMARINE_FISH_MARKET_SPECS[0];
    return {
      id: spec.id,
      name: spec.name,
      minPrice: spec.minPrice,
      maxPrice: spec.maxPrice,
      shipLevelHint: spec.shipLevel,
      isDynamicMarket: true,
      isSubmarineMarket: true,
    };
  }

  const normalized = normalizeArabicText(raw);
  const noAl = normalized.replace(/^ال/, '').trim();

  // Distinguish low-level (<=10) vs high-level (>=11) for shared names: شعري, ناجل, صافي, دولفين
  const isExplicitLowTier =
    (typeof shipLevel === 'number' && shipLevel >= 1 && shipLevel <= 10) ||
    (inlinePrice !== undefined &&
      ((noAl === 'شعري' && (inlinePrice === 2 || inlinePrice === 3 || inlinePrice <= 3)) ||
        (noAl === 'ناجل' && inlinePrice <= 3) ||
        (noAl === 'صافي' && inlinePrice <= 4) ||
        (noAl === 'دولفين' && inlinePrice <= 10)));

  const isExplicitHighTier =
    typeof shipLevel === 'number' && shipLevel >= 11 && shipLevel <= 31;

  if (noAl === 'شعري' || noAl === 'ناجل' || noAl === 'صافي' || noAl === 'دولفين') {
    const wantedTier: 'low' | 'high' = isExplicitLowTier
      ? 'low'
      : isExplicitHighTier
      ? 'high'
      : 'high';
    const matchTier = FISH_MARKET_SPECS.find(
      (s) =>
        s.tier === wantedTier &&
        s.aliases.some((alias) => {
          const na = normalizeArabicText(alias);
          return na === normalized || na.replace(/^ال/, '').trim() === noAl;
        })
    );
    if (matchTier) {
      return {
        id: matchTier.id,
        name: matchTier.name,
        minPrice: matchTier.minPrice,
        maxPrice: matchTier.maxPrice,
        shipLevelHint: matchTier.shipLevelHint,
        isDynamicMarket: true,
      };
    }
  }

  const directMatch = FISH_MARKET_SPECS.find((s) =>
    s.aliases.some((alias) => {
      const na = normalizeArabicText(alias);
      return na === normalized || na.replace(/^ال/, '').trim() === noAl;
    })
  );

  if (directMatch) {
    return {
      id: directMatch.id,
      name: directMatch.name,
      minPrice: directMatch.minPrice,
      maxPrice: directMatch.maxPrice,
      shipLevelHint: directMatch.shipLevelHint,
      isDynamicMarket: true,
    };
  }

  // Fallback for legacy/unknown fish names
  const fallbackVal = inlinePrice && inlinePrice > 0 ? inlinePrice : 1;
  return {
    id: `legacy_${noAl || 'fish'}`,
    name: normalized || raw,
    minPrice: fallbackVal,
    maxPrice: fallbackVal,
    isDynamicMarket: false,
  };
};

export const getLiveFishMarketQuote = (
  fishName: string,
  shipLevel?: number,
  nowMs: number = Date.now(),
  historyCount: number = 6
): FishMarketQuote => {
  const bounds = getFishPriceBounds(fishName, shipLevel);
  const recentSlots = bounds.isSubmarineMarket
    ? getSubmarineMarketWindowInfo(nowMs, historyCount).recentSlots
    : getMarketWindowInfo(nowMs, historyCount).recentSlots;

  const history: FishMarketHistoryPoint[] = recentSlots.map((slot, idx) => ({
    windowKey: slot.windowKey,
    label: slot.slotLabel,
    shortLabel: slot.shortLabel,
    price: rollWindowPrice(slot, bounds),
    isCurrent: idx === recentSlots.length - 1,
  }));

  const currentPrice = history[history.length - 1]?.price ?? bounds.maxPrice;
  const previousPrice = history[history.length - 2]?.price ?? currentPrice;
  const delta = Number((currentPrice - previousPrice).toFixed(2));
  const isPeak = bounds.isDynamicMarket && currentPrice >= bounds.maxPrice;
  const isBottom = bounds.isDynamicMarket && currentPrice <= bounds.minPrice;

  let trend: FishMarketQuote['trend'] = 'flat';
  if (isPeak) {
    trend = 'peak';
  } else if (delta > 0) {
    trend = 'up';
  } else if (delta < 0) {
    trend = 'down';
  }

  const span = bounds.maxPrice - bounds.minPrice;
  const surgePercent =
    span > 0
      ? Math.max(0, Math.min(100, Math.round(((currentPrice - bounds.minPrice) / span) * 100)))
      : 100;

  return {
    id: bounds.id,
    name: bounds.name,
    shipLevelHint: bounds.shipLevelHint,
    minPrice: bounds.minPrice,
    maxPrice: bounds.maxPrice,
    currentPrice,
    previousPrice,
    delta,
    trend,
    isPeak,
    isBottom,
    isDynamicMarket: bounds.isDynamicMarket,
    isSubmarineMarket: bounds.isSubmarineMarket,
    surgePercent,
    history,
  };
};

export const getSubmarineMarketFishQuotes = (
  nowMs: number = Date.now()
): Array<FishMarketQuote & { tierLabel: string; image: string }> => {
  return SUBMARINE_FISH_MARKET_SPECS.map((spec) => ({
    ...getLiveFishMarketQuote(spec.name, spec.shipLevel, nowMs),
    tierLabel: spec.tierLabel,
    image: spec.image,
  }));
};

export const getAllMarketFishQuotes = (nowMs: number = Date.now()): FishMarketQuote[] => {
  return FISH_MARKET_SPECS.map((spec) =>
    getLiveFishMarketQuote(spec.aliases[0], spec.shipLevelHint, nowMs)
  );
};

export const formatMarketPrice = (price: number): string => {
  if (!Number.isFinite(price)) return '1';
  if (Number.isInteger(price)) return price.toLocaleString('en-US');
  return Number(price.toFixed(2)).toString();
};
