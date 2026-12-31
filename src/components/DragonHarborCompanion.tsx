import React, { useState } from 'react';
import {
  DragonElement,
  DragonState,
  ELEMENT_META,
  EGG_META,
  DRAGON_CHEST_WINS_REQUIRED,
  DRAGON_EGG_HATCH_REQUIRED_POINTS,
  dragonFireHeroImg,
  computeDragonStats,
  formatDragonCompact,
  getDragonGrowthStage,
  getDragonPvpCapabilities,
} from '../utils/dragonSystem';
import {
  WEAPON_SMALL_MISSILE_ICON,
  WEAPON_MEDIUM_MISSILE_ICON,
  WEAPON_LARGE_MISSILE_ICON,
  WEAPON_MEDIA_BOMB_ICON,
  WEAPON_ATOMIC_BOMB_ICON,
} from '../data';
import { RealisticLivingDragon } from './RealisticLivingDragon';

export type DragonStrikeWeaponType =
  | 'ROCKET_SMALL'
  | 'ROCKET_MEDIUM'
  | 'ROCKET_LARGE'
  | 'AD_BOMB'
  | 'ATOMIC_BOMB';

interface DragonHarborCompanionProps {
  dragon: DragonState;
  onOpenSanctuary?: () => void;
  onOpenGear?: () => void;
  onOpenArena?: () => void;
  left?: string;
  top?: string;
  bottom?: string;
  positionMode?: 'absolute' | 'fixed';
  popoverAlign?: 'center' | 'left';
  facing?: 'right' | 'left';
  readOnlyEnemy?: boolean;
  scale?: number;
}

export const DragonHarborCompanion: React.FC<DragonHarborCompanionProps> = ({
  dragon,
  onOpenSanctuary,
  onOpenGear,
  onOpenArena,
  left = '34%',
  top,
  bottom,
  positionMode = 'absolute',
  popoverAlign = 'center',
  facing = 'right',
  readOnlyEnemy = false,
  scale = 1,
}) => {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const elem = ELEMENT_META[dragon.element];
  const stats = computeDragonStats(dragon);
  const pvpCaps = getDragonPvpCapabilities(dragon);
  const growthStage = getDragonGrowthStage(dragon.level, dragon.hatched !== false);

  return (
    <div
      style={{
        position: positionMode,
        left,
        ...(bottom !== undefined ? { bottom } : { top: top ?? '66%' }),
        zIndex: positionMode === 'fixed' ? 15 : 18,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        pointerEvents: 'auto',
        transform: scale !== 1 ? `scale(${scale})` : undefined,
        transformOrigin: bottom !== undefined ? 'center bottom' : 'center center',
      }}
    >
      {/* Inline keyframes for subtle breathing idle motion */}
      <style>{`
        @keyframes dragonIdleFloat {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-7px) scale(1.03); }
        }
        @keyframes dragonAuraPulse {
          0%, 100% { opacity: 0.65; transform: scale(0.95); }
          50% { opacity: 1; transform: scale(1.08); }
        }
      `}</style>

      {/* Quick Action Popup Card */}
      {popoverOpen && (
        <div
          dir="rtl"
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            bottom: dragon.hatched === false ? '196px' : '214px',
            ...(popoverAlign === 'left'
              ? { left: '0px', transform: 'none' }
              : { left: '50%', transform: 'translateX(-50%)' }),
            width: '320px',
            borderRadius: '18px',
            border: readOnlyEnemy ? '2px solid #7dd3fc' : '2px solid #f5c451',
            background: 'linear-gradient(180deg, rgba(16, 22, 42, 0.96) 0%, rgba(10, 14, 28, 0.98) 100%)',
            boxShadow: '0 18px 40px rgba(0,0,0,0.85), 0 0 24px rgba(245, 196, 81, 0.25)',
            padding: '14px',
            color: '#fff9eb',
            fontFamily: "'Cairo', 'Tajawal', sans-serif",
            zIndex: 50,
          }}
        >
          {/* Close button */}
          <button
            type="button"
            onClick={() => setPopoverOpen(false)}
            aria-label="إغلاق"
            style={{
              position: 'absolute',
              top: '10px',
              left: '10px',
              width: '30px',
              height: '30px',
              borderRadius: '50%',
              border: '1px solid rgba(245, 196, 81, 0.5)',
              background: 'rgba(20, 32, 59, 0.92)',
              color: '#ffe599',
              fontWeight: 900,
              fontSize: '15px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ✕
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: readOnlyEnemy ? '8px' : '12px', paddingLeft: '28px' }}>
            <div
              onClick={() => {
                if (readOnlyEnemy || !onOpenSanctuary) return;
                setPopoverOpen(false);
                onOpenSanctuary();
              }}
              style={{
                width: '62px',
                height: '62px',
                borderRadius: '14px',
                border: `2px solid ${readOnlyEnemy ? '#7dd3fc' : '#f5c451'}`,
                background: 'radial-gradient(circle, rgba(249,115,22,0.28), rgba(15,23,42,0.95))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: readOnlyEnemy ? 'default' : 'pointer',
                flexShrink: 0,
                overflow: 'hidden',
              }}
            >
              <img
                src={
                  dragon.hatched === false
                    ? EGG_META[dragon.eggType || dragon.element].image
                    : dragonFireHeroImg
                }
                alt={
                  dragon.hatched === false
                    ? EGG_META[dragon.eggType || dragon.element].title
                    : dragon.name
                }
                referrerPolicy="no-referrer"
                style={{
                  width: '56px',
                  height: '56px',
                  objectFit: 'contain',
                  filter: dragon.hatched === false ? 'none' : elem.filter,
                }}
              />
            </div>

            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 900, fontSize: '17px', color: '#fff9eb' }}>
                  {readOnlyEnemy ? `حارس الميناء: ${dragon.name}` : dragon.name}
                </span>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 900,
                    padding: '2px 7px',
                    borderRadius: '999px',
                    background: elem.badgeBg,
                    color: '#fff',
                  }}
                >
                  {elem.label}
                </span>
              </div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#dbe6f5', marginTop: '2px' }}>
                المستوى <strong style={{ color: '#ffe599' }}>{dragon.level}</strong> · المرحلة{' '}
                <strong style={{ color: growthStage.color }}>{growthStage.label}</strong> · القوة{' '}
                <strong style={{ color: '#7dd3fc' }}>{formatDragonCompact(stats.totalPower)}</strong>
              </div>
              {readOnlyEnemy ? (
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#7dd3fc', marginTop: '3px' }}>
                  🛡️ يتصدّى لأسلحتك حتى {pvpCaps.defPower.toLocaleString('en-US')} ضرر
                </div>
              ) : (
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#ffd770', marginTop: '2px' }}>
                  صندوق الانتصارات: {dragon.chestProgress} من {DRAGON_CHEST_WINS_REQUIRED}
                </div>
              )}
            </div>
          </div>

          {!readOnlyEnemy && (
            <>
              {dragon.hatched === false ? (
                <button
                  type="button"
                  onClick={() => {
                    setPopoverOpen(false);
                    onOpenSanctuary?.();
                  }}
                  style={{
                    width: '100%',
                    borderRadius: '12px',
                    border: '2px solid #ffe599',
                    background:
                      dragon.level > 0 || (dragon.eggHatchPoints || 0) >= DRAGON_EGG_HATCH_REQUIRED_POINTS
                        ? 'linear-gradient(180deg, #f5c451 0%, #d97706 100%)'
                        : 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)',
                    color:
                      dragon.level > 0 || (dragon.eggHatchPoints || 0) >= DRAGON_EGG_HATCH_REQUIRED_POINTS
                        ? '#1c1002'
                        : '#fde68a',
                    padding: '10px 12px',
                    fontWeight: 900,
                    fontSize: '14px',
                    cursor: 'pointer',
                    boxShadow: '0 6px 16px rgba(217, 119, 6, 0.35)',
                  }}
                >
                  {dragon.level > 0 || (dragon.eggHatchPoints || 0) >= DRAGON_EGG_HATCH_REQUIRED_POINTS
                    ? '🥚 البيضة جاهزة — افتح الحاضنة للتفقيس!'
                    : `🔒 هاجم اللاعبين للتفقيس (${Math.max(0, Math.round(dragon.eggHatchPoints || 0))} / ${DRAGON_EGG_HATCH_REQUIRED_POINTS})`}
                </button>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 0.75fr', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setPopoverOpen(false);
                      onOpenArena?.();
                    }}
                    style={{
                      borderRadius: '12px',
                      border: '2px solid #ffe599',
                      background: 'linear-gradient(180deg, #f5c451 0%, #d97706 100%)',
                      color: '#1c1002',
                      padding: '9px 10px',
                      fontWeight: 900,
                      fontSize: '15px',
                      lineHeight: 1.15,
                      cursor: 'pointer',
                      boxShadow: '0 6px 16px rgba(217, 119, 6, 0.45)',
                    }}
                  >
                    <div>⚔️ دخول الحلبة</div>
                    <div style={{ fontSize: '11px', opacity: 0.9, marginTop: '2px' }}>
                      المجانية: {dragon.freeBattlesLeft}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPopoverOpen(false);
                      onOpenGear?.();
                    }}
                    style={{
                      borderRadius: '12px',
                      border: '2px solid rgba(224, 174, 77, 0.65)',
                      background: 'linear-gradient(180deg, #1b2848 0%, #0e1730 100%)',
                      color: '#ffe599',
                      padding: '9px 10px',
                      fontWeight: 900,
                      fontSize: '15px',
                      cursor: 'pointer',
                    }}
                  >
                    🛡️ العتاد
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  onOpenSanctuary?.();
                }}
                style={{
                  width: '100%',
                  marginTop: '8px',
                  borderRadius: '10px',
                  border: '1px solid rgba(125, 211, 252, 0.4)',
                  background: 'rgba(20, 34, 62, 0.85)',
                  color: '#e2eaf7',
                  padding: '7px 10px',
                  fontWeight: 800,
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                فتح شاشة التنين الكاملة ←
              </button>
            </>
          )}
        </div>
      )}

      {/* Articulated Living Dragon Rig on Harbor Dock */}
      <button
        type="button"
        onClick={() => setPopoverOpen((prev) => !prev)}
        title={readOnlyEnemy ? `تنين الخصم (${dragon.name}) - دفاع ${pvpCaps.defPower}` : `${dragon.name} - مستوى ${dragon.level}`}
        aria-label="التنين"
        style={{
          position: 'relative',
          width: '204px',
          height: '204px',
          border: 'none',
          background: 'transparent',
          padding: 0,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            position: 'absolute',
            bottom: '8px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '146px',
            height: '40px',
            borderRadius: '50%',
            background: `radial-gradient(ellipse, ${elem.glow} 0%, transparent 72%)`,
            animation: 'dragonAuraPulse 2.4s ease-in-out infinite',
            pointerEvents: 'none',
          }}
        />
        {dragon.hatched === false ? (
          <img
            src={EGG_META[dragon.eggType || dragon.element].image}
            alt={EGG_META[dragon.eggType || dragon.element].title}
            referrerPolicy="no-referrer"
            style={{
              width: '132px',
              height: '132px',
              objectFit: 'contain',
              filter: `drop-shadow(0 10px 18px rgba(0,0,0,0.85)) drop-shadow(0 0 18px ${EGG_META[dragon.eggType || dragon.element].glow})`,
              animation: 'dragonIdleFloat 2.6s ease-in-out infinite',
            }}
          />
        ) : (
          <div
            style={{
              transform: `scale(${growthStage.harborScale})`,
              transformOrigin: 'center bottom',
              transition: 'transform 0.45s ease',
            }}
          >
            <RealisticLivingDragon
              element={dragon.element}
              facing={facing}
              pose="idle"
              alt={dragon.name}
              style={{ width: '200px', height: '200px' }}
            />
          </div>
        )}
      </button>

      {/* Crisp Name + Level/Defense Tag */}
      <button
        type="button"
        onClick={() => setPopoverOpen((prev) => !prev)}
        style={{
          marginTop: '-6px',
          padding: '3px 11px',
          borderRadius: '999px',
          border: `2px solid ${readOnlyEnemy ? '#7dd3fc' : '#f5c451'}`,
          background: 'linear-gradient(180deg, rgba(17, 25, 48, 0.94), rgba(9, 14, 28, 0.98))',
          color: readOnlyEnemy ? '#bae6fd' : '#ffe599',
          fontSize: '14px',
          fontWeight: 900,
          whiteSpace: 'nowrap',
          cursor: 'pointer',
          boxShadow: '0 4px 12px rgba(0,0,0,0.85)',
          fontFamily: "'Tajawal', sans-serif",
        }}
      >
        {readOnlyEnemy
          ? `🛡️ ${dragon.name} · دفاع ${formatDragonCompact(pvpCaps.defPower)}`
          : dragon.hatched === false
          ? `🥚 ${EGG_META[dragon.eggType || dragon.element].title} · م.${dragon.level}`
          : `🐉 ${dragon.name} · م.${dragon.level}`}
      </button>
    </div>
  );
};

export interface DragonHarborStrikeOverlayProps {
  dragonAtkBonus: number;
  dragonDefBlocked: number;
  attackerElement?: DragonElement;
  defenderElement?: DragonElement;
  targetX?: string;
  targetY?: string;
  isOwnDefenseView?: boolean;
  weaponType?: DragonStrikeWeaponType;
  impactDelayMs?: number;
}

const WEAPON_META_MAP: Record<DragonStrikeWeaponType, { icon: string; label: string; sizePx: number; tint: string }> = {
  ROCKET_SMALL: { icon: WEAPON_SMALL_MISSILE_ICON, label: 'صاروخ صغير', sizePx: 66, tint: 'rgba(249, 115, 22, 0.9)' },
  ROCKET_MEDIUM: { icon: WEAPON_MEDIUM_MISSILE_ICON, label: 'صاروخ متوسط', sizePx: 74, tint: 'rgba(239, 68, 68, 0.92)' },
  ROCKET_LARGE: { icon: WEAPON_LARGE_MISSILE_ICON, label: 'صاروخ كبير', sizePx: 84, tint: 'rgba(220, 38, 38, 0.95)' },
  AD_BOMB: { icon: WEAPON_MEDIA_BOMB_ICON, label: 'برقية الدمار', sizePx: 78, tint: 'rgba(34, 197, 94, 0.92)' },
  ATOMIC_BOMB: { icon: WEAPON_ATOMIC_BOMB_ICON, label: 'القنبلة الذرية', sizePx: 86, tint: 'rgba(250, 204, 21, 0.95)' },
};

export const DragonHarborStrikeOverlay: React.FC<DragonHarborStrikeOverlayProps> = ({
  dragonAtkBonus,
  dragonDefBlocked,
  attackerElement = 'fire',
  defenderElement = 'ice',
  targetX = '50%',
  targetY = '48%',
  isOwnDefenseView = false,
  weaponType,
  impactDelayMs = 900,
}) => {
  if (dragonAtkBonus <= 0 && dragonDefBlocked <= 0 && !weaponType) return null;
  const atkMeta = ELEMENT_META[attackerElement] || ELEMENT_META.fire;
  const defMeta = ELEMENT_META[defenderElement] || ELEMENT_META.ice;
  const heldWeapon = weaponType ? WEAPON_META_MAP[weaponType] : null;

  const parsedX = parseFloat(targetX);
  const parsedY = parseFloat(targetY);
  const targetXPct = Number.isFinite(parsedX) ? parsedX : 50;
  const targetYPct = Number.isFinite(parsedY) ? parsedY : 48;

  // Always launch from the clear side facing straight into the target so the dragon never flies backwards!
  const flyRight = targetXPct >= 32;
  const startXPct = flyRight ? Math.max(4, targetXPct - 34) : Math.min(92, targetXPct + 34);
  const startYPct = Math.max(10, targetYPct - 24);
  const exitXPct = flyRight ? Math.min(94, targetXPct + 18) : Math.max(6, targetXPct - 18);
  const exitYPct = Math.max(6, targetYPct - 26);

  const strikeFacing: 'right' | 'left' = flyRight ? 'right' : 'left';
  const totalFlightMs = Math.max(2100, impactDelayMs + 1350);
  const hitPct = Math.round((impactDelayMs / totalFlightMs) * 100);
  const approachPct = Math.max(12, Math.round(hitPct * 0.35));

  return (
    <div
      dir="rtl"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 10005,
        pointerEvents: 'none',
        overflow: 'hidden',
        fontFamily: "'Cairo', 'Tajawal', sans-serif",
      }}
    >
      <style>{`
        @keyframes pvpDragonCarryFlight {
          0% {
            left: ${startXPct}%;
            top: ${startYPct}%;
            opacity: 0;
            transform: translate(-50%, -50%) scale(0.68) rotate(${flyRight ? '-10deg' : '10deg'});
          }
          12% {
            opacity: 1;
            transform: translate(-50%, -50%) scale(1.02) rotate(${flyRight ? '4deg' : '-4deg'});
          }
          ${approachPct}% {
            left: ${(startXPct + targetXPct) * 0.5}%;
            top: ${Math.max(8, startYPct - 4)}%;
            opacity: 1;
            transform: translate(-50%, -50%) scale(1.12) rotate(${flyRight ? '10deg' : '-10deg'});
          }
          ${hitPct}% {
            left: ${targetXPct}%;
            top: ${Math.max(14, targetYPct - 5)}%;
            opacity: 1;
            transform: translate(-50%, -50%) scale(1.18) rotate(${flyRight ? '16deg' : '-16deg'});
          }
          ${Math.min(92, hitPct + 20)}% {
            left: ${exitXPct}%;
            top: ${exitYPct}%;
            opacity: 0.95;
            transform: translate(-50%, -50%) scale(1.04) rotate(${flyRight ? '-8deg' : '8deg'});
          }
          100% {
            left: ${exitXPct}%;
            top: ${Math.max(2, exitYPct - 8)}%;
            opacity: 0;
            transform: translate(-50%, -50%) scale(0.86) rotate(${flyRight ? '-14deg' : '14deg'});
          }
        }
        @keyframes pvpWeaponRelease {
          0%, 10% { opacity: 0; transform: scale(0.5) rotate(-12deg); }
          18% { opacity: 1; transform: scale(1.08) rotate(8deg); }
          ${Math.max(24, hitPct - 3)}% { opacity: 1; transform: translate(0px, 0px) scale(1.16) rotate(22deg); }
          ${Math.min(95, hitPct + 4)}% { opacity: 0; transform: translate(18px, 34px) scale(1.35) rotate(38deg); }
          100% { opacity: 0; }
        }
        @keyframes pvpDragonHitBanner {
          0%, ${Math.max(10, hitPct - 10)}% { opacity: 0; transform: translate(-50%, 14px) scale(0.82); }
          ${hitPct}% { opacity: 1; transform: translate(-50%, -4px) scale(1.08); }
          85% { opacity: 1; transform: translate(-50%, -12px) scale(1); }
          100% { opacity: 0; transform: translate(-50%, -26px) scale(0.95); }
        }
        @keyframes pvpShieldRise {
          0% { opacity: 0; transform: translate(-50%, 18px) scale(0.8); }
          22% { opacity: 1; transform: translate(-50%, 0px) scale(1.06); }
          80% { opacity: 1; transform: translate(-50%, -8px) scale(1); }
          100% { opacity: 0; transform: translate(-50%, -22px) scale(0.95); }
        }
      `}</style>

      {/* Flying Dragon Physically Grabbing & Carrying the Weapon Directly Onto the Target */}
      {(dragonAtkBonus > 0 || heldWeapon) && (
        <div
          style={{
            position: 'absolute',
            left: `${targetXPct}%`,
            top: `${targetYPct}%`,
            width: '232px',
            height: '232px',
            animation: `pvpDragonCarryFlight ${totalFlightMs}ms cubic-bezier(0.22, 1, 0.36, 1) forwards`,
          }}
        >
          {/* Inner directional carrier flips cleanly together so claws & carried weapon match dragon facing */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              transform: strikeFacing === 'left' ? 'scaleX(-1)' : undefined,
            }}
          >
            <RealisticLivingDragon
              element={attackerElement}
              facing="right"
              pose="attack"
              alt="هجوم التنين"
              style={{ width: '232px', height: '232px' }}
            />

            {/* Weapon Clutched Right Inside the Dragon's Outstretched Claws */}
            {heldWeapon && (
              <div
                style={{
                  position: 'absolute',
                  left: '70%',
                  top: '44%',
                  width: `${heldWeapon.sizePx}px`,
                  height: `${heldWeapon.sizePx}px`,
                  marginLeft: `${-Math.round(heldWeapon.sizePx / 2)}px`,
                  marginTop: `${-Math.round(heldWeapon.sizePx / 2)}px`,
                  animation: `pvpWeaponRelease ${totalFlightMs}ms ease-in-out forwards`,
                  zIndex: 8,
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    inset: '-10px',
                    borderRadius: '50%',
                    background: `radial-gradient(circle, ${heldWeapon.tint} 0%, transparent 72%)`,
                    filter: 'blur(4px)',
                  }}
                />
                <img
                  src={heldWeapon.icon}
                  alt={heldWeapon.label}
                  referrerPolicy="no-referrer"
                  style={{
                    position: 'relative',
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    filter: `drop-shadow(0 0 14px ${atkMeta.glow}) drop-shadow(0 6px 12px rgba(0,0,0,0.9))`,
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dragon Impact Damage Pill Right Over Target */}
      {dragonAtkBonus > 0 && (
        <div
          style={{
            position: 'absolute',
            left: `${targetXPct}%`,
            top: `${Math.max(12, targetYPct - 16)}%`,
            padding: '7px 16px',
            borderRadius: '999px',
            background: 'linear-gradient(135deg, #b91c1c, #ea580c)',
            border: '2px solid #ffe599',
            color: '#fff',
            fontSize: '16px',
            fontWeight: 900,
            whiteSpace: 'nowrap',
            boxShadow: '0 8px 24px rgba(0,0,0,0.9)',
            animation: `pvpDragonHitBanner ${totalFlightMs}ms ease-out forwards`,
          }}
        >
          🐉 {isOwnDefenseView ? 'هجوم تنين الخصم' : 'هجوم تنينك'}{heldWeapon ? ` (${heldWeapon.label})` : ''}: +{dragonAtkBonus.toLocaleString('en-US')} ضرر!
        </div>
      )}

      {/* Defending Dragon Shield Block banner */}
      {dragonDefBlocked > 0 && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '23%',
            padding: '10px 20px',
            borderRadius: '18px',
            background: 'linear-gradient(135deg, rgba(11, 19, 38, 0.96), rgba(14, 42, 74, 0.96))',
            border: '2px solid #7dd3fc',
            boxShadow: `0 12px 32px rgba(0,0,0,0.9), 0 0 24px ${defMeta.glow}`,
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            whiteSpace: 'nowrap',
            animation: 'pvpShieldRise 2.4s ease-out forwards',
          }}
        >
          <RealisticLivingDragon
            element={defenderElement}
            facing="right"
            pose="defend"
            alt="تصدّي التنين"
            style={{ width: '76px', height: '76px', flexShrink: 0 }}
          />
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '16px', fontWeight: 900, color: '#bae6fd' }}>
              🛡️ {isOwnDefenseView ? 'تصدّى تنينك للأسلحة!' : 'تصدّى تنين الخصم للهجوم!'}
            </div>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#ffe599' }}>
              امتصّ التنين {dragonDefBlocked.toLocaleString('en-US')} من الضرر
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

