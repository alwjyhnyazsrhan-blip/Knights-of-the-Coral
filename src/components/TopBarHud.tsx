import React, { useState } from 'react';
import { normalizeLocalImageUrl } from '../utils/imagePreloader';
import {
  AlertsTileEmblem,
  FishCounterSvg,
  GemSvg,
  GoldCoinSvg,
  ProfileOctagonFrame,
  RefreshEmblem,
} from './ClientIcons';
import { CLIENT_BRAND_NAME } from '../utils/clientThemeAssets';

interface TopBarHudProps {
  gold: number;
  gems: number;
  fishCount: number;
  level: number;
  avatar?: string;
  useCustomAvatarFrame?: boolean;
  ships: Array<{
    id: string;
    name?: string;
    exists?: boolean;
    status?: string;
  }>;
  portDestroyed: boolean;
  unavengedAlertsCount: number;
  isOnline: boolean;
  onOpenProfile: () => void;
  onOpenShop: () => void;
  onOpenFishStorage?: () => void;
  onOpenWarLog: () => void;
  onClickShipSlot: (shipId?: string) => void;
  onClickOfflineBanner: () => void;
  onRefreshPage?: () => void | Promise<void>;
  language?: string;
}

export const TopBarHud: React.FC<TopBarHudProps> = ({
  gold,
  gems,
  fishCount,
  level,
  avatar,
  useCustomAvatarFrame = false,
  ships,
  portDestroyed,
  unavengedAlertsCount,
  isOnline,
  onOpenProfile,
  onOpenShop,
  onOpenFishStorage,
  onOpenWarLog,
  onClickShipSlot,
  onClickOfflineBanner,
  onRefreshPage,
  language = 'ar',
}) => {
  const isEn = language === 'en';
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefreshPage = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    const minSpinDelay = new Promise<void>((resolve) => window.setTimeout(resolve, 480));
    try {
      if (onRefreshPage) {
        await Promise.all([Promise.resolve(onRefreshPage()), minSpinDelay]);
      } else {
        await minSpinDelay;
        window.location.reload();
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const formattedGold = gold.toLocaleString('en-US');
  const formattedGems = gems.toLocaleString('en-US');
  const formattedFish = fishCount.toLocaleString('en-US');
  const trimmedAvatar = normalizeLocalImageUrl(avatar);
  const isImageAvatar =
    trimmedAvatar.startsWith('data:image') ||
    trimmedAvatar.startsWith('/') ||
    trimmedAvatar.startsWith('http://') ||
    trimmedAvatar.startsWith('https://');
  const showDefaultHex =
    (!useCustomAvatarFrame && !isImageAvatar) ||
    !trimmedAvatar ||
    trimmedAvatar === 'default' ||
    trimmedAvatar === 'silhouette';

  return (
    <div
      dir="rtl"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        width: '100%',
        zIndex: 15,
        pointerEvents: 'none',
        userSelect: 'none',
        fontFamily: "'Tajawal', 'Readex Pro', system-ui, sans-serif",
      }}
    >
      {/* Sleek Imperial Jade & Rose-Copper Top Bar */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '156px',
          padding: '10px 14px 12px',
          background:
            'linear-gradient(180deg, rgba(4, 21, 23, 0.97) 0%, rgba(8, 36, 40, 0.92) 84%, rgba(8, 36, 40, 0.78) 100%)',
          borderBottom: '2px solid rgba(240, 124, 74, 0.72)',
          boxShadow: '0 8px 28px rgba(2, 10, 12, 0.76)',
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.12fr) auto minmax(0, 0.98fr)',
          alignItems: 'center',
          gap: '10px',
          pointerEvents: 'auto',
          boxSizing: 'border-box',
        }}
      >
        {/* Subtle teal bottom trim line */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: 0,
            left: '10%',
            right: '10%',
            height: '2px',
            background: 'linear-gradient(90deg, transparent, #2dd4bf, transparent)',
            pointerEvents: 'none',
          }}
        />

        {/* Zone 1: Profile Octagon Frame + Gold Balance + Brand Mark */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            minWidth: 0,
            height: '100%',
            overflow: 'hidden',
          }}
        >
          <button
            type="button"
            onClick={onOpenProfile}
            title={isEn ? 'Change captain avatar' : 'تغيير صورة القبطان'}
            aria-label={isEn ? 'Change captain avatar' : 'تغيير صورة القبطان'}
            className="transition-transform duration-150 hover:scale-105 active:scale-95"
            style={{
              width: '102px',
              height: '108px',
              padding: 0,
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <ProfileOctagonFrame
              level={level}
              avatar={trimmedAvatar}
              isImageAvatar={isImageAvatar}
              showDefault={showDefaultHex}
            />
          </button>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
              gap: '10px',
              minWidth: 0,
              flex: '1 1 auto',
              maxWidth: '250px',
              height: '100%',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <span
                style={{
                  fontFamily: "'Readex Pro', 'Tajawal', sans-serif",
                  fontSize: '20px',
                  fontWeight: 900,
                  color: '#ffe0cc',
                  textShadow: '0 2px 6px rgba(0,0,0,0.8)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  letterSpacing: '0.01em',
                }}
              >
                {isEn ? 'Coral Knights' : CLIENT_BRAND_NAME}
              </span>
              {portDestroyed && (
                <span style={{ fontSize: '14px', color: '#fca5a5', fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}>
                  · {isEn ? 'Port Damaged' : 'الميناء متضرر'}
                </span>
              )}
            </div>

            {/* Gold Meter Plate */}
            <button
              type="button"
              onClick={onOpenShop}
              title={isEn ? `Gold: ${formattedGold}` : `الذهب: ${formattedGold}`}
              aria-label={isEn ? 'Gold and shop' : 'الذهب والمتجر'}
              className="transition-colors duration-150 hover:brightness-110 active:scale-95"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
                height: '62px',
                padding: '8px 14px 8px 12px',
                borderRadius: '14px',
                background: 'linear-gradient(90deg, rgba(14, 46, 52, 0.98) 0%, rgba(26, 34, 34, 0.96) 100%)',
                border: '2px solid rgba(240, 124, 74, 0.88)',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 213, 189, 0.22)',
                cursor: 'pointer',
                width: '100%',
                minWidth: 0,
                maxWidth: '246px',
                justifyContent: 'space-between',
                boxSizing: 'border-box',
                overflow: 'hidden',
              }}
            >
              <span style={{ display: 'inline-flex', flexShrink: 0, filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.65))' }}>
                <GoldCoinSvg size={42} />
              </span>
              <span
                id="gold-count"
                style={{
                  fontSize: formattedGold.length > 13 ? '20px' : formattedGold.length > 9 ? '24px' : '28px',
                  fontWeight: 900,
                  color: '#fff7f0',
                  textShadow: '0 2px 6px rgba(0, 0, 0, 0.85)',
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: 1,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  minWidth: 0,
                }}
              >
                {formattedGold}
              </span>
            </button>
          </div>
        </div>

        {/* Zone 2: 3 Active Fleet Quick Slots */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            flexShrink: 0,
            alignSelf: 'flex-start',
            marginTop: '15px',
          }}
        >
          {[0, 1, 2].map((idx) => {
            const ship = ships[idx];
            const isOwned = Boolean(ship?.exists);
            const isFishing = ship?.status === 'fishing';
            return (
              <button
                key={ship?.id || idx}
                type="button"
                onClick={() => onClickShipSlot(isOwned ? ship.id : undefined)}
                title={isOwned ? `${ship.name || 'سفينة'} - اضغط للفتح` : 'مستودع السفن'}
                aria-label={isOwned ? ship.name || 'سفينة' : 'مستودع السفن'}
                className="transition-all duration-150 hover:scale-105 active:scale-95"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 'clamp(92px, 10.2vw, 112px)',
                  height: '78px',
                  borderRadius: '12px',
                  background: isOwned
                    ? isFishing
                      ? 'linear-gradient(180deg, rgba(13, 148, 136, 0.38) 0%, rgba(7, 45, 48, 0.92) 100%)'
                      : 'linear-gradient(180deg, rgba(20, 74, 82, 0.72) 0%, rgba(7, 30, 34, 0.92) 100%)'
                    : 'rgba(6, 26, 29, 0.65)',
                  border: isOwned
                    ? isFishing
                      ? '1.5px solid #2dd4bf'
                      : '1.5px solid rgba(255, 213, 189, 0.45)'
                    : '1.5px dashed rgba(45, 212, 191, 0.28)',
                  cursor: 'pointer',
                  padding: '6px',
                  gap: '4px',
                  boxSizing: 'border-box',
                }}
              >
                <span
                  style={{
                    fontSize: '15px',
                    fontWeight: 800,
                    color: isOwned ? '#e6faf7' : '#649297',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: '100%',
                  }}
                >
                  {isOwned ? ship.name || `سفينة ${idx + 1}` : isEn ? `Slot ${idx + 1}` : `خانة ${idx + 1}`}
                </span>
                <span
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: isFishing ? '#5eead4' : isOwned ? '#ffd5bd' : '#4f7a7f',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {isFishing ? (isEn ? 'Fishing' : 'تصطاد') : isOwned ? (isEn ? 'Docked' : 'جاهزة') : (isEn ? 'Empty' : 'فارغة')}
                </span>
              </button>
            );
          })}
        </div>

        {/* Zone 3: Gems & Fish Counter Plates */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'flex-end',
            gap: '8px',
            minWidth: 0,
            height: '100%',
            overflow: 'hidden',
          }}
        >
          <button
            type="button"
            onClick={onOpenShop}
            title={isEn ? 'Buy gems' : 'شراء الجواهر'}
            aria-label={isEn ? 'Buy gems' : 'شراء الجواهر'}
            className="transition-colors duration-150 hover:brightness-110 active:scale-95"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              height: '62px',
              padding: '8px 14px 8px 12px',
              borderRadius: '14px',
              background: 'linear-gradient(180deg, rgba(8, 44, 49, 0.98) 0%, rgba(4, 24, 28, 0.98) 100%)',
              border: '2px solid rgba(45, 212, 191, 0.88)',
              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(153, 246, 228, 0.18)',
              cursor: 'pointer',
              minWidth: 'clamp(124px, 13.4vw, 160px)',
              maxWidth: '185px',
              justifyContent: 'space-between',
              boxSizing: 'border-box',
              overflow: 'hidden',
            }}
          >
            <span style={{ display: 'inline-flex', flexShrink: 0, filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.65))' }}>
              <GemSvg size={40} />
            </span>
            <span
              id="gems-count"
              style={{
                fontSize: formattedGems.length > 7 ? '22px' : '28px',
                fontWeight: 900,
                color: '#ecfeff',
                textShadow: '0 2px 6px rgba(0, 0, 0, 0.85)',
                fontVariantNumeric: 'tabular-nums',
                lineHeight: 1,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                minWidth: 0,
              }}
            >
              {formattedGems}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenFishStorage}
            disabled={!onOpenFishStorage}
            title={isEn ? `Fish: ${formattedFish}` : `الأسماك: ${formattedFish}`}
            aria-label={isEn ? `Fish: ${formattedFish}` : `الأسماك: ${formattedFish}`}
            className="transition-colors duration-150 hover:brightness-110 active:scale-95"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              height: '62px',
              padding: '8px 14px 8px 12px',
              borderRadius: '14px',
              background: 'linear-gradient(180deg, rgba(10, 40, 58, 0.98) 0%, rgba(5, 22, 34, 0.98) 100%)',
              border: '2px solid rgba(56, 189, 248, 0.82)',
              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(186, 230, 253, 0.18)',
              cursor: onOpenFishStorage ? 'pointer' : 'default',
              minWidth: 'clamp(120px, 13vw, 156px)',
              maxWidth: '175px',
              justifyContent: 'space-between',
              boxSizing: 'border-box',
              overflow: 'hidden',
            }}
          >
            <span style={{ display: 'inline-flex', flexShrink: 0, filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.65))' }}>
              <FishCounterSvg size={42} />
            </span>
            <span
              style={{
                fontSize: formattedFish.length > 7 ? '22px' : '28px',
                fontWeight: 900,
                color: '#f0f9ff',
                textShadow: '0 2px 6px rgba(0, 0, 0, 0.85)',
                fontVariantNumeric: 'tabular-nums',
                lineHeight: 1,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                minWidth: 0,
              }}
            >
              {formattedFish}
            </span>
          </button>
        </div>
      </div>

      {/* Floating Side Utility Stack (Alerts + Refresh) */}
      <div
        style={{
          position: 'absolute',
          top: '172px',
          left: '18px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '12px',
          pointerEvents: 'none',
          zIndex: 16,
        }}
      >
        <button
          type="button"
          onClick={onOpenWarLog}
          title={isEn ? 'Alerts & Battle Log' : 'سجل التنبيهات والمعارك'}
          aria-label={isEn ? 'Alerts' : 'التنبيهات'}
          className="transition-transform duration-150 hover:scale-105 active:scale-95"
          style={{
            position: 'relative',
            padding: 0,
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            pointerEvents: 'auto',
            filter: 'drop-shadow(0 8px 16px rgba(2, 12, 15, 0.8))',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '2px',
          }}
        >
          <AlertsTileEmblem size={80} hasAlerts={unavengedAlertsCount > 0} />
          <span
            style={{
              fontSize: '16px',
              fontWeight: 900,
              color: '#e6faf7',
              textShadow: '0 2px 4px rgba(0,0,0,0.95)',
              whiteSpace: 'nowrap',
            }}
          >
            {isEn ? 'Alerts' : 'التنبيهات'}
          </span>
          {unavengedAlertsCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: '-4px',
                right: '-4px',
                background: '#ef4444',
                color: '#fff',
                fontSize: '14px',
                fontWeight: 900,
                padding: '2px 8px',
                borderRadius: '9999px',
                border: '1.5px solid #fecaca',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {unavengedAlertsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={handleRefreshPage}
          disabled={isRefreshing}
          title={isEn ? 'Refresh page' : 'تحديث الصفحة'}
          aria-label={isEn ? 'Refresh page' : 'تحديث الصفحة'}
          className="transition-transform duration-150 hover:scale-105 active:scale-95"
          style={{
            padding: 0,
            border: 'none',
            background: 'transparent',
            cursor: isRefreshing ? 'wait' : 'pointer',
            pointerEvents: 'auto',
            opacity: isRefreshing ? 0.82 : 1,
            transform: isRefreshing ? 'rotate(360deg) scale(0.94)' : 'rotate(0deg)',
            transition: isRefreshing ? 'transform 0.52s cubic-bezier(0.4, 0, 0.2, 1)' : 'transform 0.15s ease',
            filter: 'drop-shadow(0 8px 16px rgba(2, 12, 15, 0.8))',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '3px',
          }}
        >
          <RefreshEmblem size={74} />
          <span
            style={{
              fontSize: '16px',
              fontWeight: 900,
              color: '#ccfbf1',
              textShadow: '0 2px 4px rgba(0,0,0,0.95)',
              whiteSpace: 'nowrap',
            }}
          >
            {isEn ? 'Refresh' : 'تحديث'}
          </span>
        </button>
      </div>

      {/* Offline Status Banner */}
      {!isOnline && (
        <button
          type="button"
          onClick={onClickOfflineBanner}
          style={{
            position: 'absolute',
            top: '172px',
            right: '18px',
            background: 'rgba(185, 28, 28, 0.94)',
            border: '1.5px solid #fca5a5',
            borderRadius: '10px',
            padding: '8px 16px',
            color: '#fff',
            fontSize: '16px',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            cursor: 'pointer',
            pointerEvents: 'auto',
          }}
        >
          <span>{isEn ? 'Offline — Transactions paused' : 'الإنترنت مفصول — المعاملات مجمدة'}</span>
        </button>
      )}
    </div>
  );
};

export default TopBarHud;
