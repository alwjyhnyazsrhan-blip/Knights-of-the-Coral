import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  DragonState,
  DragonElement,
  DragonGearSlot,
  DragonGearItem,
  ArenaOpponent,
  ELEMENT_META,
  SLOT_META,
  RARITY_META,
  DRAGON_MAX_LEVEL,
  DRAGON_MAX_STARS,
  DRAGON_MAX_ENHANCE,
  DRAGON_BASE_ENERGY,
  DRAGON_DAILY_FREE_BATTLES,
  DRAGON_CHEST_WINS_REQUIRED,
  DRAGON_EXTRA_BATTLE_GEM_COST,
  DRAGON_GEAR_BOX_GOLD_COST,
  DRAGON_GEAR_BOX_GEM_COST,
  DRAGON_EGG_HATCH_REQUIRED_POINTS,
  DRAGON_PVP_ATTACK_XP,
  STAR_SHARDS_PER_ARENA_CHEST,
  EGG_META,
  starShardCoinImg,
  dragonSanctuaryBgImg,
  computeDragonStats,
  formatDragonCompact,
  getGearEffectiveStats,
  getGearEnhanceCost,
  getGearEnhanceSuccessRate,
  generateGearItem,
  generateArenaOpponent,
  getDragonTrainCostGold,
  getDragonStarUpgradeCost,
  getDragonGrowthStage,
  applyDragonXp,
  getDragonPvpCapabilities,
} from '../utils/dragonSystem';
import { RealisticLivingDragon } from './RealisticLivingDragon';

export type DragonViewTab = 'home' | 'gear' | 'presets' | 'arena' | 'workshop' | 'train' | 'element' | 'egg';

interface DragonSystemModalProps {
  dragon: DragonState;
  setDragon: React.Dispatch<React.SetStateAction<DragonState>>;
  gold: number;
  setGold: React.Dispatch<React.SetStateAction<number>>;
  gems: number;
  setGems: React.Dispatch<React.SetStateAction<number>>;
  initialView?: DragonViewTab;
  onClose: () => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

const SLOTS_ORDER: DragonGearSlot[] = ['weapon', 'armor', 'helm', 'orb'];

export const DragonSystemModal: React.FC<DragonSystemModalProps> = ({
  dragon,
  setDragon,
  gold,
  setGold,
  gems,
  setGems,
  initialView = 'home',
  onClose,
  showToast,
}) => {
  const [view, setView] = useState<DragonViewTab>(initialView);
  const [selectedGearSlotFilter, setSelectedGearSlotFilter] = useState<'all' | DragonGearSlot>('all');
  const [selectedGearId, setSelectedGearId] = useState<string | null>(null);
  const [workshopGearId, setWorkshopGearId] = useState<string | null>(null);
  const [newPresetName, setNewPresetName] = useState('');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [editingPresetName, setEditingPresetName] = useState('');
  const [lastChestReward, setLastChestReward] = useState<DragonGearItem | null>(null);
  const [lastEnhanceResult, setLastEnhanceResult] = useState<{
    ok: boolean;
    itemName: string;
    from: number;
    to: number;
    rate: number;
  } | null>(null);

  // Arena combat state
  const [opponent, setOpponent] = useState<ArenaOpponent | null>(null);
  const [playerBattleHp, setPlayerBattleHp] = useState(0);
  const [enemyBattleHp, setEnemyBattleHp] = useState(0);
  const [battleLog, setBattleLog] = useState<string[]>([]);
  const [battleStatus, setBattleStatus] = useState<'ready' | 'fighting' | 'win' | 'lose'>('ready');
  const [playerAnim, setPlayerAnim] = useState<'idle' | 'lunge' | 'hurt'>('idle');
  const [enemyAnim, setEnemyAnim] = useState<'idle' | 'lunge' | 'hurt'>('idle');
  const [floatingDmg, setFloatingDmg] = useState<{ side: 'player' | 'enemy'; text: string; crit?: boolean; key: number } | null>(null);
  const [specialCooldown, setSpecialCooldown] = useState(0);
  const [autoBattle, setAutoBattle] = useState(false);
  const [arenaRewardSummary, setArenaRewardSummary] = useState<{
    gold: number;
    gems: number;
    xp: number;
    leveledUp: number;
    starShards?: number;
    chestItem?: DragonGearItem;
  } | null>(null);
  const [hatchingEggElem, setHatchingEggElem] = useState<DragonElement | null>(null);
  const [selectedEggPreview, setSelectedEggPreview] = useState<DragonElement>(dragon.eggType || dragon.element);
  const battleBusyRef = useRef(false);

  const stats = useMemo(() => computeDragonStats(dragon), [dragon]);
  const pvpCaps = useMemo(() => getDragonPvpCapabilities(dragon), [dragon]);
  const growthStage = useMemo(
    () => getDragonGrowthStage(dragon.level, dragon.hatched !== false),
    [dragon.level, dragon.hatched]
  );
  const eggHatchPts = Math.max(0, Math.round(dragon.eggHatchPoints || 0));
  const canHatchEgg = dragon.level > 0 || eggHatchPts >= DRAGON_EGG_HATCH_REQUIRED_POINTS;
  const eggHatchPct = Math.min(100, Math.round((eggHatchPts / Math.max(1, DRAGON_EGG_HATCH_REQUIRED_POINTS)) * 100));
  const elem = ELEMENT_META[dragon.element];
  const invMap = useMemo(() => new Map(dragon.inventory.map((g) => [g.id, g])), [dragon.inventory]);
  const starShardsBalance = Math.max(0, Math.round(dragon.starShards || 0));

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  // Open Arena opponent when entering Arena view
  useEffect(() => {
    if (view === 'arena' && !opponent) {
      const opp = generateArenaOpponent(stats, dragon.level);
      setOpponent(opp);
      setPlayerBattleHp(stats.hp);
      setEnemyBattleHp(opp.hp);
      setBattleStatus('ready');
      setBattleLog([`ظهر خصم جديد: ${opp.name} (مستوى ${opp.level})`]);
      setSpecialCooldown(0);
      setAutoBattle(false);
      setArenaRewardSummary(null);
    }
  }, [view, opponent, stats, dragon.level]);

  // Auto-battle timer
  useEffect(() => {
    if (!autoBattle || battleStatus !== 'fighting' || view !== 'arena') return;
    const t = setTimeout(() => {
      if (!battleBusyRef.current) {
        performArenaTurn(specialCooldown === 0);
      }
    }, 620);
    return () => clearTimeout(t);
  });

  const handleEquipGear = (item: DragonGearItem) => {
    setDragon((prev) => ({
      ...prev,
      equipped: {
        ...prev.equipped,
        [item.slot]: item.id,
      },
    }));
    showToast?.(`✅ تم تركيب ${item.name}`, 'success');
  };

  const handleUnequipSlot = (slot: DragonGearSlot) => {
    setDragon((prev) => {
      const next = { ...prev.equipped };
      delete next[slot];
      return { ...prev, equipped: next };
    });
    showToast?.(`تم نزع عتاد ${SLOT_META[slot].label}`, 'info');
  };

  const handleUnequipAll = () => {
    if (Object.keys(dragon.equipped).length === 0) return;
    setDragon((prev) => ({ ...prev, equipped: {} }));
    showToast?.('تم نزع جميع قطع العتاد', 'info');
  };

  const handleSavePreset = () => {
    const cleanName = newPresetName.trim() || `تشكيلة ${dragon.presets.length + 1}`;
    const newPreset = {
      id: `preset_${Date.now()}`,
      name: cleanName.slice(0, 24),
      equipped: { ...dragon.equipped },
    };
    setDragon((prev) => ({
      ...prev,
      presets: [newPreset, ...prev.presets].slice(0, 6),
    }));
    setNewPresetName('');
    showToast?.(`✅ تم حفظ التشكيلة "${newPreset.name}"`, 'success');
  };

  const handleApplyPreset = (presetId: string) => {
    const p = dragon.presets.find((x) => x.id === presetId);
    if (!p) return;
    setDragon((prev) => ({
      ...prev,
      equipped: { ...p.equipped },
    }));
    showToast?.(`⚔️ تم تطبيق تشكيلة "${p.name}"`, 'success');
    setView('home');
  };

  const handleDeletePreset = (presetId: string) => {
    setDragon((prev) => ({
      ...prev,
      presets: prev.presets.filter((p) => p.id !== presetId),
    }));
    showToast?.('تم حذف التشكيلة', 'info');
  };

  const handleOverwritePreset = (presetId: string) => {
    const clean = editingPresetName.trim();
    setDragon((prev) => ({
      ...prev,
      presets: prev.presets.map((p) =>
        p.id === presetId
          ? { ...p, name: clean || p.name, equipped: { ...prev.equipped } }
          : p
      ),
    }));
    setEditingPresetId(null);
    setEditingPresetName('');
    showToast?.('✅ تم تحديث التشكيلة بنجاح', 'success');
  };

  const handleEnhanceGear = (item: DragonGearItem) => {
    if (item.enhance >= DRAGON_MAX_ENHANCE) {
      showToast?.('وصلت هذه القطعة للحد الأقصى (+15)', 'info');
      return;
    }
    const cost = getGearEnhanceCost(item);
    if (gems < cost) {
      showToast?.(`⚠️ تحتاج إلى ${cost.toLocaleString('en-US')} جوهرة لترقية السلاح`, 'warning');
      return;
    }
    const successRate = getGearEnhanceSuccessRate(item);
    const succeeded = Math.random() * 100 < successRate;
    const prevEnhance = item.enhance;
    const nextEnhance = succeeded ? prevEnhance + 1 : Math.max(0, prevEnhance - 1);

    setGems((j) => Math.max(0, j - cost));
    setDragon((prev) => ({
      ...prev,
      inventory: prev.inventory.map((g) =>
        g.id === item.id ? { ...g, enhance: nextEnhance } : g
      ),
    }));
    setLastEnhanceResult({
      ok: succeeded,
      itemName: item.name,
      from: prevEnhance,
      to: nextEnhance,
      rate: successRate,
    });

    if (succeeded) {
      showToast?.(`🔥 نجحت الترقية! تم تطوير ${item.name} إلى +${nextEnhance}`, 'success');
    } else if (prevEnhance > 0) {
      showToast?.(`💔 فشلت الترقية! انخفض مستوى ${item.name} من +${prevEnhance} إلى +${nextEnhance}`, 'error');
    } else {
      showToast?.(`💔 فشلت الترقية! بقي ${item.name} عند +0 وخسرت ${cost.toLocaleString('en-US')} جوهرة`, 'warning');
    }
  };

  const handleOpenGearBox = (currency: 'gold' | 'gems') => {
    if (currency === 'gold') {
      if (gold < DRAGON_GEAR_BOX_GOLD_COST) {
        showToast?.(`⚠️ تحتاج إلى ${DRAGON_GEAR_BOX_GOLD_COST.toLocaleString('en-US')} ذهب لفتح الصندوق العادي`, 'warning');
        return;
      }
      setGold((g) => Math.max(0, g - DRAGON_GEAR_BOX_GOLD_COST));
    } else {
      if (gems < DRAGON_GEAR_BOX_GEM_COST) {
        showToast?.(`⚠️ تحتاج إلى ${DRAGON_GEAR_BOX_GEM_COST} جوهرة لفتح الصندوق المميز`, 'warning');
        return;
      }
      setGems((j) => Math.max(0, j - DRAGON_GEAR_BOX_GEM_COST));
    }
    const roll = Math.random();
    // الصندوق العادي (ذهب): أعلى رتبة A (B أو A). الصندوق المميز (جواهر): من A إلى S فقط. SS حصري للشحن.
    const rarity = currency === 'gems' ? (roll < 0.52 ? 'S' : 'A') : (roll < 0.35 ? 'A' : 'B');
    const levelBand = Math.min(60, Math.max(10, Math.ceil(dragon.level / 10) * 10));
    const reward = generateGearItem(undefined, rarity, levelBand);
    setDragon((prev) => ({
      ...prev,
      inventory: [reward, ...prev.inventory],
    }));
    setLastChestReward(reward);
    const chestLabel = currency === 'gems' ? 'الصندوق المميز' : 'الصندوق العادي';
    showToast?.(`🎁 من ${chestLabel}: حصلت على ${reward.name} (${reward.rarity})!`, 'success');
  };

  const handleTrainDragon = (pack: 'small' | 'large') => {
    if (dragon.hatched === false || dragon.level <= 0) {
      showToast?.('🥚 فقّس البيضة أولاً لتبدأ تدريب تنينك!', 'warning');
      setView('egg');
      return;
    }
    if (dragon.level >= DRAGON_MAX_LEVEL) {
      showToast?.('وصل التنين إلى الحد الأقصى للمستوى!', 'info');
      return;
    }
    const cost = getDragonTrainCostGold(dragon.level, pack);
    if (gold < cost) {
      showToast?.(`⚠️ تحتاج إلى ${cost.toLocaleString('en-US')} ذهب للتدريب`, 'warning');
      return;
    }
    const xpGain = pack === 'small' ? Math.round(280 + dragon.level * 55) : Math.round(1350 + dragon.level * 240);
    setGold((g) => Math.max(0, g - cost));
    let leveled = 0;
    setDragon((prev) => {
      const res = applyDragonXp(prev, xpGain);
      leveled = res.leveledUp;
      return res.state;
    });
    showToast?.(
      leveled > 0
        ? `🎉 ارتقى التنين +${leveled} مستوى!`
        : `🔥 كسب التنين +${xpGain.toLocaleString('en-US')} خبرة!`,
      'success'
    );
  };

  const handleUpgradeStar = () => {
    if (dragon.hatched === false || dragon.level <= 0) {
      showToast?.('🥚 فقّس بيضة التنين أولاً قبل ترقية النجوم!', 'warning');
      setView('egg');
      return;
    }
    if (dragon.stars >= DRAGON_MAX_STARS) {
      showToast?.('وصل التنين إلى 10 نجوم كاملة!', 'info');
      return;
    }
    const cost = getDragonStarUpgradeCost(dragon.stars);
    const missing: string[] = [];
    if (starShardsBalance < cost.shards) missing.push(`${cost.shards} نجم التنين`);
    if (gold < cost.gold) missing.push(`${cost.gold.toLocaleString('en-US')} ذهب`);
    if (gems < cost.gems) missing.push(`${cost.gems.toLocaleString('en-US')} جوهرة`);
    if (missing.length > 0) {
      showToast?.(
        `⚠️ تحتاج إلى: ${missing.join(' + ')} (اكسب نجوم التنين من الفعاليات وصندوق الحلبة ووحش القبيلة)`,
        'warning'
      );
      return;
    }
    setGold((g) => Math.max(0, g - cost.gold));
    setGems((j) => Math.max(0, j - cost.gems));
    setDragon((prev) => ({
      ...prev,
      starShards: Math.max(0, Math.round((prev.starShards || 0) - cost.shards)),
      stars: Math.min(DRAGON_MAX_STARS, prev.stars + 1),
    }));
    showToast?.(`⭐ ارتفعت نجوم التنين إلى ${dragon.stars + 1}!`, 'success');
  };

  const handleHatchEgg = (eggElem: DragonElement) => {
    if (hatchingEggElem) return;
    if (!canHatchEgg) {
      showToast?.(
        `🔒 لا يمكن تفقيس البيضة الآن! هاجم لاعبين آخرين لجمع نقاط التنين (${eggHatchPts} / ${DRAGON_EGG_HATCH_REQUIRED_POINTS}).`,
        'warning'
      );
      return;
    }
    const names: Record<DragonElement, string> = {
      fire: 'التنين الناري',
      ice: 'التنين الجليدي',
      storm: 'التنين العاصف',
    };
    setSelectedEggPreview(eggElem);
    setHatchingEggElem(eggElem);
    setTimeout(() => {
      setDragon((prev) => ({
        ...prev,
        eggType: eggElem,
        element: eggElem,
        name: names[eggElem],
        level: Math.max(1, prev.level || 0),
        stars: Math.max(1, prev.stars || 0),
        energy: prev.maxEnergy > 0 ? prev.energy : DRAGON_BASE_ENERGY,
        maxEnergy: prev.maxEnergy > 0 ? prev.maxEnergy : DRAGON_BASE_ENERGY,
        freeBattlesLeft: prev.freeBattlesLeft > 0 ? prev.freeBattlesLeft : DRAGON_DAILY_FREE_BATTLES,
        hatched: true,
      }));
      setHatchingEggElem(null);
      showToast?.(`🥚✨ فقست ${EGG_META[eggElem].title} وخرج ${names[eggElem]} (مستوى 1)!`, 'success');
      setView('home');
    }, 950);
  };

  const handlePlaceEggForIncubation = (eggElem: DragonElement) => {
    setSelectedEggPreview(eggElem);
    setDragon((prev) => ({
      ...prev,
      eggType: eggElem,
      hatched: false,
    }));
    showToast?.(`🥚 تم وضع ${EGG_META[eggElem].title} في الحاضنة — ${canHatchEgg ? 'اضغط تفقيس لإخراج التنين!' : 'اجمع نقاط التنين من الهجوم على اللاعبين للتفقيس!'}`, 'info');
  };

  const handleSwitchElement = (newElem: DragonElement) => {
    if (!canHatchEgg) {
      showToast?.(
        `🔒 فقّس البيضة أولاً بعد جمع نقاط التنين من مهاجمة اللاعبين (${eggHatchPts} / ${DRAGON_EGG_HATCH_REQUIRED_POINTS}).`,
        'warning'
      );
      setView('egg');
      return;
    }
    const names: Record<DragonElement, string> = {
      fire: 'التنين الناري',
      ice: 'التنين الجليدي',
      storm: 'التنين العاصف',
    };
    setDragon((prev) => ({
      ...prev,
      element: newElem,
      eggType: newElem,
      name: names[newElem],
      level: Math.max(1, prev.level || 0),
      stars: Math.max(1, prev.stars || 0),
      energy: prev.maxEnergy > 0 ? prev.energy : DRAGON_BASE_ENERGY,
      maxEnergy: prev.maxEnergy > 0 ? prev.maxEnergy : DRAGON_BASE_ENERGY,
      freeBattlesLeft: prev.freeBattlesLeft > 0 ? prev.freeBattlesLeft : DRAGON_DAILY_FREE_BATTLES,
      hatched: true,
    }));
    showToast?.(`✨ تحول التنين إلى ${names[newElem]}!`, 'success');
  };

  const handleStartArenaMatch = (paidWithGems = false) => {
    if (dragon.hatched === false || dragon.level <= 0) {
      showToast?.('🥚 فقّس بيضة التنين أولاً قبل دخول الحلبة!', 'warning');
      setView('egg');
      return;
    }
    if (dragon.freeBattlesLeft <= 0 && !paidWithGems) {
      showToast?.(`انتهت المعارك المجانية اليوم — استخدم ${DRAGON_EXTRA_BATTLE_GEM_COST} جوهرة لمعركة إضافية`, 'warning');
      return;
    }
    if (paidWithGems) {
      if (gems < DRAGON_EXTRA_BATTLE_GEM_COST) {
        showToast?.(`تحتاج إلى ${DRAGON_EXTRA_BATTLE_GEM_COST} جوهرة!`, 'warning');
        return;
      }
      setGems((j) => Math.max(0, j - DRAGON_EXTRA_BATTLE_GEM_COST));
    } else {
      setDragon((prev) => ({
        ...prev,
        freeBattlesLeft: Math.max(0, prev.freeBattlesLeft - 1),
      }));
    }

    const opp = generateArenaOpponent(stats, dragon.level);
    setOpponent(opp);
    setPlayerBattleHp(stats.hp);
    setEnemyBattleHp(opp.hp);
    setSpecialCooldown(0);
    setBattleStatus('fighting');
    setArenaRewardSummary(null);
    setAutoBattle(false);
    setBattleLog([`بدأت المعركة ضد ${opp.name}!`]);
  };

  const performArenaTurn = (useSpecial: boolean) => {
    if (!opponent || battleStatus !== 'fighting' || battleBusyRef.current) return;
    battleBusyRef.current = true;

    const isCrit = Math.random() * 100 < stats.critRate;
    const baseRaw = stats.atk * (useSpecial ? 1.85 : 1.0) * (0.9 + Math.random() * 0.22);
    const critAdd = isCrit ? 1.45 + Math.min(1.5, stats.critDmg / 350000) : 1.0;
    const mitigated = Math.max(1200, Math.round(baseRaw * critAdd - opponent.def * 0.35));

    setPlayerAnim('lunge');
    setEnemyAnim('hurt');
    setFloatingDmg({ side: 'enemy', text: `-${formatDragonCompact(mitigated)}`, crit: isCrit || useSpecial, key: Date.now() });

    const nextEnemyHp = Math.max(0, enemyBattleHp - mitigated);
    setEnemyBattleHp(nextEnemyHp);
    setSpecialCooldown((cd) => (useSpecial ? 2 : Math.max(0, cd - 1)));
    setBattleLog((prev) => [
      `${useSpecial ? '🔥 ضربة خاصة! ' : ''}${isCrit ? '⚡ حرجة! ' : ''}ضربت ${opponent.name} بضرر ${mitigated.toLocaleString('en-US')}`,
      ...prev.slice(0, 4),
    ]);

    if (nextEnemyHp <= 0) {
      setTimeout(() => {
        setPlayerAnim('idle');
        setEnemyAnim('idle');
        setAutoBattle(false);
        setBattleStatus('win');

        let chestItem: DragonGearItem | undefined;
        let leveledUp = 0;
        let earnedShards = 0;

        setGold((g) => g + opponent.rewardGold);
        setGems((j) => j + opponent.rewardGems);

        setDragon((prev) => {
          const xpRes = applyDragonXp(prev, opponent.rewardXp);
          leveledUp = xpRes.leveledUp;
          const nextProg = prev.chestProgress + 1;
          let nextInv = xpRes.state.inventory;
          let finalProg = nextProg;
          let nextShards = Math.max(0, Math.round(prev.starShards || 0));
          if (nextProg >= DRAGON_CHEST_WINS_REQUIRED) {
            finalProg = 0;
            const roll = Math.random();
            // Arena chests never drop SS gear (SS is exclusive to recharge)
            chestItem = generateGearItem(
              undefined,
              roll < 0.55 ? 'S' : 'A',
              Math.min(60, Math.max(10, Math.ceil(xpRes.state.level / 10) * 10))
            );
            nextInv = [chestItem, ...nextInv];
            earnedShards = STAR_SHARDS_PER_ARENA_CHEST;
            nextShards += earnedShards;
          }
          return {
            ...xpRes.state,
            arenaWinsTotal: prev.arenaWinsTotal + 1,
            chestProgress: finalProg,
            starShards: nextShards,
            inventory: nextInv,
          };
        });

        setArenaRewardSummary({
          gold: opponent.rewardGold,
          gems: opponent.rewardGems,
          xp: opponent.rewardXp,
          leveledUp,
          starShards: earnedShards,
          chestItem,
        });
        battleBusyRef.current = false;
      }, 360);
      return;
    }

    // Enemy counterattack
    setTimeout(() => {
      setPlayerAnim('idle');
      setEnemyAnim('lunge');
      setPlayerAnim('hurt');

      const enemyRaw = opponent.atk * (0.85 + Math.random() * 0.26);
      const enemyDmg = Math.max(900, Math.round(enemyRaw - stats.def * 0.42));
      const nextPlayerHp = Math.max(0, playerBattleHp - enemyDmg);
      setPlayerBattleHp(nextPlayerHp);
      setFloatingDmg({ side: 'player', text: `-${formatDragonCompact(enemyDmg)}`, key: Date.now() + 1 });
      setBattleLog((prev) => [
        `${opponent.name} رد بضربة قوتها ${enemyDmg.toLocaleString('en-US')}`,
        ...prev.slice(0, 4),
      ]);

      setTimeout(() => {
        setPlayerAnim('idle');
        setEnemyAnim('idle');
        if (nextPlayerHp <= 0) {
          setAutoBattle(false);
          setBattleStatus('lose');
        }
        battleBusyRef.current = false;
      }, 280);
    }, 340);
  };

  // Filtered gear list for Equipment view
  const filteredGear = useMemo(() => {
    return dragon.inventory
      .filter((it) => selectedGearSlotFilter === 'all' || it.slot === selectedGearSlotFilter)
      .sort((a, b) => {
        const rank: Record<string, number> = { SS: 4, S: 3, A: 2, B: 1 };
        return (rank[b.rarity] - rank[a.rarity]) || (b.level - a.level) || (b.enhance - a.enhance);
      });
  }, [dragon.inventory, selectedGearSlotFilter]);

  const activeGearItem = useMemo(() => {
    if (selectedGearId) return invMap.get(selectedGearId) || null;
    return filteredGear[0] || null;
  }, [selectedGearId, invMap, filteredGear]);

  const activeWorkshopItem = useMemo(() => {
    if (workshopGearId) return invMap.get(workshopGearId) || null;
    return dragon.inventory[0] || null;
  }, [workshopGearId, invMap, dragon.inventory]);

  const isGearEquipped = (id: string) => Object.values(dragon.equipped).includes(id);

  // Render helper for a gear slot tile on main Sanctuary
  const renderSlotTile = (slot: DragonGearSlot) => {
    const equippedId = dragon.equipped[slot];
    const item = equippedId ? invMap.get(equippedId) : null;
    const meta = SLOT_META[slot];
    const rMeta = item ? RARITY_META[item.rarity] : null;

    return (
      <button
        key={slot}
        type="button"
        onClick={() => {
          setSelectedGearSlotFilter(slot);
          setSelectedGearId(item?.id || null);
          setView('gear');
        }}
        className="flex flex-col items-center gap-1 group cursor-pointer bg-transparent border-0 p-0"
      >
        <div
          className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105 shadow-[0_8px_22px_rgba(0,0,0,0.72)]"
          style={{
            border: `2px solid ${rMeta ? rMeta.border : 'rgba(245, 196, 81, 0.45)'}`,
            background: rMeta ? rMeta.bg : 'rgba(13, 21, 43, 0.78)',
            backdropFilter: 'blur(6px)',
          }}
        >
          {item ? (
            <>
              <img
                src={meta.image}
                alt={item.name}
                className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]"
              />
              <span
                className="absolute top-1 right-1 px-1.5 py-0.5 rounded text-[11px] font-black leading-none text-white"
                style={{ background: 'rgba(0,0,0,0.75)' }}
              >
                LV {item.level}
              </span>
              {item.enhance > 0 && (
                <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#d97706] text-[#1c1002] text-[11px] font-black leading-none">
                  +{item.enhance}
                </span>
              )}
              <span
                className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[11px] font-black leading-none text-white"
                style={{ background: rMeta?.badgeBg }}
              >
                {item.rarity}
              </span>
            </>
          ) : (
            <span className="text-3xl font-black text-[#ffe599]/80">+</span>
          )}
        </div>
        <span className="text-xs sm:text-sm font-black text-[#fff9eb] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] whitespace-nowrap">
          {meta.label} : {item ? item.rarity : 'فارغة'}
        </span>
      </button>
    );
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[10020] flex flex-col bg-[#080d1a] text-[#fff9eb] overflow-hidden"
      style={{
        fontFamily: "'Cairo', 'Tajawal', system-ui, sans-serif",
        backgroundImage: `linear-gradient(180deg, rgba(9, 13, 28, 0.45) 0%, rgba(8, 12, 24, 0.62) 55%, rgba(6, 9, 19, 0.86) 100%), url("${dragonSanctuaryBgImg}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <style>{`
        @keyframes dragonSanctuaryFloat {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-9px) scale(1.025); }
        }
        @keyframes dragonLungeLeft {
          0% { transform: translateX(0); }
          45% { transform: translateX(-44px) scale(1.1); }
          100% { transform: translateX(0); }
        }
        @keyframes dragonLungeRight {
          0% { transform: translateX(0); }
          45% { transform: translateX(44px) scale(1.1); }
          100% { transform: translateX(0); }
        }
        @keyframes dragonHurtShake {
          0%, 100% { transform: translateX(0); filter: brightness(1); }
          25% { transform: translateX(-10px); filter: brightness(1.8) saturate(1.5); }
          75% { transform: translateX(10px); filter: brightness(1.6); }
        }
        @keyframes dmgPopUp {
          0% { opacity: 0; transform: translate(-50%, 10px) scale(0.75); }
          25% { opacity: 1; transform: translate(-50%, -12px) scale(1.2); }
          100% { opacity: 0; transform: translate(-50%, -56px) scale(0.95); }
        }
        @keyframes dragonEggHatchShake {
          0%, 100% { transform: rotate(0deg) scale(1); filter: brightness(1); }
          15% { transform: rotate(-10deg) scale(1.06); filter: brightness(1.3); }
          30% { transform: rotate(10deg) scale(1.08); filter: brightness(1.45); }
          50% { transform: rotate(-14deg) scale(1.12); filter: brightness(1.7); }
          70% { transform: rotate(14deg) scale(1.15); filter: brightness(2.0); }
          90% { transform: scale(1.28); filter: brightness(2.4); }
        }
        @keyframes dragonEggBreath {
          0%, 100% { transform: translateY(0px) rotate(-1.5deg) scale(1); }
          50% { transform: translateY(-7px) rotate(1.5deg) scale(1.03); }
        }
      `}</style>

      {/* Header */}
      <header className="relative z-10 w-full max-w-[960px] mx-auto px-3 sm:px-5 pt-3 pb-2 shrink-0">
        <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[#f5c451]/60 bg-[#0b1326]/86 backdrop-blur-md px-4 py-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.65)]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => (view === 'home' ? onClose() : setView('home'))}
              className="w-11 h-11 rounded-xl border-2 border-[#f5c451]/65 bg-[#14203b] hover:bg-[#1f345d] text-[#ffe599] font-black text-xl flex items-center justify-center cursor-pointer shrink-0"
              aria-label={view === 'home' ? 'إغلاق' : 'عودة'}
            >
              {view === 'home' ? '✕' : '→'}
            </button>
            <div className="min-w-0">
              <h1 className="m-0 text-2xl sm:text-3xl font-black text-[#fff9eb] leading-tight truncate">
                {view === 'home'
                  ? 'التنين'
                  : view === 'gear'
                  ? 'العدة والعتاد'
                  : view === 'presets'
                  ? 'تشكيلات الأسلحة'
                  : view === 'arena'
                  ? 'حلبة التنين'
                  : view === 'workshop'
                  ? 'ورشة التطوير'
                  : view === 'train'
                  ? 'التدريب والترقية'
                  : view === 'egg'
                  ? 'بيوض التنين والتفقيس'
                  : 'العناصر والرتبة'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap justify-end">
            <div className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#f5c451]/45 bg-[#14203b]/90 text-xs sm:text-sm font-black text-[#ffe599] tabular-nums whitespace-nowrap">
              🪙 {formatDragonCompact(gold)}
            </div>
            <div className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#7dd3fc]/45 bg-[#14203b]/90 text-xs sm:text-sm font-black text-[#7dd3fc] tabular-nums whitespace-nowrap">
              💎 {gems.toLocaleString('en-US')}
            </div>
            <div
              title="نجم التنين — عملة نادرة تُكسب من الفعاليات وصندوق الحلبة ووحش القبيلة لترقية نجوم التنين"
              className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#fde047]/65 bg-[#261d09]/95 text-xs sm:text-sm font-black text-[#fde047] tabular-nums whitespace-nowrap flex items-center gap-1.5"
            >
              <img src={starShardCoinImg} alt="نجم التنين" referrerPolicy="no-referrer" className="w-5 h-5 object-contain shrink-0" />
              <span>{starShardsBalance.toLocaleString('en-US')}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Scrollable Stage */}
      <main className="relative z-10 flex-1 overflow-y-auto px-3 sm:px-5 pb-4 w-full max-w-[960px] mx-auto">
        {/* ================= VIEW 1: MAIN SANCTUARY (التنين) ================= */}
        {view === 'home' && (
          <div className="flex flex-col gap-3.5">
            {/* Quick top utility bar */}
            <div className="flex items-center justify-between gap-2 flex-wrap px-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setView('presets')}
                  className="h-10 px-4 rounded-xl border border-[#f5c451]/60 bg-[#14203b]/90 hover:bg-[#1f345d] text-[#ffe599] font-black text-sm cursor-pointer"
                >
                  📋 تشكيلات
                </button>
                <button
                  type="button"
                  onClick={() => setView('egg')}
                  className="h-10 px-3.5 rounded-xl border border-[#fde047]/65 bg-[#261d09]/92 hover:bg-[#3a2c0e] text-[#fde047] font-black text-sm cursor-pointer flex items-center gap-1.5"
                >
                  <span>🥚 البيوض والتفقيس</span>
                </button>
                <button
                  type="button"
                  onClick={handleUnequipAll}
                  className="h-10 px-4 rounded-xl border border-[#f87171]/55 bg-[#3a121b]/88 hover:bg-[#4c1824] text-[#fecaca] font-black text-sm cursor-pointer"
                >
                  نزع الكل
                </button>
              </div>
              <div className="px-3.5 py-1.5 rounded-xl border border-[#f5c451]/45 bg-[#0b1326]/86 text-sm font-black text-[#dbe6f5] tabular-nums">
                طاقة التنين <span className="text-[#ffe599]">{dragon.energy}</span> من {dragon.maxEnergy}
              </div>
            </div>

            {/* Hero Pedestal + 4 Gear Slots */}
            <div className="relative grid grid-cols-[auto_1fr_auto] items-center gap-2 sm:gap-5 py-2">
              {/* Right flanking slots (RTL: appears on right!) */}
              <div className="flex flex-col gap-5 items-center">
                {renderSlotTile('weapon')}
                {renderSlotTile('armor')}
              </div>

              {/* Center Dragon Showcase */}
              <div className="flex flex-col items-center justify-center relative min-h-[250px] sm:min-h-[300px]">
                {/* Special Skill Crest above dragon */}
                <button
                  type="button"
                  onClick={() => setView('element')}
                  title="القدرة الخاصة وتغيير العنصر"
                  className="mb-1 flex flex-col items-center gap-0.5 bg-transparent border-0 cursor-pointer group"
                >
                  <div
                    className="w-14 h-14 rounded-2xl border-2 border-[#f5c451] flex items-center justify-center text-2xl shadow-[0_0_20px_rgba(245,196,81,0.35)] group-hover:scale-105 transition-transform"
                    style={{ background: elem.badgeBg }}
                  >
                    {dragon.element === 'fire' ? '🔥' : dragon.element === 'ice' ? '❄️' : '⚡'}
                  </div>
                  <span className="text-xs font-black text-[#ffe599] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                    القدرة الخاصة
                  </span>
                </button>

                {/* Pedestal radial glow */}
                <div
                  className="absolute bottom-8 w-52 h-16 rounded-full pointer-events-none"
                  style={{
                    background: `radial-gradient(ellipse, ${elem.glow} 0%, transparent 72%)`,
                  }}
                />

                {dragon.hatched === false ? (
                  <div className="relative z-10 flex flex-col items-center justify-center w-64 h-64 sm:w-80 sm:h-80">
                    <img
                      src={EGG_META[dragon.eggType || dragon.element].image}
                      alt={EGG_META[dragon.eggType || dragon.element].title}
                      referrerPolicy="no-referrer"
                      className="w-48 h-48 sm:w-56 sm:h-56 object-contain drop-shadow-[0_14px_30px_rgba(0,0,0,0.9)]"
                      style={{
                        animation: hatchingEggElem
                          ? 'dragonEggHatchShake 0.9s ease-in-out forwards'
                          : 'dragonEggBreath 2.8s ease-in-out infinite',
                      }}
                    />
                    {dragon.level <= 0 && (
                      <div className="w-56 mt-1.5 flex flex-col gap-1">
                        <div className="w-full h-4 rounded-full bg-[#070c1a] border border-[#f5c451]/45 overflow-hidden relative">
                          <div
                            className="h-full transition-all duration-300"
                            style={{
                              width: `${eggHatchPct}%`,
                              background: canHatchEgg
                                ? 'linear-gradient(90deg, #22c55e, #86efac)'
                                : 'linear-gradient(90deg, #d97706, #facc15)',
                            }}
                          />
                          <span className="absolute inset-0 flex items-center justify-center text-[11px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] tabular-nums">
                            {eggHatchPts} / {DRAGON_EGG_HATCH_REQUIRED_POINTS} نقطة تنين
                          </span>
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={!canHatchEgg || !!hatchingEggElem}
                      onClick={() => handleHatchEgg(dragon.eggType || dragon.element)}
                      className={`mt-2 h-11 px-5 rounded-xl font-black text-sm sm:text-base whitespace-nowrap ${
                        canHatchEgg
                          ? 'bg-gradient-to-l from-[#f5c451] to-[#d97706] text-[#1c1002] cursor-pointer shadow-[0_0_24px_rgba(245,196,81,0.55)]'
                          : 'bg-[#1e293b] border border-[#f5c451]/45 text-[#fde68a] cursor-not-allowed opacity-90'
                      }`}
                    >
                      {hatchingEggElem
                        ? 'جارٍ التفقيس...'
                        : canHatchEgg
                        ? '🥚 فقّس البيضة الآن!'
                        : `🔒 هاجم اللاعبين للتفقيس (${eggHatchPts}/${DRAGON_EGG_HATCH_REQUIRED_POINTS})`}
                    </button>
                  </div>
                ) : (
                  <div
                    className="relative z-10 transition-transform duration-500 flex items-center justify-center"
                    style={{ transform: `scale(${growthStage.scale})` }}
                  >
                    <RealisticLivingDragon
                      element={dragon.element}
                      facing="right"
                      pose="idle"
                      alt={dragon.name}
                      className="w-64 h-64 sm:w-80 sm:h-80"
                    />
                  </div>
                )}

                {/* Identity & Total Power Banner */}
                <div className="relative z-10 -mt-2 flex flex-col items-center gap-1 rounded-2xl border-2 border-[#f5c451]/75 bg-[#0b1326]/92 backdrop-blur-md px-6 py-2.5 shadow-[0_12px_28px_rgba(0,0,0,0.85)]">
                  <div className="flex items-center gap-2 flex-wrap justify-center">
                    <span className="text-xl sm:text-2xl font-black text-[#fff9eb]">{dragon.name}</span>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-xs font-black text-white"
                      style={{ background: elem.badgeBg }}
                    >
                      {elem.label}
                    </span>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-xs font-black border"
                      style={{
                        color: growthStage.color,
                        borderColor: growthStage.color,
                        background: 'rgba(15, 23, 42, 0.9)',
                      }}
                    >
                      المرحلة: {growthStage.label}
                    </span>
                  </div>
                  <div className="text-lg sm:text-2xl font-black text-[#ffe599] tabular-nums">
                    القوة {stats.totalPower.toLocaleString('en-US')}
                  </div>
                </div>
              </div>

              {/* Left flanking slots (RTL: appears on left!) */}
              <div className="flex flex-col gap-5 items-center">
                {renderSlotTile('helm')}
                {renderSlotTile('orb')}
              </div>
            </div>

            {/* Level, XP Bar & 10-Star Row */}
            <div className="rounded-2xl border border-[#e0ae4d]/45 bg-[#0b1326]/86 backdrop-blur-md p-3.5 sm:p-4 flex flex-col gap-3">
              {(() => {
                const starCost = getDragonStarUpgradeCost(dragon.stars);
                const maxed = dragon.stars >= DRAGON_MAX_STARS;
                return (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-1 flex-wrap" dir="ltr">
                        {Array.from({ length: DRAGON_MAX_STARS }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`text-xl sm:text-2xl leading-none ${
                              idx < dragon.stars ? 'text-[#f5c451] drop-shadow-[0_0_8px_rgba(245,196,81,0.7)]' : 'text-[#334155]'
                            }`}
                          >
                            ★
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={handleUpgradeStar}
                        disabled={maxed}
                        className="h-10 px-4 rounded-xl bg-gradient-to-l from-[#f5c451] to-[#d97706] hover:from-[#ffd770] hover:to-[#e68a00] disabled:opacity-55 text-[#1c1002] font-black text-sm cursor-pointer shadow-md whitespace-nowrap flex items-center gap-1.5"
                      >
                        <img src={starShardCoinImg} alt="" referrerPolicy="no-referrer" className="w-5 h-5 object-contain shrink-0" />
                        <span>{maxed ? `مكتمل (${dragon.stars}/${DRAGON_MAX_STARS})` : 'ترقية النجمة'}</span>
                      </button>
                    </div>
                    {!maxed && (
                      <div className="flex items-center gap-2 flex-wrap text-xs font-black tabular-nums">
                        <span className={starShardsBalance >= starCost.shards ? 'text-[#fde047]' : 'text-[#fca5a5]'}>
                          <img src={starShardCoinImg} alt="" referrerPolicy="no-referrer" className="w-4 h-4 inline-block ml-1 -mt-0.5 object-contain" />
                          {starCost.shards} نجم التنين
                        </span>
                        <span className="text-[#64748b]">+</span>
                        <span className={gold >= starCost.gold ? 'text-[#ffe599]' : 'text-[#fca5a5]'}>
                          🪙 {formatDragonCompact(starCost.gold)} ذهب
                        </span>
                        <span className="text-[#64748b]">+</span>
                        <span className={gems >= starCost.gems ? 'text-[#7dd3fc]' : 'text-[#fca5a5]'}>
                          💎 {starCost.gems.toLocaleString('en-US')} جوهرة
                        </span>
                      </div>
                    )}
                    <div className="text-xs font-bold text-[#fde68a]">
                      «نجم التنين» عملة نادرة تُكسب من الفعاليات: صندوق الحلبة (+{STAR_SHARDS_PER_ARENA_CHEST}) ووحش القبيلة.
                    </div>
                  </div>
                );
              })()}

              <div className="flex items-center gap-3">
                <div className="px-3 py-1 rounded-xl bg-[#14203b] border border-[#f5c451]/45 text-sm sm:text-base font-black text-[#ffe599] whitespace-nowrap">
                  المستوى {dragon.level} / {DRAGON_MAX_LEVEL}
                </div>
                <div className="flex-1 h-5 rounded-full bg-[#070c1a] border border-[#e0ae4d]/35 overflow-hidden relative">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.max(4, (dragon.xp / Math.max(1, stats.xpNeeded)) * 100))}%`,
                      background: 'linear-gradient(90deg, #d97706 0%, #f5c451 60%, #fef08a 100%)',
                    }}
                  />
                  <span className="absolute inset-0 flex items-center justify-center text-xs font-black text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] tabular-nums">
                    {dragon.xp.toLocaleString('en-US')} / {stats.xpNeeded.toLocaleString('en-US')}
                  </span>
                </div>
              </div>
            </div>

            {/* 6 Core Stat Cards (mirrors video) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {[
                { label: 'الهجوم', icon: '⚔️', val: formatDragonCompact(stats.atk), delta: `+${formatDragonCompact(stats.gearAtk)}`, color: '#ff9c73' },
                { label: 'الدفاع', icon: '🛡️', val: formatDragonCompact(stats.def), delta: `+${formatDragonCompact(stats.gearDef)}`, color: '#7dd3fc' },
                { label: 'الصحة', icon: '💚', val: formatDragonCompact(stats.hp), delta: `+${formatDragonCompact(stats.gearHp)}`, color: '#86efac' },
                { label: 'نسبة الضربة الحرجة', icon: '🎯', val: `${stats.critRate}%`, delta: `+${stats.gearCritRate}%`, color: '#fde047' },
                { label: 'قوة الضربة الحرجة', icon: '💥', val: formatDragonCompact(stats.critDmg), delta: `+${formatDragonCompact(stats.gearCritDmg)}`, color: '#f9a8d4' },
                { label: 'بونص النجوم', icon: '⭐', val: `+${stats.starMultiplierPct}%`, delta: `${dragon.stars} نجوم`, color: '#ffe599' },
              ].map((st) => (
                <div
                  key={st.label}
                  className="rounded-xl border border-[#e0ae4d]/35 bg-[#0d152b]/88 px-3.5 py-2.5 flex flex-col gap-0.5"
                >
                  <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-[#dbe6f5]">
                    <span>{st.icon} {st.label}</span>
                  </div>
                  <div className="text-xl sm:text-2xl font-black tabular-nums" style={{ color: st.color }}>
                    {st.val}
                  </div>
                  <div className="text-xs font-extrabold text-[#4ade80] tabular-nums">
                    عتاد: {st.delta}
                  </div>
                </div>
              ))}
            </div>

            {/* PvP Harbor Attack Bonus & Defense Shield Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[#fb923c]/55 bg-[#2a120a]/85 px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-black text-[#fed7aa]">
                    ⚔️ قصف الموانئ مع الأسلحة
                  </div>
                  <div className="text-xs font-bold text-[#fdba74]/90 mt-0.5">
                    يُضاف تلقائياً لضرر الصواريخ والقنابل ضد اللاعبين
                  </div>
                </div>
                <div className="text-xl sm:text-2xl font-black text-[#ffe599] tabular-nums shrink-0" dir="ltr">
                  +{pvpCaps.atkBonus.toLocaleString('en-US')}
                </div>
              </div>

              <div className="rounded-xl border border-[#7dd3fc]/55 bg-[#0a1c2e]/85 px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-black text-[#bae6fd]">
                    🛡️ دفاع الميناء ضد الهجمات
                  </div>
                  <div className="text-xs font-bold text-[#7dd3fc]/90 mt-0.5">
                    يتصدى لضرر أسلحة المهاجمين ويحمي سفنك
                  </div>
                </div>
                <div className="text-xl sm:text-2xl font-black text-[#7dd3fc] tabular-nums shrink-0" dir="ltr">
                  -{pvpCaps.defPower.toLocaleString('en-US')}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= VIEW 2: EQUIPMENT (العدة) ================= */}
        {view === 'gear' && (
          <div className="flex flex-col gap-3.5">
            {/* Comparison Panel */}
            {activeGearItem && (() => {
              const eff = getGearEffectiveStats(activeGearItem);
              const eq = isGearEquipped(activeGearItem.id);
              const rMeta = RARITY_META[activeGearItem.rarity];
              return (
                <div className="rounded-2xl border-2 border-[#f5c451]/60 bg-[#0b1326]/92 backdrop-blur-md p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-20 h-20 rounded-2xl flex items-center justify-center relative shrink-0"
                        style={{ border: `2px solid ${rMeta.border}`, background: rMeta.bg }}
                      >
                        <img
                          src={SLOT_META[activeGearItem.slot].image}
                          alt={activeGearItem.name}
                          className="w-16 h-16 object-contain"
                        />
                        <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[11px] font-black text-white">
                          LV {activeGearItem.level}
                        </span>
                        {activeGearItem.enhance > 0 && (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#d97706] text-[#1c1002] text-[11px] font-black">
                            +{activeGearItem.enhance}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-lg sm:text-xl font-black text-[#fff9eb] truncate">{activeGearItem.name}</div>
                        <div className="text-sm font-bold text-[#dbe6f5] flex items-center gap-2 flex-wrap">
                          <span>
                            {SLOT_META[activeGearItem.slot].label} · الفئة{' '}
                            <span style={{ color: rMeta.text }}>{activeGearItem.rarity}</span>
                          </span>
                          {activeGearItem.rarity === 'SS' && (
                            <span className="px-2 py-0.5 rounded-full bg-[#3f2c05] border border-[#f5c451] text-[#fde047] text-[11px] font-black">
                              حصري من الشحن 💎
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {eq ? (
                        <button
                          type="button"
                          onClick={() => handleUnequipSlot(activeGearItem.slot)}
                          className="h-12 px-6 rounded-xl bg-gradient-to-l from-[#e11d48] to-[#b91c1c] hover:from-[#f43f5e] text-white font-black text-base cursor-pointer shadow-md"
                        >
                          نزع
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleEquipGear(activeGearItem)}
                          className="h-12 px-6 rounded-xl bg-gradient-to-l from-[#10b981] to-[#059669] hover:from-[#34d399] text-white font-black text-base cursor-pointer shadow-md"
                        >
                          تركيب
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setWorkshopGearId(activeGearItem.id);
                          setView('workshop');
                        }}
                        className="h-12 px-4 rounded-xl border-2 border-[#f5c451]/65 bg-[#251c0a] text-[#ffe599] font-black text-sm cursor-pointer"
                      >
                        تطوير +
                      </button>
                    </div>
                  </div>

                  {/* Stat bonuses grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#e0ae4d]/28 text-sm font-bold">
                    <div className="rounded-lg bg-[#14203b]/80 p-2.5 flex items-center justify-between">
                      <span className="text-[#dbe6f5]">الهجوم</span>
                      <span className="text-[#4ade80] tabular-nums">+{formatDragonCompact(eff.atkBonus)}</span>
                    </div>
                    <div className="rounded-lg bg-[#14203b]/80 p-2.5 flex items-center justify-between">
                      <span className="text-[#dbe6f5]">الدفاع</span>
                      <span className="text-[#4ade80] tabular-nums">+{formatDragonCompact(eff.defBonus)}</span>
                    </div>
                    <div className="rounded-lg bg-[#14203b]/80 p-2.5 flex items-center justify-between">
                      <span className="text-[#dbe6f5]">الصحة</span>
                      <span className="text-[#4ade80] tabular-nums">+{formatDragonCompact(eff.hpBonus)}</span>
                    </div>
                    <div className="rounded-lg bg-[#14203b]/80 p-2.5 flex items-center justify-between">
                      <span className="text-[#dbe6f5]">الحرجة</span>
                      <span className="text-[#fde047] tabular-nums">+{eff.critRateBonus}%</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Slot Filter Tabs */}
            <div className="grid grid-cols-5 gap-1.5">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'weapon', label: 'الهجوم' },
                  { id: 'armor', label: 'الدفاع' },
                  { id: 'helm', label: 'الصحة' },
                  { id: 'orb', label: 'الحرجة' },
                ] as Array<{ id: 'all' | DragonGearSlot; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSelectedGearSlotFilter(tab.id);
                    setSelectedGearId(null);
                  }}
                  className={`h-11 rounded-xl font-black text-sm cursor-pointer transition-all ${
                    selectedGearSlotFilter === tab.id
                      ? 'bg-gradient-to-l from-[#f5c451] to-[#d97706] text-[#1c1002] border border-[#ffe599]'
                      : 'bg-[#0d152b]/88 text-[#dbe6f5] border border-[#e0ae4d]/35 hover:border-[#f5c451]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Gear Inventory Grid */}
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {filteredGear.map((item) => {
                const rMeta = RARITY_META[item.rarity];
                const eq = isGearEquipped(item.id);
                const selected = activeGearItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedGearId(item.id)}
                    className={`relative rounded-2xl p-2.5 flex flex-col items-center gap-1 cursor-pointer transition-transform hover:scale-105 ${
                      selected ? 'ring-2 ring-[#ffe599] scale-[1.03]' : ''
                    }`}
                    style={{ border: `2px solid ${rMeta.border}`, background: rMeta.bg }}
                  >
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[11px] font-black text-white">
                      LV {item.level}
                    </span>
                    {item.enhance > 0 && (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#f5c451] text-[#1c1002] text-[11px] font-black">
                        +{item.enhance}
                      </span>
                    )}
                    <img
                      src={SLOT_META[item.slot].image}
                      alt={item.name}
                      className="w-20 h-20 object-contain my-1 drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]"
                    />
                    <span className="text-xs font-bold text-[#fff9eb] truncate max-w-full">
                      {SLOT_META[item.slot].label}
                    </span>
                    <div className="w-full flex items-center justify-between px-1">
                      <span
                        className="px-1.5 py-0.5 rounded text-[11px] font-black text-white"
                        style={{ background: rMeta.badgeBg }}
                      >
                        {item.rarity}
                      </span>
                      {eq && (
                        <span className="px-1.5 py-0.5 rounded bg-[#10b981] text-white text-[11px] font-black">
                          E
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= VIEW 3: LOADOUT PRESETS (تشكيلات الأسلحة) ================= */}
        {view === 'presets' && (
          <div className="flex flex-col gap-4 max-w-[680px] mx-auto">
            <div className="rounded-2xl border-2 border-[#f5c451]/55 bg-[#0b1326]/92 p-4 flex flex-col gap-3">
              <div className="text-lg font-black text-[#ffe599]">حفظ التشكيلة الحالية</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={24}
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="اسم التشكيلة (مثال: الحلبة، هجوم...)"
                  className="flex-1 h-12 px-4 rounded-xl border border-[#e0ae4d]/45 bg-[#070c1a] text-white placeholder:text-[#94a3b8] font-bold text-base outline-none focus:border-[#f5c451]"
                />
                <button
                  type="button"
                  onClick={handleSavePreset}
                  className="h-12 px-5 rounded-xl bg-gradient-to-l from-[#10b981] to-[#059669] text-white font-black text-base cursor-pointer whitespace-nowrap"
                >
                  حفظ الحالية
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {dragon.presets.length === 0 ? (
                <div className="rounded-2xl border border-[#e0ae4d]/30 bg-[#0b1326]/80 p-8 text-center text-[#dbe6f5] font-bold">
                  لا توجد تشكيلات محفوظة بعد. احفظ عتادك الحالي للتبديل السريع!
                </div>
              ) : (
                dragon.presets.map((preset) => (
                  <div
                    key={preset.id}
                    className="rounded-2xl border-2 border-[#e0ae4d]/45 bg-[#0d152b]/92 p-3.5 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {editingPresetId === preset.id ? (
                        <div className="flex gap-2 flex-1">
                          <input
                            type="text"
                            maxLength={24}
                            value={editingPresetName}
                            onChange={(e) => setEditingPresetName(e.target.value)}
                            className="flex-1 h-10 px-3 rounded-lg border border-[#f5c451] bg-[#070c1a] text-white font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => handleOverwritePreset(preset.id)}
                            className="h-10 px-4 rounded-lg bg-[#10b981] text-white font-black text-sm cursor-pointer"
                          >
                            تحديث بالعتاد الحالي
                          </button>
                        </div>
                      ) : (
                        <div className="text-lg font-black text-[#ffe599]">{preset.name}</div>
                      )}

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleApplyPreset(preset.id)}
                          className="h-10 px-4 rounded-xl bg-gradient-to-l from-[#f5c451] to-[#d97706] text-[#1c1002] font-black text-sm cursor-pointer"
                        >
                          تطبيق
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPresetId(preset.id);
                            setEditingPresetName(preset.name);
                          }}
                          className="h-10 px-3.5 rounded-xl border border-[#7dd3fc]/50 bg-[#14203b] text-[#7dd3fc] font-bold text-sm cursor-pointer"
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePreset(preset.id)}
                          className="h-10 px-3.5 rounded-xl border border-[#f87171]/50 bg-[#3a121b] text-[#fecaca] font-bold text-sm cursor-pointer"
                        >
                          حذف
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {SLOTS_ORDER.map((slot) => {
                        const gid = preset.equipped[slot];
                        const item = gid ? invMap.get(gid) : null;
                        const rMeta = item ? RARITY_META[item.rarity] : null;
                        return (
                          <div
                            key={slot}
                            className="h-14 rounded-xl flex items-center justify-center"
                            style={{
                              border: `1.5px solid ${rMeta ? rMeta.border : 'rgba(224,174,77,0.28)'}`,
                              background: rMeta ? rMeta.bg : 'rgba(7,12,26,0.75)',
                            }}
                          >
                            {item ? (
                              <img src={SLOT_META[slot].image} alt={item.name} className="w-11 h-11 object-contain" />
                            ) : (
                              <span className="text-xs text-[#94a3b8] font-bold">فارغة</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ================= VIEW 4: ARENA BATTLE (الحلبة) ================= */}
        {view === 'arena' && opponent && (() => {
          const oppElem = ELEMENT_META[opponent.element];
          const pPct = Math.max(0, Math.min(100, (playerBattleHp / Math.max(1, stats.hp)) * 100));
          const ePct = Math.max(0, Math.min(100, (enemyBattleHp / Math.max(1, opponent.hp)) * 100));

          return (
            <div className="flex flex-col gap-4 max-w-[780px] mx-auto">
              {/* Arena Top Status */}
              <div className="flex items-center justify-between gap-2 flex-wrap rounded-2xl border border-[#f5c451]/45 bg-[#0b1326]/90 px-4 py-2.5">
                <div className="text-sm sm:text-base font-black text-[#ffe599]">
                  ⚔️ المعارك المجانية اليوم: {dragon.freeBattlesLeft}
                </div>
                <div className="text-sm sm:text-base font-black text-[#7dd3fc]">
                  🎁 صندوق الانتصارات: {dragon.chestProgress} / {DRAGON_CHEST_WINS_REQUIRED}
                </div>
              </div>

              {/* Dual Dragon Battleground */}
              <div className="rounded-2xl border-2 border-[#f5c451]/60 bg-[#0b1326]/72 backdrop-blur-md p-4 sm:p-6 flex flex-col gap-5 relative overflow-hidden">
                <div className="grid grid-cols-2 gap-4 items-end relative">
                  {/* Player Dragon */}
                  <div className="flex flex-col items-center gap-2 relative">
                    {floatingDmg && floatingDmg.side === 'player' && (
                      <div
                        key={floatingDmg.key}
                        className="absolute top-6 left-1/2 z-30 text-2xl sm:text-3xl font-black text-[#f87171] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] pointer-events-none"
                        style={{ animation: 'dmgPopUp 0.75s ease-out forwards' }}
                      >
                        {floatingDmg.text}
                      </div>
                    )}
                    <div className="w-full space-y-1">
                      <div className="flex items-center justify-between text-xs sm:text-sm font-black">
                        <span className="text-[#ffe599] truncate">{dragon.name}</span>
                        <span className="text-[#dbe6f5]">م.{dragon.level}</span>
                      </div>
                      <div className="w-full h-4 rounded-full bg-[#070c1a] border border-[#4ade80]/55 overflow-hidden">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${pPct}%`,
                            background: 'linear-gradient(90deg, #16a34a, #4ade80)',
                          }}
                        />
                      </div>
                      <div className="text-xs font-bold text-center text-[#86efac] tabular-nums">
                        {formatDragonCompact(playerBattleHp)} / {formatDragonCompact(stats.hp)}
                      </div>
                    </div>
                    <div
                      style={{
                        animation:
                          playerAnim === 'lunge'
                            ? 'dragonLungeLeft 0.35s ease-out'
                            : playerAnim === 'hurt'
                            ? 'dragonHurtShake 0.3s ease-out'
                            : undefined,
                      }}
                    >
                      <RealisticLivingDragon
                        element={dragon.element}
                        facing="left"
                        pose={playerAnim}
                        alt={dragon.name}
                        className="w-44 h-44 sm:w-56 sm:h-56"
                      />
                    </div>
                  </div>

                  {/* Enemy Dragon (RTL Left column -> faces RIGHT toward Player) */}
                  <div className="flex flex-col items-center gap-2 relative">
                    {floatingDmg && floatingDmg.side === 'enemy' && (
                      <div
                        key={floatingDmg.key}
                        className={`absolute top-6 left-1/2 z-30 font-black drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] pointer-events-none ${
                          floatingDmg.crit ? 'text-3xl sm:text-4xl text-[#fde047]' : 'text-2xl sm:text-3xl text-[#ff9c73]'
                        }`}
                        style={{ animation: 'dmgPopUp 0.75s ease-out forwards' }}
                      >
                        {floatingDmg.crit ? '⚡ ' : ''}{floatingDmg.text}
                      </div>
                    )}
                    <div className="w-full space-y-1">
                      <div className="flex items-center justify-between text-xs sm:text-sm font-black">
                        <span className="truncate" style={{ color: oppElem.color }}>{opponent.name}</span>
                        <span className="text-[#dbe6f5]">م.{opponent.level}</span>
                      </div>
                      <div className="w-full h-4 rounded-full bg-[#070c1a] border border-[#f87171]/55 overflow-hidden">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${ePct}%`,
                            background: 'linear-gradient(90deg, #b91c1c, #f87171)',
                          }}
                        />
                      </div>
                      <div className="text-xs font-bold text-center text-[#fca5a5] tabular-nums">
                        {formatDragonCompact(enemyBattleHp)} / {formatDragonCompact(opponent.hp)}
                      </div>
                    </div>
                    <div
                      style={{
                        animation:
                          enemyAnim === 'lunge'
                            ? 'dragonLungeRight 0.35s ease-out'
                            : enemyAnim === 'hurt'
                            ? 'dragonHurtShake 0.3s ease-out'
                            : undefined,
                      }}
                    >
                      <RealisticLivingDragon
                        element={opponent.element}
                        facing="right"
                        pose={enemyAnim}
                        alt={opponent.name}
                        className="w-44 h-44 sm:w-56 sm:h-56"
                      />
                    </div>
                  </div>
                </div>

                {/* Battle Action Controls */}
                {battleStatus === 'ready' && (
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleStartArenaMatch(false)}
                      disabled={dragon.freeBattlesLeft <= 0}
                      className="flex-1 h-14 rounded-2xl bg-gradient-to-l from-[#f5c451] to-[#d97706] disabled:opacity-50 text-[#1c1002] font-black text-lg cursor-pointer shadow-lg"
                    >
                      ⚔️ ابدأ المعركة (مجانية)
                    </button>
                    {dragon.freeBattlesLeft <= 0 && (
                      <button
                        type="button"
                        onClick={() => handleStartArenaMatch(true)}
                        className="flex-1 h-14 rounded-2xl bg-gradient-to-l from-[#10b981] to-[#059669] text-white font-black text-lg cursor-pointer shadow-lg"
                      >
                        معركة إضافية (💎 {DRAGON_EXTRA_BATTLE_GEM_COST})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const opp = generateArenaOpponent(stats, dragon.level);
                        setOpponent(opp);
                        setPlayerBattleHp(stats.hp);
                        setEnemyBattleHp(opp.hp);
                        setBattleLog([`خصم جديد: ${opp.name} (مستوى ${opp.level})`]);
                      }}
                      className="h-14 px-5 rounded-2xl border-2 border-[#e0ae4d]/55 bg-[#14203b] text-[#ffe599] font-black text-base cursor-pointer"
                    >
                      تبديل الخصم
                    </button>
                  </div>
                )}

                {battleStatus === 'fighting' && (
                  <div className="grid grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => performArenaTurn(false)}
                      className="h-14 rounded-2xl bg-gradient-to-l from-[#e11d48] to-[#b91c1c] text-white font-black text-base sm:text-lg cursor-pointer shadow-md"
                    >
                      🔥 هجوم
                    </button>
                    <button
                      type="button"
                      disabled={specialCooldown > 0}
                      onClick={() => performArenaTurn(true)}
                      className="h-14 rounded-2xl bg-gradient-to-l from-[#f5c451] to-[#d97706] disabled:opacity-50 text-[#1c1002] font-black text-base sm:text-lg cursor-pointer shadow-md"
                    >
                      ⚡ خاصة {specialCooldown > 0 ? `(${specialCooldown})` : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoBattle((a) => !a)}
                      className={`h-14 rounded-2xl font-black text-base cursor-pointer border-2 ${
                        autoBattle
                          ? 'bg-[#10b981] border-[#86efac] text-white'
                          : 'bg-[#14203b] border-[#7dd3fc]/55 text-[#7dd3fc]'
                      }`}
                    >
                      {autoBattle ? 'إيقاف التلقائي' : 'تلقائي'}
                    </button>
                  </div>
                )}

                {(battleStatus === 'win' || battleStatus === 'lose') && (
                  <div className="rounded-2xl border-2 border-[#f5c451] bg-[#0b1326]/95 p-4 text-center flex flex-col gap-3">
                    <div className={`text-2xl sm:text-3xl font-black ${battleStatus === 'win' ? 'text-[#ffe599]' : 'text-[#fca5a5]'}`}>
                      {battleStatus === 'win' ? '🏆 انتصار ساحق!' : '💔 هُزم تنينك هذه الجولة'}
                    </div>
                    {arenaRewardSummary && (
                      <div className="flex items-center justify-center gap-3 flex-wrap text-base font-black">
                        <span className="text-[#ffe599]">+{arenaRewardSummary.gold.toLocaleString('en-US')} ذهب</span>
                        <span className="text-[#7dd3fc]">+{arenaRewardSummary.gems} جوهرة</span>
                        <span className="text-[#86efac]">+{arenaRewardSummary.xp} خبرة</span>
                        {!!arenaRewardSummary.starShards && arenaRewardSummary.starShards > 0 && (
                          <span className="text-[#fde047] inline-flex items-center gap-1">
                            <img src={starShardCoinImg} alt="" referrerPolicy="no-referrer" className="w-5 h-5 object-contain" />
                            +{arenaRewardSummary.starShards} نجم التنين
                          </span>
                        )}
                        {arenaRewardSummary.leveledUp > 0 && (
                          <span className="text-[#fde047]">🎉 ارتقى +{arenaRewardSummary.leveledUp} مستوى!</span>
                        )}
                      </div>
                    )}
                    {arenaRewardSummary?.chestItem && (
                      <div className="rounded-xl border-2 border-[#f5c451] bg-[#2b200a]/90 p-3 flex items-center justify-center gap-3">
                        <img src={SLOT_META[arenaRewardSummary.chestItem.slot].image} alt="" className="w-14 h-14 object-contain" />
                        <div className="text-right">
                          <div className="text-sm font-black text-[#ffe599]">🎁 مكافأة صندوق الانتصارات!</div>
                          <div className="text-base font-black text-white">{arenaRewardSummary.chestItem.name} ({arenaRewardSummary.chestItem.rarity})</div>
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => handleStartArenaMatch(dragon.freeBattlesLeft <= 0)}
                      className="h-13 px-6 rounded-2xl bg-gradient-to-l from-[#f5c451] to-[#d97706] text-[#1c1002] font-black text-lg cursor-pointer"
                    >
                      {dragon.freeBattlesLeft > 0
                        ? `نزال جديد (المجانية: ${dragon.freeBattlesLeft})`
                        : `نزال إضافي (💎 ${DRAGON_EXTRA_BATTLE_GEM_COST})`}
                    </button>
                  </div>
                )}

                {/* Battle Log */}
                <div className="rounded-xl border border-[#e0ae4d]/28 bg-[#070c1a]/86 p-3 flex flex-col gap-1 max-h-28 overflow-y-auto">
                  {battleLog.map((line, i) => (
                    <div key={i} className="text-xs sm:text-sm font-bold text-[#e2eaf7]">
                      • {line}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {/* ================= VIEW 5: WORKSHOP / FORGE (الورشة) ================= */}
        {view === 'workshop' && (
          <div className="flex flex-col gap-4 max-w-[780px] mx-auto">
            {/* Gear Chests: Normal (Gold, max A) & Premium (Gems only, A–S) */}
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border-2 border-[#f5c451]/60 bg-[#1b1408]/90 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-lg font-black text-[#ffe599]">📦 الصندوق العادي</div>
                    <div className="text-xs font-bold text-[#dbe6f5] mt-1">
                      معدات وأسلحة متفاوتة الجودة · <strong className="text-[#fde047]">أعلى رتبة: A</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenGearBox('gold')}
                    className="h-11 px-4 rounded-xl bg-gradient-to-l from-[#f5c451] to-[#d97706] text-[#1c1002] font-black text-sm cursor-pointer whitespace-nowrap"
                  >
                    فتح بالذهب (🪙 {formatDragonCompact(DRAGON_GEAR_BOX_GOLD_COST)})
                  </button>
                </div>

                <div className="rounded-2xl border-2 border-[#38bdf8]/75 bg-[#081d2c]/92 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-lg font-black text-[#7dd3fc]">💎 الصندوق المميز</div>
                    <div className="text-xs font-bold text-[#dbe6f5] mt-1">
                      بالجواهر فقط · <strong className="text-[#86efac]">أقل رتبة: A</strong> · <strong className="text-[#fde047]">أعلى رتبة: S</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenGearBox('gems')}
                    className="h-11 px-4 rounded-xl bg-gradient-to-l from-[#0ea5e9] to-[#0284c7] text-white font-black text-sm cursor-pointer whitespace-nowrap"
                  >
                    فتح بالجواهر (💎 {DRAGON_GEAR_BOX_GEM_COST})
                  </button>
                </div>
              </div>
              <div className="text-center text-xs font-bold text-[#fde047]">
                أسلحة SS الأسطورية حصرية من الشحن فقط 💎
              </div>
            </div>

            {lastChestReward && (
              <div className="rounded-2xl border-2 border-[#4ade80] bg-[#0b2618]/92 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img src={SLOT_META[lastChestReward.slot].image} alt="" className="w-14 h-14 object-contain" />
                  <div>
                    <div className="text-sm font-black text-[#86efac]">✨ قطعة جديدة مضافة للعتاد!</div>
                    <div className="text-base font-black text-white">{lastChestReward.name} ({lastChestReward.rarity} · LV {lastChestReward.level})</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleEquipGear(lastChestReward);
                    setLastChestReward(null);
                  }}
                  className="h-10 px-4 rounded-xl bg-[#10b981] text-white font-black text-sm cursor-pointer"
                >
                  تركيب الآن
                </button>
              </div>
            )}

            {/* Enhance Selected Gear (Gems only + failure risk) */}
            {activeWorkshopItem && (() => {
              const cost = getGearEnhanceCost(activeWorkshopItem);
              const successRate = getGearEnhanceSuccessRate(activeWorkshopItem);
              const failRate = 100 - successRate;
              const rMeta = RARITY_META[activeWorkshopItem.rarity];
              const isMax = activeWorkshopItem.enhance >= DRAGON_MAX_ENHANCE;
              return (
                <div className="rounded-2xl border-2 border-[#e0ae4d]/50 bg-[#0b1326]/92 p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-20 h-20 rounded-2xl flex items-center justify-center relative"
                        style={{ border: `2px solid ${rMeta.border}`, background: rMeta.bg }}
                      >
                        <img src={SLOT_META[activeWorkshopItem.slot].image} alt="" className="w-16 h-16 object-contain" />
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#f5c451] text-[#1c1002] text-xs font-black">
                          +{activeWorkshopItem.enhance}
                        </span>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <div className="text-lg font-black text-[#fff9eb]">{activeWorkshopItem.name}</div>
                        <div className="text-sm font-bold text-[#dbe6f5]">
                          التطوير الحالي: <strong className="text-[#ffe599]">+{activeWorkshopItem.enhance} / +{DRAGON_MAX_ENHANCE}</strong>
                        </div>
                        <div className="text-xs font-bold text-[#86efac]">كل تطوير يزيد جميع إحصائيات القطعة بنسبة +14%</div>
                        {!isMax && (
                          <div className="flex items-center gap-2.5 flex-wrap text-xs font-black mt-0.5">
                            <span className="text-[#4ade80]">نسبة النجاح: {successRate}%</span>
                            <span className="text-[#fca5a5]">احتمالية الفشل: {failRate}%</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isMax}
                      onClick={() => handleEnhanceGear(activeWorkshopItem)}
                      className="h-12 px-6 rounded-xl bg-gradient-to-l from-[#0ea5e9] to-[#0284c7] hover:from-[#38bdf8] hover:to-[#0ea5e9] disabled:opacity-50 text-white font-black text-base cursor-pointer whitespace-nowrap"
                    >
                      {isMax ? 'الحد الأقصى' : `تطوير +1 (💎 ${cost.toLocaleString('en-US')})`}
                    </button>
                  </div>

                  {!isMax && (
                    <div className="rounded-xl border border-[#f87171]/40 bg-[#3a121b]/65 px-3 py-2 text-xs font-bold text-[#fecaca]">
                      ⚠️ الترقية بالجواهر فقط وتزداد تكلفتها تدريجياً مع كل مستوى. في حال الفشل ينخفض مستوى السلاح درجة واحدة (-1).
                    </div>
                  )}

                  {lastEnhanceResult && (
                    <div
                      className={`rounded-xl border px-3 py-2 text-sm font-black ${
                        lastEnhanceResult.ok
                          ? 'border-[#4ade80] bg-[#0b2618]/90 text-[#86efac]'
                          : 'border-[#f87171] bg-[#3a121b]/90 text-[#fecaca]'
                      }`}
                    >
                      {lastEnhanceResult.ok
                        ? `✅ نجحت ترقية ${lastEnhanceResult.itemName}: من +${lastEnhanceResult.from} إلى +${lastEnhanceResult.to}`
                        : `❌ فشلت ترقية ${lastEnhanceResult.itemName} (كان احتمال النجاح ${lastEnhanceResult.rate}%): ${
                            lastEnhanceResult.from > 0
                              ? `انخفض التطوير من +${lastEnhanceResult.from} إلى +${lastEnhanceResult.to}`
                              : 'بقي التطوير عند +0'
                          }`}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Gear Selector Strip */}
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
              {dragon.inventory.map((it) => {
                const rMeta = RARITY_META[it.rarity];
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setWorkshopGearId(it.id)}
                    className={`rounded-xl p-2 flex flex-col items-center gap-1 cursor-pointer relative ${
                      activeWorkshopItem?.id === it.id ? 'ring-2 ring-[#ffe599]' : ''
                    }`}
                    style={{ border: `2px solid ${rMeta.border}`, background: rMeta.bg }}
                  >
                    <span className="absolute top-1 left-1 px-1 rounded bg-[#f5c451] text-[#1c1002] text-[10px] font-black">
                      +{it.enhance}
                    </span>
                    <img src={SLOT_META[it.slot].image} alt="" className="w-14 h-14 object-contain" />
                    <span className="text-xs font-bold text-white truncate max-w-full">{it.rarity} · LV {it.level}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= VIEW 6: TRAINING & STARS (التدريب) ================= */}
        {view === 'train' && (
          <div className="flex flex-col gap-4 max-w-[680px] mx-auto">
            <div className="rounded-2xl border-2 border-[#f5c451]/60 bg-[#0b1326]/92 p-5 text-center flex flex-col items-center gap-3">
              <div className="transition-transform duration-500" style={{ transform: `scale(${growthStage.scale})` }}>
                <RealisticLivingDragon
                  element={dragon.element}
                  facing="right"
                  pose="idle"
                  alt={dragon.name}
                  className="w-52 h-52"
                />
              </div>
              <div className="text-2xl font-black text-[#fff9eb]">
                {dragon.name} — المستوى {dragon.level} / {DRAGON_MAX_LEVEL} ({growthStage.label})
              </div>
              <div className="text-xs font-bold text-[#86efac]">
                يكسب تنينك خبرة تلقائياً ويكبر حجمه مع كل هجوم بالصواريخ والقنابل على الموانئ!
              </div>
              <div className="w-full h-5 rounded-full bg-[#070c1a] border border-[#f5c451]/45 overflow-hidden relative">
                <div
                  className="h-full"
                  style={{
                    width: `${Math.min(100, Math.max(4, (dragon.xp / Math.max(1, stats.xpNeeded)) * 100))}%`,
                    background: 'linear-gradient(90deg, #d97706, #f5c451)',
                  }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-xs font-black text-white tabular-nums">
                  {dragon.xp.toLocaleString('en-US')} / {stats.xpNeeded.toLocaleString('en-US')} XP
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleTrainDragon('small')}
                className="rounded-2xl border-2 border-[#e0ae4d]/55 bg-[#0d152b]/92 hover:bg-[#172645] p-4 text-right flex flex-col gap-1 cursor-pointer"
              >
                <div className="text-lg font-black text-[#ffe599]">🔥 تدريب عادي</div>
                <div className="text-sm font-bold text-[#86efac]">+{Math.round(280 + dragon.level * 55).toLocaleString('en-US')} خبرة</div>
                <div className="text-base font-black text-white mt-1">🪙 {getDragonTrainCostGold(dragon.level, 'small').toLocaleString('en-US')} ذهب</div>
              </button>

              <button
                type="button"
                onClick={() => handleTrainDragon('large')}
                className="rounded-2xl border-2 border-[#f5c451] bg-[#251c0a]/92 hover:bg-[#38290f] p-4 text-right flex flex-col gap-1 cursor-pointer"
              >
                <div className="text-lg font-black text-[#ffe599]">⚡ تدريب مكثف (x5)</div>
                <div className="text-sm font-bold text-[#86efac]">+{Math.round(1350 + dragon.level * 240).toLocaleString('en-US')} خبرة</div>
                <div className="text-base font-black text-white mt-1">🪙 {getDragonTrainCostGold(dragon.level, 'large').toLocaleString('en-US')} ذهب</div>
              </button>
            </div>

            {(() => {
              const starCost = getDragonStarUpgradeCost(dragon.stars);
              const maxed = dragon.stars >= DRAGON_MAX_STARS;
              return (
                <div className="rounded-2xl border-2 border-[#f5c451]/65 bg-[#0b1326]/92 p-4 flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div>
                      <div className="text-lg font-black text-[#ffe599] flex items-center gap-2">
                        <img src={starShardCoinImg} alt="" referrerPolicy="no-referrer" className="w-6 h-6 object-contain" />
                        <span>ترقية النجمة ({dragon.stars} / {DRAGON_MAX_STARS})</span>
                      </div>
                      <div className="text-sm font-bold text-[#dbe6f5]">كل نجمة تمنح زيادة دائمة +16% للهجوم والدفاع والصحة</div>
                      <div className="text-xs font-bold text-[#fde68a] mt-0.5">
                        رصيدك: {starShardsBalance} نجم التنين · عملة نادرة تُكسب من الفعاليات وصندوق الحلبة ووحش القبيلة
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleUpgradeStar}
                      disabled={maxed}
                      className="h-12 px-5 rounded-xl bg-gradient-to-l from-[#f5c451] to-[#d97706] disabled:opacity-50 text-[#1c1002] font-black text-sm cursor-pointer whitespace-nowrap flex items-center gap-1.5"
                    >
                      {maxed ? 'مكتمل' : 'ترقية النجمة'}
                    </button>
                  </div>
                  {!maxed && (
                    <div className="flex items-center gap-3 flex-wrap rounded-xl border border-[#f5c451]/30 bg-[#070c1a]/80 px-3 py-2 text-xs sm:text-sm font-black tabular-nums">
                      <span className="text-[#dbe6f5]">التكلفة المطلوبة:</span>
                      <span className={starShardsBalance >= starCost.shards ? 'text-[#fde047]' : 'text-[#fca5a5]'}>
                        <img src={starShardCoinImg} alt="" referrerPolicy="no-referrer" className="w-4 h-4 inline-block ml-1 -mt-0.5 object-contain" />
                        {starCost.shards} نجم التنين
                      </span>
                      <span className="text-[#64748b]">+</span>
                      <span className={gold >= starCost.gold ? 'text-[#ffe599]' : 'text-[#fca5a5]'}>
                        🪙 {starCost.gold.toLocaleString('en-US')} ذهب
                      </span>
                      <span className="text-[#64748b]">+</span>
                      <span className={gems >= starCost.gems ? 'text-[#7dd3fc]' : 'text-[#fca5a5]'}>
                        💎 {starCost.gems.toLocaleString('en-US')} جوهرة
                      </span>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* ================= VIEW 7: ELEMENTS & RANK (العنصر والرتبة) ================= */}
        {view === 'element' && (
          <div className="flex flex-col gap-3.5 max-w-[680px] mx-auto">
            <div className="rounded-2xl border border-[#f5c451]/50 bg-[#0b1326]/90 p-4 text-center">
              <div className="text-xl font-black text-[#ffe599]">اختر عنصر تنينك</div>
              <div className="text-sm font-bold text-[#dbe6f5] mt-1">
                إجمالي انتصاراتك في الحلبة: <strong className="text-[#7dd3fc]">{dragon.arenaWinsTotal}</strong>
              </div>
            </div>
            {(['fire', 'ice', 'storm'] as DragonElement[]).map((el) => {
              const m = ELEMENT_META[el];
              const active = dragon.element === el;
              return (
                <button
                  key={el}
                  type="button"
                  onClick={() => handleSwitchElement(el)}
                  className={`rounded-2xl p-4 flex items-center gap-4 text-right cursor-pointer transition-all ${
                    active ? 'border-2 border-[#f5c451] bg-[#1b223d]/95 shadow-lg' : 'border border-[#e0ae4d]/35 bg-[#0b1326]/86 hover:border-[#f5c451]'
                  }`}
                >
                  <RealisticLivingDragon
                    element={el}
                    facing="right"
                    pose={active ? 'attack' : 'idle'}
                    alt={m.label}
                    className="w-24 h-24 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xl font-black" style={{ color: m.color }}>
                        تنين {m.label}
                      </span>
                      {active && (
                        <span className="px-2 py-0.5 rounded-full bg-[#f5c451] text-[#1c1002] text-xs font-black">
                          نشط
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-bold text-[#dbe6f5] mt-1">{m.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* ================= VIEW 8: DRAGON EGGS & HATCHING (البيوض والتفقيس) ================= */}
        {view === 'egg' && (
          <div className="flex flex-col gap-4 max-w-[780px] mx-auto">
            <div className="rounded-2xl border-2 border-[#f5c451]/65 bg-[#0b1326]/92 p-4 text-center flex flex-col gap-2">
              <div className="text-xl font-black text-[#ffe599]">🥚 حاضنة بيوض التنين الأسطورية</div>
              <div className="text-sm font-bold text-[#dbe6f5]">
                لا تفقس البيضة إلا بعد جمع <strong className="text-[#fde047]">{DRAGON_EGG_HATCH_REQUIRED_POINTS} نقطة تنين</strong> من مهاجمة اللاعبين الآخرين!
              </div>
              {dragon.level <= 0 && (
                <div className="flex flex-col gap-1.5 mt-1">
                  <div className="w-full h-5 rounded-full bg-[#070c1a] border border-[#f5c451]/50 overflow-hidden relative">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${eggHatchPct}%`,
                        background: canHatchEgg
                          ? 'linear-gradient(90deg, #16a34a, #86efac)'
                          : 'linear-gradient(90deg, #d97706, #facc15)',
                      }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-xs font-black text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] tabular-nums">
                      {eggHatchPts} / {DRAGON_EGG_HATCH_REQUIRED_POINTS} نقطة تنين ({eggHatchPct}%)
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[#94a3b8]">
                    صاروخ صغير +{DRAGON_PVP_ATTACK_XP.ROCKET_SMALL} • متوسط +{DRAGON_PVP_ATTACK_XP.ROCKET_MEDIUM} • كبير +{DRAGON_PVP_ATTACK_XP.ROCKET_LARGE} • قنبلة إعلان +{DRAGON_PVP_ATTACK_XP.AD_BOMB} • ذرية +{DRAGON_PVP_ATTACK_XP.ATOMIC_BOMB}
                  </div>
                </div>
              )}
            </div>

            {/* Growth Stages Timeline */}
            <div className="rounded-2xl border border-[#e0ae4d]/40 bg-[#0b1326]/86 p-3.5">
              <div className="text-sm font-black text-[#ffe599] mb-2">مراحل نمو التنين حسب المستوى والخبرة:</div>
              <div className="grid grid-cols-5 gap-1.5 text-center">
                {[
                  { id: 'egg', label: 'بيضة', range: 'قبل الفقس' },
                  { id: 'hatchling', label: 'صغير', range: 'م. 1–9' },
                  { id: 'young', label: 'يافع', range: 'م. 10–24' },
                  { id: 'adult', label: 'بالغ', range: 'م. 25–49' },
                  { id: 'elder', label: 'أسطوري', range: 'م. 50+' },
                ].map((st) => {
                  const isCurrent = growthStage.id === st.id;
                  return (
                    <div
                      key={st.id}
                      className={`rounded-xl py-2 px-1 border text-xs font-black ${
                        isCurrent
                          ? 'border-[#fde047] bg-[#2c2108] text-[#fde047]'
                          : 'border-[#334155] bg-[#0f172a]/80 text-[#cbd5e1]'
                      }`}
                    >
                      <div>{st.label}</div>
                      <div className="text-[10px] opacity-80 mt-0.5">{st.range}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3 Egg Form Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {(['fire', 'ice', 'storm'] as DragonElement[]).map((eggEl) => {
                const meta = EGG_META[eggEl];
                const isSelected = selectedEggPreview === eggEl;
                const isActiveDragon = dragon.element === eggEl && dragon.hatched !== false;
                const isHatchingNow = hatchingEggElem === eggEl;
                return (
                  <div
                    key={eggEl}
                    onClick={() => setSelectedEggPreview(eggEl)}
                    className={`rounded-2xl p-4 flex flex-col items-center gap-3 text-center cursor-pointer transition-all ${
                      isSelected ? 'border-2 bg-[#16213e]/95 shadow-xl' : 'border border-[#e0ae4d]/35 bg-[#0b1326]/88 hover:border-[#f5c451]'
                    }`}
                    style={{ borderColor: isSelected ? meta.border : undefined }}
                  >
                    <div
                      className="w-36 h-36 rounded-2xl flex items-center justify-center relative"
                      style={{
                        background: `radial-gradient(circle, ${meta.glow} 0%, transparent 72%)`,
                      }}
                    >
                      <img
                        src={meta.image}
                        alt={meta.title}
                        referrerPolicy="no-referrer"
                        className="w-32 h-32 object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.85)]"
                        style={{
                          animation: isHatchingNow
                            ? 'dragonEggHatchShake 0.9s ease-in-out forwards'
                            : 'dragonEggBreath 3s ease-in-out infinite',
                        }}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="text-lg font-black" style={{ color: meta.color }}>
                        {meta.title}
                      </div>
                      <div className="text-xs font-bold text-[#dbe6f5] leading-relaxed">
                        {meta.desc}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5 w-full mt-auto">
                      <button
                        type="button"
                        disabled={!!hatchingEggElem || !canHatchEgg}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleHatchEgg(eggEl);
                        }}
                        className={`h-11 w-full rounded-xl font-black text-sm ${
                          canHatchEgg
                            ? 'bg-gradient-to-l from-[#f5c451] to-[#d97706] disabled:opacity-50 text-[#1c1002] cursor-pointer'
                            : 'bg-[#1e293b] border border-[#f5c451]/35 text-[#fde68a] cursor-not-allowed opacity-85'
                        }`}
                      >
                        {isHatchingNow
                          ? 'جارٍ التفقيس...'
                          : !canHatchEgg
                          ? `🔒 يتطلب ${DRAGON_EGG_HATCH_REQUIRED_POINTS} نقطة (${eggHatchPts}/${DRAGON_EGG_HATCH_REQUIRED_POINTS})`
                          : isActiveDragon
                          ? 'إعادة تفقيس البيضة ✨'
                          : `تفقيس (${meta.label}) 🥚`}
                      </button>
                      <button
                        type="button"
                        disabled={!!hatchingEggElem}
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePlaceEggForIncubation(eggEl);
                        }}
                        className="h-9 w-full rounded-xl border border-[#e0ae4d]/45 bg-[#14203b] text-[#ffe599] font-bold text-xs cursor-pointer"
                      >
                        عرض البيضة بالميناء
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Dragon Dock Bar (mirrors video 0:04–0:09) */}
      <footer className="relative z-10 w-full max-w-[960px] mx-auto px-2 sm:px-5 pb-3 pt-1 shrink-0">
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2 rounded-2xl border-2 border-[#f5c451]/60 bg-[#0b1326]/92 backdrop-blur-md p-2 shadow-[0_-10px_28px_rgba(0,0,0,0.75)]">
          <button
            type="button"
            onClick={() => setView('train')}
            className={`h-14 sm:h-16 rounded-xl font-black text-xs sm:text-base flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              view === 'train'
                ? 'bg-gradient-to-l from-[#f5c451] to-[#d97706] text-[#1c1002]'
                : 'bg-[#14203b] text-[#ffe599] border border-[#e0ae4d]/35 hover:border-[#f5c451]'
            }`}
          >
            <span className="text-xl leading-none">🔥</span>
            <span>التدريب</span>
          </button>

          <button
            type="button"
            onClick={() => setView('workshop')}
            className={`h-14 sm:h-16 rounded-xl font-black text-xs sm:text-base flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              view === 'workshop'
                ? 'bg-gradient-to-l from-[#f5c451] to-[#d97706] text-[#1c1002]'
                : 'bg-[#14203b] text-[#ffe599] border border-[#e0ae4d]/35 hover:border-[#f5c451]'
            }`}
          >
            <span className="text-xl leading-none">🛠️</span>
            <span>الورشة</span>
          </button>

          <button
            type="button"
            onClick={() => setView('arena')}
            className="h-14 sm:h-16 rounded-xl bg-gradient-to-l from-[#f5c451] to-[#d97706] hover:from-[#ffd770] hover:to-[#e68a00] text-[#1c1002] border-2 border-[#ffe599] font-black text-xs sm:text-base flex flex-col items-center justify-center gap-0.5 cursor-pointer shadow-[0_0_20px_rgba(245,196,81,0.45)]"
          >
            <span className="text-xl leading-none">⚔️</span>
            <span className="whitespace-nowrap">دخول الحلبة</span>
          </button>

          <button
            type="button"
            onClick={() => setView('presets')}
            className={`h-14 sm:h-16 rounded-xl font-black text-xs sm:text-base flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              view === 'presets'
                ? 'bg-gradient-to-l from-[#f5c451] to-[#d97706] text-[#1c1002]'
                : 'bg-[#14203b] text-[#ffe599] border border-[#e0ae4d]/35 hover:border-[#f5c451]'
            }`}
          >
            <span className="text-xl leading-none">📋</span>
            <span>التشكيلات</span>
          </button>

          <button
            type="button"
            onClick={() => setView('gear')}
            className={`h-14 sm:h-16 rounded-xl font-black text-xs sm:text-base flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              view === 'gear'
                ? 'bg-gradient-to-l from-[#f5c451] to-[#d97706] text-[#1c1002]'
                : 'bg-[#14203b] text-[#ffe599] border border-[#e0ae4d]/35 hover:border-[#f5c451]'
            }`}
          >
            <span className="text-xl leading-none">🛡️</span>
            <span>العتاد</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
