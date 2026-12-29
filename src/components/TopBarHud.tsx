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
import { Gift } from 'lucide-react';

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
  unclaimedEventsCount?: number;
  isOnline: boolean;
  onOpenProfile: () => void;
  onOpenShop: () => void;
  onOpenFishStorage?: () => void;
  onOpenWarLog: () => void;
  onOpenEvents?: () => void;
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
  unclaimedEventsCount = 0,
  isOnline,
  onOpenProfile,
  onOpenShop,
  onOpenFishStorage,
  onOpenWarLog,
  onOpenEvents,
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
          height: '216px',
          padding: '12px 18px 16px',
          background:
            'linear-gradient(180deg, rgba(3, 18, 20, 0.98) 0%, rgba(7, 34, 38, 0.95) 84%, rgba(6, 30, 34, 0.9) 100%)',
          borderBottom: '3px solid rgba(240, 124, 74, 0.92)',
          boxShadow: '0 10px 36px rgba(0, 0, 0, 0.88)',
          display: 'flex',
          alignItems: 'stretch',
          gap: '16px',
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

        {/* Right Column: Profile Octagon Frame */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            onClick={onOpenProfile}
            title={isEn ? 'Change captain avatar' : 'تغيير صورة القبطان'}
            aria-label={isEn ? 'Change captain avatar' : 'تغيير صورة القبطان'}
            className="transition-transform duration-150 hover:scale-105 active:scale-95"
            style={{
              width: '130px',
              height: '136px',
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
        </div>

        {/* Main Column: Top Row (Brand + 3 Ship Slots) & Bottom Row (Full-Width Gold, Gems, Fish) */}
        <div
          style={{
            flex: '1 1 0%',
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          {/* Upper Row: Brand Name + 3 Active Fleet Quick Slots */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
              alignItems: 'center',
              gap: '10px',
              minWidth: 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, paddingTop: '10px' }}>
              <span
                style={{
                  fontFamily: "'Readex Pro', 'Tajawal', sans-serif",
                  fontSize: '25px',
                  fontWeight: 900,
                  color: '#fff1e6',
                  textShadow: '0 3px 8px rgba(0,0,0,0.85)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  letterSpacing: '0.02em',
                }}
              >
                {isEn ? 'Dark Fleet' : CLIENT_BRAND_NAME}
              </span>
              {portDestroyed && (
                <span style={{ fontSize: '15px', color: '#fca5a5', fontWeight: 800, whiteSpace: 'nowrap', flexShrink: 0 }}>
                  · {isEn ? 'Port Damaged' : 'الميناء متضرر'}
                </span>
              )}
            </div>

            {/* Zone 2: 3 Active Fleet Quick Slots */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                flexShrink: 0,
                marginTop: '12px',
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
                      width: 'clamp(104px, 11.5vw, 126px)',
                      height: '86px',
                      borderRadius: '14px',
                      background: isOwned
                        ? isFishing
                          ? 'linear-gradient(180deg, rgba(13, 148, 136, 0.42) 0%, rgba(7, 45, 48, 0.96) 100%)'
                          : 'linear-gradient(180deg, rgba(20, 74, 82, 0.78) 0%, rgba(7, 30, 34, 0.96) 100%)'
                        : 'rgba(6, 26, 29, 0.75)',
                      border: isOwned
                        ? isFishing
                          ? '2px solid #2dd4bf'
                          : '2px solid rgba(255, 213, 189, 0.55)'
                        : '2px dashed rgba(45, 212, 191, 0.35)',
                      cursor: 'pointer',
                      padding: '8px',
                      gap: '5px',
                      boxSizing: 'border-box',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '17px',
                        fontWeight: 900,
                        color: isOwned ? '#ffffff' : '#7fb2b7',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '100%',
                        textShadow: '0 1px 3px rgba(0,0,0,0.7)',
                      }}
                    >
                      {isOwned
                        ? (ship.name === 'المرجان' ? 'العاصفة' : ship.name || `سفينة ${idx + 1}`)
                        : isEn
                        ? `Slot ${idx + 1}`
                        : `خانة ${idx + 1}`}
                    </span>
                    <span
                      style={{
                        fontSize: '15px',
                        fontWeight: 800,
                        color: isFishing ? '#5eead4' : isOwned ? '#ffe0cc' : '#649297',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isFishing ? (isEn ? 'Fishing' : 'تصطاد') : isOwned ? (isEn ? 'Docked' : 'جاهزة') : (isEn ? 'Empty' : 'فارغة')}
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', minWidth: 0, paddingTop: '10px' }}>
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
                  height: '52px',
                  padding: '6px 12px',
                  borderRadius: '12px',
                  background: 'linear-gradient(180deg, rgba(10, 40, 58, 0.96) 0%, rgba(5, 22, 34, 0.96) 100%)',
                  border: '1.5px solid rgba(56, 189, 248, 0.72)',
                  boxShadow: '0 3px 10px rgba(0, 0, 0, 0.45)',
                  cursor: onOpenFishStorage ? 'pointer' : 'default',
                  minWidth: '106px',
                  justifyContent: 'space-between',
                  boxSizing: 'border-box',
                }}
              >
                <span style={{ display: 'inline-flex', flexShrink: 0, filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))' }}>
                  <FishCounterSvg size={34} />
                </span>
                <span
                  dir="ltr"
                  style={{
                    fontSize: '23px',
                    fontWeight: 900,
                    color: '#f0f9ff',
                    textShadow: '0 2px 4px rgba(0, 0, 0, 0.85)',
                    fontVariantNumeric: 'tabular-nums',
                    lineHeight: 1,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {formattedFish}
                </span>
              </button>
            </div>
          </div>

          {/* Lower Row: Full-Width Gold & Gems Counter Plates */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              width: '100%',
              minWidth: 0,
            }}
          >
            {/* Gold Meter Plate */}
            <button
              type="button"
              onClick={onOpenShop}
              title={isEn ? `Gold: ${formattedGold}` : `الذهب: ${formattedGold}`}
              aria-label={isEn ? 'Gold and shop' : 'الذهب والمتجر'}
              className="transition-colors duration-150 hover:brightness-110 active:scale-95"
              style={{
                flex: '1.15 1 0%',
                minWidth: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '12px',
                height: '66px',
                padding: '8px 18px',
                borderRadius: '14px',
                background: 'linear-gradient(90deg, rgba(14, 46, 52, 0.98) 0%, rgba(26, 34, 34, 0.96) 100%)',
                border: '2px solid rgba(240, 124, 74, 0.9)',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 213, 189, 0.22)',
                cursor: 'pointer',
                justifyContent: 'space-between',
                boxSizing: 'border-box',
              }}
            >
              <span style={{ display: 'inline-flex', flexShrink: 0, filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.65))' }}>
                <GoldCoinSvg size={46} />
              </span>
              <span
                id="gold-count"
                dir="ltr"
                style={{
                  fontSize:
                    formattedGold.length > 17
                      ? '20px'
                      : formattedGold.length > 13
                      ? '24px'
                      : formattedGold.length > 10
                      ? '27px'
                      : '30px',
                  fontWeight: 900,
                  color: '#fff7f0',
                  textShadow: '0 2px 6px rgba(0, 0, 0, 0.85)',
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: 1,
                  whiteSpace: 'nowrap',
                }}
              >
                {formattedGold}
              </span>
            </button>

            {/* Gems Meter Plate */}
            <button
              type="button"
              onClick={onOpenShop}
              title={isEn ? 'Buy gems' : 'شراء الجواهر'}
              aria-label={isEn ? 'Buy gems' : 'شراء الجواهر'}
              className="transition-colors duration-150 hover:brightness-110 active:scale-95"
              style={{
                flex: '1 1 0%',
                minWidth: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '12px',
                height: '66px',
                padding: '8px 18px',
                borderRadius: '14px',
                background: 'linear-gradient(180deg, rgba(8, 44, 49, 0.98) 0%, rgba(4, 24, 28, 0.98) 100%)',
                border: '2px solid rgba(45, 212, 191, 0.9)',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(153, 246, 228, 0.18)',
                cursor: 'pointer',
                justifyContent: 'space-between',
                boxSizing: 'border-box',
              }}
            >
              <span style={{ display: 'inline-flex', flexShrink: 0, filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.65))' }}>
                <GemSvg size={44} />
              </span>
              <span
                id="gems-count"
                dir="ltr"
                style={{
                  fontSize:
                    formattedGems.length > 15
                      ? '20px'
                      : formattedGems.length > 12
                      ? '24px'
                      : formattedGems.length > 9
                      ? '27px'
                      : '30px',
                  fontWeight: 900,
                  color: '#ecfeff',
                  textShadow: '0 2px 6px rgba(0, 0, 0, 0.85)',
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: 1,
                  whiteSpace: 'nowrap',
                }}
              >
                {formattedGems}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Floating Side Utility Stack (Alerts + Refresh) */}
      <div
        style={{
          position: 'absolute',
          top: '208px',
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

        {onOpenEvents && (
          <button
            type="button"
            onClick={onOpenEvents}
            title={isEn ? 'Events & Rewards' : 'الفعاليات والجوائز'}
            aria-label={isEn ? 'Events & Rewards' : 'الفعاليات والجوائز'}
            className="transition-transform duration-150 hover:scale-105 active:scale-95"
            style={{
              position: 'relative',
              padding: 0,
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              pointerEvents: 'auto',
              filter: 'drop-shadow(0 8px 16px rgba(2, 12, 15, 0.85))',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '3px',
            }}
          >
            <div
              style={{
                width: '68px',
                height: '68px',
                borderRadius: '18px',
                border: unclaimedEventsCount > 0 ? '2px solid #fcd34d' : '2px solid rgba(94, 234, 212, 0.45)',
                background:
                  unclaimedEventsCount > 0
                    ? 'linear-gradient(180deg, #1b4a52 0%, #0a252c 100%)'
                    : 'linear-gradient(180deg, #12363e 0%, #071c22 100%)',
                boxShadow:
                  unclaimedEventsCount > 0
                    ? 'inset 0 2px 8px rgba(251,191,36,0.35), 0 0 18px rgba(251,191,36,0.35)'
                    : 'inset 0 2px 6px rgba(20,184,166,0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: unclaimedEventsCount > 0 ? '#fde047' : '#99f6e4',
              }}
            >
              <Gift size={34} strokeWidth={2.2} />
            </div>
            <span
              style={{
                fontSize: '15px',
                fontWeight: 900,
                color: unclaimedEventsCount > 0 ? '#fef08a' : '#ccfbf1',
                textShadow: '0 2px 4px rgba(0,0,0,0.95)',
                whiteSpace: 'nowrap',
              }}
            >
              {isEn ? 'Events' : 'الفعاليات'}
            </span>
            {unclaimedEventsCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: '-4px',
                  right: '-4px',
                  background: 'linear-gradient(180deg, #f59e0b 0%, #d97706 100%)',
                  color: '#fff',
                  fontSize: '14px',
                  fontWeight: 900,
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  border: '1.5px solid #fef08a',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {unclaimedEventsCount}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Offline Status Banner */}
      {!isOnline && (
        <button
          type="button"
          onClick={onClickOfflineBanner}
          style={{
            position: 'absolute',
            top: '208px',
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
