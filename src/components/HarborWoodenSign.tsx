import React from 'react';

export interface HarborSignData {
  message: string;
  adKey?: string;
  adTitle?: string;
  attackerId: string;
  attackerName: string;
  createdAt: string;
  expiresAt: string;
}

interface HarborWoodenSignProps {
  sign: HarborSignData;
  onClick?: () => void;
  left?: string;
  top?: string;
}

export const HarborWoodenSign: React.FC<HarborWoodenSignProps> = ({
  sign,
  onClick,
  left = '22%',
  top = '42%',
}) => {
  const displayText = (sign.message || '').trim() || 'تم تدمير أسطولك';
  const charLen = displayText.length;

  const fontSize =
    charLen <= 18
      ? '20px'
      : charLen <= 32
      ? '17px'
      : charLen <= 54
      ? '14.5px'
      : '13px';

  return (
    <div
      dir="rtl"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onClick?.();
        }
      }}
      title={`رسالة من @${sign.attackerName || 'مهاجم'}: ${displayText}`}
      style={{
        position: 'absolute',
        left,
        top,
        width: '212px',
        zIndex: 22,
        cursor: 'pointer',
        userSelect: 'none',
        pointerEvents: 'auto',
        fontFamily: "'Tajawal', 'Readex Pro', sans-serif",
        transform: 'translateZ(0)',
        transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className="hover:scale-105 active:scale-95"
    >
      {/* Carved Jade & Rose-Copper Proclamation Plaque */}
      <div
        style={{
          position: 'relative',
          minHeight: '72px',
          padding: '12px 18px',
          borderRadius: '10px',
          background: 'linear-gradient(160deg, rgba(10, 44, 49, 0.96) 0%, rgba(4, 21, 23, 0.98) 100%)',
          border: '2px solid #f07c4a',
          boxShadow: '0 10px 24px rgba(2, 12, 15, 0.8), inset 0 1px 0 rgba(255, 213, 189, 0.28)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: '5px',
            borderRadius: '6px',
            border: '1px solid rgba(45, 212, 191, 0.38)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            color: '#e6faf7',
            fontSize,
            fontWeight: 800,
            lineHeight: 1.35,
            wordBreak: 'break-word',
            overflowWrap: 'anywhere',
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {displayText}
        </div>
        {/* Small Glowing Coral-Teal Beacon Cap */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '-8px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '16px',
            height: '16px',
            borderRadius: '4px',
            background: '#2dd4bf',
            border: '2px solid #ffd5bd',
            boxShadow: '0 0 12px rgba(45, 212, 191, 0.85)',
            rotate: '45deg',
          }}
        />
      </div>
      {/* Sleek Marble Pedestal */}
      <div
        style={{
          width: '18px',
          height: '32px',
          margin: '0 auto',
          background: 'linear-gradient(90deg, #0d3a40 0%, #2dd4bf 50%, #0d3a40 100%)',
          borderLeft: '2px solid #ffd5bd',
          borderRight: '2px solid #ffd5bd',
          borderBottom: '2px solid #041517',
          borderRadius: '0 0 4px 4px',
        }}
      />
    </div>
  );
};
