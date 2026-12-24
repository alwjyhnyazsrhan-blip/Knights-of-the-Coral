import React, { useEffect, useState } from 'react';
import type { GameAlertPayload } from '../services/notificationService';

interface InGameAttackBannerProps {
  alert: GameAlertPayload | null;
  onDismiss: () => void;
  onRevenge?: (attackerId?: string, attackerName?: string) => void;
  onOpenLogs?: () => void;
  autoDismissMs?: number;
}

export const InGameAttackBanner: React.FC<InGameAttackBannerProps> = ({
  alert,
  onDismiss,
  onRevenge,
  onOpenLogs,
  autoDismissMs = 10000,
}) => {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (!alert) {
      setProgress(100);
      return;
    }

    setProgress(100);
    const startTime = Date.now();
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, 100 - (elapsed / autoDismissMs) * 100);
      setProgress(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        onDismiss();
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [alert?.id, autoDismissMs, onDismiss]);

  if (!alert) return null;

  const isCriticalAttack =
    alert.eventType === 'BOMB' ||
    (typeof alert.damage === 'number' && alert.damage >= 10000);

  return (
    <aside
      aria-label="تنبيه هجوم بحري"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[9999] w-[95%] max-w-xl pointer-events-auto animate-in fade-in slide-in-from-top-6 duration-300 select-none"
      dir="rtl"
    >
      <div
        className={`relative overflow-hidden rounded-2xl border-2 shadow-2xl transition-all ${
          isCriticalAttack
            ? 'bg-gradient-to-r from-red-950/95 via-neutral-900/95 to-red-950/95 border-red-500 shadow-[0_0_35px_rgba(239,68,68,0.5)]'
            : 'bg-gradient-to-r from-neutral-950/95 via-amber-950/80 to-neutral-950/95 border-amber-500/90 shadow-[0_0_30px_rgba(245,158,11,0.4)]'
        }`}
      >
        {/* Top Warning Ribbon */}
        <div className={`px-4 py-1 flex items-center justify-between text-xs font-bold tracking-wider ${
          isCriticalAttack ? 'bg-red-600/30 text-red-300' : 'bg-amber-600/30 text-amber-300'
        }`}>
          <div className="flex items-center gap-1.5">
            <span className="animate-ping inline-flex h-2 w-2 rounded-full bg-red-400 opacity-75"></span>
            <span className="text-sm">{alert.weaponIcon}</span>
            <span>{isCriticalAttack ? 'إنذار هجوم فتاك فوري!' : 'نشاط معادٍ في الميناء!'}</span>
          </div>
          <span className="text-[11px] font-mono text-neutral-400">{alert.time}</span>
        </div>

        {/* Content Body */}
        <div className="p-3.5 flex items-center gap-3">
          {/* Attacker Avatar */}
          <div className="relative shrink-0">
            <div className={`w-13 h-13 rounded-full overflow-hidden border-2 flex items-center justify-center bg-black/60 shadow-lg ${
              isCriticalAttack ? 'border-red-400 ring-2 ring-red-500/40' : 'border-amber-400 ring-2 ring-amber-500/40'
            }`}>
              {alert.attackerAvatar && (alert.attackerAvatar.startsWith('https://') || alert.attackerAvatar.startsWith('/')) ? (
                <img
                  src={alert.attackerAvatar}
                  alt={alert.attackerName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-2xl">{alert.attackerAvatar || '☠️'}</span>
              )}
            </div>
            <div className="absolute -bottom-1 -right-1 bg-neutral-900 border border-amber-400/80 rounded-full w-5 h-5 flex items-center justify-center text-[10px] shadow">
              {alert.weaponIcon}
            </div>
          </div>

          {/* Details */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-white text-base truncate">
                {alert.attackerName ? `@${alert.attackerName}` : 'قبطان معادٍ'}
              </span>
              <span className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                isCriticalAttack ? 'bg-red-500/20 text-red-300 border border-red-500/40' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}>
                {alert.weaponTitle}
              </span>
            </div>

            <p className="text-xs text-neutral-200 mt-1 line-clamp-2 leading-relaxed">
              {alert.summary}
            </p>

            {/* Impact Highlights */}
            <div className="flex items-center gap-3 mt-1.5 text-xs font-bold">
              {typeof alert.damage === 'number' && alert.damage > 0 && (
                <span className="text-red-400 flex items-center gap-1">
                  <span>💥 الضرر:</span>
                  <span className="font-mono text-red-300 font-black">-{alert.damage.toLocaleString()} طاقة</span>
                </span>
              )}
              {typeof alert.stolenFishAmount === 'number' && alert.stolenFishAmount > 0 && (
                <span className="text-cyan-300 flex items-center gap-1">
                  <span>🐟 مسروقات:</span>
                  <span className="font-mono font-black">-{alert.stolenFishAmount.toLocaleString()} سمكة</span>
                </span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-1.5 shrink-0">
            {onRevenge && alert.attackerId && (
              <button
                onClick={() => onRevenge(alert.attackerId, alert.attackerName)}
                className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-bold text-xs shadow-md transition-transform active:scale-95 flex items-center justify-center gap-1 cursor-pointer border border-amber-300/40"
              >
                <span>⚔️</span>
                <span>انتقام</span>
              </button>
            )}

            {onOpenLogs && (
              <button
                onClick={onOpenLogs}
                className="px-2.5 py-1 rounded-lg bg-neutral-800/90 hover:bg-neutral-700 text-neutral-300 hover:text-white font-medium text-[11px] transition-colors border border-neutral-600/50 flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>📜</span>
                <span>السجل</span>
              </button>
            )}

            <button
              onClick={onDismiss}
              className="w-full py-0.5 text-neutral-400 hover:text-neutral-200 text-[11px] text-center cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>

        {/* Countdown Progress Bar */}
        <div className="w-full h-1 bg-black/40 overflow-hidden">
          <div
            className={`h-full transition-all duration-75 ease-linear ${
              isCriticalAttack ? 'bg-red-500' : 'bg-amber-400'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </aside>
  );
};
