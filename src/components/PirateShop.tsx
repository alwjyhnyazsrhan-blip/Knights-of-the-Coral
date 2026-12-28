import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GOLD_COIN_ICON, GEM_ICON, PIRATE_SHOP_BG, WEAPON_SMALL_MISSILE_ICON, WEAPON_MEDIUM_MISSILE_ICON, WEAPON_LARGE_MISSILE_ICON, WEAPON_MEDIA_BOMB_ICON, WEAPON_ATOMIC_BOMB_ICON, SHIP_GUARDIAN_ICON, SHIP_GUARDIAN_BG, FIXER_SMALL_ICON, FIXER_SMALL_BG, FIXER_MEDIUM_ICON, FIXER_MEDIUM_BG, FIXER_LARGE_ICON, FIXER_LARGE_BG, FIXER_LEGENDARY_ICON, FIXER_LEGENDARY_BG, SAILOR_ICON, SAILOR_BG, GOLDEN_HUNTER_ICON, GOLDEN_HUNTER_BG, MARKET_EXPERT_ICON, MARKET_EXPERT_BG, LUCK_PIRATE_ICON, LUCK_PIRATE_BG, SHIP_PILOT_ICON, SHIP_PILOT_BG, SHIP_THIEF_ICON, SHIP_THIEF_BG, CREW_SHOP_ITEMS, WEAPONS_DATA, HARBOR_BACKGROUNDS, HarborBackgroundOption, DEFAULT_BG_THEME, isHarborNightTime, resolveCanonicalHarborBgId, isHarborBackgroundOwned, FISH_FREEZE_CARD_ID, FISH_FREEZE_CARD_ICON, FISH_FREEZE_CARD_GOLD_PRICE, FISH_FREEZE_CARD_GEMS_PRICE } from '../data';
import { CLIENT_BG_SHOP_MARKET } from '../utils/clientThemeAssets';
import { RECHARGE_CATALOG, CARGO_SHIPS_BUNDLE, CARGO_SHIP_FISH, RechargePackageSpec } from '../data/rechargeCatalog';
import { supabase } from '../supabase';
import { getLocalSessionId, getOrCreateDeviceId } from '../services/sessionManager';
import { dispatchUserAccountDeleted } from '../services/supabaseDb';
import {
  dispatchOptimisticFinancialTransaction,
  emitToast,
  isNetworkOnline,
  notifyOfflineBlocked,
} from '../services/financialTransaction';
import { preloadImageBatch } from '../utils/imagePreloader';
import { formatCrewRemainingTime, getCrewExpiryTimestamp, getCrewInventoryQty, getShipCrewExpiryTimestamp, isTimedCrewKey } from '../utils/crewDuration';
import { FishFreshnessState } from '../types';
import { computeFishFreshnessMetrics } from '../utils/fishFreshness';
import { formatFishingCountdown } from '../utils/fishingTimer';
import {
  ManualTransferConfigDTO,
  ManualTransferOrderDTO,
} from '../data/transferTypes';

import rechargeShellGems from '../assets/images/recharge_shell_gems_1787165355968.webp';
import rechargeChestGems from '../assets/images/recharge_chest_gems_1787165366961.webp';
import rechargeBarrelGems from '../assets/images/recharge_barrel_gems_1787165379786.webp';
import rechargeIronChest from '../assets/images/recharge_iron_chest_1787165390766.webp';
import rechargePirateShip from '../assets/images/recharge_pirate_ship_1787165401248.webp';
import rechargeRoyalChest from '../assets/images/recharge_royal_chest_1787165414511.webp';

interface PirateShopProps {
  gold: number;
  setGold: React.Dispatch<React.SetStateAction<number>>;
  gems: number;
  setGems: React.Dispatch<React.SetStateAction<number>>;
  redGems: number;
  setRedGems: React.Dispatch<React.SetStateAction<number>>;
  weapons: Record<string, number>;
  setWeapons: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  crewServices: Record<string, boolean>;
  setCrewServices: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  ships: any[];
  setShips: React.Dispatch<React.SetStateAction<any[]>>;
  bgTheme: string;
  setBgTheme: (theme: string) => void;
  ownedBackgrounds?: string[];
  onPurchaseBackground?: (bg: HarborBackgroundOption) => void;
  profileTheme: string;
  setProfileTheme: (theme: string) => void;
  setActiveTab: (tab: any) => void;
  playerId?: string;
  playerName?: string;
  playerEmail?: string;
  playerLevel: number;
  exp?: number;
  buyShipLevel: (spec: any) => void;
  buyWeaponItem?: (itemId: string, costType: 'gold' | 'blueGems', costValue: number, quantity?: number) => void;
  buyCrewService: (key: string, name: string, price: number, incrementCount?: number, costType?: 'gold' | 'gems', targetShipId?: string, quantity?: number) => void;
  buyShopItem: (type: 'ship' | 'net' | 'engine' | 'gold_pack', costGold: number, costGems: number) => void;
  crewInventory?: Record<string, number>;
  setCrewInventory?: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  crewExpirations?: Record<string, number>;
  timerNow?: number;
  shieldInventory?: Record<string, number>;
  setShieldInventory?: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  fishFreshnessState?: FishFreshnessState | null;
  onActivateFreezeCard?: () => void;
  handlePurchase?: (params: {
    category: 'weapon' | 'crew' | 'shield' | 'ship' | 'service' | 'item';
    itemId: string;
    itemName: string;
    costType: 'gold' | 'gems' | 'blueGems';
    price: number;
    quantity?: number;
    targetShipId?: string;
  }) => Promise<boolean>;
  buyItem?: (params: {
    category: 'weapon' | 'crew' | 'shield' | 'ship' | 'service' | 'item';
    itemId: string;
    itemName: string;
    costType: 'gold' | 'gems' | 'blueGems';
    price: number;
    quantity?: number;
    targetShipId?: string;
  }) => Promise<boolean>;
  confirmUpgradeShip?: (shipId: string, spec: any) => void;
  upgradeTargetSpec?: any;
  setUpgradeTargetSpec?: (spec: any) => void;
}

interface RechargePackage extends RechargePackageSpec {
  image: string;
  theme: {
    btnGrad: string;
    btnBorder: string;
    btnShadow: string;
    tagBg: string;
    tagBorder: string;
    tagText: string;
    cardBorder: string;
    innerGlow: string;
  };
}

const ORDER_STATUS_BADGE: Record<
  'pending' | 'approved' | 'rejected',
  { label: string; bg: string; border: string; color: string }
> = {
  pending: {
    label: '⏳ قيد المراجعة',
    bg: 'rgba(245, 158, 11, 0.2)',
    border: 'rgba(251, 191, 36, 0.7)',
    color: '#fde68a',
  },
  approved: {
    label: '✅ معتمد ومضاف',
    bg: 'rgba(16, 185, 129, 0.2)',
    border: 'rgba(52, 211, 153, 0.75)',
    color: '#6ee7b7',
  },
  rejected: {
    label: '✕ مرفوض',
    bg: 'rgba(239, 68, 68, 0.2)',
    border: 'rgba(248, 113, 113, 0.75)',
    color: '#fca5a5',
  },
};

const RECHARGE_VISUALS: Record<string, { image: string; theme: RechargePackage['theme'] }> = {
  pack_1000_gems: {
    image: rechargeShellGems,
    theme: {
      btnGrad: 'linear-gradient(180deg, #9333ea 0%, #581c87 100%)',
      btnBorder: '#c084fc',
      btnShadow: '0 0 14px rgba(168, 85, 247, 0.5), inset 0 1px 2px rgba(255,255,255,0.4)',
      tagBg: 'rgba(147, 51, 234, 0.25)',
      tagBorder: '#a855f7',
      tagText: '#e9d5ff',
      cardBorder: 'rgba(168, 85, 247, 0.45)',
      innerGlow: 'rgba(168, 85, 247, 0.15)',
    },
  },
  pack_4000_gems: {
    image: rechargeChestGems,
    theme: {
      btnGrad: 'linear-gradient(180deg, #2563eb 0%, #1e3a8a 100%)',
      btnBorder: '#60a5fa',
      btnShadow: '0 0 14px rgba(59, 130, 246, 0.5), inset 0 1px 2px rgba(255,255,255,0.4)',
      tagBg: 'rgba(37, 99, 235, 0.25)',
      tagBorder: '#3b82f6',
      tagText: '#bfdbfe',
      cardBorder: 'rgba(59, 130, 246, 0.45)',
      innerGlow: 'rgba(59, 130, 246, 0.15)',
    },
  },
  pack_15000_gems: {
    image: rechargeBarrelGems,
    theme: {
      btnGrad: 'linear-gradient(180deg, #0284c7 0%, #075985 100%)',
      btnBorder: '#38bdf8',
      btnShadow: '0 0 14px rgba(56, 189, 248, 0.5), inset 0 1px 2px rgba(255,255,255,0.4)',
      tagBg: 'rgba(2, 132, 199, 0.25)',
      tagBorder: '#0ea5e9',
      tagText: '#bae6fd',
      cardBorder: 'rgba(56, 189, 248, 0.45)',
      innerGlow: 'rgba(56, 189, 248, 0.15)',
    },
  },
  pack_35000_gems: {
    image: rechargeIronChest,
    theme: {
      btnGrad: 'linear-gradient(180deg, #059669 0%, #064e3b 100%)',
      btnBorder: '#34d399',
      btnShadow: '0 0 14px rgba(16, 185, 129, 0.5), inset 0 1px 2px rgba(255,255,255,0.4)',
      tagBg: 'rgba(5, 150, 105, 0.25)',
      tagBorder: '#10b981',
      tagText: '#a7f3d0',
      cardBorder: 'rgba(16, 185, 129, 0.45)',
      innerGlow: 'rgba(16, 185, 129, 0.15)',
    },
  },
  pack_75000_gems: {
    image: rechargePirateShip,
    theme: {
      btnGrad: 'linear-gradient(180deg, #ca8a04 0%, #713f12 100%)',
      btnBorder: '#facc15',
      btnShadow: '0 0 14px rgba(234, 179, 8, 0.5), inset 0 1px 2px rgba(255,255,255,0.4)',
      tagBg: 'rgba(202, 138, 4, 0.25)',
      tagBorder: '#eab308',
      tagText: '#fef08a',
      cardBorder: 'rgba(234, 179, 8, 0.45)',
      innerGlow: 'rgba(234, 179, 8, 0.15)',
    },
  },
  pack_165000_gems: {
    image: rechargeRoyalChest,
    theme: {
      btnGrad: 'linear-gradient(180deg, #dc2626 0%, #7f1d1d 100%)',
      btnBorder: '#f87171',
      btnShadow: '0 0 14px rgba(239, 68, 68, 0.5), inset 0 1px 2px rgba(255,255,255,0.4)',
      tagBg: 'rgba(220, 38, 38, 0.25)',
      tagBorder: '#ef4444',
      tagText: '#fecaca',
      cardBorder: 'rgba(239, 68, 68, 0.45)',
      innerGlow: 'rgba(239, 68, 68, 0.15)',
    },
  },
};

const RECHARGE_PACKAGES: RechargePackage[] = RECHARGE_CATALOG.map((pkg) => ({
  ...pkg,
  ...RECHARGE_VISUALS[pkg.id],
}));

const CARGO_SHIPS_PACKAGE: RechargePackage = {
  ...CARGO_SHIPS_BUNDLE,
  image: '/assets/aistudio/ship-coral-1-right.webp',
  theme: {
    btnGrad: 'linear-gradient(180deg, #f59e0b 0%, #b45309 100%)',
    btnBorder: '#fde68a',
    btnShadow: '0 0 22px rgba(245, 158, 11, 0.72), inset 0 1px 0 rgba(255,255,255,0.45)',
    tagBg: 'rgba(168, 85, 247, 0.25)',
    tagBorder: '#c084fc',
    tagText: '#f3e8ff',
    cardBorder: '#eab308',
    innerGlow: 'rgba(234, 179, 8, 0.35)',
  },
};



async function readJsonSafe(resp: Response): Promise<{ ok: boolean; data: any; nonJsonError?: string }> {
  const raw = await resp.text();
  if (!raw || !raw.trim()) {
    return {
      ok: false,
      data: null,
      nonJsonError: `استجابة فارغة من الخادم (HTTP ${resp.status}).`,
    };
  }
  try {
    const parsed = JSON.parse(raw);
    return { ok: true, data: parsed };
  } catch {
    const looksLikeHtml = raw.trimStart().startsWith('<');
    return {
      ok: false,
      data: null,
      nonJsonError: looksLikeHtml
        ? `مسار الخادم /api لم يستجب بصيغة JSON (HTTP ${resp.status}). تأكد من إعداد Vercel Rewrites لـ /api/* وعدم توجيهها إلى index.html.`
        : `استجابة غير صالحة من الخادم (HTTP ${resp.status}).`,
    };
  }
}

const MAX_RECEIPT_FILE_BYTES = 4 * 1024 * 1024; // 4 MB
const ALLOWED_RECEIPT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
]);

async function readReceiptImageFile(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة المختار.'));
    reader.readAsDataURL(file);
  });

  // Optimize large screenshots (> 1.8 MB) so base64 upload stays smoothly within serverless body limits
  if (file.size <= 1.8 * 1024 * 1024) {
    return rawDataUrl;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const imageEl = new Image();
      imageEl.onload = () => resolve(imageEl);
      imageEl.onerror = () => reject(new Error('Image decode failed'));
      imageEl.src = rawDataUrl;
    });

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const compressed = canvas.toDataURL('image/jpeg', 0.85);
    if (compressed && compressed.length < rawDataUrl.length) {
      return compressed;
    }
    return rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}

export default function PirateShop({
  gold,
  setGold,
  gems,
  setGems,
  redGems,
  setRedGems,
  weapons,
  setWeapons,
  crewServices,
  setCrewServices,
  ships,
  setShips,
  bgTheme,
  setBgTheme,
  ownedBackgrounds = [],
  onPurchaseBackground,
  profileTheme,
  setProfileTheme,
  setActiveTab,
  playerLevel,
  buyShipLevel,
  buyWeaponItem,
  buyCrewService,
  buyShopItem,
  crewInventory,
  setCrewInventory,
  crewExpirations = {},
  timerNow,
  shieldInventory,
  setShieldInventory,
  fishFreshnessState = null,
  onActivateFreezeCard,
  handlePurchase,
  buyItem,
  playerId = '',
  playerName = '',
  playerEmail = '',
}: PirateShopProps) {
  const [shopSubTab, setShopSubTab] = useState<
    'defense' | 'hamour' | 'crew_services' | 'backgrounds' | 'recharge'
  >('defense');
  const [hideCards, setHideCards] = useState(false);
  const [payingItem, setPayingItem] = useState<RechargePackage | null>(null);
  const [transferStep, setTransferStep] = useState<'form' | 'submitting' | 'submitted' | 'error'>('form');
  const [transferConfig, setTransferConfig] = useState<ManualTransferConfigDTO | null>(null);
  const [transferConfigLoading, setTransferConfigLoading] = useState(true);
  const [transferConfigError, setTransferConfigError] = useState<string | null>(null);
  const [transferConfigErrorMeta, setTransferConfigErrorMeta] = useState<{
    reasonCode?: string;
    hint?: string;
    httpStatus?: number | null;
    keyMode?: string;
  } | null>(null);
  const [referenceNumber, setReferenceNumber] = useState('');
  const [senderName, setSenderName] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState<string>('');
  const [receiptFileName, setReceiptFileName] = useState<string>('');
  const [receiptFileSize, setReceiptFileSize] = useState<number>(0);
  const [receiptReading, setReceiptReading] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState<ManualTransferOrderDTO | null>(null);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const receiptInputRef = useRef<HTMLInputElement | null>(null);

  const [myOrders, setMyOrders] = useState<ManualTransferOrderDTO[]>([]);
  const [myOrdersError, setMyOrdersError] = useState<string | null>(null);
  const [showMyOrders, setShowMyOrders] = useState(false);
  const [restoreBanner, setRestoreBanner] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [isRestoringOrder, setIsRestoringOrder] = useState(false);

  const playerTokenRef = useRef<{ uid: string; token: string; expiresAt: number } | null>(null);

  const [weaponBuyMultipliers, setWeaponBuyMultipliers] = useState<Record<string, number>>({});
  const [globalWeaponMultiplier, setGlobalWeaponMultiplier] = useState<number>(1);
  const [crewBuyMultipliers, setCrewBuyMultipliers] = useState<Record<string, number>>({});
  const [globalCrewMultiplier, setGlobalCrewMultiplier] = useState<number>(1);

  const filteredRecharge = RECHARGE_PACKAGES;

  const loadTransferConfig = useCallback(async (): Promise<ManualTransferConfigDTO | null> => {
    try {
      setTransferConfigLoading(true);
      setTransferConfigError(null);
      setTransferConfigErrorMeta(null);
      const resp = await fetch('/api/transfer-config');
      const parsed = await readJsonSafe(resp);
      if (!parsed.ok) {
        setTransferConfigError(
          parsed.nonJsonError || `تعذر قراءة بيانات التحويل البنكي (HTTP ${resp.status}).`
        );
        setTransferConfigErrorMeta({ httpStatus: resp.status });
        return null;
      }
      const data = parsed.data;
      if (resp.ok && data?.success && data?.config) {
        setTransferConfig(data.config);
        return data.config as ManualTransferConfigDTO;
      }
      setTransferConfigError(data?.error || `تعذر تحميل بيانات التحويل البنكي (HTTP ${resp.status}).`);
      setTransferConfigErrorMeta({
        reasonCode: typeof data?.reasonCode === 'string' ? data.reasonCode : undefined,
        hint: typeof data?.hint === 'string' ? data.hint : undefined,
        httpStatus: typeof data?.httpStatus === 'number' ? data.httpStatus : resp.status,
        keyMode: typeof data?.keyMode === 'string' ? data.keyMode : undefined,
      });
      return null;
    } catch (err: any) {
      setTransferConfigError(
        err?.message ? `تعذر الاتصال بالخادم: ${err.message}` : 'تعذر الاتصال بالخادم لتحميل بيانات التحويل.'
      );
      setTransferConfigErrorMeta({ reasonCode: 'NETWORK_ERROR' });
      return null;
    } finally {
      setTransferConfigLoading(false);
    }
  }, []);

  const ensurePlayerAuthToken = useCallback(async (): Promise<{
    token: string | null;
    error?: string;
  }> => {
    const cleanUid = playerId.trim();
    if (!cleanUid) {
      return { token: null, error: '⚠️ يجب تسجيل الدخول بحسابك أولاً.' };
    }

    const cached = playerTokenRef.current;
    if (cached && cached.uid === cleanUid && cached.expiresAt - Date.now() > 60_000) {
      return { token: cached.token };
    }

    // Try native Supabase Auth session token first if present
    try {
      const { data: supaSessionData } = await supabase.auth.getSession();
      const supaToken = supaSessionData?.session?.access_token;
      if (supaToken) {
        return { token: supaToken };
      }
    } catch {
      // Ignore Supabase Auth lookup error and fall back to Supabase player-session exchange
    }

    try {
      const resp = await fetch('/api/auth/player-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: cleanUid,
          sessionId: getLocalSessionId() || '',
          deviceId: getOrCreateDeviceId(),
          email: playerEmail.trim().toLowerCase(),
          name: playerName.trim(),
        }),
      });
      const parsed = await readJsonSafe(resp);
      if (!parsed.ok) {
        return {
          token: null,
          error:
            parsed.nonJsonError ||
            `تعذر إنشاء جلسة التحويل من الخادم (HTTP ${resp.status}).`,
        };
      }
      const data = parsed.data;
      if (
        (resp.status === 401 || resp.status === 404) &&
        (data?.code === 'USER_DELETED' || data?.accountDeleted === true)
      ) {
        playerTokenRef.current = null;
        dispatchUserAccountDeleted(cleanUid, data?.error);
        return {
          token: null,
          error: data?.error || 'تم حذف هذا الحساب من قاعدة البيانات.',
        };
      }
      if (!resp.ok || !data?.success || !data?.playerToken) {
        return {
          token: null,
          error:
            data?.error ||
            `تعذر التحقق من حساب اللاعب في Supabase (HTTP ${resp.status}).`,
        };
      }

      const token = String(data.playerToken);
      const expiresAt =
        typeof data.expiresAt === 'number' ? data.expiresAt : Date.now() + 20 * 60 * 60 * 1000;
      playerTokenRef.current = { uid: cleanUid, token, expiresAt };
      return { token };
    } catch (err: any) {
      return {
        token: null,
        error: err?.message
          ? `تعذر الاتصال بالخادم للتحقق من الجلسة: ${err.message}`
          : 'تعذر الاتصال بالخادم للتحقق من الجلسة.',
      };
    }
  }, [playerEmail, playerId, playerName]);

  const handleDeletedAccountApiResponse = useCallback(
    (resp: Response, data: any): boolean => {
      if (
        (resp.status === 401 || resp.status === 404) &&
        (data?.code === 'USER_DELETED' || data?.accountDeleted === true)
      ) {
        playerTokenRef.current = null;
        dispatchUserAccountDeleted(playerId.trim() || null, data?.error);
        return true;
      }
      return false;
    },
    [playerId]
  );

  const loadMyOrders = useCallback(async (): Promise<ManualTransferOrderDTO[]> => {
    const cleanUid = playerId.trim();
    if (!cleanUid) {
      setMyOrders([]);
      setMyOrdersError(null);
      return [];
    }
    try {
      setMyOrdersError(null);
      const authRes = await ensurePlayerAuthToken();
      if (!authRes.token) {
        setMyOrdersError(authRes.error || 'تعذر التحقق من جلسة اللاعب.');
        return [];
      }
      const resp = await fetch('/api/transfer-orders/my', {
        headers: {
          Authorization: `Bearer ${authRes.token}`,
        },
      });
      if (resp.status === 401) {
        playerTokenRef.current = null;
      }
      const parsed = await readJsonSafe(resp);
      if (!parsed.ok) {
        setMyOrdersError(parsed.nonJsonError || `تعذر جلب الطلبات (HTTP ${resp.status}).`);
        return [];
      }
      const data = parsed.data;
      if (handleDeletedAccountApiResponse(resp, data)) {
        setMyOrders([]);
        setMyOrdersError(data?.error || 'تم حذف هذا الحساب من قاعدة البيانات.');
        return [];
      }
      if (resp.ok && data?.success && Array.isArray(data.orders)) {
        setMyOrders(data.orders);
        return data.orders as ManualTransferOrderDTO[];
      }
      setMyOrdersError(data?.error || `تعذر جلب سجل طلباتك (HTTP ${resp.status}).`);
      return [];
    } catch (err: any) {
      setMyOrdersError(
        err?.message ? `تعذر الاتصال بالخادم: ${err.message}` : 'تعذر الاتصال بالخادم لجلب الطلبات.'
      );
      return [];
    }
  }, [ensurePlayerAuthToken, handleDeletedAccountApiResponse, playerId]);

  const syncAccountFromServer = useCallback(async (): Promise<{ synced: boolean; newGems?: number }> => {
    if (!playerId.trim()) return { synced: false };
    try {
      const authRes = await ensurePlayerAuthToken();
      if (!authRes.token) return { synced: false };
      const resp = await fetch('/api/db/user', {
        headers: {
          Authorization: `Bearer ${authRes.token}`,
        },
      });
      const parsed = await readJsonSafe(resp);
      const data = parsed.ok ? parsed.data : {};
      if (handleDeletedAccountApiResponse(resp, data)) {
        return { synced: false };
      }
      if (!resp.ok || !data?.success || !data?.user) {
        return { synced: false };
      }
      const userObj = data.user;
      if (typeof userObj.gems === 'number') {
        setGems(userObj.gems);
      }
      const pd = userObj.playerData && typeof userObj.playerData === 'object' ? userObj.playerData : userObj;
      if (pd) {
        if (pd.weapons && typeof pd.weapons === 'object') setWeapons(pd.weapons);
        if (pd.crewInventory && typeof pd.crewInventory === 'object' && setCrewInventory) {
          setCrewInventory(pd.crewInventory);
        }
        if (pd.crewServices && typeof pd.crewServices === 'object') {
          setCrewServices(pd.crewServices);
        }
        if (Array.isArray(pd.ships) && pd.ships.length > 0) {
          setShips(pd.ships);
        }
      }
      return {
        synced: true,
        newGems: typeof userObj.gems === 'number' ? userObj.gems : undefined,
      };
    } catch {
      return { synced: false };
    }
  }, [ensurePlayerAuthToken, handleDeletedAccountApiResponse, playerId, setCrewInventory, setCrewServices, setGems, setShips, setWeapons]);

  useEffect(() => {
    void loadTransferConfig();
    void loadMyOrders();
  }, [loadTransferConfig, loadMyOrders]);

  useEffect(() => {
    preloadImageBatch([PIRATE_SHOP_BG, GOLD_COIN_ICON, FISH_FREEZE_CARD_ICON], 3, 'auto');
  }, []);

  const handleCopyText = async (fieldKey: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(fieldKey);
      emitToast('✅ تم النسخ إلى الحافظة بنجاح', 'success');
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === fieldKey ? null : prev));
      }, 2000);
    } catch {
      emitToast('تعذر النسخ التلقائي — يمكنك تحديد النص ونسخه يدوياً.', 'info');
    }
  };

  const handlePay = async (pkg: RechargePackage) => {
    if (!isNetworkOnline()) {
      notifyOfflineBlocked(`طلب باقة ${pkg.title || 'الشحن'}`);
      return;
    }
    setPayingItem(pkg);
    setTransferError(null);
    setSubmittedOrder(null);
    setReferenceNumber('');
    setSenderName('');
    setProofNote('');
    setReceiptDataUrl('');
    setReceiptFileName('');
    setReceiptFileSize(0);
    if (receiptInputRef.current) {
      receiptInputRef.current.value = '';
    }

    if (!playerId.trim()) {
      setTransferError('⚠️ يجب تسجيل الدخول بحسابك أولاً لإرسال طلب التحويل وربطه بحسابك.');
      setTransferStep('error');
      return;
    }

    setTransferStep('form');
    if (!transferConfig) {
      void loadTransferConfig();
    }
  };

  const clearReceiptSelection = () => {
    setReceiptDataUrl('');
    setReceiptFileName('');
    setReceiptFileSize(0);
    if (receiptInputRef.current) {
      receiptInputRef.current.value = '';
    }
  };

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const mimeLower = String(file.type || '').toLowerCase();
    if (!mimeLower.startsWith('image/') || mimeLower === 'image/svg+xml' || (mimeLower && !ALLOWED_RECEIPT_MIME_TYPES.has(mimeLower))) {
      clearReceiptSelection();
      setTransferError('⚠️ يرجى اختيار ملف صورة صالح لإيصال التحويل (JPG أو PNG أو WEBP).');
      return;
    }

    if (file.size > MAX_RECEIPT_FILE_BYTES) {
      clearReceiptSelection();
      setTransferError('⚠️ حجم صورة الإيصال يتجاوز الحد الأقصى المسموح به (4 ميجابايت). يرجى اختيار صورة أصغر.');
      return;
    }

    try {
      setReceiptReading(true);
      setTransferError(null);
      const dataUrl = await readReceiptImageFile(file);
      if (!dataUrl || !dataUrl.startsWith('data:image/')) {
        throw new Error('تعذر قراءة صورة الإيصال المختارة.');
      }
      setReceiptDataUrl(dataUrl);
      setReceiptFileName(file.name);
      setReceiptFileSize(file.size);
    } catch (err: any) {
      clearReceiptSelection();
      setTransferError(err?.message || '⚠️ تعذر تجهيز صورة الإيصال.');
    } finally {
      setReceiptReading(false);
    }
  };

  const handleSubmitTransferOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingItem) return;
    if (!isNetworkOnline()) {
      notifyOfflineBlocked('إرسال طلب التحويل المباشر');
      return;
    }
    if (!playerId.trim()) {
      setTransferError('⚠️ يجب تسجيل الدخول بحسابك أولاً.');
      return;
    }

    const cleanRef = referenceNumber.trim();
    if (cleanRef.length > 0 && cleanRef.length < 4) {
      setTransferError('⚠️ إذا أدخلت رقم المرجع، فيجب أن يكون 4 أحرف أو أرقام على الأقل (أو اتركه فارغاً).');
      return;
    }

    if (!receiptDataUrl) {
      setTransferError('⚠️ يرجى إرفاق صورة إيصال التحويل أولاً قبل إرسال الطلب.');
      return;
    }

    setTransferStep('submitting');
    setTransferError(null);

    try {
      const authRes = await ensurePlayerAuthToken();
      if (!authRes.token) {
        setTransferError(authRes.error || '⚠️ تعذر التحقق من جلسة اللاعب في Supabase.');
        setTransferStep('form');
        return;
      }

      const resp = await fetch('/api/transfer-orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authRes.token}`,
        },
        body: JSON.stringify({
          packageId: payingItem.id,
          referenceNumber: cleanRef,
          senderName: senderName.trim(),
          proofNote: proofNote.trim(),
          receiptImage: receiptDataUrl
            ? {
                dataUrl: receiptDataUrl,
                fileName: receiptFileName || 'receipt.jpg',
              }
            : undefined,
        }),
      });
      if (resp.status === 401) {
        playerTokenRef.current = null;
      }
      const parsed = await readJsonSafe(resp);
      if (!parsed.ok) {
        setTransferError(
          parsed.nonJsonError || `تعذر تسجيل طلب التحويل (HTTP ${resp.status}).`
        );
        setTransferStep('form');
        return;
      }

      const data = parsed.data;
      if (handleDeletedAccountApiResponse(resp, data)) {
        setTransferError(data?.error || 'تم حذف هذا الحساب من قاعدة البيانات.');
        setTransferStep('form');
        return;
      }
      if (!resp.ok || !data?.success || !data?.order) {
        const serverMessage =
          typeof data?.error === 'string' && data.error.trim()
            ? data.error.trim()
            : `تعذر تسجيل طلب التحويل (HTTP ${resp.status}).`;
        setTransferError(serverMessage);
        setTransferStep('form');
        return;
      }

      setSubmittedOrder(data.order as ManualTransferOrderDTO);
      setTransferStep('submitted');
      clearReceiptSelection();
      setShowMyOrders(true);
      void loadMyOrders();
      emitToast('✅ تم إرسال طلب التحويل بحالة قيد المراجعة', 'success');
    } catch (err: any) {
      setTransferError(
        err?.message
          ? `❌ تعذر الاتصال بالخادم لإرسال الطلب: ${err.message}`
          : '❌ تعذر الاتصال بالخادم لإرسال الطلب. يرجى المحاولة مجدداً.'
      );
      setTransferStep('form');
    }
  };

  const handleRestorePurchases = async () => {
    if (!isNetworkOnline()) {
      notifyOfflineBlocked('تحديث حالة الطلبات والرصيد');
      return;
    }
    if (!playerId.trim()) {
      setRestoreBanner({
        type: 'error',
        message: '⚠️ يجب تسجيل الدخول بحسابك أولاً لمراجعة طلباتك وتحديث الرصيد.',
      });
      return;
    }
    try {
      setIsRestoringOrder(true);
      const [ordersList, syncRes] = await Promise.all([loadMyOrders(), syncAccountFromServer()]);
      const pendingCount = ordersList.filter((o) => o.status === 'pending').length;
      const approvedCount = ordersList.filter((o) => o.status === 'approved').length;

      if (ordersList.length === 0) {
        setRestoreBanner({
          type: 'info',
          message: syncRes.synced
            ? 'تم تحديث رصيدك من الخادم. لا توجد طلبات تحويل مسجلة لهذا الحساب حالياً.'
            : 'لا توجد طلبات تحويل مسجلة لهذا الحساب حالياً.',
        });
      } else {
        setShowMyOrders(true);
        setRestoreBanner({
          type: approvedCount > 0 ? 'success' : 'info',
          message: `تم تحديث حالة الطلبات والرصيد: لديك ${approvedCount} طلب معتمد و ${pendingCount} طلب قيد المراجعة.`,
        });
      }
    } finally {
      setIsRestoringOrder(false);
    }
  };


  const buyBackground = (bg: HarborBackgroundOption) => {
    if (onPurchaseBackground) {
      onPurchaseBackground(bg);
      return;
    }
    const activeBgId = resolveCanonicalHarborBgId(bgTheme);
    if (activeBgId === bg.id) {
      emitToast(`ℹ️ خلفية [${bg.title}] مجهزة حالياً بالفعل.`, 'info');
      return;
    }
    const priceGems = Math.max(0, Number(bg.priceGems) || 0);
    const priceGold = Math.max(0, Number(bg.priceGold) || 0);
    const isOwned = isHarborBackgroundOwned(bg, ownedBackgrounds);
    if (isOwned) {
      setBgTheme(bg.id);
      emitToast(`✨ تم تبديل خلفية الميناء إلى [${bg.title}] بنجاح!`, 'success');
      return;
    }
    if (!isNetworkOnline()) {
      notifyOfflineBlocked(`شراء وتجهيز خلفية [${bg.title}]`);
      return;
    }
    if (priceGems > 0) {
      if (gems < priceGems) {
        emitToast(`⚠️ الجواهر غير كافية! تحتاج إلى ${priceGems.toLocaleString()} 💎 جوهرة.`, 'error');
        return;
      }
      dispatchOptimisticFinancialTransaction({
        gemsDelta: -priceGems,
        bgTheme: bg.id,
        reason: `شراء وتجهيز خلفية ${bg.title}`,
        onOptimisticApply: () => {
          setGems((prev) => Math.max(0, prev - priceGems));
          setBgTheme(bg.id);
          emitToast(`🎉 تم شراء وتجهيز خلفية [${bg.title}] مقابل ${priceGems.toLocaleString()} جوهرة!`, 'success');
        },
      });
      return;
    }
    if (gold < priceGold) {
      emitToast(`⚠️ الذهب غير كافٍ! تحتاج إلى ${priceGold.toLocaleString()} 🪙 ذهب.`, 'error');
      return;
    }

    dispatchOptimisticFinancialTransaction({
      goldDelta: -priceGold,
      bgTheme: bg.id,
      reason: `شراء وتجهيز خلفية ${bg.title}`,
      onOptimisticApply: () => {
        setGold((prev) => Math.max(0, prev - priceGold));
        setBgTheme(bg.id);
        emitToast(`🎉 تم شراء وتجهيز خلفية [${bg.title}] بنجاح!`, 'success');
      },
    });
  };

  const getRewardChipStyle = (label: string) => {
    let borderColor = '#0ea5e9';
    let bgColor = 'rgba(14, 165, 233, 0.1)';
    let textColor = '#38bdf8';

    if (label.includes('جوهرة') || label.includes('💎')) {
      borderColor = '#06b6d4';
      bgColor = 'rgba(6, 182, 212, 0.1)';
      textColor = '#22d3ee';
    } else if (label.includes('إطار') || label.includes('لوحة') || label.includes('فقاعة') || label.includes('بطاقة')) {
      borderColor = '#ec4899';
      bgColor = 'rgba(236, 72, 153, 0.12)';
      textColor = '#f472b6';
    } else if (label.includes('نووية') || label.includes('قنبلة') || label.includes('صاروخ')) {
      borderColor = '#f97316';
      bgColor = 'rgba(249, 115, 22, 0.1)';
      textColor = '#fb923c';
    } else if (label.includes('درع') || label.includes('مضاد')) {
      borderColor = '#a855f7';
      bgColor = 'rgba(168, 85, 247, 0.1)';
      textColor = '#c084fc';
    } else if (label.includes('حظ') || label.includes('سارق') || label.includes('شرطي') || label.includes('تاجر')) {
      borderColor = '#10b981';
      bgColor = 'rgba(16, 185, 129, 0.1)';
      textColor = '#34d399';
    }

    return {
      border: `1.5px solid ${borderColor}`,
      background: bgColor,
      color: textColor,
      borderRadius: '6px',
      padding: '4px 8px',
      fontSize: '11px',
      fontWeight: 'bold' as const,
      display: 'flex',
      alignItems: 'center',
      gap: '4px',
      whiteSpace: 'nowrap' as const,
    };
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        background: 'radial-gradient(circle at 50% 0%, #0d3d43 0%, #062125 55%, #041517 100%)',
        color: '#e6faf7',
        fontFamily: 'Tajawal, sans-serif',
        direction: 'rtl',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Full-bleed Coral Citadel bazaar backdrop (always visible behind translucent UI cards) */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `linear-gradient(180deg, rgba(4, 21, 23, ${hideCards ? '0.08' : '0.62'}) 0%, rgba(4, 21, 23, ${hideCards ? '0.2' : '0.84'}) 100%), url(${CLIENT_BG_SHOP_MARKET})`,
          backgroundPosition: 'center top',
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat',
          opacity: 1,
          filter: hideCards ? 'brightness(1.08) contrast(1.05)' : 'brightness(0.95) saturate(1.05)',
          pointerEvents: 'none',
          zIndex: 0,
          transition: 'all 0.25s ease',
        }}
      />

      {/* Top Store Header Bar — Coral Citadel emerald-obsidian & brushed rose-copper */}
      <div
        style={{
          position: 'relative',
          zIndex: 20,
          width: '100%',
          background: 'linear-gradient(180deg, rgba(6, 30, 34, 0.94) 0%, rgba(4, 21, 23, 0.92) 100%)',
          borderBottom: '1.5px solid rgba(45, 212, 191, 0.45)',
          boxShadow: '0 6px 20px rgba(0,0,0,0.6)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          padding: '10px 14px',
          direction: 'ltr',
          flexShrink: 0,
          boxSizing: 'border-box',
        }}
      >
        {/* Left Side: Close Button + Toggle Eye Button + Protected Admin Review Button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            onClick={() => setActiveTab('harbor')}
            title="إغلاق المتجر"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: 'linear-gradient(180deg, #f07c4a 0%, #c2410c 100%)',
              border: '1.5px solid #ffd5bd',
              boxShadow: '0 4px 12px rgba(240, 124, 74, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              fontSize: '16px',
              fontWeight: '900',
              cursor: 'pointer',
              flexShrink: 0,
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.transform = 'scale(1.08)';
              e.currentTarget.style.boxShadow = '0 0 16px rgba(250, 204, 21, 0.7)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.boxShadow = '0 0 10px rgba(234, 179, 8, 0.5), inset 0 0 6px rgba(234, 179, 8, 0.4), 0 4px 10px rgba(0,0,0,0.85)';
            }}
          >
            ✕
          </button>

          {/* Toggle Eye Button to Hide/Show Cards & View Full Monster Art */}
          <button
            onClick={() => setHideCards(prev => !prev)}
            title={hideCards ? "إظهار البطاقات والقوائم" : "إخفاء البطاقات لرؤية المشهد بالكامل"}
            style={{
              height: '38px',
              padding: '0 14px',
              borderRadius: '20px',
              background: hideCards
                ? 'linear-gradient(180deg, #0284c7 0%, #0369a1 100%)'
                : 'rgba(15, 23, 42, 0.9)',
              border: hideCards ? '2px solid #38bdf8' : '2px solid rgba(234, 179, 8, 0.75)',
              boxShadow: hideCards ? '0 0 14px rgba(56, 189, 248, 0.85)' : '0 2px 10px rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: hideCards ? '#ffffff' : '#fde047',
              fontSize: '13px',
              fontWeight: '900',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              whiteSpace: 'nowrap',
            }}
          >
            <span>{hideCards ? '👁️ إظهار البطاقات' : '👁️ إخفاء البطاقات'}</span>
          </button>
        </div>

        {/* Center: Majestic 3D Title "متجر الأعماق" */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            userSelect: 'none',
            flex: '1 1 180px',
            minWidth: '150px',
            padding: '0 8px',
            direction: 'rtl',
          }}
        >
          {/* Crown with Trident Tips */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              fontSize: '15px',
              filter: 'drop-shadow(0 2px 8px rgba(250, 204, 21, 0.9))',
              marginBottom: '-2px',
            }}
          >
            <span style={{ fontSize: '11px', color: '#fde047' }}>🔱</span>
            <span>👑</span>
            <span style={{ fontSize: '11px', color: '#fde047' }}>🔱</span>
          </div>

          {/* 3D Metallic Title Text */}
          <h1
            style={{
              margin: 0,
              fontSize: 'clamp(19px, 3.2vw, 26px)',
              fontWeight: '900',
              fontFamily: "'Readex Pro', 'Tajawal', sans-serif",
              background: 'linear-gradient(180deg, #fff5ee 0%, #ffd5bd 38%, #f07c4a 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.9)) drop-shadow(0 0 14px rgba(45, 212, 191, 0.45))',
              letterSpacing: '0.4px',
              lineHeight: 1.15,
              whiteSpace: 'nowrap',
            }}
          >
            سوق أسطول الظلام
          </h1>

          {/* Slogan Subtitle */}
          <div
            style={{
              fontSize: 'clamp(10px, 1.8vw, 12px)',
              fontWeight: 'bold',
              color: '#99f6e4',
              textShadow: '0 1px 4px rgba(0,0,0,0.95)',
              whiteSpace: 'nowrap',
              fontFamily: 'Tajawal, sans-serif',
            }}
          >
            عتاد القلعة وسفن الأسطول الإمبراطوري
          </div>
        </div>

        {/* Right Side: Currency Badges (Gems and Gold) */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            gap: '6px',
            alignItems: 'center',
            flexShrink: 0,
            direction: 'ltr',
          }}
        >
          {/* Gems Pill */}
          <div
            style={{
              background: 'linear-gradient(180deg, rgba(6, 30, 34, 0.94) 0%, rgba(4, 21, 23, 0.98) 100%)',
              border: '1.5px solid #2dd4bf',
              borderRadius: '10px',
              padding: '4px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: 'inset 0 0 8px rgba(0,0,0,0.7), 0 2px 8px rgba(0,0,0,0.6)',
            }}
          >
            <span style={{ fontSize: '15px', filter: 'drop-shadow(0 0 4px rgba(45, 212, 191, 0.7))' }}>💎</span>
            <span style={{ color: '#e6faf7', fontSize: '13.5px', fontWeight: 'bold', letterSpacing: '0.3px', fontFamily: 'Tajawal, sans-serif' }}>
              {gems.toLocaleString()}
            </span>
          </div>

          {/* Gold Pill with '+' recharge button */}
          <div
            style={{
              background: 'linear-gradient(180deg, rgba(6, 30, 34, 0.94) 0%, rgba(4, 21, 23, 0.98) 100%)',
              border: '1.5px solid #f07c4a',
              borderRadius: '10px',
              padding: '4px 6px 4px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: 'inset 0 0 8px rgba(0,0,0,0.7), 0 2px 8px rgba(0,0,0,0.6)',
            }}
          >
            <img
              src={GOLD_COIN_ICON}
              alt="ذهب"
              width={18}
              height={18}
              loading="eager"
              decoding="async"
              style={{ width: '18px', height: '18px', objectFit: 'contain', filter: 'drop-shadow(0 0 4px rgba(250, 204, 21, 0.6))' }}
            />
            <span style={{ color: '#ffffff', fontSize: '13.5px', fontWeight: 'bold', letterSpacing: '0.3px', fontFamily: 'Cairo, sans-serif' }}>
              {gold.toLocaleString()}
            </span>
            <button
              onClick={() => setShopSubTab('recharge')}
              title="شحن الجواهر"
              style={{
                background: 'linear-gradient(180deg, #ca8a04 0%, #854d0e 100%)',
                border: '1px solid #fde047',
                borderRadius: '5px',
                width: '21px',
                height: '21px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontSize: '13px',
                fontWeight: '900',
                cursor: 'pointer',
                boxShadow: '0 1px 4px rgba(0,0,0,0.5)',
              }}
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* Main Top Horizontal Tabs (سفن الشحن | أسلحة | طواقم | خلفيات | شحن) */}
      <div
        style={{
          position: 'relative',
          zIndex: 15,
          background: 'rgba(4, 21, 23, 0.88)',
          borderBottom: '1.5px solid rgba(45, 212, 191, 0.4)',
          backdropFilter: 'blur(8px)',
          padding: '10px 12px',
          display: 'flex',
          gap: '8px',
          overflowX: 'auto',
          whiteSpace: 'nowrap',
          justifyContent: 'flex-start',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
        {[
          { key: 'defense', label: 'سفن الشحن', activeColor: '#2dd4bf', activeEnd: '#0f766e' },
          { key: 'hamour', label: 'أسلحة', activeColor: '#f07c4a', activeEnd: '#9a3412' },
          { key: 'crew_services', label: 'طواقم', activeColor: '#34d399', activeEnd: '#047857' },
          { key: 'backgrounds', label: 'خلفيات', activeColor: '#38bdf8', activeEnd: '#0369a1' },
          { key: 'recharge', label: 'شحن', activeColor: '#fb7185', activeEnd: '#9f1239' },
        ].map(tab => {
          const isActive = shopSubTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => {
                setShopSubTab(tab.key as any);
                if (hideCards) setHideCards(false);
              }}
              style={{
                flex: '1 0 auto',
                background: isActive
                  ? `linear-gradient(180deg, ${tab.activeColor} 0%, ${tab.activeEnd} 100%)`
                  : 'rgba(7, 36, 41, 0.86)',
                color: isActive ? '#041517' : '#ccfbf1',
                border: isActive ? '2px solid #e6faf7' : '1.5px solid rgba(45, 212, 191, 0.35)',
                borderRadius: '12px',
                padding: '10px 18px',
                fontSize: '22px',
                fontWeight: '900',
                fontFamily: "'Tajawal', 'Readex Pro', sans-serif",
                letterSpacing: '0.2px',
                textShadow: isActive ? 'none' : '0 1px 4px rgba(0, 0, 0, 0.85)',
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: isActive
                  ? `0 4px 16px ${tab.activeColor}66, inset 0 1px 0 rgba(255,255,255,0.45)`
                  : '0 2px 8px rgba(0, 0, 0, 0.35)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Container View Area */}
      <div
        style={{
          position: 'relative',
          zIndex: 5,
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          overscrollBehaviorX: 'none',
          touchAction: 'pan-y',
          padding: '14px 16px',
          paddingBottom: '110px',
          background: 'transparent',
        }}
      >
        {/* Full View Mode Notification (When user clicks Hide Cards) */}
        {hideCards ? (
          <div
            style={{
              height: '80vh',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'flex-end',
              paddingBottom: '40px',
              textAlign: 'center',
              pointerEvents: 'auto',
            }}
          >
            <div
              style={{
                background: 'rgba(3, 10, 24, 0.82)',
                border: '1.5px solid rgba(56, 189, 248, 0.5)',
                borderRadius: '16px',
                padding: '14px 22px',
                boxShadow: '0 8px 30px rgba(0,0,0,0.8), 0 0 20px rgba(56, 189, 248, 0.3)',
                maxWidth: '380px',
              }}
            >
              <div style={{ fontSize: '24px', marginBottom: '6px' }}>🔱 👑 🔱</div>
              <div style={{ fontSize: '15px', fontWeight: '900', color: '#e0f2fe', marginBottom: '4px' }}>
                وحش وسيد الأعماق الأسطوري
              </div>
              <div style={{ fontSize: '11.5px', color: '#93c5fd', marginBottom: '12px' }}>
                تم إخفاء جميع البطاقات لتستمتع برؤية الخلفية والوحش بكامل تفاصيلها.
              </div>
              <button
                onClick={() => setHideCards(false)}
                style={{
                  background: 'linear-gradient(180deg, #eab308 0%, #ca8a04 100%)',
                  color: '#000',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '8px 18px',
                  fontSize: '12px',
                  fontWeight: '900',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(234, 179, 8, 0.5)',
                }}
              >
                👁️ إظهار البطاقات والمتجر الآن
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Coral Citadel Shop Hero Banner */}
            <div
              style={{
                position: 'relative',
                width: '100%',
                maxWidth: '920px',
                height: 'clamp(160px, 24vw, 240px)',
                margin: '0 auto 18px',
                borderRadius: '22px',
                overflow: 'hidden',
                border: '2px solid rgba(240, 124, 74, 0.72)',
                boxShadow: '0 14px 36px rgba(0, 0, 0, 0.72), 0 0 24px rgba(45, 212, 191, 0.2)',
                backgroundImage: `url(${PIRATE_SHOP_BG})`,
                backgroundPosition: 'center center',
                backgroundSize: 'cover',
                backgroundRepeat: 'no-repeat',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                paddingBottom: '18px',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'linear-gradient(180deg, rgba(4, 21, 23, 0.18) 0%, rgba(4, 21, 23, 0.85) 100%)',
                  pointerEvents: 'none',
                }}
              />
              <div style={{ position: 'relative', zIndex: 1, textAlign: 'center' }}>
                <div style={{ fontSize: '28px', fontWeight: 900, color: '#ffd5bd', fontFamily: 'Readex Pro, Tajawal, sans-serif', textShadow: '0 3px 10px rgba(0,0,0,0.9)' }}>
                  سوق أسطول الظلام
                </div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#99f6e4' }}>
                  تجهيزات الأسطول والأسلحة والطاقم والمظاهر البحرية
                </div>
              </div>
            </div>
        {/* ==================== 1. TAB: سفن الشحن (Cargo Ships Bundle - 70 SAR) ==================== */}
        {shopSubTab === 'defense' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            {/* Top Banner & Price Header */}
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(24, 14, 52, 0.94) 0%, rgba(44, 16, 68, 0.94) 55%, rgba(62, 28, 12, 0.94) 100%)',
                border: '2.5px solid #eab308',
                borderRadius: '22px',
                padding: '22px 24px',
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.78), 0 0 28px rgba(234, 179, 8, 0.28)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: '12px',
              }}
            >
              <div
                style={{
                  fontSize: '34px',
                  fontWeight: '900',
                  color: '#fef08a',
                  textShadow: '0 3px 10px rgba(0,0,0,0.9)',
                  lineHeight: 1.25,
                }}
              >
                🚢 أسطول سفن الشحن الأسطوري (3 سفن + هدايا)
              </div>
              <div
                style={{
                  fontSize: '23px',
                  fontWeight: '800',
                  color: '#e9d5ff',
                  lineHeight: 1.45,
                }}
              >
                امتلك السفن الثلاث دفعة واحدة مع 2,000 مجوهرة وطاقم كامل لرفع الصيد والأرباح إلى أقصى حد
              </div>
              <button
                type="button"
                onClick={() => handlePay(CARGO_SHIPS_PACKAGE)}
                style={{
                  marginTop: '6px',
                  width: '100%',
                  maxWidth: '580px',
                  background: 'linear-gradient(180deg, #f59e0b 0%, #b45309 100%)',
                  color: '#ffffff',
                  border: '2.5px solid #fde68a',
                  borderRadius: '16px',
                  padding: '16px 26px',
                  fontSize: '27px',
                  fontWeight: '900',
                  fontFamily: 'Cairo, sans-serif',
                  cursor: 'pointer',
                  boxShadow: '0 8px 24px rgba(245, 158, 11, 0.55), inset 0 2px 0 rgba(255,255,255,0.45)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px',
                  flexWrap: 'wrap',
                  transition: 'transform 0.15s ease',
                  textShadow: '0 2px 6px rgba(0,0,0,0.45)',
                }}
              >
                <span>🏦 طلب الباقة عبر التحويل المباشر</span>
                <span>—</span>
                <span style={{ color: '#fef08a' }}>{CARGO_SHIPS_PACKAGE.price} ر.س</span>
              </button>
              <div style={{ fontSize: '17px', color: '#fde68a', fontWeight: '700' }}>
                تُضاف السفن الثلاث والجواهر والهدايا لحسابك فور التحقق من التحويل واعتماد الطلب من الإدارة.
              </div>
            </div>

            {/* 3 Cargo Ships Showcase */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '18px' }}>
              {(CARGO_SHIPS_BUNDLE.givesCargoShips || []).map((shipSpec, idx) => (
                <div
                  key={shipSpec.image}
                  style={{
                    background: 'linear-gradient(180deg, rgba(16, 12, 34, 0.94) 0%, rgba(8, 6, 20, 0.98) 100%)',
                    border: `2.5px solid ${shipSpec.accentColor}`,
                    borderRadius: '22px',
                    padding: '18px 14px 20px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    boxShadow: `0 10px 26px rgba(0, 0, 0, 0.78), 0 0 20px ${shipSpec.accentColor}40`,
                    position: 'relative',
                  }}
                >
                  <div
                    style={{
                      fontSize: '20px',
                      fontWeight: '900',
                      color: shipSpec.accentColor,
                      marginBottom: '8px',
                    }}
                  >
                    سفينة الشحن {idx + 1}
                  </div>

                  <div
                    style={{
                      width: '100%',
                      height: '230px',
                      borderRadius: '16px',
                      background: `radial-gradient(circle at 50% 55%, ${shipSpec.accentColor}30 0%, rgba(7, 10, 22, 0.72) 72%)`,
                      border: `1.5px solid ${shipSpec.accentColor}55`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '10px',
                      marginBottom: '14px',
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={shipSpec.image}
                      alt={shipSpec.name}
                      loading="eager"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain',
                        filter: `drop-shadow(0 8px 18px ${shipSpec.accentColor}75)`,
                      }}
                    />
                  </div>

                  <div
                    style={{
                      fontSize: '25px',
                      fontWeight: '900',
                      color: '#ffffff',
                      marginBottom: '8px',
                      textShadow: '0 2px 6px rgba(0,0,0,0.9)',
                    }}
                  >
                    {shipSpec.name}
                  </div>

                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      fontSize: '20px',
                      fontWeight: '900',
                    }}
                  >
                    <div
                      style={{
                        background: 'rgba(15, 23, 42, 0.85)',
                        border: '1.5px solid rgba(56, 189, 248, 0.45)',
                        borderRadius: '10px',
                        padding: '7px 10px',
                        color: '#bae6fd',
                      }}
                    >
                      السعة: 30,000 سمكة
                    </div>
                    <div
                      style={{
                        background: 'rgba(6, 78, 59, 0.55)',
                        border: '1.5px solid rgba(52, 211, 153, 0.5)',
                        borderRadius: '10px',
                        padding: '7px 10px',
                        color: '#a7f3d0',
                      }}
                    >
                      مع الحظ: 60,000 سمكة
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Included Gifts Section */}
            <div
              style={{
                background: 'linear-gradient(180deg, rgba(19, 13, 40, 0.94) 0%, rgba(10, 7, 24, 0.97) 100%)',
                border: '2.5px solid rgba(234, 179, 8, 0.78)',
                borderRadius: '22px',
                padding: '22px 24px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.72)',
              }}
            >
              <div
                style={{
                  fontSize: '30px',
                  fontWeight: '900',
                  color: '#fde047',
                  textAlign: 'center',
                  marginBottom: '18px',
                  textShadow: '0 2px 8px rgba(0,0,0,0.85)',
                }}
              >
                🎁 محتويات وهدايا الباقة الكاملة
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px' }}>
                {[
                  { icon: '🚢', title: 'ثلاث سفن شحن أسطورية', count: '×3 سفن', color: '#38bdf8' },
                  { icon: '💎', title: 'مجوهرات للرصيد بعد الاعتماد', count: '+ 2,000 مجوهرة', color: '#22d3ee' },
                  { icon: '🔱', title: 'صياد ذهبي', count: '+ 6 صياد ذهبي', image: GOLDEN_HUNTER_ICON, color: '#facc15' },
                  { icon: '⚓', title: 'بحار', count: '+ 5 بحار', image: SAILOR_ICON, color: '#60a5fa' },
                  { icon: '🧭', title: 'مرشد', count: '+ 5 مرشد', image: SHIP_PILOT_ICON, color: '#c084fc' },
                  { icon: '🍀', title: 'حظ سعيد (مضاعفة الصيد)', count: '+ 6 حظ', image: LUCK_PIRATE_ICON, color: '#4ade80' },
                  { icon: '👑', title: 'مصلح يصلح كل السفن', count: '+ 5 مصلح', image: FIXER_LEGENDARY_ICON, color: '#fb923c', fullSpan: true },
                ].map((gift) => (
                  <div
                    key={gift.title}
                    style={{
                      gridColumn: gift.fullSpan ? '1 / -1' : undefined,
                      background: 'rgba(15, 23, 42, 0.85)',
                      border: `2px solid ${gift.color}70`,
                      borderRadius: '16px',
                      padding: '14px 18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '14px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '62px',
                          height: '62px',
                          borderRadius: '14px',
                          background: `radial-gradient(circle, ${gift.color}35 0%, rgba(15, 23, 42, 0.95) 100%)`,
                          border: `2px solid ${gift.color}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          overflow: 'hidden',
                        }}
                      >
                        {gift.image ? (
                          <img
                            src={gift.image}
                            alt={gift.title}
                            referrerPolicy="no-referrer"
                            style={{ width: '54px', height: '54px', objectFit: 'contain' }}
                          />
                        ) : (
                          <span style={{ fontSize: '34px' }}>{gift.icon}</span>
                        )}
                      </div>
                      <span style={{ fontSize: '24px', fontWeight: '900', color: '#ffffff' }}>
                        {gift.title}
                      </span>
                    </div>

                    <span
                      style={{
                        fontSize: '25px',
                        fontWeight: '900',
                        color: gift.color,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {gift.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Cargo Ship Fish Showcase: سمكة الوحش العملاق */}
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(18, 16, 28, 0.96) 0%, rgba(28, 22, 40, 0.96) 55%, rgba(15, 14, 24, 0.98) 100%)',
                border: '2.5px solid #facc15',
                borderRadius: '22px',
                padding: '22px 24px',
                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.78), 0 0 24px rgba(250, 204, 21, 0.24)',
                display: 'flex',
                alignItems: 'center',
                gap: '24px',
                flexWrap: 'wrap',
              }}
            >
              <div
                style={{
                  width: '210px',
                  height: '175px',
                  borderRadius: '20px',
                  background: 'radial-gradient(circle at 50% 50%, rgba(250, 204, 21, 0.22) 0%, rgba(15, 23, 42, 0.85) 75%)',
                  border: '2.5px solid rgba(250, 204, 21, 0.85)',
                  boxShadow: '0 8px 22px rgba(0, 0, 0, 0.65), 0 0 18px rgba(250, 204, 21, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '10px',
                  flexShrink: 0,
                  overflow: 'hidden',
                }}
              >
                <img
                  src={CARGO_SHIP_FISH.image}
                  alt={CARGO_SHIP_FISH.name}
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    filter: 'drop-shadow(0 6px 14px rgba(0, 0, 0, 0.9)) drop-shadow(0 0 10px rgba(250, 204, 21, 0.35))',
                  }}
                />
              </div>

              <div style={{ flex: 1, minWidth: '280px', display: 'flex', flexDirection: 'column', gap: '10px', textAlign: 'right' }}>
                <div style={{ fontSize: '21px', fontWeight: '900', color: '#c4b5fd' }}>
                  🐟 نوع السمك الحصري الذي تصطاده سفن الشحن
                </div>
                <div
                  style={{
                    fontSize: '34px',
                    fontWeight: '900',
                    color: '#fef08a',
                    textShadow: '0 2px 10px rgba(0,0,0,0.85)',
                    lineHeight: 1.2,
                  }}
                >
                  {CARGO_SHIP_FISH.name}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '4px' }}>
                  <div
                    style={{
                      background: 'rgba(234, 179, 8, 0.18)',
                      border: '2px solid rgba(250, 204, 21, 0.7)',
                      borderRadius: '12px',
                      padding: '8px 16px',
                      fontSize: '23px',
                      fontWeight: '900',
                      color: '#fde047',
                    }}
                  >
                    سعر السمكة: {CARGO_SHIP_FISH.unitPrice} ريال
                  </div>
                  <div
                    style={{
                      background: 'rgba(56, 189, 248, 0.16)',
                      border: '2px solid rgba(56, 189, 248, 0.6)',
                      borderRadius: '12px',
                      padding: '8px 16px',
                      fontSize: '23px',
                      fontWeight: '900',
                      color: '#bae6fd',
                    }}
                  >
                    السعة: 30,000 • مع الحظ: 60,000
                  </div>
                </div>
              </div>
            </div>

            {/* 24-Hour Capacity & Profit Breakdown */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '18px' }}>
              {/* Card 1: بدون الحظ */}
              <div
                style={{
                  background: 'linear-gradient(180deg, rgba(12, 24, 48, 0.95) 0%, rgba(7, 14, 30, 0.98) 100%)',
                  border: '2.5px solid #38bdf8',
                  borderRadius: '22px',
                  padding: '22px 22px',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.72), 0 0 18px rgba(56, 189, 248, 0.25)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                <div
                  style={{
                    fontSize: '28px',
                    fontWeight: '900',
                    color: '#7dd3fc',
                    textAlign: 'center',
                    borderBottom: '2px solid rgba(56, 189, 248, 0.35)',
                    paddingBottom: '12px',
                  }}
                >
                  🐟 سعة سفن الشحن (بدون الحظ)
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '23px', fontWeight: '900' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e2e8f0' }}>
                    <span>السعة الأساسية:</span>
                    <span style={{ color: '#38bdf8', fontSize: '26px' }}>30,000 ألف سمكة</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e2e8f0' }}>
                    <span>في 24 ساعة تجمع لك:</span>
                    <span style={{ color: '#bae6fd', fontSize: '26px' }}>720,000 سمكة</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e2e8f0' }}>
                    <span>سعر السمكة الواحدة:</span>
                    <span style={{ color: '#fde047', fontSize: '26px' }}>14 ريال</span>
                  </div>
                  <div
                    style={{
                      marginTop: '4px',
                      background: 'rgba(14, 165, 233, 0.18)',
                      border: '2px solid rgba(56, 189, 248, 0.65)',
                      borderRadius: '14px',
                      padding: '14px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ color: '#ffffff', fontSize: '24px' }}>مبلغ البيع:</span>
                    <span style={{ color: '#fde047', fontSize: '29px', fontWeight: '900' }}>
                      10,080,000 مليون
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 2: مع الحظ */}
              <div
                style={{
                  background: 'linear-gradient(180deg, rgba(8, 38, 28, 0.95) 0%, rgba(4, 22, 16, 0.98) 100%)',
                  border: '2.5px solid #22c55e',
                  borderRadius: '22px',
                  padding: '22px 22px',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.72), 0 0 20px rgba(34, 197, 94, 0.3)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                <div
                  style={{
                    fontSize: '28px',
                    fontWeight: '900',
                    color: '#86efac',
                    textAlign: 'center',
                    borderBottom: '2px solid rgba(34, 197, 94, 0.4)',
                    paddingBottom: '12px',
                  }}
                >
                  🍀 السعة مع الحظ (2x)
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '23px', fontWeight: '900' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e2e8f0' }}>
                    <span>السعة مع الحظ:</span>
                    <span style={{ color: '#4ade80', fontSize: '26px' }}>60,000 ألف سمكة</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e2e8f0' }}>
                    <span>تصيد لك في 24 ساعة:</span>
                    <span style={{ color: '#bbf7d0', fontSize: '26px' }}>1,440,000 سمكة</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e2e8f0' }}>
                    <span>سعر السمكة الواحدة:</span>
                    <span style={{ color: '#fde047', fontSize: '26px' }}>14 ريال</span>
                  </div>
                  <div
                    style={{
                      marginTop: '4px',
                      background: 'rgba(34, 197, 94, 0.2)',
                      border: '2px solid rgba(74, 222, 128, 0.72)',
                      borderRadius: '14px',
                      padding: '14px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ color: '#ffffff', fontSize: '24px' }}>مبلغ البيع:</span>
                    <span style={{ color: '#fde047', fontSize: '29px', fontWeight: '900' }}>
                      20,160,000
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Full-Width Direct Transfer CTA */}
            <button
              type="button"
              onClick={() => handlePay(CARGO_SHIPS_PACKAGE)}
              style={{
                width: '100%',
                background: 'linear-gradient(180deg, #f59e0b 0%, #b45309 100%)',
                color: '#ffffff',
                border: '3px solid #fde68a',
                borderRadius: '18px',
                padding: '20px 28px',
                fontSize: '29px',
                fontWeight: '900',
                fontFamily: 'Cairo, sans-serif',
                cursor: 'pointer',
                boxShadow: '0 10px 28px rgba(245, 158, 11, 0.52), inset 0 2px 0 rgba(255,255,255,0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                flexWrap: 'wrap',
                textShadow: '0 2px 6px rgba(0,0,0,0.45)',
              }}
            >
              <span>🏦 اطلب سفن الشحن الثلاث عبر التحويل المباشر</span>
              <span>•</span>
              <span style={{ color: '#fef08a' }}>{CARGO_SHIPS_PACKAGE.price} ر.س</span>
            </button>
          </div>
        )}

        {/* ==================== 2. TAB: أسلحه (Weapons) ==================== */}
        {shopSubTab === 'hamour' && (
          <div>
            <div
              style={{
                background: 'linear-gradient(90deg, #451a03, #78350f, #451a03)',
                border: '2px solid #f97316',
                borderRadius: '18px',
                padding: '20px 24px',
                marginBottom: '22px',
                color: '#ffedd5',
                textAlign: 'center',
                boxShadow: '0 4px 18px rgba(249, 115, 22, 0.38)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                alignItems: 'center'
              }}
            >
              <div style={{ fontSize: '28px', fontWeight: '900', color: '#ffedd5', letterSpacing: '0.2px', lineHeight: 1.35 }}>
                🚀 ترسانة الأسلحة والقنابل المدمرة (تكبير العدد وخانة الكمية حسب رغبتك)
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <span style={{ fontSize: '23px', color: '#fde047', fontWeight: '900' }}>⚡ كمية الشراء لكافة الأسلحة:</span>
                {[1, 3, 4, 5, 10, 50, 100].map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setGlobalWeaponMultiplier(m);
                      const updated: Record<string, number> = {};
                      WEAPONS_DATA.forEach(w => { updated[w.key] = m; });
                      setWeaponBuyMultipliers(updated);
                    }}
                    style={{
                      padding: '10px 18px',
                      borderRadius: '11px',
                      fontSize: '22px',
                      fontWeight: '900',
                      cursor: 'pointer',
                      border: globalWeaponMultiplier === m ? '2.5px solid #fde047' : '1.5px solid rgba(255,255,255,0.3)',
                      background: globalWeaponMultiplier === m ? 'linear-gradient(to bottom, #d97706, #92400e)' : 'rgba(0,0,0,0.55)',
                      color: globalWeaponMultiplier === m ? '#ffffff' : '#e2e8f0',
                      boxShadow: globalWeaponMultiplier === m ? '0 0 14px rgba(250, 204, 21, 0.65)' : 'none',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {m}x
                  </button>
                ))}

                {/* خانة كتابة أي كمية تريدها للكل */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(0,0,0,0.62)', padding: '8px 14px', borderRadius: '12px', border: '2px solid #f97316' }}>
                  <span style={{ fontSize: '22px', color: '#fdba74', fontWeight: '900' }}>✏️ خانة كمية مخصصة:</span>
                  <input
                    type="number"
                    min="1"
                    max="99999"
                    value={globalWeaponMultiplier}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      const next = Number.isNaN(val) || val < 1 ? 1 : Math.min(99999, val);
                      setGlobalWeaponMultiplier(next);
                      const updated: Record<string, number> = {};
                      WEAPONS_DATA.forEach(w => { updated[w.key] = next; });
                      setWeaponBuyMultipliers(updated);
                    }}
                    style={{ width: '104px', height: '46px', background: '#1c0a03', color: '#facc15', border: '2px solid #f97316', borderRadius: '8px', textAlign: 'center', fontWeight: '900', fontSize: '25px' }}
                    title="اكتب أي كمية تريدها هنا"
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '20px' }}>
              {WEAPONS_DATA.map(item => {
                const currentQty = weapons[item.key] || weapons[item.id] || (item.key === 'adBomb' ? weapons.emp_bomb : 0) || (item.key === 'atomicBomb' ? weapons.nuke_bomb : 0) || (item.key === 'smallRocket' ? weapons.small_missile : 0) || (item.key === 'mediumRocket' ? weapons.medium_missile : 0) || (item.key === 'largeRocket' ? weapons.large_missile : 0) || 0;
                const selectedQty = weaponBuyMultipliers[item.key] || globalWeaponMultiplier || 1;
                const totalCost = item.price * selectedQty;

                return (
                  <div
                    key={item.id}
                    style={{
                      background: 'linear-gradient(to bottom, rgba(42, 15, 5, 0.92), rgba(20, 6, 2, 0.97))',
                      border: '2px solid rgba(249, 115, 22, 0.78)',
                      borderRadius: '18px',
                      padding: '20px 20px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      textAlign: 'center',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.7)',
                      position: 'relative',
                    }}
                  >
                    {/* ENLARGED QUANTITY BADGE (تكبير عدد الأسلحة المملوكة) */}
                    <div
                      style={{
                        position: 'absolute',
                        top: '12px',
                        left: '12px',
                        background: currentQty > 0 ? 'linear-gradient(135deg, #15803d, #166534)' : 'rgba(239, 68, 68, 0.35)',
                        color: currentQty > 0 ? '#ffffff' : '#fca5a5',
                        border: currentQty > 0 ? '2px solid #4ade80' : '1.5px solid #ef4444',
                        borderRadius: '11px',
                        fontSize: '23px',
                        fontWeight: '900',
                        padding: '6px 15px',
                        boxShadow: currentQty > 0 ? '0 0 14px rgba(74, 222, 128, 0.75)' : 'none',
                        zIndex: 10,
                        letterSpacing: '0.5px'
                      }}
                    >
                      {currentQty > 0 ? `${currentQty.toLocaleString()}x` : '0x'}
                    </div>

                    <div
                      style={{
                        width: '100%',
                        height: '146px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '4px 0 14px 0',
                        background: item.bgImage
                          ? `url(${item.bgImage}) center/cover no-repeat`
                          : 'radial-gradient(circle, rgba(249, 115, 22, 0.2) 0%, rgba(20, 6, 2, 0.5) 100%)',
                        borderRadius: '16px',
                        border: '1.5px solid rgba(249, 115, 22, 0.4)',
                        overflow: 'hidden',
                        position: 'relative',
                      }}
                    >
                      {item.image ? (
                        <img 
                          src={item.image} 
                          alt={item.name} 
                          referrerPolicy="no-referrer" 
                          style={{ 
                            position: 'relative', 
                            zIndex: 2, 
                            maxHeight: '126px', 
                            maxWidth: '126px', 
                            objectFit: 'contain', 
                            filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.85))' 
                          }} 
                        />
                      ) : (
                        <span style={{ position: 'relative', zIndex: 2, fontSize: '64px' }}>{item.icon}</span>
                      )}
                    </div>

                    <div style={{ fontSize: '30px', fontWeight: '900', color: '#fdba74', marginBottom: '10px', textShadow: '0 2px 6px rgba(0,0,0,0.85)' }}>
                      {item.name}
                    </div>

                    {/* ENLARGED PROMINENT COUNTER BAR */}
                    <div 
                      style={{
                        width: '100%',
                        fontSize: '22px',
                        fontWeight: '900',
                        color: currentQty > 0 ? '#86efac' : '#cbd5e1',
                        background: currentQty > 0 ? 'rgba(22, 101, 52, 0.52)' : 'rgba(0,0,0,0.48)',
                        border: currentQty > 0 ? '2px solid rgba(74, 222, 128, 0.6)' : '1.5px solid rgba(148, 163, 184, 0.3)',
                        borderRadius: '12px',
                        padding: '9px 14px',
                        marginBottom: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '10px',
                        boxShadow: currentQty > 0 ? '0 0 10px rgba(74, 222, 128, 0.28)' : 'none'
                      }}
                    >
                      <span>لديك حالياً:</span>
                      <strong style={{ fontSize: '25px', color: currentQty > 0 ? '#4ade80' : '#f87171' }}>
                        {currentQty.toLocaleString()} قذيفة
                      </strong>
                    </div>

                    {/* Damage Badge */}
                    <div 
                      style={{
                        width: '100%',
                        fontSize: '22px',
                        color: '#fef08a',
                        fontWeight: '900',
                        background: 'rgba(234, 179, 8, 0.2)',
                        border: '1.5px solid rgba(234, 179, 8, 0.5)',
                        borderRadius: '11px',
                        padding: '8px 14px',
                        marginBottom: '14px'
                      }}
                    >
                      ⚔️ الضرر: {item.damage.toLocaleString()} نقطة
                    </div>

                    {/* QUANTITY BOX & CONTROLS (خانة إضافة الكمية حسب رغبتك) */}
                    <div style={{ width: '100%', marginBottom: '14px', background: 'rgba(0,0,0,0.52)', padding: '14px 14px', borderRadius: '14px', border: '2px solid rgba(249, 115, 22, 0.45)' }}>
                      <div style={{ fontSize: '21px', color: '#fed7aa', marginBottom: '10px', fontWeight: '900', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>🔢 خانة الكمية:</span>
                        <span style={{ color: '#facc15', fontWeight: '900', fontSize: '23px' }}>{selectedQty}x</span>
                      </div>

                      {/* Stepper + Direct Input Field */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '12px' }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = Math.max(1, selectedQty - 1);
                            setWeaponBuyMultipliers(prev => ({ ...prev, [item.key]: next }));
                          }}
                          style={{
                            width: '50px',
                            height: '46px',
                            borderRadius: '9px',
                            border: '1.5px solid rgba(255,255,255,0.4)',
                            background: 'rgba(239, 68, 68, 0.72)',
                            color: '#ffffff',
                            fontSize: '28px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          -
                        </button>

                        <input
                          type="number"
                          min="1"
                          max="99999"
                          value={selectedQty}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            const next = Number.isNaN(val) || val < 1 ? 1 : Math.min(99999, val);
                            setWeaponBuyMultipliers(prev => ({ ...prev, [item.key]: next }));
                          }}
                          style={{
                            width: '115px',
                            height: '46px',
                            borderRadius: '9px',
                            border: '2px solid #facc15',
                            background: '#0d0401',
                            color: '#facc15',
                            textAlign: 'center',
                            fontSize: '25px',
                            fontWeight: '900',
                            padding: '0 6px'
                          }}
                          title="أدخل أي كمية تريد شراءها"
                        />

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = selectedQty + 1;
                            setWeaponBuyMultipliers(prev => ({ ...prev, [item.key]: next }));
                          }}
                          style={{
                            width: '50px',
                            height: '46px',
                            borderRadius: '9px',
                            border: '1.5px solid rgba(255,255,255,0.4)',
                            background: 'rgba(34, 197, 94, 0.72)',
                            color: '#ffffff',
                            fontSize: '28px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          +
                        </button>
                      </div>

                      {/* Quick Presets: 1, 3, 4, 5, 10, 50 */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {[1, 3, 4, 5, 10, 50].map(multiplier => {
                          const isSelected = selectedQty === multiplier;
                          return (
                            <button
                              key={multiplier}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setWeaponBuyMultipliers(prev => ({ ...prev, [item.key]: multiplier }));
                              }}
                              style={{
                                fontSize: '19px',
                                fontWeight: '900',
                                padding: '7px 14px',
                                borderRadius: '8px',
                                border: isSelected ? '2px solid #facc15' : '1.5px solid rgba(255, 255, 255, 0.25)',
                                background: isSelected ? 'linear-gradient(to bottom, #d97706, #92400e)' : 'rgba(0, 0, 0, 0.55)',
                                color: isSelected ? '#ffffff' : '#e2e8f0',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              {multiplier}x
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        if (handlePurchase) {
                          handlePurchase({
                            category: 'weapon',
                            itemId: item.key,
                            itemName: item.name,
                            costType: item.costType === 'gold' ? 'gold' : 'blueGems',
                            price: totalCost,
                            quantity: selectedQty
                          });
                        } else if (buyWeaponItem) {
                          buyWeaponItem(item.key, item.costType === 'gold' ? 'gold' : 'blueGems', item.price, selectedQty);
                        }
                      }}
                      style={{
                        width: '100%',
                        marginTop: 'auto',
                        background: item.costType === 'gold' 
                          ? 'linear-gradient(to bottom, #d97706, #b45309)'
                          : 'linear-gradient(to bottom, #2563eb, #1d4ed8)',
                        color: '#fff',
                        border: item.costType === 'gold' ? '2px solid #fef08a' : '2px solid #93c5fd',
                        borderRadius: '14px',
                        padding: '15px 14px',
                        fontSize: '23px',
                        fontWeight: '900',
                        cursor: 'pointer',
                        boxShadow: '0 4px 16px rgba(0,0,0,0.6)',
                      }}
                    >
                      {item.costType === 'gold' 
                        ? `🪙 شراء (${selectedQty}x) بـ ${totalCost.toLocaleString()} ذهب` 
                        : `💎 شراء (${selectedQty}x) بـ ${totalCost.toLocaleString()} جوهرة`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== 3. TAB: طواقم (Ship Crew) ==================== */}
        {shopSubTab === 'crew_services' && (
          <div>
            {/* GLOBAL CREW MULTIPLIER & CUSTOM INPUT BANNER */}
            <div
              style={{
                background: 'linear-gradient(90deg, #1e1b4b, #312e81, #1e1b4b)',
                border: '2px solid #818cf8',
                borderRadius: '18px',
                padding: '20px 24px',
                marginBottom: '24px',
                boxShadow: '0 6px 18px rgba(0,0,0,0.6)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                alignItems: 'center'
              }}
            >
              <div style={{ fontSize: '27px', fontWeight: '900', color: '#e0e7ff', letterSpacing: '0.2px', textAlign: 'center', lineHeight: 1.35 }}>
                👥 طاقم السفينة والخبراء البحريين (شراء بالكمية وتوظيف أكثر من فرد 3 أو 4 أو أي عدد)
              </div>
              <div style={{ fontSize: '20px', fontWeight: '800', color: '#fde047', textAlign: 'center', background: 'rgba(0,0,0,0.45)', padding: '6px 16px', borderRadius: '10px', border: '1px solid rgba(250, 204, 21, 0.45)' }}>
                ⏳ عند تعيين أي شخصية طاقم على سفينة يستمر التعيين 24 ساعة فقط ثم ينتهي من على السفينة
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <span style={{ fontSize: '23px', color: '#c7d2fe', fontWeight: '900' }}>⚡ كمية الشراء لأفراد الطاقم:</span>
                {[1, 3, 4, 5, 10].map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setGlobalCrewMultiplier(m);
                      const updated: Record<string, number> = {};
                      CREW_SHOP_ITEMS.forEach(c => { updated[c.id] = m; });
                      setCrewBuyMultipliers(updated);
                    }}
                    style={{
                      padding: '10px 20px',
                      borderRadius: '11px',
                      fontSize: '22px',
                      fontWeight: '900',
                      cursor: 'pointer',
                      border: globalCrewMultiplier === m ? '2.5px solid #fde047' : '1.5px solid rgba(255,255,255,0.3)',
                      background: globalCrewMultiplier === m ? 'linear-gradient(to bottom, #4f46e5, #3730a3)' : 'rgba(0,0,0,0.55)',
                      color: globalCrewMultiplier === m ? '#ffffff' : '#c7d2fe',
                      boxShadow: globalCrewMultiplier === m ? '0 0 14px rgba(129, 140, 248, 0.7)' : 'none',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {m}x
                  </button>
                ))}

                {/* خانة كمية مخصصة لأفراد الطاقم */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(0,0,0,0.62)', padding: '8px 14px', borderRadius: '12px', border: '2px solid #818cf8' }}>
                  <span style={{ fontSize: '22px', color: '#c7d2fe', fontWeight: '900' }}>✏️ كمية مخصصة:</span>
                  <input
                    type="number"
                    min="1"
                    max="999"
                    value={globalCrewMultiplier}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      const next = Number.isNaN(val) || val < 1 ? 1 : Math.min(999, val);
                      setGlobalCrewMultiplier(next);
                      const updated: Record<string, number> = {};
                      CREW_SHOP_ITEMS.forEach(c => { updated[c.id] = next; });
                      setCrewBuyMultipliers(updated);
                    }}
                    style={{ width: '104px', height: '46px', background: '#0f172a', color: '#facc15', border: '2px solid #818cf8', borderRadius: '8px', textAlign: 'center', fontWeight: '900', fontSize: '25px' }}
                    title="اكتب أي كمية تريد شراءها لأفراد الطاقم"
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '20px', padding: '6px 0' }}>
              {CREW_SHOP_ITEMS.map(item => {
                const normId = item.id === 'police' ? 'cop' 
                  : item.id === 'sailors' ? 'sailor' 
                  : item.id === 'gold_fisher' ? 'golden_hunter' 
                  : (item.id === 'repairer_small' || item.id === 'smallRepair') ? 'fixer_sm'
                  : (item.id === 'repairer_medium' || item.id === 'mediumRepair') ? 'fixer_md'
                  : (item.id === 'repairer_large' || item.id === 'largeRepair') ? 'fixer_lg'
                  : (item.id === 'repairer_legendary' || item.id === 'legendaryRepair') ? 'fixer_epic'
                  : item.id;
                const assignedShip = ships.find(s => (s.assignedCrew || []).includes(normId) || (s.assignedCrew || []).includes(item.id));
                const isAssigned = !!assignedShip;
                const ownedCrewQty = getCrewInventoryQty(crewInventory, item.id);
                const selectedCrewQty = crewBuyMultipliers[item.id] || globalCrewMultiplier || 1;
                const totalCrewCost = item.price * selectedCrewQty;
                const isTimed = isTimedCrewKey(normId);
                const nowTs = timerNow || Date.now();
                const expiryTs = isTimed
                  ? (assignedShip
                      ? getShipCrewExpiryTimestamp(assignedShip, crewExpirations, normId)
                      : getCrewExpiryTimestamp(crewExpirations, normId))
                  : 0;
                const isTimedActive = isTimed && isAssigned && expiryTs > nowTs;

                return (
                <div
                  key={item.id}
                  style={{
                    width: '100%',
                    minHeight: '690px',
                    borderRadius: '20px',
                    border: isAssigned ? '3px solid #22c55e' : '2.5px solid rgba(234, 179, 8, 0.85)',
                    boxShadow: isAssigned ? '0 0 20px rgba(34, 197, 94, 0.45)' : '0 12px 30px rgba(0,0,0,0.68), 0 0 18px rgba(234, 179, 8, 0.28)',
                    position: 'relative',
                    overflow: 'hidden',
                    background: '#0a1020',
                    display: 'flex',
                    flexDirection: 'column',
                    transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                  }}
                >
                  {/* Card Background Layer */}
                  {(item as any).bgImage ? (
                    <div style={{ position: 'absolute', inset: 0, zIndex: 1 }}>
                      <img
                        src={(item as any).bgImage}
                        alt="خلفية"
                        width={480}
                        height={690}
                        loading="eager"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          objectPosition: 'center',
                          filter: 'brightness(0.9) contrast(1.06)',
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          background: 'linear-gradient(180deg, rgba(10, 16, 32, 0.2) 0%, rgba(10, 16, 32, 0.65) 55%, rgba(6, 10, 22, 0.96) 100%)',
                        }}
                      />
                    </div>
                  ) : (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'radial-gradient(ellipse at 50% 35%, rgba(37, 99, 235, 0.55) 0%, rgba(17, 43, 105, 0.75) 50%, rgba(10, 22, 52, 0.95) 90%)',
                        zIndex: 1,
                      }}
                    />
                  )}

                  {/* Top Badges (ENLARGED QUANTITY BADGE + PRICE) */}
                  <div
                    style={{
                      position: 'relative',
                      padding: '14px 16px 0 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      zIndex: 10,
                    }}
                  >
                    {/* ENLARGED OWNED QUANTITY BADGE */}
                    <div
                      style={{
                        background: ownedCrewQty > 0 ? 'linear-gradient(135deg, #15803d, #166534)' : 'rgba(239, 68, 68, 0.45)',
                        color: ownedCrewQty > 0 ? '#ffffff' : '#fca5a5',
                        border: ownedCrewQty > 0 ? '2px solid #4ade80' : '1.5px solid #ef4444',
                        borderRadius: '11px',
                        fontSize: '21px',
                        fontWeight: '900',
                        padding: '6px 14px',
                        boxShadow: ownedCrewQty > 0 ? '0 0 12px rgba(74, 222, 128, 0.65)' : 'none',
                        letterSpacing: '0.4px'
                      }}
                    >
                      {ownedCrewQty > 0 ? `${ownedCrewQty}x متوفر` : '0x غير متوفر'}
                    </div>

                    <div
                      style={{
                        background: item.costType === 'gold'
                          ? 'rgba(234, 179, 8, 0.96)'
                          : 'rgba(56, 189, 248, 0.96)',
                        color: item.costType === 'gold' ? '#000000' : '#ffffff',
                        border: item.costType === 'gold'
                          ? '2px solid #fef08a'
                          : '2px solid #7dd3fc',
                        borderRadius: '11px',
                        fontSize: '21px',
                        fontWeight: '900',
                        padding: '6px 14px',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.65)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <span style={{ fontSize: '22px' }}>{item.costType === 'gold' ? '🪙' : '💎'}</span>
                      <span>{item.costType === 'gold' ? item.price.toLocaleString() : item.price}</span>
                    </div>
                  </div>

                  {/* Character Person Cutout Layer (Flow Layout so enlarged bottom controls never overlap character) */}
                  {item.image ? (
                    <div
                      style={{
                        position: 'relative',
                        height: '225px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 3,
                        padding: '10px 12px 4px 12px',
                        pointerEvents: 'none',
                      }}
                    >
                      <img
                        src={item.image}
                        alt={item.title}
                        width={245}
                        height={210}
                        loading="eager"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        style={{
                          maxHeight: '210px',
                          maxWidth: '245px',
                          objectFit: 'contain',
                          filter: 'drop-shadow(0 14px 22px rgba(0,0,0,0.9)) drop-shadow(0 0 12px rgba(250, 204, 21, 0.45)) contrast(1.08) brightness(1.06)',
                          transition: 'transform 0.3s ease',
                        }}
                      />
                    </div>
                  ) : (
                    <div
                      style={{
                        position: 'relative',
                        height: '225px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '104px',
                        filter: 'drop-shadow(0 10px 18px rgba(0,0,0,0.85))',
                        zIndex: 3,
                      }}
                    >
                      {item.icon}
                    </div>
                  )}

                  {/* Bottom Panel (Flow Layout with Enlarged, Clear Controls) */}
                  <div
                    style={{
                      position: 'relative',
                      marginTop: 'auto',
                      background: 'linear-gradient(to top, rgba(6, 10, 22, 0.98) 0%, rgba(6, 10, 22, 0.95) 84%, rgba(6, 10, 22, 0.74) 100%)',
                      padding: '18px 18px 18px 18px',
                      borderTop: '2px solid rgba(250, 204, 21, 0.38)',
                      display: 'flex',
                      flexDirection: 'column',
                      textAlign: 'right',
                      direction: 'rtl',
                      zIndex: 10,
                    }}
                  >
                    {/* Title */}
                    <div
                      style={{
                        fontSize: '28px',
                        fontWeight: '900',
                        color: '#facc15',
                        marginBottom: '8px',
                        textShadow: '0 2px 5px rgba(0,0,0,0.95)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                      }}
                    >
                      <span>{item.title}</span>
                      <span style={{ fontSize: '30px', flexShrink: 0 }}>{item.icon}</span>
                    </div>

                    {/* Description */}
                    <div
                      style={{
                        fontSize: '21px',
                        color: '#f1f5f9',
                        lineHeight: '1.5',
                        marginBottom: '12px',
                        textShadow: '0 1px 3px rgba(0,0,0,0.85)',
                        minHeight: '64px',
                        fontWeight: '700'
                      }}
                    >
                      {item.desc}
                    </div>

                    {/* Stars, Status, Rarity & 24h Timer */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px',
                        padding: '8px 12px',
                        marginBottom: '12px',
                        background: 'rgba(0, 0, 0, 0.72)',
                        border: isTimedActive ? '1.5px solid rgba(56, 189, 248, 0.7)' : '1.5px solid rgba(234, 179, 8, 0.45)',
                        borderRadius: '11px',
                      }}
                    >
                      <div style={{ display: 'flex', gap: '3px', color: '#fbbf24', fontSize: '20px' }}>
                        <span>⭐</span>
                        <span>⭐</span>
                        <span>⭐</span>
                        <span>⭐</span>
                        <span>⭐</span>
                      </div>

                      {isAssigned ? (
                        <div style={{ color: '#4ade80', fontSize: '19.5px', fontWeight: '900' }}>
                          ✔️ مُعيّن على {assignedShip?.name || 'السفينة'}
                        </div>
                      ) : (
                        <div style={{ color: '#38bdf8', fontSize: '19.5px', fontWeight: '900' }}>
                          ⚓ جاهز للتوظيف
                        </div>
                      )}

                      {isTimed && (
                        <div
                          style={{
                            width: '100%',
                            textAlign: 'center',
                            padding: '5px 10px',
                            borderRadius: '8px',
                            background: isTimedActive ? 'rgba(14, 116, 144, 0.45)' : 'rgba(180, 83, 9, 0.35)',
                            border: isTimedActive ? '1px solid #38bdf8' : '1px solid rgba(250, 204, 21, 0.45)',
                            color: isTimedActive ? '#e0f2fe' : '#fde047',
                            fontSize: '18.5px',
                            fontWeight: '900',
                          }}
                        >
                          {isTimedActive
                            ? `⏳ متبقي على ${assignedShip?.name || 'السفينة'}: ${formatCrewRemainingTime(expiryTs, nowTs)}`
                            : '⏳ التعيين على السفينة لمدة 24 ساعة فقط'}
                        </div>
                      )}
                    </div>

                    {/* QUANTITY BOX & CONTROLS */}
                    <div style={{ width: '100%', marginBottom: '14px', background: 'rgba(0,0,0,0.56)', padding: '12px 14px', borderRadius: '14px', border: '2px solid rgba(129, 140, 248, 0.5)' }}>
                      <div style={{ fontSize: '20px', color: '#c7d2fe', marginBottom: '10px', fontWeight: '900', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <span>🔢 خانة تحديد الكمية:</span>
                        <span style={{ color: '#facc15', fontWeight: '900', fontSize: '22px' }}>{selectedCrewQty}x فرد</span>
                      </div>

                      {/* Stepper + Direct Input Field */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '10px' }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = Math.max(1, selectedCrewQty - 1);
                            setCrewBuyMultipliers(prev => ({ ...prev, [item.id]: next }));
                          }}
                          style={{
                            width: '50px',
                            height: '46px',
                            borderRadius: '9px',
                            border: '1.5px solid rgba(255,255,255,0.4)',
                            background: 'rgba(239, 68, 68, 0.72)',
                            color: '#ffffff',
                            fontSize: '28px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          -
                        </button>

                        <input
                          type="number"
                          min="1"
                          max="999"
                          value={selectedCrewQty}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            const next = Number.isNaN(val) || val < 1 ? 1 : Math.min(999, val);
                            setCrewBuyMultipliers(prev => ({ ...prev, [item.id]: next }));
                          }}
                          style={{
                            width: '112px',
                            height: '46px',
                            borderRadius: '9px',
                            border: '2px solid #818cf8',
                            background: '#090d16',
                            color: '#facc15',
                            textAlign: 'center',
                            fontSize: '25px',
                            fontWeight: '900',
                            padding: '0 6px'
                          }}
                          title="أدخل أي كمية من أفراد الطاقم تريد شراءها"
                        />

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = selectedCrewQty + 1;
                            setCrewBuyMultipliers(prev => ({ ...prev, [item.id]: next }));
                          }}
                          style={{
                            width: '50px',
                            height: '46px',
                            borderRadius: '9px',
                            border: '1.5px solid rgba(255,255,255,0.4)',
                            background: 'rgba(34, 197, 94, 0.72)',
                            color: '#ffffff',
                            fontSize: '28px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          +
                        </button>
                      </div>

                      {/* Quick Presets: 1, 3, 4, 5, 10 */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {[1, 3, 4, 5, 10].map(multiplier => {
                          const isSelected = selectedCrewQty === multiplier;
                          return (
                            <button
                              key={multiplier}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCrewBuyMultipliers(prev => ({ ...prev, [item.id]: multiplier }));
                              }}
                              style={{
                                fontSize: '20px',
                                fontWeight: '900',
                                padding: '7px 14px',
                                borderRadius: '8px',
                                border: isSelected ? '2px solid #facc15' : '1.5px solid rgba(255, 255, 255, 0.25)',
                                background: isSelected ? 'linear-gradient(to bottom, #4f46e5, #3730a3)' : 'rgba(0, 0, 0, 0.55)',
                                color: isSelected ? '#ffffff' : '#c7d2fe',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              {multiplier}x
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Multi-Crew Buy Button */}
                    <button
                      onClick={() => {
                        if (handlePurchase) {
                          handlePurchase({
                            category: 'crew',
                            itemId: item.id,
                            itemName: item.title,
                            costType: item.costType === 'gold' ? 'gold' : 'gems',
                            price: totalCrewCost,
                            quantity: selectedCrewQty
                          });
                        } else if (buyCrewService) {
                          buyCrewService(item.id, item.title, totalCrewCost, 0, item.costType, undefined, selectedCrewQty);
                        }
                      }}
                      style={{
                        width: '100%',
                        background: item.costType === 'gold' 
                          ? 'linear-gradient(to bottom, #f59e0b, #d97706)' 
                          : 'linear-gradient(to bottom, #0284c7, #0369a1)',
                        color: '#fff',
                        border: item.costType === 'gold' ? '2px solid #fde68a' : '2px solid #bae6fd',
                        borderRadius: '14px',
                        padding: '15px 12px',
                        fontSize: '22px',
                        fontWeight: '900',
                        cursor: 'pointer',
                        boxShadow: item.costType === 'gold' ? '0 4px 14px rgba(245, 158, 11, 0.45)' : '0 4px 14px rgba(2, 132, 199, 0.45)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <span style={{ fontSize: '24px' }}>🛒</span>
                      <span>
                        {item.costType === 'gold' 
                          ? `شراء وتوظيف (${selectedCrewQty}x) بـ ${totalCrewCost.toLocaleString()} ذهب` 
                          : `شراء وتوظيف (${selectedCrewQty}x) بـ ${totalCrewCost.toLocaleString()} جوهرة`}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* دروع الحماية والمضادات الساحلية (منقولة إلى أسفل تبويب الطواقم) */}
          <div style={{ marginTop: '32px' }}>
            <div
              style={{
                background: 'linear-gradient(90deg, rgba(30, 27, 75, 0.9), rgba(49, 16, 63, 0.9))',
                border: '2px solid rgba(168, 85, 247, 0.75)',
                borderRadius: '14px',
                padding: '14px 20px',
                marginBottom: '20px',
                color: '#f3e8ff',
                fontSize: '17px',
                fontWeight: '900',
                textAlign: 'center',
                boxShadow: '0 4px 18px rgba(168, 85, 247, 0.4)',
              }}
            >
              🛡️ Protection – دروع الحماية والمضادات الساحلية
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 gap-5 md:gap-6">
              {[
                { key: 'shield_4h', title: 'درع لمدة 4 ساعات', price: 60, costType: 'gems', desc: 'حماية كاملة لمدة 4 ساعات', icon: '🛡️' },
                { key: 'shield_1d', title: 'درع لمدة يوم', price: 280, costType: 'gems', desc: 'حماية كاملة لمدة 24 ساعة', icon: '🛡️' },
                { key: 'shield_2d', title: 'درع لمدة يومين', price: 550, costType: 'gems', desc: 'حماية كاملة لمدة 48 ساعة', icon: '🛡️' },
              ].map(item => (
                <div
                  key={item.key}
                  style={{
                    background: 'linear-gradient(to bottom, rgba(24, 9, 43, 0.88), rgba(12, 4, 23, 0.95))',
                    border: '2px solid rgba(168, 85, 247, 0.7)',
                    borderRadius: '16px',
                    padding: '22px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.7)',
                  }}
                >
                  <div
                    style={{
                      width: '92px',
                      height: '92px',
                      borderRadius: '50%',
                      background: 'radial-gradient(circle, rgba(168, 85, 247, 0.35) 0%, rgba(24, 9, 43, 0.8) 100%)',
                      border: '2px solid #c084fc',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '52px',
                      margin: '6px 0 14px 0',
                      boxShadow: '0 0 20px rgba(168, 85, 247, 0.45)',
                    }}
                  >
                    {item.icon}
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: '900', color: '#f3e8ff', marginBottom: '6px' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: '15px', color: '#d8b4fe', marginBottom: '16px', flex: 1, fontWeight: 'bold' }}>{item.desc}</div>

                  <button
                    onClick={() => {
                      if (handlePurchase) {
                        handlePurchase({
                          category: 'shield',
                          itemId: item.key,
                          itemName: item.title,
                          costType: 'gems',
                          price: item.price
                        });
                      } else if (buyItem) {
                        buyItem({
                          category: 'shield',
                          itemId: item.key,
                          itemName: item.title,
                          costType: 'gems',
                          price: item.price
                        });
                      } else {
                        if (gems >= item.price) {
                          setGems(prev => prev - item.price);
                          if (setShieldInventory) {
                            setShieldInventory(prev => ({ ...prev, [item.key]: (prev[item.key] || 0) + 1 }));
                          }
                          emitToast(`🛡️ تم شراء [${item.title}] وإضافته للمخزن بنجاح!`, 'success');
                        } else {
                          emitToast(`❌ الجواهر غير كافية! تحتاج إلى ${item.price} 💎 جوهرة.`, 'error');
                        }
                      }
                    }}
                    style={{
                      width: '100%',
                      background: 'linear-gradient(to bottom, #a855f7, #7e22ce)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '12px',
                      padding: '12px 0',
                      fontSize: '16px',
                      fontWeight: '900',
                      cursor: 'pointer',
                      boxShadow: '0 4px 14px rgba(168, 85, 247, 0.45)',
                    }}
                  >
                    💎 {item.price} جوهرة
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* بطاقة التجميد (تحت الدروع مباشرة في تبويب الطواقم) */}
          {(() => {
            const ownedFreezeQty = Number(shieldInventory?.[FISH_FREEZE_CARD_ID] || 0);
            const nowTs = timerNow || Date.now();
            const freezeMetrics = computeFishFreshnessMetrics(fishFreshnessState, 1, nowTs);
            const isFreezeActiveNow = freezeMetrics.isFrozen && freezeMetrics.freezeRemainingMs > 0;

            const buyFreezeWith = (costType: 'gold' | 'gems') => {
              const price = costType === 'gold' ? FISH_FREEZE_CARD_GOLD_PRICE : FISH_FREEZE_CARD_GEMS_PRICE;
              const itemName = 'بطاقة التجميد (24 ساعة)';
              if (handlePurchase) {
                handlePurchase({
                  category: 'shield',
                  itemId: FISH_FREEZE_CARD_ID,
                  itemName,
                  costType,
                  price,
                });
              } else if (buyItem) {
                buyItem({
                  category: 'shield',
                  itemId: FISH_FREEZE_CARD_ID,
                  itemName,
                  costType,
                  price,
                });
              } else if (costType === 'gold') {
                if (gold >= price) {
                  setGold(prev => prev - price);
                  if (setShieldInventory) {
                    setShieldInventory(prev => ({
                      ...prev,
                      [FISH_FREEZE_CARD_ID]: (prev[FISH_FREEZE_CARD_ID] || 0) + 1,
                    }));
                  }
                  emitToast(`❄️ تم شراء [${itemName}] وإضافتها للمخزن بنجاح!`, 'success');
                } else {
                  emitToast(`❌ الذهب غير كافٍ! تحتاج إلى ${price.toLocaleString('en-US')} 🪙 ذهب.`, 'error');
                }
              } else {
                if (gems >= price) {
                  setGems(prev => prev - price);
                  if (setShieldInventory) {
                    setShieldInventory(prev => ({
                      ...prev,
                      [FISH_FREEZE_CARD_ID]: (prev[FISH_FREEZE_CARD_ID] || 0) + 1,
                    }));
                  }
                  emitToast(`❄️ تم شراء [${itemName}] وإضافتها للمخزن بنجاح!`, 'success');
                } else {
                  emitToast(`❌ الجواهر غير كافية! تحتاج إلى ${price.toLocaleString('en-US')} 💎 جوهرة.`, 'error');
                }
              }
            };

            return (
              <div style={{ marginTop: '32px' }}>
                <div
                  style={{
                    background: 'linear-gradient(90deg, rgba(124, 45, 18, 0.92), rgba(14, 116, 144, 0.92))',
                    border: '2px solid rgba(251, 146, 60, 0.85)',
                    borderRadius: '14px',
                    padding: '14px 20px',
                    marginBottom: '20px',
                    color: '#fef3c7',
                    fontSize: '18px',
                    fontWeight: '900',
                    textAlign: 'center',
                    boxShadow: '0 4px 18px rgba(194, 65, 12, 0.4)',
                  }}
                >
                  ❄️ بطاقة التجميد – تجميد صلاحية الأسماك (24 ساعة)
                </div>

                <div
                  style={{
                    maxWidth: '900px',
                    width: '100%',
                    margin: '0 auto',
                    background: 'linear-gradient(180deg, rgba(124, 45, 18, 0.28) 0%, rgba(12, 24, 42, 0.96) 58%, rgba(6, 12, 24, 0.99) 100%)',
                    border: isFreezeActiveNow
                      ? '3px solid #38bdf8'
                      : '2.5px solid rgba(251, 146, 60, 0.85)',
                    borderRadius: '24px',
                    padding: '32px 30px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    position: 'relative',
                    boxShadow: isFreezeActiveNow
                      ? '0 0 28px rgba(56, 189, 248, 0.45)'
                      : '0 10px 28px rgba(0, 0, 0, 0.75)',
                  }}
                >
                  {/* Owned Quantity Badge */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '16px',
                      left: '16px',
                      background: ownedFreezeQty > 0 ? '#16a34a' : 'rgba(15, 23, 42, 0.88)',
                      color: ownedFreezeQty > 0 ? '#ffffff' : '#fcd34d',
                      border: ownedFreezeQty > 0 ? '2px solid #4ade80' : '2px solid rgba(251, 191, 36, 0.6)',
                      borderRadius: '10px',
                      padding: '5px 14px',
                      fontSize: '17px',
                      fontWeight: '900',
                    }}
                  >
                    {ownedFreezeQty > 0 ? `متوفر: ${ownedFreezeQty}x` : 'غير مملوكة'}
                  </div>

                  {/* Duration Badge */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '16px',
                      right: '16px',
                      background: 'rgba(14, 116, 144, 0.92)',
                      color: '#e0f2fe',
                      border: '2px solid #38bdf8',
                      borderRadius: '10px',
                      padding: '5px 14px',
                      fontSize: '16px',
                      fontWeight: '900',
                    }}
                  >
                    ⏱️ 24 ساعة
                  </div>

                  {/* Attached Freeze Card Image */}
                  <div
                    style={{
                      width: '160px',
                      height: '160px',
                      borderRadius: '28px',
                      overflow: 'hidden',
                      border: '3px solid #fef3c7',
                      margin: '30px 0 18px 0',
                      boxShadow: '0 8px 26px rgba(194, 65, 12, 0.55)',
                      background: '#b54418',
                      flexShrink: 0,
                    }}
                  >
                    <img
                      src={FISH_FREEZE_CARD_ICON}
                      alt="بطاقة التجميد"
                      width={160}
                      height={160}
                      loading="eager"
                      decoding="async"
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block',
                      }}
                    />
                  </div>

                  <div style={{ fontSize: '30px', fontWeight: '900', color: '#fef3c7', marginBottom: '12px', textShadow: '0 2px 6px rgba(0,0,0,0.8)' }}>
                    بطاقة التجميد
                  </div>

                  {/* Enlarged & High-Contrast Description */}
                  <div
                    style={{
                      fontSize: '28px',
                      color: '#ffffff',
                      fontWeight: '800',
                      lineHeight: '1.6',
                      marginBottom: '24px',
                      maxWidth: '800px',
                      textShadow: '0 2px 6px rgba(0, 0, 0, 0.85)',
                    }}
                  >
                    تحفظ صلاحية جميع الأسماك في مخزن السمك وتوقف نقصانها (1% كل ساعة) لمدة 24 ساعة كاملة.
                  </div>

                  {/* Enlarged & High-Contrast Active Freeze Timer Bar */}
                  {isFreezeActiveNow && (
                    <div
                      style={{
                        width: '100%',
                        background: 'rgba(12, 74, 110, 0.78)',
                        border: '3px solid #38bdf8',
                        borderRadius: '18px',
                        padding: '18px 22px',
                        marginBottom: '24px',
                        color: '#e0f2fe',
                        fontSize: '27px',
                        fontWeight: '900',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexWrap: 'wrap',
                        gap: '14px',
                        boxShadow: '0 0 24px rgba(56, 189, 248, 0.4), inset 0 1px 0 rgba(255,255,255,0.2)',
                        textShadow: '0 2px 4px rgba(0, 0, 0, 0.75)',
                      }}
                    >
                      <span>❄️ التجميد مفعّل حالياً — المتبقي:</span>
                      <span
                        dir="ltr"
                        style={{
                          fontFamily: 'monospace',
                          color: '#fef08a',
                          fontSize: '33px',
                          fontWeight: '900',
                          letterSpacing: '0.5px',
                          textShadow: '0 2px 6px rgba(0, 0, 0, 0.9)',
                        }}
                      >
                        {formatFishingCountdown(freezeMetrics.freezeRemainingMs)}
                      </span>
                    </div>
                  )}

                  {/* Enlarged Twin Purchase Buttons: 10M Gold OR 1,000 Gems */}
                  <div style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px' }}>
                    <button
                      type="button"
                      onClick={() => buyFreezeWith('gold')}
                      style={{
                        width: '100%',
                        background: 'linear-gradient(180deg, #fcd34d 0%, #f59e0b 55%, #d97706 100%)',
                        color: '#0f172a',
                        border: '3px solid #fef9c3',
                        borderRadius: '18px',
                        padding: '24px 16px',
                        fontSize: '28px',
                        fontWeight: '900',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '12px',
                        boxShadow: '0 6px 22px rgba(245, 158, 11, 0.52)',
                      }}
                    >
                      <img src={GOLD_COIN_ICON} alt="" style={{ width: '38px', height: '38px', objectFit: 'contain' }} />
                      <span>10 مليون ذهب</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => buyFreezeWith('gems')}
                      style={{
                        width: '100%',
                        background: 'linear-gradient(180deg, #38bdf8 0%, #0284c7 55%, #0369a1 100%)',
                        color: '#ffffff',
                        border: '3px solid #e0f2fe',
                        borderRadius: '18px',
                        padding: '24px 16px',
                        fontSize: '28px',
                        fontWeight: '900',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '12px',
                        textShadow: '0 2px 4px rgba(0, 0, 0, 0.65)',
                        boxShadow: '0 6px 22px rgba(14, 165, 233, 0.52)',
                      }}
                    >
                      <img src={GEM_ICON} alt="" style={{ width: '38px', height: '38px', objectFit: 'contain' }} />
                      <span>1,000 جوهرة</span>
                    </button>
                  </div>

                  {ownedFreezeQty > 0 && onActivateFreezeCard && (
                    <button
                      type="button"
                      onClick={onActivateFreezeCard}
                      style={{
                        width: '100%',
                        marginTop: '18px',
                        background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                        color: '#ffffff',
                        border: '3px solid #86efac',
                        borderRadius: '18px',
                        padding: '20px 18px',
                        fontSize: '25px',
                        fontWeight: '900',
                        cursor: 'pointer',
                        textShadow: '0 2px 4px rgba(0, 0, 0, 0.55)',
                        boxShadow: '0 6px 22px rgba(34, 197, 94, 0.45)',
                      }}
                    >
                      {isFreezeActiveNow
                        ? '❄️ تمديد التجميد +24 ساعة (استخدام بطاقة)'
                        : '❄️ تفعيل بطاقة التجميد الآن (24 ساعة)'}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
          </div>
        )}


        {/* ==================== 6. TAB: خلفيات (Backgrounds) ==================== */}
        {shopSubTab === 'backgrounds' && (
          <div>
            <div
              style={{
                background: 'linear-gradient(90deg, rgba(6, 78, 59, 0.9), rgba(2, 44, 34, 0.9))',
                border: '2px solid rgba(16, 185, 129, 0.75)',
                borderRadius: '14px',
                padding: '14px 20px',
                marginBottom: '20px',
                color: '#a7f3d0',
                fontSize: '16px',
                fontWeight: '900',
                textAlign: 'center',
                boxShadow: '0 4px 18px rgba(16, 185, 129, 0.35)',
              }}
            >
              🖼️ خلفيات الميناء – بدّل بين الخلفيات المملوكة مجاناً أو اشترِ الخلفيات الجديدة بـ 1,000 جوهرة
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
                gap: '16px',
              }}
            >
              {HARBOR_BACKGROUNDS.map((bg) => {
                const isEquipped = resolveCanonicalHarborBgId(bgTheme) === bg.id;
                const priceGems = Math.max(0, Number(bg.priceGems) || 0);
                const priceGold = Math.max(0, Number(bg.priceGold) || 0);
                const isOwned = isHarborBackgroundOwned(bg, ownedBackgrounds);
                return (
                  <div
                    key={bg.id}
                    style={{
                      background: 'linear-gradient(to bottom, rgba(6, 35, 28, 0.92), rgba(3, 20, 16, 0.96))',
                      border: isEquipped
                        ? '2.5px solid #facc15'
                        : !isOwned && priceGems > 0
                        ? '2px solid rgba(56, 189, 248, 0.72)'
                        : '2px solid rgba(16, 185, 129, 0.65)',
                      borderRadius: '16px',
                      padding: '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      textAlign: 'center',
                      position: 'relative',
                      boxShadow: isEquipped
                        ? '0 0 22px rgba(250, 204, 21, 0.4)'
                        : !isOwned && priceGems > 0
                        ? '0 6px 20px rgba(14, 165, 233, 0.25)'
                        : '0 6px 18px rgba(0,0,0,0.6)',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        aspectRatio: '3 / 4',
                        maxHeight: '290px',
                        borderRadius: '12px',
                        overflow: 'hidden',
                        position: 'relative',
                        marginBottom: '12px',
                        border: isEquipped ? '1.5px solid rgba(250, 204, 21, 0.7)' : '1px solid rgba(16, 185, 129, 0.45)',
                        background: '#041410',
                      }}
                    >
                      <img
                        src={isHarborNightTime() && bg.nightImage ? bg.nightImage : bg.image}
                        alt={bg.title}
                        loading="lazy"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          objectPosition: 'center',
                          display: 'block',
                        }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          top: '8px',
                          right: '8px',
                          background: isEquipped
                            ? 'rgba(234, 179, 8, 0.95)'
                            : isOwned
                            ? 'rgba(6, 78, 59, 0.92)'
                            : 'rgba(12, 74, 110, 0.92)',
                          color: isEquipped ? '#000' : isOwned ? '#a7f3d0' : '#bae6fd',
                          fontSize: '11px',
                          fontWeight: '900',
                          padding: '3px 9px',
                          borderRadius: '8px',
                          boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
                        }}
                      >
                        {isEquipped ? 'مجهزة الآن ✓' : isOwned && priceGems > 0 ? 'مملوكة ✓' : bg.rarity}
                      </span>
                    </div>

                    <div style={{ fontSize: '15px', fontWeight: '900', color: '#ecfdf5', marginBottom: '4px' }}>
                      {bg.title}
                    </div>
                    <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '12px', lineHeight: 1.5, minHeight: '36px' }}>
                      {bg.subtitle}
                    </div>

                    <button
                      onClick={() => buyBackground(bg)}
                      disabled={isEquipped}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        background: isEquipped
                          ? 'linear-gradient(to bottom, #eab308, #ca8a04)'
                          : isOwned
                          ? 'linear-gradient(to bottom, #10b981, #047857)'
                          : priceGems > 0
                          ? 'linear-gradient(to bottom, #0ea5e9, #1d4ed8)'
                          : 'linear-gradient(to bottom, #10b981, #047857)',
                        color: isEquipped ? '#000' : '#fff',
                        border: 'none',
                        borderRadius: '10px',
                        padding: '11px 0',
                        fontSize: '15px',
                        fontWeight: '900',
                        cursor: isEquipped ? 'default' : 'pointer',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
                        opacity: isEquipped ? 0.95 : 1,
                      }}
                    >
                      {isEquipped ? (
                        'مجهزة الآن ✓'
                      ) : isOwned ? (
                        'تبديل لهذه الخلفية 🔄'
                      ) : priceGems > 0 ? (
                        <>
                          <img src={GEM_ICON} alt="جوهرة" style={{ width: '18px', height: '18px', objectFit: 'contain' }} />
                          <span>{priceGems.toLocaleString()} جوهرة</span>
                        </>
                      ) : (
                        `🪙 ${priceGold.toLocaleString()}`
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== 6. TAB: شحن (Direct Transfer Recharge) ==================== */}
        {shopSubTab === 'recharge' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Top Direct-Transfer Notice Banner */}
            <div
              style={{
                background: 'linear-gradient(90deg, rgba(8, 26, 48, 0.96) 0%, rgba(3, 12, 24, 0.98) 50%, rgba(8, 26, 48, 0.96) 100%)',
                border: '1.5px solid rgba(56, 189, 248, 0.5)',
                borderRadius: '14px',
                padding: '13px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                boxShadow: '0 4px 15px rgba(0,0,0,0.75), inset 0 0 10px rgba(56, 189, 248, 0.14)',
              }}
            >
              <span style={{ fontSize: '24px', color: '#38bdf8', flexShrink: 0 }}>🏦</span>
              <div
                style={{
                  fontSize: '19px',
                  fontWeight: '900',
                  color: '#f0f9ff',
                  textAlign: 'center',
                  flex: 1,
                  lineHeight: '1.55',
                }}
              >
                جميع المبالغ بالريال السعودي — يتم الشحن عبر التحويل المباشر لحساب المتجر، وتُضاف الجواهر أو الباقات إلى حسابك بعد التحقق من التحويل واعتماد الطلب من الإدارة.
              </div>
              <span style={{ fontSize: '24px', color: '#38bdf8', flexShrink: 0 }}>⚓</span>
            </div>

            {/* Action & Status Strip: Restore/Refresh Orders + My Orders Toggle + Notice */}
            <div
              style={{
                display: 'flex',
                gap: '10px',
                alignItems: 'stretch',
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                disabled={isRestoringOrder}
                onClick={handleRestorePurchases}
                style={{
                  flex: '0 1 auto',
                  background: 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)',
                  border: '2px solid rgba(56, 189, 248, 0.65)',
                  borderRadius: '12px',
                  padding: '11px 18px',
                  color: '#7dd3fc',
                  fontSize: '18px',
                  fontWeight: '900',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: isRestoringOrder ? 'wait' : 'pointer',
                  whiteSpace: 'nowrap',
                  opacity: isRestoringOrder ? 0.7 : 1,
                  fontFamily: 'Cairo, sans-serif',
                }}
              >
                <span>{isRestoringOrder ? '⏳ جاري التحديث...' : '🔄 استرجاع المشتريات وتحديث الطلبات'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMyOrders((prev) => !prev);
                  if (!showMyOrders) void loadMyOrders();
                }}
                style={{
                  flex: '0 1 auto',
                  background: showMyOrders
                    ? 'linear-gradient(180deg, #ca8a04 0%, #854d0e 100%)'
                    : 'rgba(15, 23, 42, 0.92)',
                  border: '2px solid rgba(250, 204, 21, 0.65)',
                  borderRadius: '12px',
                  padding: '11px 18px',
                  color: showMyOrders ? '#fff' : '#fde047',
                  fontSize: '18px',
                  fontWeight: '900',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  fontFamily: 'Cairo, sans-serif',
                }}
              >
                📋 طلباتي ({myOrders.length})
              </button>

              <div
                style={{
                  flex: '1 1 260px',
                  background: 'rgba(245, 158, 11, 0.14)',
                  border: '2px solid rgba(251, 191, 36, 0.48)',
                  borderRadius: '12px',
                  padding: '10px 16px',
                  color: '#fef3c7',
                  fontSize: '17px',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  lineHeight: '1.45',
                }}
              >
                ⏳ بعد التحويل اختر الباقة وأدخل رقم المرجع لإرسال الطلب للمراجعة والاعتماد.
              </div>
            </div>

            {restoreBanner && (
              <div
                style={{
                  background:
                    restoreBanner.type === 'success'
                      ? 'rgba(6, 78, 59, 0.5)'
                      : restoreBanner.type === 'error'
                        ? 'rgba(127, 29, 29, 0.5)'
                        : 'rgba(30, 41, 59, 0.85)',
                  border: `2px solid ${
                    restoreBanner.type === 'success'
                      ? '#34d399'
                      : restoreBanner.type === 'error'
                        ? '#f87171'
                        : '#38bdf8'
                  }`,
                  borderRadius: '12px',
                  padding: '12px 16px',
                  color: '#fff',
                  fontSize: '18px',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <span>{restoreBanner.message}</span>
                <button
                  type="button"
                  onClick={() => setRestoreBanner(null)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#f1f5f9',
                    cursor: 'pointer',
                    fontSize: '20px',
                    fontWeight: 'bold',
                  }}
                >
                  ✕
                </button>
              </div>
            )}

            {/* Player's Own Submitted Transfer Orders Panel */}
            {showMyOrders && (
              <div
                style={{
                  background: 'rgba(8, 18, 36, 0.96)',
                  border: '2px solid rgba(250, 204, 21, 0.45)',
                  borderRadius: '16px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                  }}
                >
                  <strong style={{ fontSize: '20px', color: '#fde047' }}>
                    📋 سجل طلبات التحويل الخاصة بك
                  </strong>
                  <button
                    type="button"
                    onClick={() => setShowMyOrders(false)}
                    style={{
                      background: 'rgba(30, 41, 59, 0.9)',
                      border: '1px solid rgba(148, 163, 184, 0.4)',
                      color: '#cbd5e1',
                      borderRadius: '8px',
                      padding: '4px 10px',
                      fontSize: '14px',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                    }}
                  >
                    إخفاء
                  </button>
                </div>

                {myOrdersError ? (
                  <div
                    style={{
                      background: 'rgba(127, 29, 29, 0.45)',
                      border: '1px solid #f87171',
                      borderRadius: '10px',
                      color: '#fecaca',
                      fontSize: '15px',
                      padding: '10px 12px',
                    }}
                  >
                    {myOrdersError}
                  </div>
                ) : myOrders.length === 0 ? (
                  <div style={{ color: '#94a3b8', fontSize: '16px', textAlign: 'center', padding: '12px 0' }}>
                    لم تقم بإرسال أي طلب تحويل حتى الآن. اختر إحدى الباقات بالأسفل لبدء الطلب.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {myOrders.map((ord) => {
                      const badge = ORDER_STATUS_BADGE[ord.status] || ORDER_STATUS_BADGE.pending;
                      return (
                        <div
                          key={ord.id}
                          style={{
                            background: 'rgba(15, 23, 42, 0.9)',
                            border: `1.5px solid ${badge.border}`,
                            borderRadius: '12px',
                            padding: '12px 14px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '10px',
                              flexWrap: 'wrap',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span
                                style={{
                                  background: badge.bg,
                                  border: `1px solid ${badge.border}`,
                                  color: badge.color,
                                  borderRadius: '8px',
                                  padding: '2px 10px',
                                  fontSize: '14px',
                                  fontWeight: '900',
                                }}
                              >
                                {badge.label}
                              </span>
                              <strong style={{ fontSize: '17px', color: '#fff' }}>{ord.packageTitle}</strong>
                            </div>
                            <strong style={{ fontSize: '17px', color: '#34d399' }}>
                              {ord.amountSar} ر.س • {ord.givesGems.toLocaleString()} 💎
                            </strong>
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '14px',
                              fontSize: '14px',
                              color: '#cbd5e1',
                            }}
                          >
                            <span>
                              رقم الطلب: <strong style={{ direction: 'ltr', display: 'inline-block' }}>{ord.id}</strong>
                            </span>
                            <span>
                              رقم المرجع:{' '}
                              <strong style={{ color: '#38bdf8', direction: 'ltr', display: 'inline-block' }}>
                                {ord.referenceNumber || 'غير مرفق'}
                              </strong>
                            </span>
                            {ord.receiptUrl && (
                              <span style={{ color: '#6ee7b7', fontWeight: 'bold' }}>
                                🧾 صورة الإيصال مرفقة
                              </span>
                            )}
                            {ord.reviewNote && (
                              <span style={{ color: '#fde68a' }}>ملاحظة الإدارة: {ord.reviewNote}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Packages Vertical List - Enlarged for 1024px mobile viewport clarity */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '6px' }}>
              {filteredRecharge.map(pkg => (
                <div
                  key={pkg.id}
                  style={{
                    position: 'relative',
                    direction: 'ltr',
                    background: 'linear-gradient(90deg, rgba(8, 22, 38, 0.96) 0%, rgba(3, 10, 20, 0.98) 50%, rgba(8, 22, 38, 0.96) 100%)',
                    border: `2px solid ${pkg.theme.cardBorder}`,
                    borderRadius: '18px',
                    padding: '16px 22px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    boxShadow: `0 4px 18px rgba(0,0,0,0.85), inset 0 0 14px ${pkg.theme.innerGlow}`,
                    overflow: 'hidden',
                  }}
                >
                  {/* Diagonal Ribbon for Top Seller if present */}
                  {pkg.ribbon && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '16px',
                        left: '-36px',
                        transform: 'rotate(-45deg)',
                        background: 'linear-gradient(90deg, #9333ea, #7e22ce)',
                        color: '#fff',
                        fontSize: '14px',
                        fontWeight: '900',
                        padding: '3px 40px',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.7)',
                        border: '1px solid #c084fc',
                        zIndex: 5,
                        letterSpacing: '0.3px',
                      }}
                    >
                      {pkg.ribbon}
                    </div>
                  )}

                  {/* Far Left Column: 3D Artwork Image Container */}
                  <div
                    style={{
                      position: 'relative',
                      width: '108px',
                      height: '90px',
                      borderRadius: '14px',
                      background: 'radial-gradient(circle, rgba(14, 38, 66, 0.95) 0%, rgba(3, 12, 24, 0.98) 100%)',
                      border: '2px solid rgba(56, 189, 248, 0.65)',
                      boxShadow: 'inset 0 0 10px rgba(0,0,0,0.9), 0 0 12px rgba(56, 189, 248, 0.35)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={pkg.image}
                      alt={pkg.title}
                      width={108}
                      height={90}
                      loading="eager"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        filter: 'brightness(1.05) contrast(1.1)',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.25) 0%, transparent 65%)',
                        pointerEvents: 'none',
                      }}
                    />
                  </div>

                  {/* Mid-Left Column: Base Amount */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: '145px',
                      direction: 'rtl',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '36px',
                        fontWeight: '900',
                        color: '#ffffff',
                        fontFamily: 'Cairo, sans-serif',
                        lineHeight: 1.1,
                        letterSpacing: '0.5px',
                        textShadow: '0 2px 8px rgba(0,0,0,0.95), 0 0 12px rgba(255,255,255,0.45)',
                      }}
                    >
                      {pkg.baseGems.toLocaleString()}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '20px',
                        color: '#7dd3fc',
                        fontWeight: '900',
                        marginTop: '3px',
                      }}
                    >
                      <span>جوهرة</span>
                      <span style={{ fontSize: '20px' }}>💎</span>
                    </div>
                  </div>

                  {/* Filigree Divider */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: 0.45,
                      color: '#d4af37',
                      fontSize: '16px',
                    }}
                  >
                    <span>◆</span>
                  </div>

                  {/* Center Column: Bonus Gifts */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: '190px',
                      direction: 'rtl',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '25px',
                        fontWeight: '900',
                        color: '#fde047',
                        fontFamily: 'Cairo, sans-serif',
                        lineHeight: 1.2,
                        textShadow: '0 2px 8px rgba(0,0,0,0.95), 0 0 10px rgba(250, 204, 21, 0.5)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      + {pkg.bonusGems.toLocaleString()} جوهرة
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '19px',
                        color: '#fef9c3',
                        fontWeight: '900',
                        marginTop: '3px',
                      }}
                    >
                      <span>هدية مجانية</span>
                      <span style={{ fontSize: '19px' }}>🎁</span>
                    </div>
                    {pkg.givesDragonSSGear ? (
                      <div
                        style={{
                          marginTop: '6px',
                          padding: '3px 10px',
                          borderRadius: '999px',
                          background: 'linear-gradient(135deg, rgba(120, 74, 8, 0.95), rgba(66, 38, 4, 0.95))',
                          border: '1.5px solid #f5c451',
                          color: '#fef08a',
                          fontSize: '14px',
                          fontWeight: '900',
                          whiteSpace: 'nowrap',
                          boxShadow: '0 0 12px rgba(245, 196, 81, 0.35)',
                        }}
                      >
                        ⚔️ +{pkg.givesDragonSSGear} سلاح تنين SS حصري
                      </div>
                    ) : null}
                  </div>

                  {/* Filigree Divider */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: 0.45,
                      color: '#d4af37',
                      fontSize: '16px',
                    }}
                  >
                    <span>◆</span>
                  </div>

                  {/* Far Right Column: Price Box with % Free Pill Tag & Gradient Button */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '8px',
                      minWidth: '165px',
                      flexShrink: 0,
                      direction: 'rtl',
                    }}
                  >
                    {/* Free Percentage Pill Tag */}
                    <div
                      style={{
                        background: pkg.theme.tagBg,
                        border: `1.5px solid ${pkg.theme.tagBorder}`,
                        borderRadius: '14px',
                        padding: '4px 14px',
                        fontSize: '17px',
                        fontWeight: '900',
                        color: pkg.theme.tagText,
                        boxShadow: `0 0 10px ${pkg.theme.innerGlow}`,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <span>+{pkg.freePercent}% مجاناً</span>
                    </div>

                    {/* Price Action Button */}
                    <button
                      onClick={() => handlePay(pkg)}
                      style={{
                        width: '100%',
                        background: pkg.theme.btnGrad,
                        border: `2px solid ${pkg.theme.btnBorder}`,
                        borderRadius: '12px',
                        padding: '11px 20px',
                        color: '#ffffff',
                        fontSize: '24px',
                        fontWeight: '900',
                        fontFamily: 'Cairo, sans-serif',
                        cursor: 'pointer',
                        boxShadow: pkg.theme.btnShadow,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        transition: 'transform 0.15s, box-shadow 0.15s',
                        whiteSpace: 'nowrap',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.04)')}
                      onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
                    >
                      <span>{pkg.price} ر.س</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Trust & Process Bar — clarifies direct transfer + review approval */}
            <div
              style={{
                marginTop: '14px',
                direction: 'ltr',
                background: 'linear-gradient(90deg, rgba(8, 26, 48, 0.95) 0%, rgba(3, 12, 24, 0.98) 50%, rgba(8, 26, 48, 0.95) 100%)',
                border: '2px solid rgba(56, 189, 248, 0.45)',
                borderRadius: '16px',
                padding: '16px 20px',
                display: 'flex',
                justifyContent: 'space-around',
                alignItems: 'center',
                gap: '14px',
                boxShadow: '0 4px 15px rgba(0,0,0,0.8), inset 0 0 10px rgba(56, 189, 248, 0.12)',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', direction: 'rtl' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '19px', fontWeight: '900', color: '#f0f9ff' }}>
                  <span style={{ fontSize: '21px' }}>🏦</span>
                  <span>تحويل مباشر</span>
                </div>
                <span style={{ fontSize: '16px', color: '#7dd3fc', fontWeight: '900' }}>لحساب المتجر</span>
              </div>

              <div style={{ width: '1.5px', height: '36px', background: 'rgba(56, 189, 248, 0.35)' }} />

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', direction: 'rtl' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '19px', fontWeight: '900', color: '#f0f9ff' }}>
                  <span style={{ fontSize: '21px' }}>✅</span>
                  <span>تسليم بعد التحقق</span>
                </div>
                <span style={{ fontSize: '16px', color: '#7dd3fc', fontWeight: '900' }}>واعتماد الطلب</span>
              </div>

              <div style={{ width: '1.5px', height: '36px', background: 'rgba(56, 189, 248, 0.35)' }} />

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', direction: 'rtl' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '19px', fontWeight: '900', color: '#f0f9ff' }}>
                  <span style={{ fontSize: '21px' }}>🛡️</span>
                  <span>مراجعة موثّقة</span>
                </div>
                <span style={{ fontSize: '16px', color: '#7dd3fc', fontWeight: '900' }}>ومنع التكرار</span>
              </div>

              <div style={{ width: '1.5px', height: '36px', background: 'rgba(56, 189, 248, 0.35)' }} />

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', direction: 'rtl' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '19px', fontWeight: '900', color: '#f0f9ff' }}>
                  <span style={{ fontSize: '21px' }}>🎧</span>
                  <span>دعم ومتابعة</span>
                </div>
                <span style={{ fontSize: '16px', color: '#7dd3fc', fontWeight: '900' }}>لطلبات الشحن</span>
              </div>
            </div>
          </div>
        )}
          </>
        )}
      </div>

      {/* Direct Bank/Wallet Transfer Order Submission Modal */}
      {payingItem && (
        <div
          onClick={() => {
            if (transferStep !== 'submitting') {
              setPayingItem(null);
            }
          }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 18, 0.92)',
            zIndex: 300,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            direction: 'rtl',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'linear-gradient(180deg, #0f172a 0%, #070d1a 100%)',
              border: '3.5px solid #facc15',
              borderRadius: '28px',
              maxWidth: '960px',
              width: '100%',
              maxHeight: '94vh',
              overflowY: 'auto',
              padding: '32px 34px',
              color: '#fff',
              boxShadow: '0 26px 65px rgba(0,0,0,0.95), 0 0 32px rgba(250, 204, 21, 0.25)',
              position: 'relative',
              fontFamily: 'Cairo, sans-serif',
            }}
          >
            {/* Close Button */}
            {transferStep !== 'submitting' && (
              <button
                type="button"
                onClick={() => setPayingItem(null)}
                aria-label="إغلاق"
                style={{
                  position: 'absolute',
                  top: '20px',
                  left: '20px',
                  width: '56px',
                  height: '56px',
                  borderRadius: '16px',
                  background: 'rgba(30, 41, 59, 0.98)',
                  border: '2.5px solid rgba(250, 204, 21, 0.75)',
                  color: '#fde047',
                  fontSize: '28px',
                  fontWeight: '900',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                ✕
              </button>
            )}

            {/* Package Summary Header */}
            <div
              style={{
                background: 'rgba(30, 41, 59, 0.94)',
                border: '2.5px solid rgba(250, 204, 21, 0.6)',
                borderRadius: '20px',
                padding: '22px 26px',
                marginBottom: '22px',
                paddingLeft: '88px',
              }}
            >
              <div style={{ fontSize: '31px', fontWeight: '900', color: '#fef08a', lineHeight: 1.35 }}>
                {payingItem.title}
              </div>
              <div style={{ fontSize: '23px', fontWeight: '800', color: '#f0f9ff', marginTop: '10px', lineHeight: 1.6 }}>
                {payingItem.id === CARGO_SHIPS_BUNDLE.id
                  ? `تشمل 3 سفن شحن + ${payingItem.givesGems.toLocaleString()} جوهرة 💎 وكامل الطواقم — تُضاف بعد التحقق واعتماد الطلب`
                  : `ستحصل على ${payingItem.givesGems.toLocaleString()} جوهرة 💎 بعد التحقق من التحويل واعتماد الطلب`}
              </div>
              <strong style={{ color: '#4ade80', display: 'block', marginTop: '12px', fontSize: '29px', fontWeight: '900' }}>
                المبلغ المطلوب تحويله: {payingItem.price} ر.س
              </strong>
            </div>

            {transferStep === 'error' && (
              <div style={{ textAlign: 'center', padding: '20px 0' }}>
                <span style={{ fontSize: '58px', display: 'block', marginBottom: '14px' }}>⚠️</span>
                <p style={{ fontSize: '24px', fontWeight: '800', color: '#fecaca', lineHeight: 1.7, marginBottom: '24px' }}>
                  {transferError || 'تعذر متابعة الطلب.'}
                </p>
                <button
                  type="button"
                  onClick={() => setPayingItem(null)}
                  style={{
                    width: '100%',
                    background: '#475569',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '16px',
                    padding: '18px',
                    fontWeight: '900',
                    fontSize: '24px',
                    cursor: 'pointer',
                    fontFamily: 'Cairo, sans-serif',
                  }}
                >
                  إغلاق
                </button>
              </div>
            )}

            {(transferStep === 'form' || transferStep === 'submitting') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
                {/* Client Bank / Wallet Transfer Details Box */}
                <div
                  style={{
                    background: 'rgba(8, 22, 42, 0.97)',
                    border: '2.5px solid rgba(56, 189, 248, 0.7)',
                    borderRadius: '20px',
                    padding: '22px 24px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                  }}
                >
                  <div style={{ fontSize: '27px', fontWeight: '900', color: '#7dd3fc', marginBottom: '4px' }}>
                    🏦 بيانات التحويل المباشر لحساب العميل
                  </div>

                  {transferConfigLoading && !transferConfig ? (
                    <div style={{ fontSize: '22px', color: '#e2e8f0', fontWeight: '800' }}>⏳ جاري تحميل بيانات الحساب...</div>
                  ) : transferConfigError && !transferConfig ? (
                    <div
                      style={{
                        background: 'rgba(127, 29, 29, 0.55)',
                        border: '2px solid #f87171',
                        borderRadius: '16px',
                        padding: '18px 20px',
                        color: '#fecaca',
                        fontSize: '21px',
                        fontWeight: '800',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        lineHeight: 1.6,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                        <span style={{ color: '#fef08a', fontWeight: '900', fontSize: '22px' }}>
                          {transferConfigErrorMeta?.reasonCode === 'SERVICE_ROLE_KEY_MISSING'
                            ? '🔑 مفتاح SUPABASE_SERVICE_ROLE_KEY غير مضبوط'
                            : transferConfigErrorMeta?.reasonCode === 'INVALID_API_KEY'
                              ? '🚫 مفتاح الاتصال مرفوض من Supabase'
                              : transferConfigErrorMeta?.reasonCode === 'PERMISSION_DENIED'
                                ? '🔒 صلاحيات جدول app_settings تمنع الوصول'
                                : transferConfigErrorMeta?.reasonCode === 'SUPABASE_URL_MISSING' || transferConfigErrorMeta?.reasonCode === 'INVALID_SUPABASE_URL'
                                  ? '🌐 عنوان SUPABASE_URL غير مضبوط'
                                  : '⚠️ تعذر تحميل بيانات التحويل'}
                        </span>
                        {transferConfigErrorMeta?.httpStatus ? (
                          <span
                            style={{
                              background: 'rgba(0,0,0,0.35)',
                              border: '1px solid rgba(255,255,255,0.28)',
                              borderRadius: '8px',
                              padding: '3px 10px',
                              fontSize: '16px',
                              color: '#fde68a',
                              direction: 'ltr',
                            }}
                          >
                            HTTP {transferConfigErrorMeta.httpStatus}
                          </span>
                        ) : null}
                      </div>
                      <span>{transferConfigError}</span>
                      {transferConfigErrorMeta?.hint && (
                        <div
                          style={{
                            background: 'rgba(15, 23, 42, 0.6)',
                            border: '1px solid rgba(248, 113, 113, 0.45)',
                            borderRadius: '12px',
                            padding: '10px 14px',
                            fontSize: '18px',
                            color: '#fde68a',
                            fontWeight: '700',
                          }}
                        >
                          💡 {transferConfigErrorMeta.hint}
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={transferConfigLoading}
                        onClick={() => void loadTransferConfig()}
                        style={{
                          alignSelf: 'flex-start',
                          background: transferConfigLoading ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.18)',
                          border: '2px solid rgba(255,255,255,0.45)',
                          borderRadius: '12px',
                          color: '#fff',
                          padding: '11px 22px',
                          fontSize: '20px',
                          fontWeight: '900',
                          cursor: transferConfigLoading ? 'wait' : 'pointer',
                          opacity: transferConfigLoading ? 0.7 : 1,
                          fontFamily: 'Cairo, sans-serif',
                        }}
                      >
                        {transferConfigLoading ? '⏳ جاري إعادة المحاولة...' : '🔄 إعادة المحاولة'}
                      </button>
                    </div>
                  ) : (
                    <>
                      {[
                        { key: 'bankName', label: 'البنك / الجهة', value: transferConfig?.bankName || '' },
                        { key: 'accountHolder', label: 'اسم المستفيد', value: transferConfig?.accountHolder || '' },
                        { key: 'iban', label: 'الآيبان (IBAN)', value: transferConfig?.iban || '', ltr: true, copyable: true },
                        { key: 'accountNumber', label: 'رقم الحساب', value: transferConfig?.accountNumber || '', ltr: true, copyable: true },
                        { key: 'stcPay', label: 'STC Pay / المحفظة', value: transferConfig?.stcPay || '', ltr: true, copyable: true },
                      ]
                        .filter((item) => Boolean(item.value))
                        .map((item) => (
                          <div
                            key={item.key}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '14px',
                              background: 'rgba(2, 6, 23, 0.85)',
                              border: '1.5px solid rgba(56, 189, 248, 0.4)',
                              borderRadius: '14px',
                              padding: '14px 18px',
                              flexWrap: 'wrap',
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontSize: '20px', fontWeight: '800', color: '#e2e8f0', marginBottom: '4px' }}>
                                {item.label}
                              </div>
                              <div
                                style={{
                                  fontSize: item.ltr ? '27px' : '26px',
                                  fontWeight: '900',
                                  color: '#ffffff',
                                  direction: item.ltr ? 'ltr' : 'rtl',
                                  textAlign: item.ltr ? 'left' : 'right',
                                  wordBreak: 'break-all',
                                  letterSpacing: item.ltr ? '0.6px' : 'normal',
                                }}
                              >
                                {item.value}
                              </div>
                            </div>
                            {item.copyable && (
                              <button
                                type="button"
                                onClick={() => void handleCopyText(item.key, item.value)}
                                style={{
                                  background:
                                    copiedField === item.key
                                      ? 'rgba(16, 185, 129, 0.32)'
                                      : 'rgba(56, 189, 248, 0.24)',
                                  border: `2px solid ${copiedField === item.key ? '#34d399' : '#38bdf8'}`,
                                  color: copiedField === item.key ? '#6ee7b7' : '#e0f2fe',
                                  borderRadius: '12px',
                                  padding: '12px 24px',
                                  fontSize: '22px',
                                  fontWeight: '900',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                  fontFamily: 'Cairo, sans-serif',
                                }}
                              >
                                {copiedField === item.key ? '✓ تم النسخ' : 'نسخ'}
                              </button>
                            )}
                          </div>
                        ))}

                      {transferConfig?.instructions && (
                        <div
                          style={{
                            fontSize: '22px',
                            fontWeight: '800',
                            color: '#fef08a',
                            background: 'rgba(245, 158, 11, 0.16)',
                            border: '2px solid rgba(251, 191, 36, 0.55)',
                            borderRadius: '14px',
                            padding: '16px 20px',
                            lineHeight: 1.65,
                          }}
                        >
                          {transferConfig.instructions}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Transfer Submission Form */}
                <form onSubmit={handleSubmitTransferOrder} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '24px', fontWeight: '900', color: '#ffffff' }}>
                    <span>رقم المرجع / العملية (اختياري)</span>
                    <input
                      type="text"
                      maxLength={80}
                      disabled={transferStep === 'submitting'}
                      value={referenceNumber}
                      onChange={(e) => setReferenceNumber(e.target.value)}
                      placeholder="مثال: TRF-98451230 (اختياري)"
                      style={{
                        width: '100%',
                        padding: '18px 20px',
                        borderRadius: '14px',
                        border: '2px solid rgba(148, 163, 184, 0.65)',
                        background: 'rgba(15, 23, 42, 0.96)',
                        color: '#ffffff',
                        fontSize: '24px',
                        fontWeight: '800',
                        direction: 'ltr',
                        textAlign: 'left',
                        fontFamily: 'Cairo, sans-serif',
                        boxSizing: 'border-box',
                      }}
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '24px', fontWeight: '900', color: '#ffffff' }}>
                    <span>اسم صاحب الحساب المحوّل منه (اختياري)</span>
                    <input
                      type="text"
                      maxLength={120}
                      disabled={transferStep === 'submitting'}
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="مثال: أحمد محمد"
                      style={{
                        width: '100%',
                        padding: '18px 20px',
                        borderRadius: '14px',
                        border: '2px solid rgba(148, 163, 184, 0.65)',
                        background: 'rgba(15, 23, 42, 0.96)',
                        color: '#ffffff',
                        fontSize: '24px',
                        fontWeight: '800',
                        fontFamily: 'Cairo, sans-serif',
                        boxSizing: 'border-box',
                      }}
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '24px', fontWeight: '900', color: '#ffffff' }}>
                    <span>ملاحظة أو إثبات التحويل (اختياري)</span>
                    <textarea
                      rows={2}
                      maxLength={500}
                      disabled={transferStep === 'submitting'}
                      value={proofNote}
                      onChange={(e) => setProofNote(e.target.value)}
                      placeholder="مثال: تم التحويل من بنك الراجحي الساعة 8:30 مساءً أو رابط إيصال التحويل"
                      style={{
                        width: '100%',
                        padding: '18px 20px',
                        borderRadius: '14px',
                        border: '2px solid rgba(148, 163, 184, 0.65)',
                        background: 'rgba(15, 23, 42, 0.96)',
                        color: '#ffffff',
                        fontSize: '23px',
                        fontWeight: '800',
                        fontFamily: 'Cairo, sans-serif',
                        boxSizing: 'border-box',
                        resize: 'vertical',
                      }}
                    />
                  </label>

                  {/* Mandatory Receipt Image Upload Field */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <span style={{ fontSize: '24px', fontWeight: '900', color: '#ffffff' }}>
                      صورة إيصال التحويل * (مطلوب — بحد أقصى 4MB)
                    </span>
                    <input
                      ref={receiptInputRef}
                      type="file"
                      accept="image/*"
                      disabled={transferStep === 'submitting' || receiptReading}
                      onChange={handleReceiptFileChange}
                      style={{ display: 'none' }}
                    />
                    <div
                      style={{
                        background: 'rgba(15, 23, 42, 0.9)',
                        border: receiptDataUrl
                          ? '2.5px solid rgba(52, 211, 153, 0.75)'
                          : '2.5px dashed rgba(251, 191, 36, 0.75)',
                        borderRadius: '16px',
                        padding: '18px 20px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '14px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <button
                          type="button"
                          disabled={transferStep === 'submitting' || receiptReading}
                          onClick={() => receiptInputRef.current?.click()}
                          style={{
                            background: 'rgba(56, 189, 248, 0.24)',
                            border: '2px solid #38bdf8',
                            color: '#e0f2fe',
                            borderRadius: '12px',
                            padding: '14px 24px',
                            fontSize: '22px',
                            fontWeight: '900',
                            cursor: 'pointer',
                            fontFamily: 'Cairo, sans-serif',
                          }}
                        >
                          {receiptReading
                            ? '⏳ جاري تجهيز الصورة...'
                            : receiptDataUrl
                              ? '🔄 تغيير صورة الإيصال'
                              : '📎 إرفاق صورة الإيصال *'}
                        </button>

                        {receiptFileName ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '20px', color: '#6ee7b7', fontWeight: '900', direction: 'ltr' }}>
                              {receiptFileName} ({Math.max(1, Math.round(receiptFileSize / 1024))} KB)
                            </span>
                            <button
                              type="button"
                              disabled={transferStep === 'submitting'}
                              onClick={clearReceiptSelection}
                              style={{
                                background: 'rgba(239, 68, 68, 0.22)',
                                border: '1.5px solid rgba(248, 113, 113, 0.75)',
                                color: '#fecaca',
                                borderRadius: '10px',
                                padding: '8px 16px',
                                fontSize: '19px',
                                fontWeight: '900',
                                cursor: 'pointer',
                                fontFamily: 'Cairo, sans-serif',
                              }}
                            >
                              ✕ إزالة
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: '20px', color: '#fef08a', fontWeight: '800' }}>
                            JPG / PNG / WEBP — مطلوب
                          </span>
                        )}
                      </div>

                      {receiptDataUrl && (
                        <div
                          style={{
                            background: 'rgba(2, 6, 23, 0.9)',
                            border: '1.5px solid rgba(148, 163, 184, 0.35)',
                            borderRadius: '12px',
                            padding: '10px',
                            display: 'flex',
                            justifyContent: 'center',
                          }}
                        >
                          <img
                            src={receiptDataUrl}
                            alt="معاينة صورة إيصال التحويل"
                            style={{
                              maxWidth: '100%',
                              maxHeight: '280px',
                              borderRadius: '10px',
                              objectFit: 'contain',
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {transferError && (
                    <div
                      style={{
                        background: 'rgba(127, 29, 29, 0.6)',
                        border: '2px solid #f87171',
                        borderRadius: '14px',
                        padding: '16px 20px',
                        color: '#fecaca',
                        fontSize: '22px',
                        fontWeight: '900',
                        lineHeight: 1.6,
                      }}
                    >
                      {transferError}
                    </div>
                  )}

                  <div
                    style={{
                      fontSize: '21px',
                      fontWeight: '800',
                      color: '#f1f5f9',
                      lineHeight: 1.65,
                      background: 'rgba(15, 23, 42, 0.92)',
                      border: '1.5px solid rgba(148, 163, 184, 0.35)',
                      borderRadius: '14px',
                      padding: '16px 20px',
                    }}
                  >
                    ⏳ عند الإرسال يُسجَّل الطلب بحالة <strong style={{ color: '#fde68a' }}>قيد المراجعة</strong> فقط، ولا تُضاف الجواهر أو السفن إلا بعد التحقق من التحويل واعتماد الطلب من الإدارة.
                  </div>

                  <div style={{ display: 'flex', gap: '14px', marginTop: '6px' }}>
                    <button
                      type="submit"
                      disabled={transferStep === 'submitting'}
                      style={{
                        flex: 1,
                        background: 'linear-gradient(180deg, #10b981 0%, #059669 100%)',
                        color: '#fff',
                        border: '2.5px solid #6ee7b7',
                        borderRadius: '16px',
                        padding: '20px 24px',
                        fontWeight: '900',
                        fontSize: '26px',
                        cursor: transferStep === 'submitting' ? 'wait' : 'pointer',
                        opacity: transferStep === 'submitting' ? 0.75 : 1,
                        fontFamily: 'Cairo, sans-serif',
                        boxShadow: '0 6px 20px rgba(16, 185, 129, 0.4)',
                      }}
                    >
                      {transferStep === 'submitting'
                        ? '⏳ جاري إرسال الطلب...'
                        : '📤 إرسال طلب التحويل للمراجعة'}
                    </button>
                    <button
                      type="button"
                      disabled={transferStep === 'submitting'}
                      onClick={() => setPayingItem(null)}
                      style={{
                        background: '#334155',
                        color: '#fff',
                        border: '2px solid rgba(148, 163, 184, 0.5)',
                        borderRadius: '16px',
                        padding: '20px 30px',
                        fontWeight: '900',
                        fontSize: '23px',
                        cursor: 'pointer',
                        fontFamily: 'Cairo, sans-serif',
                      }}
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              </div>
            )}

            {transferStep === 'submitted' && submittedOrder && (
              <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '18px', padding: '12px 0' }}>
                <div style={{ fontSize: '60px' }}>⏳</div>
                <strong style={{ fontSize: '30px', fontWeight: '900', color: '#fef08a' }}>
                  تم استلام طلب التحويل — قيد المراجعة
                </strong>
                <p style={{ margin: 0, fontSize: '23px', fontWeight: '700', color: '#f1f5f9', lineHeight: 1.7 }}>
                  تم تسجيل طلبك بنجاح بحالة <strong style={{ color: '#fde68a' }}>قيد المراجعة (pending)</strong>. لم تُضف أي جواهر أو سفن بعد؛ ستتم الإضافة تلقائياً لحسابك فور مطابقة التحويل واعتماد الطلب من الإدارة.
                </p>

                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.96)',
                    border: '2.5px solid rgba(251, 191, 36, 0.65)',
                    borderRadius: '18px',
                    padding: '22px 24px',
                    textAlign: 'right',
                    fontSize: '23px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <div>
                    <span style={{ color: '#e2e8f0' }}>رقم الطلب: </span>
                    <strong style={{ color: '#fff', direction: 'ltr', display: 'inline-block' }}>
                      {submittedOrder.id}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: '#e2e8f0' }}>رقم المرجع: </span>
                    <strong style={{ color: '#38bdf8', direction: 'ltr', display: 'inline-block' }}>
                      {submittedOrder.referenceNumber || 'غير مرفق (الاعتماد عبر الإيصال)'}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: '#e2e8f0' }}>القيمة المعتمدة من الخادم: </span>
                    <strong style={{ color: '#4ade80' }}>
                      {submittedOrder.amountSar} ر.س ({submittedOrder.givesGems.toLocaleString()} 💎)
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: '#e2e8f0' }}>الحالة الحالية: </span>
                    <strong style={{ color: '#fde68a' }}>⏳ قيد المراجعة</strong>
                  </div>
                  {submittedOrder.receiptUrl && (
                    <div>
                      <span style={{ color: '#e2e8f0' }}>إيصال التحويل: </span>
                      <strong style={{ color: '#6ee7b7' }}>🧾 تم إرفاق صورة الإيصال بنجاح</strong>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '14px', marginTop: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setPayingItem(null);
                      void handleRestorePurchases();
                    }}
                    style={{
                      flex: 1,
                      background: 'linear-gradient(180deg, #0284c7 0%, #0369a1 100%)',
                      color: '#fff',
                      border: '2.5px solid #38bdf8',
                      borderRadius: '16px',
                      padding: '18px',
                      fontWeight: '900',
                      fontSize: '24px',
                      cursor: 'pointer',
                      fontFamily: 'Cairo, sans-serif',
                    }}
                  >
                    🔄 متابعة حالة طلباتي
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayingItem(null)}
                    style={{
                      background: '#334155',
                      color: '#fff',
                      border: '2px solid rgba(148, 163, 184, 0.5)',
                      borderRadius: '16px',
                      padding: '18px 30px',
                      fontWeight: '900',
                      fontSize: '23px',
                      cursor: 'pointer',
                      fontFamily: 'Cairo, sans-serif',
                    }}
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
