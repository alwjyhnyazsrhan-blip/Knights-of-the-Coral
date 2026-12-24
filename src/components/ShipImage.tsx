import React, { useEffect, useRef, useState } from 'react';
import { isImageReady, markImageReady, normalizeLocalImageUrl, preloadImage } from '../utils/imagePreloader';
import {
  ALL_CLIENT_SHIP_IMAGES,
  getClientShipVisualSpec,
  mapLegacyCargoShipImageUrl,
} from '../utils/clientThemeAssets';
import { useCutoutSpriteUrl } from '../utils/transparentSprite';

interface ShipImageProps {
  level: number;
  width?: number;
  plain?: boolean;
  fill?: boolean;
  customImage?: string;
}

export interface CardRect {
  imageUrl: string;
  x: number;
  y: number;
  width: number;
  height: number;
  sheetWidth: number;
  sheetHeight: number;
}

export const getShipCardRect = (level: number): CardRect => {
  const spec = getClientShipVisualSpec(level);
  return {
    imageUrl: spec.src,
    x: 0,
    y: 0,
    width: 400,
    height: 300,
    sheetWidth: 400,
    sheetHeight: 300,
  };
};

// Exported ship image constants map directly to each level's distinct Coral Citadel fleet artwork
export const FISHERMAN_BOAT_IMAGE = getClientShipVisualSpec(1).src;
export const SMALL_SAILBOAT_IMAGE = getClientShipVisualSpec(2).src;
export const SAILBOAT_IMAGE = getClientShipVisualSpec(3).src;
export const MEDIUM_SAILBOAT_IMAGE = getClientShipVisualSpec(4).src;
export const SMALL_MERCHANT_SHIP_IMAGE = getClientShipVisualSpec(5).src;
export const MEDIUM_MERCHANT_SHIP_IMAGE = getClientShipVisualSpec(6).src;
export const LIGHT_WARSHIP_IMAGE = getClientShipVisualSpec(7).src;
export const MEDIUM_WARSHIP_IMAGE = getClientShipVisualSpec(8).src;
export const ROYAL_SHIP_IMAGE = getClientShipVisualSpec(9).src;
export const FLEET_SHIP_IMAGE = getClientShipVisualSpec(10).src;
export const LEGENDARY_SHIP_IMAGE = getClientShipVisualSpec(11).src;
export const DRAGON_SHIP_IMAGE = getClientShipVisualSpec(12).src;
export const EMPEROR_SHIP_IMAGE = getClientShipVisualSpec(13).src;
export const TITAN_SHIP_IMAGE = getClientShipVisualSpec(14).src;
export const GREAT_OCEAN_SHIP_IMAGE = getClientShipVisualSpec(15).src;
export const LEGENDS_SHIP_IMAGE = getClientShipVisualSpec(16).src;
export const KINGS_SHIP_IMAGE = getClientShipVisualSpec(17).src;
export const CONQUEROR_SHIP_IMAGE = getClientShipVisualSpec(18).src;
export const VICTORY_SHIP_IMAGE = getClientShipVisualSpec(19).src;
export const GLORY_SHIP_IMAGE = getClientShipVisualSpec(20).src;
export const SPIRITS_SHIP_IMAGE = getClientShipVisualSpec(21).src;
export const DARKNESS_SHIP_IMAGE = getClientShipVisualSpec(22).src;
export const ROYAL_NAVY_SHIP_IMAGE = getClientShipVisualSpec(23).src;
export const BLUE_OCEAN_SHIP_IMAGE = getClientShipVisualSpec(24).src;
export const THUNDER_SHIP_IMAGE = getClientShipVisualSpec(25).src;
export const GOLDEN_DRAGON_SHIP_IMAGE = getClientShipVisualSpec(26).src;
export const HURRICANE_SHIP_IMAGE = getClientShipVisualSpec(27).src;
export const CAESAR_SHIP_IMAGE = getClientShipVisualSpec(28).src;
export const SEA_LEGENDS_SHIP_IMAGE = getClientShipVisualSpec(29).src;
export const MASTER_OF_SEAS_SHIP_IMAGE = getClientShipVisualSpec(30).src;
export const SUBMARINE_BASIC_IMAGE = getClientShipVisualSpec(32).src;
export const SUBMARINE_UPGRADE_1_IMAGE = getClientShipVisualSpec(33).src;
export const SUBMARINE_UPGRADE_2_IMAGE = getClientShipVisualSpec(34).src;
export const SUBMARINE_UPGRADE_3_IMAGE = getClientShipVisualSpec(35).src;
export const SUBMARINE_UPGRADE_4_IMAGE = getClientShipVisualSpec(36).src;
export const SUBMARINE_UPGRADE_MAX_IMAGE = getClientShipVisualSpec(37).src;

export const getShipImageUrl = (level: number): string => {
  return getClientShipVisualSpec(level).src;
};

export const getAllShipImageUrls = (): string[] => [...ALL_CLIENT_SHIP_IMAGES];

const isSafeShipImageUrl = (url?: string): url is string => {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.startsWith('/') || trimmed.startsWith('https://') || trimmed.startsWith('data:image');
};

const ShipImage: React.FC<ShipImageProps> = ({ level, width = 140, plain = false, fill = false, customImage }) => {
  const safeLvl = Math.max(1, Math.min(Number(level) || 1, 37));
  const containerHeight = Math.round(plain ? width * 0.95 : width * 0.9);
  const visual = getClientShipVisualSpec(safeLvl);
  const hasCustomImage = isSafeShipImageUrl(customImage);
  const rawUrl = hasCustomImage ? (mapLegacyCargoShipImageUrl(normalizeLocalImageUrl(customImage)) || normalizeLocalImageUrl(customImage)) : visual.src;
  const cutoutUrl = useCutoutSpriteUrl(hasCustomImage ? rawUrl : visual.src);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState<boolean>(() => isImageReady(cutoutUrl));
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    setFailed(false);
    if (isImageReady(cutoutUrl)) {
      setLoaded(true);
      return;
    }
    let cancelled = false;
    void preloadImage(cutoutUrl, 'high').then(() => {
      if (!cancelled) {
        setLoaded(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [cutoutUrl]);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      markImageReady(cutoutUrl);
      setLoaded(true);
    }
  }, [cutoutUrl]);

  const flipScale = !hasCustomImage && visual.flipX ? -1 : 1;
  const scaleVal = hasCustomImage ? 1.0 : visual.scaleBoost;

  return (
    <div
      id={`ship-image-lvl${safeLvl}`}
      style={{
        width: fill ? '100%' : `${width}px`,
        height: fill ? '100%' : `${containerHeight}px`,
        minWidth: fill ? undefined : `${width}px`,
        minHeight: fill ? '100%' : `${containerHeight}px`,
        maxWidth: '100%',
        aspectRatio: fill ? undefined : `${width} / ${containerHeight}`,
        margin: '0 auto',
        borderRadius: plain ? '0px' : '14px',
        boxShadow: plain ? 'none' : '0 8px 20px rgba(3, 16, 18, 0.72), inset 0 1px 0 rgba(255, 213, 189, 0.16)',
        border: plain ? 'none' : `2px solid ${visual.frameBorder}`,
        overflow: 'hidden',
        position: 'relative',
        background: plain
          ? 'transparent'
          : `radial-gradient(circle at 50% 35%, rgba(45, 212, 191, 0.18) 0%, ${visual.frameBg} 82%)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {(!cutoutUrl || !loaded || failed) && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: `${Math.round(width * 0.32)}px`,
            opacity: failed ? 0.85 : 0.4,
            pointerEvents: 'none',
          }}
        >
          {safeLvl >= 32 ? '◈' : '❖'}
        </span>
      )}
      {cutoutUrl && !failed && (
        <img
          ref={imgRef}
          src={cutoutUrl}
          alt={`مركبة بحرية مستوى ${safeLvl}`}
          width={fill ? undefined : width}
          height={fill ? undefined : containerHeight}
          loading="eager"
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          onLoad={() => {
            markImageReady(cutoutUrl);
            setLoaded(true);
          }}
          onError={() => {
            setFailed(true);
            setLoaded(true);
          }}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: 'block',
            pointerEvents: 'none',
            userSelect: 'none',
            opacity: loaded ? 1 : 0,
            transform: `scaleX(${flipScale}) scale(${scaleVal})`,
            transformOrigin: 'center center',
            filter: hasCustomImage
              ? undefined
              : visual.filter && visual.filter !== 'none'
                ? `${visual.filter} drop-shadow(0 8px 14px rgba(2, 12, 15, 0.65))`
                : 'drop-shadow(0 8px 14px rgba(2, 12, 15, 0.65))',
            transition: loaded ? 'opacity 0.16s ease-out' : 'none',
          }}
        />
      )}
      {!plain && (
        <span
          style={{
            position: 'absolute',
            top: '6px',
            right: '6px',
            fontSize: '10px',
            fontWeight: 800,
            color: '#f0fdfa',
            background: 'rgba(4, 21, 23, 0.82)',
            padding: '1px 6px',
            borderRadius: '5px',
            border: `1px solid ${visual.frameBorder}`,
            pointerEvents: 'none',
            lineHeight: 1.4,
          }}
        >
          {visual.tierBadge}
        </span>
      )}
    </div>
  );
};

export default React.memo(ShipImage);
