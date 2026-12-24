export const MAX_BUILDING_LEVEL = 31;
export const SUBMARINE_REQUIRED_TOWER_LEVEL = 30;
export const SUBMARINE_BASE_LEVEL = 32;
export const SUBMARINE_MAX_LEVEL = 37;
export const MAX_OWNED_PER_SHIP_TYPE = 3;

export interface ServerShipSpec {
  level: number;
  name: string;
  hook: number;
  cargo: number;
  durationStr: string;
  power: number;
  armor: number;
  fishTypes: string[];
  price: number;
  emoji: string;
}

export const isSubmarineLevel = (level: number): boolean =>
  typeof level === 'number' && Number.isFinite(level) && level >= SUBMARINE_BASE_LEVEL && level <= SUBMARINE_MAX_LEVEL;

export const getRequiredTowerLevelForShip = (specLevel: number): number =>
  isSubmarineLevel(specLevel) ? SUBMARINE_REQUIRED_TOWER_LEVEL : Math.max(1, Math.floor(specLevel));

export const countOwnedShipsBySpec = (ships: unknown, specLevel: number): number => {
  if (!Array.isArray(ships)) return 0;
  const isSub = isSubmarineLevel(specLevel);
  return ships.filter((s: any) => {
    if (!s || !s.exists || s.isCargoShip) return false;
    const lvl = typeof s.level === 'number' ? s.level : Number(s.level);
    if (!Number.isFinite(lvl)) return false;
    return isSub ? lvl >= SUBMARINE_BASE_LEVEL && lvl <= SUBMARINE_MAX_LEVEL : lvl === specLevel;
  }).length;
};

export const clampBuildingLevel = (value: unknown, fallback = 1): number => {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 1) {
    return Math.max(1, Math.min(MAX_BUILDING_LEVEL, Math.floor(fallback) || 1));
  }
  return Math.max(1, Math.min(MAX_BUILDING_LEVEL, Math.floor(num)));
};

/**
 * Enforces a monotonic high-water mark: a building level can never drop below
 * the previously saved higher level.
 */
export const resolveMonotonicBuildingLevel = (
  existingLevel: unknown,
  incomingLevel: unknown,
  fallback = 1
): number => {
  const hasExisting =
    typeof existingLevel === 'number'
      ? Number.isFinite(existingLevel) && existingLevel >= 1
      : existingLevel !== undefined && existingLevel !== null && Number.isFinite(Number(existingLevel)) && Number(existingLevel) >= 1;
  const hasIncoming =
    typeof incomingLevel === 'number'
      ? Number.isFinite(incomingLevel) && incomingLevel >= 1
      : incomingLevel !== undefined && incomingLevel !== null && Number.isFinite(Number(incomingLevel)) && Number(incomingLevel) >= 1;

  if (hasExisting && hasIncoming) {
    return Math.max(clampBuildingLevel(existingLevel, fallback), clampBuildingLevel(incomingLevel, fallback));
  }
  if (hasExisting) return clampBuildingLevel(existingLevel, fallback);
  if (hasIncoming) return clampBuildingLevel(incomingLevel, fallback);
  return clampBuildingLevel(fallback, 1);
};

export const SHIP_HOUSE_UPGRADE_COSTS: Record<number, number> = {
  1: 1_000,
  2: 2_000,
  3: 4_500,
  4: 7_000,
  5: 9_000,
  6: 12_000,
  7: 18_000,
  8: 24_000,
  9: 32_000,
  10: 50_000,
  11: 75_000,
  12: 90_000,
  13: 120_000,
  14: 150_000,
  15: 180_000,
  16: 215_000,
  17: 250_000,
  18: 300_000,
  19: 420_000,
  20: 560_000,
  21: 2_000_000,
  22: 4_000_000,
  23: 8_500_000,
  24: 17_000_000,
  25: 34_000_000,
  26: 68_000_000,
  27: 100_000_000,
  28: 175_000_000,
  29: 210_000_000,
  30: 280_000_000,
  31: 325_000_000,
};

export const getShipHouseUpgradeCost = (targetLevel: number): number => {
  return SHIP_HOUSE_UPGRADE_COSTS[targetLevel] || targetLevel * 1000;
};

export const SHIP_HOUSE_UPGRADE_DURATION_MINUTES: Record<number, number> = {
  1: 5,
  2: 5,
  3: 10,
  4: 15,
  5: 20,
  6: 30,
  7: 45,
  8: 60,
  9: 90,
  10: 120,
  11: 180,
  12: 240,
  13: 300,
  14: 360,
  15: 480,
  16: 600,
  17: 720,
  18: 960,
  19: 1200,
  20: 1380,
  21: 1440,
  22: 2160,
  23: 2880,
  24: 3600,
  25: 4320,
  26: 5040,
  27: 5760,
  28: 6480,
  29: 7200,
  30: 7920,
  31: 10080,
};

export const getShipHouseUpgradeDurationMinutes = (targetLevel: number): number => {
  return SHIP_HOUSE_UPGRADE_DURATION_MINUTES[targetLevel] ?? 5;
};

export const getShipHouseUpgradeDurationMs = (targetLevel: number): number => {
  return getShipHouseUpgradeDurationMinutes(targetLevel) * 60 * 1000;
};

export const SHIP_HOUSE_SKIP_GEM_COSTS: Record<number, number> = {
  1: 100,
  2: 100,
  3: 500,
  4: 750,
  5: 1_000,
  6: 2_000,
  7: 3_000,
  8: 4_000,
  9: 5_000,
  10: 6_000,
  11: 7_000,
  12: 8_000,
  13: 9_000,
  14: 10_000,
  15: 11_000,
  16: 12_000,
  17: 13_000,
  18: 14_000,
  19: 15_000,
  20: 16_000,
  21: 17_000,
  22: 18_000,
  23: 20_000,
  24: 25_000,
  25: 30_000,
  26: 35_000,
  27: 40_000,
  28: 45_000,
  29: 50_000,
  30: 60_000,
  31: 70_000,
};

export const getShipHouseSkipGemCost = (targetLevel: number): number => {
  return SHIP_HOUSE_SKIP_GEM_COSTS[targetLevel] ?? 100;
};

export const FISH_HOUSE_UPGRADE_COSTS: Record<number, number> = {
  1: 1_000,
  2: 2_000,
  3: 4_500,
  4: 7_000,
  5: 9_000,
  6: 12_000,
  7: 18_000,
  8: 24_000,
  9: 32_000,
  10: 50_000,
  11: 75_000,
  12: 90_000,
  13: 120_000,
  14: 150_000,
  15: 180_000,
  16: 215_000,
  17: 250_000,
  18: 300_000,
  19: 420_000,
  20: 560_000,
  21: 2_000_000,
  22: 4_000_000,
  23: 8_500_000,
  24: 17_000_000,
  25: 34_000_000,
  26: 68_000_000,
  27: 100_000_000,
  28: 175_000_000,
  29: 210_000_000,
  30: 280_000_000,
  31: 325_000_000,
};

export const getFishHouseUpgradeCost = (targetLevel: number): number => {
  return FISH_HOUSE_UPGRADE_COSTS[targetLevel] || targetLevel * 1000;
};

export const getFishHouseUpgradeDurationMinutes = (targetLevel: number): number => {
  return getShipHouseUpgradeDurationMinutes(targetLevel);
};

export const getFishHouseUpgradeDurationMs = (targetLevel: number): number => {
  return getShipHouseUpgradeDurationMs(targetLevel);
};

export const getFishHouseSkipGemCost = (targetLevel: number): number => {
  return getShipHouseSkipGemCost(targetLevel);
};

export const PURCHASABLE_SHIP_SPECS: ServerShipSpec[] = [
  { level: 1, name: 'قارب', hook: 50, cargo: 500, durationStr: '4د', power: 10, armor: 10, fishTypes: ['هامور'], price: 1000, emoji: '🛶' },
  { level: 2, name: 'الشوعي', hook: 100, cargo: 1000, durationStr: '6د', power: 20, armor: 20, fishTypes: ['شعري'], price: 1500, emoji: '⛵' },
  { level: 3, name: 'الربان', hook: 200, cargo: 4000, durationStr: '8د', power: 40, armor: 40, fishTypes: ['ناجل', 'صافي'], price: 3000, emoji: '⛵' },
  { level: 4, name: 'اليخت', hook: 400, cargo: 5000, durationStr: '10د', power: 80, armor: 80, fishTypes: ['كنعد', 'بياض'], price: 5500, emoji: '⛵' },
  { level: 5, name: 'الشراعي', hook: 800, cargo: 6000, durationStr: '12د', power: 160, armor: 160, fishTypes: ['بدح', 'حريد'], price: 18000, emoji: '🚢' },
  { level: 6, name: 'السندباد', hook: 1500, cargo: 7000, durationStr: '14د', power: 300, armor: 300, fishTypes: ['تونة', 'باراكودا'], price: 36000, emoji: '🚢' },
  { level: 7, name: 'المرجان', hook: 3000, cargo: 8000, durationStr: '16د', power: 600, armor: 600, fishTypes: ['سلطان إبراهيم', 'سبيطي'], price: 70000, emoji: '⚔️' },
  { level: 8, name: 'ترولر الأعماق', hook: 6000, cargo: 9000, durationStr: '18د', power: 1200, armor: 1200, fishTypes: ['أبو سيف', 'لقز'], price: 90000, emoji: '⚔️' },
  { level: 9, name: 'واحة البحار', hook: 10000, cargo: 10000, durationStr: '20د', power: 2000, armor: 2000, fishTypes: ['ماكريل', 'دولفين'], price: 135000, emoji: '👑' },
  { level: 10, name: 'المقدام', hook: 20000, cargo: 12000, durationStr: '22د', power: 4000, armor: 4000, fishTypes: ['روبيان', 'سلطعون'], price: 200000, emoji: '⚓' },
  { level: 11, name: 'سفينة أسطورية', hook: 40000, cargo: 14000, durationStr: '24د', power: 8000, armor: 8000, fishTypes: ['ناجل', 'صافي'], price: 1300000, emoji: '🌌' },
  { level: 12, name: 'سفينة التنين', hook: 80000, cargo: 16000, durationStr: '26د', power: 16000, armor: 16000, fishTypes: ['شعري', 'سلمون بحري'], price: 2000000, emoji: '🐉' },
  { level: 13, name: 'شاهين البحر', hook: 160000, cargo: 18000, durationStr: '28د', power: 32000, armor: 32000, fishTypes: ['سبيطي عميق', 'أبو الشص'], price: 3500000, emoji: '🔱' },
  { level: 14, name: 'الحفارة', hook: 320000, cargo: 20000, durationStr: '30د', power: 64000, armor: 64000, fishTypes: ['أخطبوط', 'قرش'], price: 4800000, emoji: '🏛️' },
  { level: 15, name: 'سفينة الأبحاث', hook: 640000, cargo: 23000, durationStr: '32د', power: 128000, armor: 128000, fishTypes: ['سمك موسى', 'الأفعى السمكية'], price: 6000000, emoji: '🌊' },
  { level: 16, name: 'باخرة', hook: 1280000, cargo: 26000, durationStr: '34د', power: 256000, armor: 256000, fishTypes: ['سمك سردين', 'سمك الترس'], price: 8000000, emoji: '🛡️' },
  { level: 17, name: 'سفينة حربية', hook: 2560000, cargo: 29000, durationStr: '36د', power: 512000, armor: 512000, fishTypes: ['دولفين', 'قنفذ البحر'], price: 10000000, emoji: '👑' },
  { level: 18, name: 'سفينة الصقر', hook: 5120000, cargo: 32000, durationStr: '38د', power: 102400, armor: 102400, fishTypes: ['قد', 'فرس البحر'], price: 16000000, emoji: '🎖️' },
  { level: 19, name: 'سفينة الأفق الملكي', hook: 10240000, cargo: 36000, durationStr: '40د', power: 204800, armor: 204800, fishTypes: ['الفراشة الملكية', 'حبار الأعماق'], price: 22000000, emoji: '🏆' },
  { level: 20, name: 'سفينة الجحيم', hook: 20480000, cargo: 40000, durationStr: '42د', power: 409600, armor: 409600, fishTypes: ['سمكة التنين', 'سمكة الشيطان الأسود'], price: 30000000, emoji: '✨' },
  { level: 21, name: 'سفينة درع المحيط', hook: 40960000, cargo: 45000, durationStr: '44د', power: 819200, armor: 819200, fishTypes: ['سمكة الموج الذهبي', 'سمكة الدرع الأزرق'], price: 50000000, emoji: '🛡️' },
  { level: 22, name: 'سفينة السلطعون', hook: 81920000, cargo: 50000, durationStr: '46د', power: 1638400, armor: 1638400, fishTypes: ['سمكة الرمل الذهبي', 'سمكة المرجان'], price: 80000000, emoji: '🦀' },
  { level: 23, name: 'سفينة الأفعى البحرية', hook: 163840000, cargo: 55000, durationStr: '48د', power: 3276800, armor: 3276800, fishTypes: ['سمكة المانتا الملكية', 'سمكة الزرقاء'], price: 110000000, emoji: '🐍' },
  { level: 24, name: 'سفينة شمس المحيط', hook: 327680000, cargo: 60000, durationStr: '50د', power: 6553600, armor: 6553600, fishTypes: ['سمكة القمر البنفسجي', 'سمكة الزمرد الأزرق'], price: 140000000, emoji: '☀️' },
  { level: 25, name: 'سفينة الدلفين الأزرق', hook: 655360000, cargo: 65000, durationStr: '52د', power: 13107200, armor: 13107200, fishTypes: ['سمكة الأسد البحرية', 'سمكة السييلاكانت'], price: 160000000, emoji: '🐬' },
  { level: 26, name: 'سفينة الكراكن', hook: 1310720000, cargo: 70000, durationStr: '54د', power: 26214400, armor: 26214400, fishTypes: ['الأطوم', 'سمكة زهرة القرن'], price: 190000000, emoji: '🐙' },
  { level: 27, name: 'سفينة تنين البحر', hook: 2621440000, cargo: 75000, durationStr: '56د', power: 52428800, armor: 52428800, fishTypes: ['سمكة اللهيب الأحمر', 'سمكة الزعنفة الحديدية'], price: 220000000, emoji: '🐉' },
  { level: 28, name: 'السفينة الإمبراطورية', hook: 5242880000, cargo: 80000, durationStr: '58د', power: 104857600, armor: 104857600, fishTypes: ['سمك الدايموند الأحمر', 'سمك التاج الملكي'], price: 250000000, emoji: '👑' },
  { level: 29, name: 'المدمرة الملكية', hook: 10485760000, cargo: 85000, durationStr: '60د', power: 209715200, armor: 209715200, fishTypes: ['سمكة البلور الملكية', 'سمكة الشراع الجليدية'], price: 280000000, emoji: '🔱' },
  { level: 30, name: 'طوفان البحر', hook: 20971520000, cargo: 90000, durationStr: '65د', power: 419430400, armor: 419430400, fishTypes: ['تمساح البحر', 'تنين الأرض'], price: 300000000, emoji: '🌊' },
  { level: 32, name: 'غواصة الأعماق الأسطورية (المستوى الأساسي 0)', hook: 83886080000, cargo: 100000, durationStr: '70د', power: 1677721600, armor: 1677721600, fishTypes: ['سمكة الشيطان البحري'], price: 350000000, emoji: '🤿' },
];

export const getPurchasableShipSpec = (level: number): ServerShipSpec | null => {
  return PURCHASABLE_SHIP_SPECS.find((s) => s.level === level) || null;
};
