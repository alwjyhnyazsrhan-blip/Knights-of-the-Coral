import React, { memo, useEffect, useState } from 'react';

export interface LiveCountdownProps {
  targetTimeMs: number;
  formatter: (remainingMs: number) => string;
  intervalMs?: number;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Isolated memoized countdown ticker.
 * Runs its own interval (paused automatically when document.hidden)
 * so parent views like the main harbor map never re-render every second.
 */
export const LiveCountdown: React.FC<LiveCountdownProps> = memo(
  ({ targetTimeMs, formatter, intervalMs = 1000, prefix, suffix, className, style }) => {
    const [nowMs, setNowMs] = useState<number>(() => Date.now());

    useEffect(() => {
      if (!Number.isFinite(targetTimeMs) || targetTimeMs <= 0) return;

      const update = () => {
        if (document.hidden) return;
        const current = Date.now();
        setNowMs(current);
      };

      update();
      const id = window.setInterval(() => {
        if (document.hidden) return;
        const current = Date.now();
        setNowMs(current);
        if (current >= targetTimeMs) {
          window.clearInterval(id);
        }
      }, intervalMs);

      const handleVisibility = () => {
        if (!document.hidden) {
          setNowMs(Date.now());
        }
      };
      document.addEventListener('visibilitychange', handleVisibility);

      return () => {
        window.clearInterval(id);
        document.removeEventListener('visibilitychange', handleVisibility);
      };
    }, [targetTimeMs, intervalMs]);

    const remainingMs = Math.max(0, (Number(targetTimeMs) || 0) - nowMs);
    return (
      <span className={className} style={style}>
        {prefix}
        {formatter(remainingMs)}
        {suffix}
      </span>
    );
  }
);

LiveCountdown.displayName = 'LiveCountdown';

export interface LiveClockTextProps {
  render: (nowMs: number) => React.ReactNode;
  intervalMs?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Isolated memoized clock text node for elapsed/dynamic labels (e.g. stolen fish counter)
 * that updates locally without triggering parent re-renders.
 */
export const LiveClockText: React.FC<LiveClockTextProps> = memo(
  ({ render, intervalMs = 1000, className, style }) => {
    const [nowMs, setNowMs] = useState<number>(() => Date.now());

    useEffect(() => {
      const id = window.setInterval(() => {
        if (!document.hidden) {
          setNowMs(Date.now());
        }
      }, intervalMs);

      const handleVisibility = () => {
        if (!document.hidden) {
          setNowMs(Date.now());
        }
      };
      document.addEventListener('visibilitychange', handleVisibility);

      return () => {
        window.clearInterval(id);
        document.removeEventListener('visibilitychange', handleVisibility);
      };
    }, [intervalMs]);

    return (
      <span className={className} style={style}>
        {render(nowMs)}
      </span>
    );
  }
);

LiveClockText.displayName = 'LiveClockText';
