import React from 'react';
import { formatFishingCountdown } from '../utils/fishingTimer';

interface ShipStatusBarsProps {
  fishingPct: number;
  energyPct: number;
  isFishing: boolean;
  isAutoFishing: boolean;
  isReady: boolean;
  remainingMs: number;
  curHeart: number;
  maxHeart: number;
  isDestroyed: boolean;
  scaleX: number;
  bottomOffset?: string;
  onCollect?: (e: React.MouseEvent) => void;
  onRepair?: (e: React.MouseEvent) => void;
}

const FishBarIcon: React.FC = () => (
  <svg width="20" height="14" viewBox="0 0 28 20" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
    <path d="M21 10C18 5 13 3 8 4.5C4.8 5.5 2 8 1 10C2 12 4.8 14.5 8 15.5C13 17 18 15 21 10Z" fill="#5eead4" stroke="#042422" strokeWidth="1.4" />
    <path d="M20.5 10L26.5 5.5C27 8.3 27 11.7 26.5 14.5L20.5 10Z" fill="#f07c4a" stroke="#4a1909" strokeWidth="1.2" strokeLinejoin="round" />
    <circle cx="5.5" cy="9.2" r="1.4" fill="#041517" />
  </svg>
);

const BoltBarIcon: React.FC = () => (
  <svg width="14" height="17" viewBox="0 0 18 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
    <path d="M11 1.2L2.5 13H8.5L7 22.8L15.5 11H9.5L11 1.2Z" fill="#ffd5bd" stroke="#5c210c" strokeWidth="1.3" strokeLinejoin="round" />
  </svg>
);

export const ShipStatusBars: React.FC<ShipStatusBarsProps> = React.memo(({
  fishingPct,
  energyPct,
  isFishing,
  isAutoFishing,
  isReady,
  remainingMs,
  curHeart,
  maxHeart,
  isDestroyed,
  scaleX,
  bottomOffset = 'calc(100% - 78px)',
  onCollect,
  onRepair,
}) => {
  const safeFishingPct = Math.max(0, Math.min(100, Math.round(fishingPct)));
  const safeEnergyPct = Math.max(0, Math.min(100, Math.round(energyPct)));
  const safeCurHeart = isDestroyed ? 0 : Math.max(0, Math.round(curHeart));
  const safeMaxHeart = Math.max(1, Math.round(maxHeart));
  const formattedCurHeart = safeCurHeart.toLocaleString('en-US');
  const energyFontSize =
    formattedCurHeart.length > 14
      ? '10px'
      : formattedCurHeart.length > 10
        ? '11.5px'
        : formattedCurHeart.length > 7
          ? '13px'
          : '14.5px';
  const canRepair = isDestroyed || safeCurHeart < safeMaxHeart;
  const showFishingBar = isFishing && !isDestroyed;

  const fishingTooltip = isReady
    ? 'اكتمل الصيد 100% — اضغط لجمع الأسماك'
    : isAutoFishing
      ? `صيد آلي (${safeFishingPct}%)${remainingMs > 0 ? ` — المتبقي: ${formatFishingCountdown(remainingMs)}` : ''}`
      : isFishing && remainingMs > 0
        ? `جاري الصيد (${safeFishingPct}%) — المتبقي: ${formatFishingCountdown(remainingMs)}`
        : 'الصيد: 0%';

  const energyTooltip = `طاقة المركبة (سعة التخزين): ${formattedCurHeart} / ${safeMaxHeart.toLocaleString('en-US')}${
    canRepair ? ' — اضغط للصيانة' : ''
  }`;

  return (
    <div
      dir="rtl"
      style={{
        position: 'absolute',
        bottom: bottomOffset,
        left: '50%',
        transform: `translateX(-50%) scaleX(${scaleX < 0 ? -1 : 1})`,
        width: '214px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '5px',
        zIndex: 32,
        userSelect: 'none',
        fontFamily: "'Tajawal', sans-serif",
      }}
    >
      {/* Bar 1: Fishing Progress (Emerald-Teal Beveled Track) */}
      {showFishingBar && (
        <div
          role={isReady ? 'button' : undefined}
          tabIndex={isReady ? 0 : undefined}
          title={fishingTooltip}
          onClick={(e) => {
            if (isReady && onCollect) {
              e.stopPropagation();
              onCollect(e);
            }
          }}
          onKeyDown={(e) => {
            if (isReady && onCollect && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              e.stopPropagation();
              onCollect(e as unknown as React.MouseEvent);
            }
          }}
          style={{
            position: 'relative',
            width: '100%',
            height: '28px',
            borderRadius: '6px',
            border: isReady ? '1.5px solid #5eead4' : '1.5px solid rgba(45, 212, 191, 0.72)',
            background: 'rgba(4, 24, 26, 0.92)',
            boxShadow: isReady
              ? '0 0 14px rgba(45, 212, 191, 0.65), 0 4px 10px rgba(0,0,0,0.75)'
              : '0 4px 10px rgba(0,0,0,0.7)',
            overflow: 'hidden',
            cursor: isReady ? 'pointer' : 'inherit',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              right: 0,
              width: `${safeFishingPct}%`,
              background: 'linear-gradient(90deg, #0d9488 0%, #2dd4bf 100%)',
              transition: 'width 0.45s ease-out',
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              padding: '0 8px',
            }}
          >
            <FishBarIcon />
            <span
              style={{
                color: '#f0fdfa',
                fontSize: remainingMs > 0 ? '13px' : '14px',
                fontWeight: 800,
                lineHeight: 1,
                whiteSpace: 'nowrap',
                fontVariantNumeric: 'tabular-nums',
                textShadow: '0 1px 3px rgba(0,0,0,0.95)',
              }}
            >
              {isReady
                ? 'اكتمل 100% · اجمع'
                : remainingMs > 0
                  ? `${safeFishingPct}% · ${formatFishingCountdown(remainingMs)}`
                  : `الصيد: ${safeFishingPct}%`}
            </span>
          </div>
        </div>
      )}

      {/* Bar 2: Energy Gauge (Coral-Copper Beveled Track) */}
      <div
        role={canRepair ? 'button' : undefined}
        tabIndex={canRepair ? 0 : undefined}
        title={energyTooltip}
        onClick={(e) => {
          if (canRepair && onRepair) {
            e.stopPropagation();
            onRepair(e);
          }
        }}
        onKeyDown={(e) => {
          if (canRepair && onRepair && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            e.stopPropagation();
            onRepair(e as unknown as React.MouseEvent);
          }
        }}
        style={{
          position: 'relative',
          width: '100%',
          height: '28px',
          borderRadius: '6px',
          border: '1.5px solid rgba(255, 213, 189, 0.78)',
          background: 'rgba(26, 12, 8, 0.92)',
          boxShadow: '0 4px 10px rgba(0,0,0,0.72)',
          overflow: 'hidden',
          cursor: canRepair ? 'pointer' : 'inherit',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            right: 0,
            width: `${safeEnergyPct}%`,
            background: 'linear-gradient(90deg, #b8441e 0%, #f07c4a 60%, #ff9e6d 100%)',
            transition: 'width 0.45s ease-out',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px',
            padding: '0 8px',
          }}
        >
          <BoltBarIcon />
          <span
            style={{
              color: '#fff7f2',
              fontSize: energyFontSize,
              fontWeight: 800,
              lineHeight: 1,
              whiteSpace: 'nowrap',
              fontVariantNumeric: 'tabular-nums',
              textShadow: '0 1px 3px rgba(0,0,0,0.95)',
            }}
          >
            الطاقة: {formattedCurHeart}
          </span>
        </div>
      </div>
    </div>
  );
});
