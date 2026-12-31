import dragonFireHeroImg from '../assets/images/dragon_realistic_full_cutout.webp';
import dragonSanctuaryBgImg from '../assets/images/dragon_sanctuary_bg.webp';
import dragonGearHelmImg from '../assets/images/dragon_gear_helm_cutout.webp';
import dragonGearArmorImg from '../assets/images/dragon_gear_armor_cutout.webp';
import dragonGearWeaponImg from '../assets/images/dragon_gear_weapon_cutout.webp';
import dragonGearOrbImg from '../assets/images/dragon_gear_orb_cutout.webp';
import dragonEggFireImg from '../assets/images/dragon_egg_fire_cutout.webp';
import dragonEggIceImg from '../assets/images/dragon_egg_ice_cutout.webp';
import dragonEggStormImg from '../assets/images/dragon_egg_storm_cutout.webp';
import starShardCoinImg from '../assets/images/star_shard_coin_cutout.webp';

export {
  dragonFireHeroImg,
  dragonSanctuaryBgImg,
  dragonGearHelmImg,
  dragonGearArmorImg,
  dragonGearWeaponImg,
  dragonGearOrbImg,
  dragonEggFireImg,
  dragonEggIceImg,
  dragonEggStormImg,
  starShardCoinImg,
};

export type DragonElement = 'fire' | 'ice' | 'storm';
export type DragonGearSlot = 'weapon' | 'armor' | 'helm' | 'orb';
export type DragonGearRarity = 'B' | 'A' | 'S' | 'SS';

export interface DragonGearItem {
  id: string;
  name: string;
  slot: DragonGearSlot;
  rarity: DragonGearRarity;
  level: number;
  enhance: number;
  atkBonus: number;
  defBonus: number;
  hpBonus: number;
  critRateBonus: number; // percentage e.g. 12 = +12%
  critDmgBonus: number;
  exclusiveSource?: 'recharge';
}

export interface DragonPreset {
  id: string;
  name: string;
  equipped: Partial<Record<DragonGearSlot, string>>;
}

export interface DragonState {
  name: string;
  element: DragonElement;
  level: number;
  xp: number;
  stars: number; // 1..10
  starShards: number; // «نجم التنين» — عملة نادرة تُكسب من الفعاليات وتُستخدم مع الذهب والجواهر لترقية نجوم التنين
  eggType?: DragonElement; // Selected egg form ('fire' | 'ice' | 'storm')
  hatched?: boolean; // Whether the dragon has hatched from its egg
  eggHatchPoints?: number; // Dragon points accumulated from PvP attacks to unlock hatching
  energy: number;
  maxEnergy: number;
  arenaWinsTotal: number;
  chestProgress: number; // 0..3
  freeBattlesLeft: number;
  lastResetDate: string; // YYYY-MM-DD
  equipped: Partial<Record<DragonGearSlot, string>>;
  inventory: DragonGearItem[];
  presets: DragonPreset[];
}

export interface DragonComputedStats {
  baseAtk: number;
  baseDef: number;
  baseHp: number;
  baseCritRate: number;
  baseCritDmg: number;
  gearAtk: number;
  gearDef: number;
  gearHp: number;
  gearCritRate: number;
  gearCritDmg: number;
  atk: number;
  def: number;
  hp: number;
  critRate: number;
  critDmg: number;
  starMultiplierPct: number;
  totalPower: number;
  xpNeeded: number;
}

export const DRAGON_MAX_LEVEL = 150;
export const DRAGON_MAX_STARS = 10;
export const DRAGON_MAX_ENHANCE = 15;
export const DRAGON_DAILY_FREE_BATTLES = 12;
export const DRAGON_BASE_ENERGY = 379;
export const DRAGON_CHEST_WINS_REQUIRED = 3;
export const DRAGON_EXTRA_BATTLE_GEM_COST = 50;
export const DRAGON_GEAR_BOX_GOLD_COST = 250000;
export const DRAGON_GEAR_BOX_GEM_COST = 120;

export const STAR_SHARDS_PER_ARENA_CHEST = 8;
export const STAR_SHARDS_PER_QUEST_CLAIM = 3;
export const STAR_SHARDS_PER_TRIBE_MONSTER_WIN = 12;

export const DRAGON_EGG_HATCH_REQUIRED_POINTS = 500;

export const DRAGON_PVP_ATTACK_XP = {
  ROCKET_SMALL: 60,
  ROCKET_MEDIUM: 100,
  ROCKET_LARGE: 150,
  AD_BOMB: 220,
  ATOMIC_BOMB: 320,
} as const;

export type DragonGrowthStageId = 'egg' | 'hatchling' | 'young' | 'adult' | 'elder';

export interface DragonGrowthStage {
  id: DragonGrowthStageId;
  label: string;
  minLevel: number;
  scale: number;
  harborScale: number;
  color: string;
  desc: string;
}

export function getDragonGrowthStage(level: number, hatched = true): DragonGrowthStage {
  if (!hatched) {
    return {
      id: 'egg',
      label: 'بيضة',
      minLevel: 0,
      scale: 0.9,
      harborScale: 0.72,
      color: '#fde047',
      desc: 'بيضة تنين نابضة بالطاقة جاهزة للتفقيس.',
    };
  }
  if (level < 10) {
    return {
      id: 'hatchling',
      label: 'صغير',
      minLevel: 1,
      scale: 0.8,
      harborScale: 0.82,
      color: '#86efac',
      desc: 'تنين صغير فقس للتو ويكبر مع كل هجوم.',
    };
  }
  if (level < 25) {
    return {
      id: 'young',
      label: 'يافع',
      minLevel: 10,
      scale: 0.92,
      harborScale: 0.94,
      color: '#7dd3fc',
      desc: 'تنين يافع تتسع أجنحته وتزداد قوته القتالية.',
    };
  }
  if (level < 50) {
    return {
      id: 'adult',
      label: 'بالغ',
      minLevel: 25,
      scale: 1.03,
      harborScale: 1.04,
      color: '#ff9c5c',
      desc: 'تنين بالغ مهيب يفرض سيطرته على الموانئ.',
    };
  }
  return {
    id: 'elder',
    label: 'أسطوري',
    minLevel: 50,
    scale: 1.14,
    harborScale: 1.15,
    color: '#f5c451',
    desc: 'تنين أسطوري عملاق في ذروة عظمته ونموه.',
  };
}

export const EGG_META: Record<
  DragonElement,
  { label: string; title: string; image: string; color: string; border: string; glow: string; desc: string }
> = {
  fire: {
    label: 'ناري',
    title: 'بيضة الحمم البركانية',
    image: dragonEggFireImg,
    color: '#ff9c5c',
    border: '#f97316',
    glow: 'rgba(249, 115, 22, 0.6)',
    desc: 'تفقس إلى التنين الناري الهجومي ذي اللهب المتقد والضرر العالي.',
  },
  ice: {
    label: 'جليدي',
    title: 'بيضة الصقيع البلورية',
    image: dragonEggIceImg,
    color: '#7dd3fc',
    border: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.6)',
    desc: 'تفقس إلى التنين الجليدي الدفاعي الصلب ذي الدرع المتجمد.',
  },
  storm: {
    label: 'عاصف',
    title: 'بيضة البرق الملكية',
    image: dragonEggStormImg,
    color: '#d8b4fe',
    border: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.6)',
    desc: 'تفقس إلى التنين العاصف المتوازن ذي الضربات الحرجة الصاعقة.',
  },
};

export const ELEMENT_META: Record<
  DragonElement,
  { label: string; color: string; badgeBg: string; filter: string; glow: string; desc: string }
> = {
  fire: {
    label: 'ناري',
    color: '#ff9c5c',
    badgeBg: 'linear-gradient(135deg, #c2410c, #7c2d12)',
    filter: 'none',
    glow: 'rgba(249, 115, 22, 0.55)',
    desc: 'تخصص هجومي ناري يمنح ضرراً مرتفعاً وضربات حرجة متقدة.',
  },
  ice: {
    label: 'جليدي',
    color: '#7dd3fc',
    badgeBg: 'linear-gradient(135deg, #0284c7, #0c4a6e)',
    filter: 'hue-rotate(175deg) saturate(1.22) brightness(1.06)',
    glow: 'rgba(56, 189, 248, 0.55)',
    desc: 'تخصص دفاعي جليدي يعزز درع التنين وصموده في الحلبة.',
  },
  storm: {
    label: 'عاصف',
    color: '#d8b4fe',
    badgeBg: 'linear-gradient(135deg, #7c3aed, #4c1d95)',
    filter: 'hue-rotate(245deg) saturate(1.18) brightness(1.04)',
    glow: 'rgba(168, 85, 247, 0.55)',
    desc: 'تخصص متوازن صاعق يرفع سرعة الضربات الحرجة وقوتها.',
  },
};

export const SLOT_META: Record<
  DragonGearSlot,
  { label: string; statHint: string; image: string; defaultName: string }
> = {
  weapon: {
    label: 'الهجوم',
    statHint: 'قوة الهجوم والضربة الحرجة',
    image: dragonGearWeaponImg,
    defaultName: 'نصل ناب التنين',
  },
  armor: {
    label: 'الدفاع',
    statHint: 'قوة الدفاع والصحة',
    image: dragonGearArmorImg,
    defaultName: 'درع حراشف التنين',
  },
  helm: {
    label: 'الصحة',
    statHint: 'نقاط الصحة والدفاع',
    image: dragonGearHelmImg,
    defaultName: 'خوذة تاج التنين',
  },
  orb: {
    label: 'الحرجة',
    statHint: 'نسبة وقوة الضربة الحرجة',
    image: dragonGearOrbImg,
    defaultName: 'خاتم عين التنين',
  },
};

export const RARITY_META: Record<
  DragonGearRarity,
  { label: string; border: string; bg: string; badgeBg: string; text: string; mult: number }
> = {
  B: {
    label: 'B',
    border: '#3b82f6',
    bg: 'linear-gradient(180deg, rgba(23, 52, 94, 0.92), rgba(10, 22, 42, 0.96))',
    badgeBg: '#1d4ed8',
    text: '#93c5fd',
    mult: 1.0,
  },
  A: {
    label: 'A',
    border: '#a855f7',
    bg: 'linear-gradient(180deg, rgba(60, 26, 94, 0.92), rgba(22, 10, 38, 0.96))',
    badgeBg: '#7e22ce',
    text: '#e9d5ff',
    mult: 1.45,
  },
  S: {
    label: 'S',
    border: '#ef4444',
    bg: 'linear-gradient(180deg, rgba(96, 22, 28, 0.94), rgba(32, 9, 13, 0.96))',
    badgeBg: '#b91c1c',
    text: '#fecaca',
    mult: 2.1,
  },
  SS: {
    label: 'SS',
    border: '#f5c451',
    bg: 'linear-gradient(180deg, rgba(102, 64, 10, 0.95), rgba(36, 22, 4, 0.98))',
    badgeBg: 'linear-gradient(135deg, #f5c451, #b45309)',
    text: '#fef08a',
    mult: 3.0,
  },
};

export function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function formatDragonCompact(num: number): string {
  const val = Math.max(0, Math.round(num));
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(val >= 10_000_000 ? 0 : 1)}M`;
  if (val >= 100_000) return `${Math.round(val / 1_000)}K`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
  return val.toLocaleString('en-US');
}

export function generateGearItem(
  slot?: DragonGearSlot,
  rarity?: DragonGearRarity,
  level?: number
): DragonGearItem {
  const slots: DragonGearSlot[] = ['weapon', 'armor', 'helm', 'orb'];
  const pickedSlot = slot || slots[Math.floor(Math.random() * slots.length)];

  let pickedRarity = rarity;
  if (!pickedRarity) {
    // SS rarity is strictly exclusive to recharge packages and never drops from random rolls.
    const roll = Math.random();
    if (roll < 0.28) pickedRarity = 'S';
    else if (roll < 0.64) pickedRarity = 'A';
    else pickedRarity = 'B';
  }

  const pickedLevel = Math.max(10, Math.min(60, level ?? (Math.floor(Math.random() * 5) + 1) * 10));
  const rMult = RARITY_META[pickedRarity].mult;
  const lMult = 0.65 + (pickedLevel / 10) * 0.42;
  const baseFactor = rMult * lMult;

  const prefixMap: Record<DragonGearRarity, string> = {
    B: 'متقن',
    A: 'ملكي',
    S: 'أسطوري',
    SS: 'خرافي',
  };

  let atkBonus = 0;
  let defBonus = 0;
  let hpBonus = 0;
  let critRateBonus = 0;
  let critDmgBonus = 0;

  if (pickedSlot === 'weapon') {
    atkBonus = Math.round(6200 * baseFactor);
    critDmgBonus = Math.round(14000 * baseFactor);
    critRateBonus = Math.min(25, Math.round(4 + pickedRarity.length * 3 + rMult * 2.5));
  } else if (pickedSlot === 'armor') {
    defBonus = Math.round(5600 * baseFactor);
    hpBonus = Math.round(54000 * baseFactor);
  } else if (pickedSlot === 'helm') {
    hpBonus = Math.round(78000 * baseFactor);
    defBonus = Math.round(4800 * baseFactor);
  } else {
    critDmgBonus = Math.round(28000 * baseFactor);
    critRateBonus = Math.min(30, Math.round(6 + rMult * 4.8));
    atkBonus = Math.round(4200 * baseFactor);
  }

  return {
    id: `dg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: `${SLOT_META[pickedSlot].defaultName} (${prefixMap[pickedRarity]})`,
    slot: pickedSlot,
    rarity: pickedRarity,
    level: pickedLevel,
    enhance: 0,
    atkBonus,
    defBonus,
    hpBonus,
    critRateBonus,
    critDmgBonus,
    ...(pickedRarity === 'SS' ? { exclusiveSource: 'recharge' as const } : {}),
  };
}

export function grantRechargeDragonSSGear(
  state: DragonState,
  count = 1,
  preferredSlot?: DragonGearSlot
): { state: DragonState; items: DragonGearItem[] } {
  const safeCount = Math.max(1, Math.min(10, Math.round(count)));
  const levelBand = Math.min(60, Math.max(20, Math.ceil(state.level / 10) * 10));
  const items: DragonGearItem[] = [];
  for (let i = 0; i < safeCount; i++) {
    items.push(generateGearItem(preferredSlot || 'weapon', 'SS', levelBand));
  }
  return {
    state: {
      ...state,
      inventory: [...items, ...state.inventory],
    },
    items,
  };
}

export function getGearEffectiveStats(item: DragonGearItem) {
  const enhMult = 1 + item.enhance * 0.14;
  return {
    atkBonus: Math.round(item.atkBonus * enhMult),
    defBonus: Math.round(item.defBonus * enhMult),
    hpBonus: Math.round(item.hpBonus * enhMult),
    critRateBonus: Number((item.critRateBonus + item.enhance * 0.6).toFixed(1)),
    critDmgBonus: Math.round(item.critDmgBonus * enhMult),
  };
}

export function getGearEnhanceCost(item: DragonGearItem): number {
  return Math.round(
    (20 + item.level * 0.6) *
      Math.pow(1.38, item.enhance) *
      (0.85 + RARITY_META[item.rarity].mult * 0.35)
  );
}

export function getGearEnhanceSuccessRate(item: DragonGearItem): number {
  return Math.max(25, Math.round(95 - item.enhance * 5));
}

export function createInitialDragonState(): DragonState {
  return {
    name: 'بيضة التنين',
    element: 'fire',
    level: 0,
    xp: 0,
    stars: 0,
    starShards: 0,
    eggType: 'fire',
    hatched: false,
    eggHatchPoints: 0,
    energy: 0,
    maxEnergy: 0,
    arenaWinsTotal: 0,
    chestProgress: 0,
    freeBattlesLeft: 0,
    lastResetDate: getTodayKey(),
    equipped: {},
    inventory: [],
    presets: [],
  };
}

export function getDragonStorageKey(playerUid?: string | null): string {
  const clean = String(playerUid || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `dark_fleet_dragon_state_v1_${clean}`;
}

export function clearDragonStateStorage(playerUid?: string | null): void {
  try {
    if (playerUid) {
      localStorage.removeItem(getDragonStorageKey(playerUid));
    }
    localStorage.removeItem(getDragonStorageKey('guest'));
  } catch {
    // ignore storage errors
  }
}

export function loadDragonState(playerUid?: string | null): DragonState {
  try {
    const raw = localStorage.getItem(getDragonStorageKey(playerUid));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DragonState>;
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.inventory)) {
        const today = getTodayKey();
        const needsReset = parsed.lastResetDate !== today;
        const parsedLevel =
          typeof parsed.level === 'number' && Number.isFinite(parsed.level)
            ? Math.max(0, Math.min(DRAGON_MAX_LEVEL, Math.round(parsed.level)))
            : 0;
        const isEgg = parsedLevel <= 0;
        return {
          ...createInitialDragonState(),
          ...parsed,
          level: parsedLevel,
          xp: isEgg
            ? 0
            : typeof parsed.xp === 'number' && Number.isFinite(parsed.xp)
            ? Math.max(0, Math.round(parsed.xp))
            : 0,
          stars: isEgg
            ? 0
            : typeof parsed.stars === 'number' && Number.isFinite(parsed.stars)
            ? Math.max(1, Math.min(DRAGON_MAX_STARS, Math.round(parsed.stars)))
            : 1,
          starShards:
            typeof parsed.starShards === 'number' && Number.isFinite(parsed.starShards)
              ? Math.max(0, Math.round(parsed.starShards))
              : 0,
          eggType:
            parsed.eggType === 'ice' || parsed.eggType === 'storm' || parsed.eggType === 'fire'
              ? parsed.eggType
              : parsed.element === 'ice' || parsed.element === 'storm' || parsed.element === 'fire'
              ? parsed.element
              : 'fire',
          hatched: isEgg
            ? false
            : typeof parsed.hatched === 'boolean'
            ? parsed.hatched
            : true,
          eggHatchPoints:
            typeof parsed.eggHatchPoints === 'number' && Number.isFinite(parsed.eggHatchPoints)
              ? Math.max(0, Math.round(parsed.eggHatchPoints))
              : 0,
          energy: isEgg
            ? 0
            : typeof parsed.energy === 'number' && Number.isFinite(parsed.energy)
            ? Math.max(0, Math.round(parsed.energy))
            : DRAGON_BASE_ENERGY,
          maxEnergy: isEgg
            ? 0
            : typeof parsed.maxEnergy === 'number' && Number.isFinite(parsed.maxEnergy) && parsed.maxEnergy > 0
            ? Math.round(parsed.maxEnergy)
            : DRAGON_BASE_ENERGY,
          arenaWinsTotal: isEgg
            ? 0
            : typeof parsed.arenaWinsTotal === 'number' && Number.isFinite(parsed.arenaWinsTotal)
            ? Math.max(0, Math.round(parsed.arenaWinsTotal))
            : 0,
          chestProgress: isEgg
            ? 0
            : typeof parsed.chestProgress === 'number' && Number.isFinite(parsed.chestProgress)
            ? Math.max(0, Math.round(parsed.chestProgress))
            : 0,
          freeBattlesLeft: isEgg
            ? 0
            : needsReset
            ? DRAGON_DAILY_FREE_BATTLES
            : typeof parsed.freeBattlesLeft === 'number'
            ? Math.max(0, Math.round(parsed.freeBattlesLeft))
            : DRAGON_DAILY_FREE_BATTLES,
          lastResetDate: today,
          presets: Array.isArray(parsed.presets) ? parsed.presets : [],
          equipped: parsed.equipped && typeof parsed.equipped === 'object' ? parsed.equipped : {},
        };
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  return createInitialDragonState();
}

export function saveDragonState(state: DragonState, playerUid?: string | null): void {
  try {
    localStorage.setItem(getDragonStorageKey(playerUid), JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function computeDragonStats(state: DragonState): DragonComputedStats {
  if (state.hatched === false || state.level <= 0) {
    return {
      baseAtk: 0,
      baseDef: 0,
      baseHp: 0,
      baseCritRate: 0,
      baseCritDmg: 0,
      gearAtk: 0,
      gearDef: 0,
      gearHp: 0,
      gearCritRate: 0,
      gearCritDmg: 0,
      atk: 0,
      def: 0,
      hp: 0,
      critRate: 0,
      critDmg: 0,
      starMultiplierPct: 0,
      totalPower: 0,
      xpNeeded: 450,
    };
  }
  const starMultiplierPct = Math.max(0, (state.stars - 1) * 16); // +16% per star above 1
  const starMult = 1 + starMultiplierPct / 100;
  const elemAtkMult = state.element === 'fire' ? 1.12 : state.element === 'storm' ? 1.05 : 0.96;
  const elemDefMult = state.element === 'ice' ? 1.16 : 1.0;
  const elemHpMult = state.element === 'ice' ? 1.10 : 1.0;
  const elemCritAdd = state.element === 'storm' ? 6 : state.element === 'fire' ? 3 : 0;

  const baseAtk = Math.round((12000 + state.level * 1580) * starMult * elemAtkMult);
  const baseDef = Math.round((7800 + state.level * 860) * starMult * elemDefMult);
  const baseHp = Math.round((220000 + state.level * 36500) * starMult * elemHpMult);
  const baseCritRate = Number(Math.min(45, 5.5 + state.stars * 1.4 + elemCritAdd).toFixed(1));
  const baseCritDmg = Math.round(28000 + state.level * 1950);

  let gearAtk = 0;
  let gearDef = 0;
  let gearHp = 0;
  let gearCritRate = 0;
  let gearCritDmg = 0;

  const invMap = new Map(state.inventory.map((it) => [it.id, it]));
  (['weapon', 'armor', 'helm', 'orb'] as DragonGearSlot[]).forEach((slot) => {
    const id = state.equipped[slot];
    if (!id) return;
    const item = invMap.get(id);
    if (!item) return;
    const eff = getGearEffectiveStats(item);
    gearAtk += eff.atkBonus;
    gearDef += eff.defBonus;
    gearHp += eff.hpBonus;
    gearCritRate += eff.critRateBonus;
    gearCritDmg += eff.critDmgBonus;
  });

  const atk = baseAtk + gearAtk;
  const def = baseDef + gearDef;
  const hp = baseHp + gearHp;
  const critRate = Number(Math.min(99.9, baseCritRate + gearCritRate).toFixed(1));
  const critDmg = baseCritDmg + gearCritDmg;
  const totalPower = Math.round(atk * 4.2 + def * 3.1 + hp * 0.24 + critDmg * 1.3 + critRate * 950);
  const xpNeeded = Math.round(450 + state.level * 185);

  return {
    baseAtk,
    baseDef,
    baseHp,
    baseCritRate,
    baseCritDmg,
    gearAtk,
    gearDef,
    gearHp,
    gearCritRate: Number(gearCritRate.toFixed(1)),
    gearCritDmg,
    atk,
    def,
    hp,
    critRate,
    critDmg,
    starMultiplierPct,
    totalPower,
    xpNeeded,
  };
}

export function getDragonTrainCostGold(level: number, pack: 'small' | 'large'): number {
  return pack === 'small' ? Math.round(25000 + level * 4200) : Math.round(110000 + level * 18000);
}

export function getDragonStarUpgradeCost(stars: number): { shards: number; gold: number; gems: number } {
  const step = Math.max(0, stars - 1);
  return {
    shards: Math.round(10 * Math.pow(1.42, step)),
    gold: Math.round(180000 * Math.pow(1.65, step)),
    gems: Math.round(80 * Math.pow(1.5, step)),
  };
}

export function applyDragonXp(state: DragonState, gainedXp: number): { state: DragonState; leveledUp: number } {
  let level = state.level;
  let xp = state.xp + Math.max(0, Math.round(gainedXp));
  let leveledUp = 0;

  while (level < DRAGON_MAX_LEVEL) {
    const need = Math.round(450 + level * 185);
    if (xp >= need) {
      xp -= need;
      level += 1;
      leveledUp += 1;
    } else {
      break;
    }
  }

  return {
    state: {
      ...state,
      level,
      xp: level >= DRAGON_MAX_LEVEL ? 0 : xp,
    },
    leveledUp,
  };
}

export interface ArenaOpponent {
  name: string;
  element: DragonElement;
  level: number;
  stars: number;
  hp: number;
  atk: number;
  def: number;
  power: number;
  rewardGold: number;
  rewardGems: number;
  rewardXp: number;
}

const OPPONENT_NAMES: Record<DragonElement, string[]> = {
  fire: ['تنين الجحيم الملكي', 'لهب الأعماق', 'سيد الحمم'],
  ice: ['تنين الجليد القطبي', 'صقيع الهاوية', 'حارس الأنهار المتجمدة'],
  storm: ['تنين العاصفة', 'رعد البحار المظلم', 'كاسر الأمواج'],
};

export function generateArenaOpponent(playerStats: DragonComputedStats, playerLevel: number): ArenaOpponent {
  const elements: DragonElement[] = ['ice', 'storm', 'fire'];
  const element = elements[Math.floor(Math.random() * elements.length)];
  const names = OPPONENT_NAMES[element];
  const name = names[Math.floor(Math.random() * names.length)];
  const factor = 0.78 + Math.random() * 0.34;
  const level = Math.max(5, Math.min(DRAGON_MAX_LEVEL, playerLevel + Math.floor(Math.random() * 7) - 3));
  const stars = Math.max(1, Math.min(10, Math.floor(level / 9) + 1));

  const hp = Math.round(playerStats.hp * factor);
  const atk = Math.round(playerStats.atk * (0.76 + Math.random() * 0.30));
  const def = Math.round(playerStats.def * factor);
  const power = Math.round(playerStats.totalPower * factor);

  return {
    name,
    element,
    level,
    stars,
    hp,
    atk,
    def,
    power,
    rewardGold: Math.round(55000 + level * 6800),
    rewardGems: 18 + Math.floor(level / 6) * 4,
    rewardXp: Math.round(280 + level * 32),
  };
}

export function normalizeDragonState(raw: any): DragonState | null {
  if (!raw || typeof raw !== 'object') return null;
  const fallback = createInitialDragonState();
  const validElem: DragonElement =
    raw.element === 'ice' || raw.element === 'storm' || raw.element === 'fire'
      ? raw.element
      : fallback.element;
  const today = getTodayKey();
  const needsReset = raw.lastResetDate !== today;
  const normalizedLevel =
    typeof raw.level === 'number' && !isNaN(raw.level)
      ? Math.max(0, Math.min(DRAGON_MAX_LEVEL, Math.round(raw.level)))
      : fallback.level;
  const isEgg = normalizedLevel <= 0;
  return {
    ...fallback,
    ...raw,
    element: validElem,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : fallback.name,
    level: normalizedLevel,
    xp: isEgg ? 0 : typeof raw.xp === 'number' && !isNaN(raw.xp) ? Math.max(0, Math.round(raw.xp)) : fallback.xp,
    stars: isEgg
      ? 0
      : typeof raw.stars === 'number' && !isNaN(raw.stars)
      ? Math.max(1, Math.min(DRAGON_MAX_STARS, Math.round(raw.stars)))
      : 1,
    starShards: typeof raw.starShards === 'number' && !isNaN(raw.starShards) ? Math.max(0, Math.round(raw.starShards)) : 0,
    eggType:
      raw.eggType === 'ice' || raw.eggType === 'storm' || raw.eggType === 'fire'
        ? raw.eggType
        : validElem,
    hatched: isEgg
      ? false
      : typeof raw.hatched === 'boolean'
      ? raw.hatched
      : true,
    eggHatchPoints:
      typeof raw.eggHatchPoints === 'number' && !isNaN(raw.eggHatchPoints)
        ? Math.max(0, Math.round(raw.eggHatchPoints))
        : 0,
    energy: isEgg
      ? 0
      : typeof raw.energy === 'number' && !isNaN(raw.energy)
      ? Math.max(0, Math.round(raw.energy))
      : DRAGON_BASE_ENERGY,
    maxEnergy: isEgg
      ? 0
      : typeof raw.maxEnergy === 'number' && !isNaN(raw.maxEnergy) && raw.maxEnergy > 0
      ? Math.round(raw.maxEnergy)
      : DRAGON_BASE_ENERGY,
    arenaWinsTotal: isEgg
      ? 0
      : typeof raw.arenaWinsTotal === 'number' && !isNaN(raw.arenaWinsTotal)
      ? Math.max(0, Math.round(raw.arenaWinsTotal))
      : 0,
    chestProgress: isEgg
      ? 0
      : typeof raw.chestProgress === 'number' && !isNaN(raw.chestProgress)
      ? Math.max(0, Math.round(raw.chestProgress))
      : 0,
    inventory: Array.isArray(raw.inventory) ? raw.inventory : fallback.inventory,
    equipped: raw.equipped && typeof raw.equipped === 'object' ? raw.equipped : fallback.equipped,
    presets: Array.isArray(raw.presets) ? raw.presets : fallback.presets,
    freeBattlesLeft: isEgg
      ? 0
      : needsReset
      ? DRAGON_DAILY_FREE_BATTLES
      : typeof raw.freeBattlesLeft === 'number'
      ? Math.max(0, Math.round(raw.freeBattlesLeft))
      : DRAGON_DAILY_FREE_BATTLES,
    lastResetDate: today,
  };
}

export interface DragonPvpCapabilities {
  atkBonus: number;
  defPower: number;
  fullAtk: number;
  fullDef: number;
  name: string;
  element: DragonElement;
  level: number;
}

export function getDragonPvpCapabilities(dragon?: DragonState | null): DragonPvpCapabilities {
  if (!dragon) {
    return {
      atkBonus: 0,
      defPower: 0,
      fullAtk: 0,
      fullDef: 0,
      name: '',
      element: 'fire',
      level: 0,
    };
  }
  const normalized = normalizeDragonState(dragon) || dragon;
  if (normalized.hatched === false || normalized.level <= 0) {
    return {
      atkBonus: 0,
      defPower: 0,
      fullAtk: 0,
      fullDef: 0,
      name: normalized.name,
      element: normalized.element,
      level: 0,
    };
  }
  const stats = computeDragonStats(normalized);
  return {
    atkBonus: Math.max(0, Math.round(stats.atk * 0.045)),
    defPower: Math.max(0, Math.round(stats.def * 0.055)),
    fullAtk: stats.atk,
    fullDef: stats.def,
    name: normalized.name,
    element: normalized.element,
    level: normalized.level,
  };
}

export interface DragonPvpCombatBreakdown {
  baseWeaponDamage: number;
  dragonAtkBonus: number;
  grossDamage: number;
  dragonDefBlocked: number;
  netDamage: number;
  attackerElement: DragonElement;
  attackerDragonName: string;
  defenderElement: DragonElement;
  defenderDragonName: string;
}

export function computeDragonPvpCombat(params: {
  baseWeaponDamage: number;
  attackerDragon?: DragonState | null;
  defenderDragon?: DragonState | null;
}): DragonPvpCombatBreakdown {
  const baseDmg = Math.max(0, Math.round(params.baseWeaponDamage));
  const atkCap = getDragonPvpCapabilities(params.attackerDragon);
  const defCap = getDragonPvpCapabilities(params.defenderDragon);

  const dragonAtkBonus = atkCap.atkBonus;
  const grossDamage = baseDmg + dragonAtkBonus;
  const minPenetration = Math.max(250, Math.round(grossDamage * 0.25));
  const netDamage =
    defCap.defPower > 0
      ? Math.max(minPenetration, grossDamage - defCap.defPower)
      : grossDamage;
  const dragonDefBlocked = Math.max(0, grossDamage - netDamage);

  return {
    baseWeaponDamage: baseDmg,
    dragonAtkBonus,
    grossDamage,
    dragonDefBlocked,
    netDamage,
    attackerElement: atkCap.element,
    attackerDragonName: atkCap.name || 'التنين المرافق',
    defenderElement: defCap.element,
    defenderDragonName: defCap.name || 'تنين الحماية',
  };
}

