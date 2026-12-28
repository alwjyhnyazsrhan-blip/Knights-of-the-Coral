export interface CargoShipFishSpec {
  id: string;
  name: string;
  image: string;
  unitPrice: number;
  accentColor: string;
}

export interface CargoShipBundleSpec {
  slotIndex: number;
  name: string;
  subtitle: string;
  image: string;
  cargo: number;
  durationStr: string;
  fishTypes: string[];
  fishImage: string;
  fishUnitPrice: number;
  power: number;
  armor: number;
  accentColor: string;
}

export interface RechargePackageSpec {
  id: string;
  title: string;
  price: number;
  currency: 'SAR';
  baseGems: number;
  bonusGems: number;
  freePercent: number;
  ribbon?: string;
  artType: string;
  artEmoji: string;
  artSubEmoji: string;
  givesGems: number;
  givesWeapons?: Record<string, number>;
  givesCrew?: Record<string, number>;
  givesDragonSSGear?: number;
  givesCargoShips?: CargoShipBundleSpec[];
}

// Legacy fallback fish kept for old player inventories & pending orders
export const CARGO_SHIP_FISH = {
  name: 'سمكة الوحش العملاق',
  image: '/assets/aistudio/giant_monster_fish_v2.webp',
  unitPrice: 14,
} as const;

export const CARGO_SHIP_FISH_BY_SLOT: Record<number, CargoShipFishSpec> = {
  0: {
    id: 'ice_monster_fish',
    name: 'سمكة الوحش الجليدي',
    image: '/assets/aistudio/ice_monster_fish.webp',
    unitPrice: 14,
    accentColor: '#38bdf8',
  },
  1: {
    id: 'volcanic_monster_fish',
    name: 'سمكة الوحش البركاني',
    image: '/assets/aistudio/volcanic_monster_fish.webp',
    unitPrice: 15,
    accentColor: '#fb923c',
  },
  2: {
    id: 'royal_monster_fish',
    name: 'سمكة الوحش الملكي',
    image: '/assets/aistudio/royal_monster_fish.webp',
    unitPrice: 16,
    accentColor: '#a855f7',
  },
};

export const CARGO_SHIP_SPECS: CargoShipBundleSpec[] = [
  {
    slotIndex: 0,
    name: 'سفينة الشحن الجليدية',
    subtitle: 'سفينة الشحن 1',
    image: '/assets/aistudio/cargo_ship_ice.webp',
    cargo: 30000,
    durationStr: '1س',
    fishTypes: [CARGO_SHIP_FISH_BY_SLOT[0].name],
    fishImage: CARGO_SHIP_FISH_BY_SLOT[0].image,
    fishUnitPrice: CARGO_SHIP_FISH_BY_SLOT[0].unitPrice,
    power: 1200,
    armor: 1200,
    accentColor: '#38bdf8',
  },
  {
    slotIndex: 1,
    name: 'سفينة الشحن البركانية',
    subtitle: 'سفينة الشحن 2',
    image: '/assets/aistudio/cargo_ship_volcanic.webp',
    cargo: 30000,
    durationStr: '1س',
    fishTypes: [CARGO_SHIP_FISH_BY_SLOT[1].name],
    fishImage: CARGO_SHIP_FISH_BY_SLOT[1].image,
    fishUnitPrice: CARGO_SHIP_FISH_BY_SLOT[1].unitPrice,
    power: 1200,
    armor: 1200,
    accentColor: '#fb923c',
  },
  {
    slotIndex: 2,
    name: 'سفينة الشحن الملكية',
    subtitle: 'سفينة الشحن 3',
    image: '/assets/aistudio/cargo_ship_royal.webp',
    cargo: 30000,
    durationStr: '1س',
    fishTypes: [CARGO_SHIP_FISH_BY_SLOT[2].name],
    fishImage: CARGO_SHIP_FISH_BY_SLOT[2].image,
    fishUnitPrice: CARGO_SHIP_FISH_BY_SLOT[2].unitPrice,
    power: 1200,
    armor: 1200,
    accentColor: '#a855f7',
  },
];

export const CARGO_SHIP_PACKAGES: RechargePackageSpec[] = [
  {
    id: 'pack_cargo_ship_ice',
    title: 'باقة سفينة الشحن الجليدية (+ 700 جوهرة + طواقم)',
    price: 25,
    currency: 'SAR',
    baseGems: 700,
    bonusGems: 0,
    freePercent: 0,
    ribbon: 'سفينة جليدية حصرية',
    artType: 'cargo_ship_ice',
    artEmoji: '❄️',
    artSubEmoji: '🚢',
    givesGems: 700,
    givesCrew: {
      golden_hunter: 2,
      sailor: 2,
      guide: 2,
      luck: 2,
      fixer_epic: 2,
    },
    givesCargoShips: [CARGO_SHIP_SPECS[0]],
  },
  {
    id: 'pack_cargo_ship_volcanic',
    title: 'باقة سفينة الشحن البركانية (+ 750 جوهرة + طواقم)',
    price: 27,
    currency: 'SAR',
    baseGems: 750,
    bonusGems: 0,
    freePercent: 0,
    ribbon: 'سفينة بركانية حصرية',
    artType: 'cargo_ship_volcanic',
    artEmoji: '🌋',
    artSubEmoji: '🚢',
    givesGems: 750,
    givesCrew: {
      golden_hunter: 2,
      sailor: 2,
      guide: 2,
      luck: 2,
      fixer_epic: 2,
    },
    givesCargoShips: [CARGO_SHIP_SPECS[1]],
  },
  {
    id: 'pack_cargo_ship_royal',
    title: 'باقة سفينة الشحن الملكية (+ 850 جوهرة + طواقم)',
    price: 30,
    currency: 'SAR',
    baseGems: 850,
    bonusGems: 0,
    freePercent: 0,
    ribbon: 'سفينة ملكية حصرية',
    artType: 'cargo_ship_royal',
    artEmoji: '👑',
    artSubEmoji: '🚢',
    givesGems: 850,
    givesCrew: {
      golden_hunter: 2,
      sailor: 2,
      guide: 2,
      luck: 2,
      fixer_epic: 2,
    },
    givesCargoShips: [CARGO_SHIP_SPECS[2]],
  },
];

// Kept for resolving legacy pending transfer orders created before splitting into 3 standalone packs
export const CARGO_SHIPS_BUNDLE: RechargePackageSpec = {
  id: 'pack_cargo_ships_70',
  title: 'باقة سفن الشحن الأسطورية (3 سفن + 2,000 جوهرة + طواقم)',
  price: 70,
  currency: 'SAR',
  baseGems: 2000,
  bonusGems: 0,
  freePercent: 0,
  ribbon: 'عرض سفن الشحن الأسطوري',
  artType: 'cargo_ships',
  artEmoji: '🚢',
  artSubEmoji: '💎',
  givesGems: 2000,
  givesCrew: {
    golden_hunter: 6,
    sailor: 5,
    guide: 5,
    luck: 6,
    fixer_epic: 5,
  },
  givesCargoShips: CARGO_SHIP_SPECS,
};

export function resolveCargoShipSpecFromRecord(ship: any, fallbackIndex = 0): CargoShipBundleSpec {
  const customImg = typeof ship?.customImage === 'string' ? ship.customImage : '';
  if (customImg) {
    const byImg = CARGO_SHIP_SPECS.find((sp) => customImg.includes(sp.image) || sp.image === customImg);
    if (byImg) return byImg;
    if (customImg.includes('cargo_ship_ice') || customImg.includes('ship-coral-1') || customImg.includes('ship-1-right')) return CARGO_SHIP_SPECS[0];
    if (customImg.includes('cargo_ship_volcanic') || customImg.includes('ship-coral-2') || customImg.includes('ship-2-right')) return CARGO_SHIP_SPECS[1];
    if (customImg.includes('cargo_ship_royal') || customImg.includes('ship-coral-3') || customImg.includes('ship-3-right')) return CARGO_SHIP_SPECS[2];
  }
  const shipName = typeof ship?.name === 'string' ? ship.name : '';
  if (shipName.includes('الجليدية')) return CARGO_SHIP_SPECS[0];
  if (shipName.includes('البركانية')) return CARGO_SHIP_SPECS[1];
  if (shipName.includes('الملكية')) return CARGO_SHIP_SPECS[2];

  const slotMatch = typeof ship?.id === 'string' ? /^s(\d+)$/.exec(ship.id) : null;
  if (slotMatch) {
    const slotIdx = Math.max(0, Number(slotMatch[1]) - 1);
    if (CARGO_SHIP_SPECS[slotIdx]) return CARGO_SHIP_SPECS[slotIdx];
  }
  return CARGO_SHIP_SPECS[fallbackIndex] || CARGO_SHIP_SPECS[0];
}

export function getCargoShipFishSpec(shipOrSlot: any): CargoShipFishSpec {
  if (typeof shipOrSlot === 'number') {
    return CARGO_SHIP_FISH_BY_SLOT[shipOrSlot] || CARGO_SHIP_FISH_BY_SLOT[0];
  }
  const spec = resolveCargoShipSpecFromRecord(shipOrSlot);
  return CARGO_SHIP_FISH_BY_SLOT[spec.slotIndex] || CARGO_SHIP_FISH_BY_SLOT[0];
}

export const RECHARGE_CATALOG: RechargePackageSpec[] = [
  {
    id: 'pack_1000_gems',
    title: 'عرض 1,000 جوهرة',
    price: 5.99,
    currency: 'SAR',
    baseGems: 1000,
    bonusGems: 100,
    freePercent: 10,
    ribbon: 'الأكثر مبيعاً',
    artType: 'shell',
    artEmoji: '🦪',
    artSubEmoji: '💎',
    givesGems: 1100,
    givesWeapons: { atomicBomb: 6 },
    givesDragonSSGear: 1,
  },
  {
    id: 'pack_4000_gems',
    title: 'عرض 4,000 جوهرة',
    price: 15.99,
    currency: 'SAR',
    baseGems: 4000,
    bonusGems: 450,
    freePercent: 11,
    artType: 'chest1',
    artEmoji: '📦',
    artSubEmoji: '💎',
    givesGems: 4450,
    givesWeapons: { atomicBomb: 26 },
    givesDragonSSGear: 1,
  },
  {
    id: 'pack_15000_gems',
    title: 'عرض 15,000 جوهرة',
    price: 59.99,
    currency: 'SAR',
    baseGems: 15000,
    bonusGems: 1800,
    freePercent: 12,
    artType: 'barrel',
    artEmoji: '🛢️',
    artSubEmoji: '💎',
    givesGems: 16800,
    givesWeapons: { atomicBomb: 100 },
    givesDragonSSGear: 2,
  },
  {
    id: 'pack_35000_gems',
    title: 'عرض 35,000 جوهرة',
    price: 119.99,
    currency: 'SAR',
    baseGems: 35000,
    bonusGems: 4800,
    freePercent: 13,
    artType: 'chest2',
    artEmoji: '🗝️',
    artSubEmoji: '💎',
    givesGems: 39800,
    givesWeapons: { atomicBomb: 233 },
    givesDragonSSGear: 2,
  },
  {
    id: 'pack_75000_gems',
    title: 'عرض 75,000 جوهرة',
    price: 210.99,
    currency: 'SAR',
    baseGems: 75000,
    bonusGems: 11000,
    freePercent: 14,
    artType: 'ship',
    artEmoji: '⛵',
    artSubEmoji: '🏴‍☠️',
    givesGems: 86000,
    givesWeapons: { atomicBomb: 500 },
    givesDragonSSGear: 3,
  },
  {
    id: 'pack_165000_gems',
    title: 'عرض 165,000 جوهرة',
    price: 409.99,
    currency: 'SAR',
    baseGems: 165000,
    bonusGems: 26000,
    freePercent: 15,
    artType: 'royal_chest',
    artEmoji: '👑',
    artSubEmoji: '🧭',
    givesGems: 191000,
    givesWeapons: { atomicBomb: 1100 },
    givesDragonSSGear: 4,
  },
];

export const getRechargePackageById = (id: string): RechargePackageSpec | undefined => {
  const cargoPkg = CARGO_SHIP_PACKAGES.find((pkg) => pkg.id === id);
  if (cargoPkg) {
    return cargoPkg;
  }
  if (id === CARGO_SHIPS_BUNDLE.id) {
    return CARGO_SHIPS_BUNDLE;
  }
  return RECHARGE_CATALOG.find((pkg) => pkg.id === id);
};
