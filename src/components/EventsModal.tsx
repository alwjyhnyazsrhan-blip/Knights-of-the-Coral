import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Gift, Megaphone, RefreshCw, Sparkles, X } from 'lucide-react';
import type { GameEventItem } from '../services/eventsApi';

interface EventsModalProps {
  isOpen: boolean;
  onClose: () => void;
  events: GameEventItem[];
  claimedEventIds: string[];
  loading: boolean;
  claimingEventId: string | null;
  onRefresh: () => void;
  onClaimReward: (event: GameEventItem) => void;
  language?: string;
}

function formatNumber(n: number): string {
  return Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('en-US');
}

function formatRemaining(endsAt: string | null, nowMs: number, isEn: boolean): string | null {
  if (!endsAt) return null;
  const endMs = Date.parse(endsAt);
  if (!Number.isFinite(endMs)) return null;
  const diff = endMs - nowMs;
  if (diff <= 0) return isEn ? 'Ended' : 'انتهت';

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);

  if (days > 0) {
    return isEn ? `${days}d ${hours}h left` : `متبقٍ ${days}ي ${hours}س`;
  }
  if (hours > 0) {
    return isEn ? `${hours}h ${mins}m left` : `متبقٍ ${hours}س ${mins}د`;
  }
  return isEn ? `${Math.max(1, mins)}m left` : `متبقٍ ${Math.max(1, mins)}د`;
}

export const EventsModal: React.FC<EventsModalProps> = ({
  isOpen,
  onClose,
  events,
  claimedEventIds,
  loading,
  claimingEventId,
  onRefresh,
  onClaimReward,
  language = 'ar',
}) => {
  const isEn = language === 'en';
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

  const claimedSet = new Set(claimedEventIds);

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      dir={isEn ? 'ltr' : 'rtl'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 border-[#d4af37]/60 bg-gradient-to-b from-[#0b2b33] via-[#071d23] to-[#041216] shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#d4af37]/30 bg-gradient-to-l from-[#103842] to-[#082128] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#fbbf24]/50 bg-[#fbbf24]/15 text-[#fcd34d] shadow-inner">
              <Gift className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-wide text-[#fef3c7]">
                {isEn ? 'Events & Rewards' : 'الفعاليات والجوائز'}
              </h2>
              <p className="text-xs font-semibold text-teal-200/80">
                {isEn
                  ? 'Active global events and claimable captain gifts'
                  : 'الفعاليات النشطة والهدايا المجانية المتاحة للاستلام'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-teal-400/30 bg-teal-950/60 text-teal-200 transition hover:bg-teal-900/80 disabled:opacity-50"
              title={isEn ? 'Refresh' : 'تحديث'}
              aria-label={isEn ? 'Refresh events' : 'تحديث الفعاليات'}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-300/30 bg-black/35 text-amber-100 transition hover:bg-red-900/60 hover:text-white"
              aria-label={isEn ? 'Close' : 'إغلاق'}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
          {loading && events.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-teal-200/85">
              <RefreshCw className="h-8 w-8 animate-spin text-amber-300" />
              <span className="text-sm font-bold">
                {isEn ? 'Loading events...' : 'جاري تحميل الفعاليات والجوائز...'}
              </span>
            </div>
          ) : events.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-teal-500/20 bg-black/25 px-6 py-14 text-center">
              <Sparkles className="h-10 w-10 text-amber-300/70" />
              <h3 className="text-base font-extrabold text-amber-100">
                {isEn ? 'No active events right now' : 'لا توجد فعاليات أو جوائز نشطة حالياً'}
              </h3>
              <p className="max-w-sm text-xs font-medium text-teal-200/70">
                {isEn
                  ? 'Check back soon for new gifts, events, and special rewards from the fleet command.'
                  : 'ترقّب قريباً الهدايا والمكافآت والفعاليات الخاصة من إدارة الأسطول.'}
              </p>
            </div>
          ) : (
            events.map((ev) => {
              const hasReward = ev.rewardGold > 0 || ev.rewardGems > 0;
              const isClaimed = claimedSet.has(ev.id);
              const isClaiming = claimingEventId === ev.id;
              const remaining = formatRemaining(ev.endsAt, nowMs, isEn);

              const typeConfig =
                ev.type === 'event'
                  ? {
                      icon: <Sparkles className="h-4 w-4 text-cyan-300" />,
                      label: isEn ? 'Event' : 'فعالية',
                      border: 'border-cyan-400/40',
                      accentBg: 'from-[#0c3544]/95 to-[#061c24]/95',
                      tag: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/35',
                    }
                  : ev.type === 'announcement'
                    ? {
                        icon: <Megaphone className="h-4 w-4 text-teal-300" />,
                        label: isEn ? 'Notice' : 'إعلان',
                        border: 'border-teal-400/35',
                        accentBg: 'from-[#0a2f32]/95 to-[#05191d]/95',
                        tag: 'bg-teal-500/20 text-teal-200 border-teal-400/35',
                      }
                    : {
                        icon: <Gift className="h-4 w-4 text-amber-300" />,
                        label: isEn ? 'Reward' : 'جائزة',
                        border: 'border-amber-400/45',
                        accentBg: 'from-[#16343a]/95 to-[#071c22]/95',
                        tag: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
                      };

              return (
                <article
                  key={ev.id}
                  className={`rounded-xl border ${typeConfig.border} bg-gradient-to-b ${typeConfig.accentBg} p-4 shadow-lg`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-black ${typeConfig.tag}`}
                      >
                        {typeConfig.icon}
                        {typeConfig.label}
                      </span>
                      {ev.badge ? (
                        <span className="rounded-md border border-amber-300/35 bg-amber-950/50 px-2 py-0.5 text-[11px] font-extrabold text-amber-200">
                          {ev.badge}
                        </span>
                      ) : null}
                      <h3 className="text-base font-black text-white">{ev.title}</h3>
                    </div>

                    {remaining ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/30 px-2 py-0.5 text-[11px] font-bold text-teal-100 tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-amber-300" />
                        {remaining}
                      </span>
                    ) : null}
                  </div>

                  {ev.description ? (
                    <p className="mt-2 whitespace-pre-wrap text-sm font-medium leading-relaxed text-teal-100/85">
                      {ev.description}
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {ev.rewardGold > 0 ? (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-sm font-black text-amber-200 tabular-nums">
                          <span>🪙</span>
                          <span>{formatNumber(ev.rewardGold)}</span>
                          <span className="text-[11px] font-bold text-amber-300/90">
                            {isEn ? 'Gold' : 'ذهب'}
                          </span>
                        </div>
                      ) : null}
                      {ev.rewardGems > 0 ? (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-sm font-black text-emerald-200 tabular-nums">
                          <span>💎</span>
                          <span>{formatNumber(ev.rewardGems)}</span>
                          <span className="text-[11px] font-bold text-emerald-300/90">
                            {isEn ? 'Gems' : 'جوهرة'}
                          </span>
                        </div>
                      ) : null}
                      {!hasReward ? (
                        <span className="text-xs font-semibold text-teal-200/70">
                          {isEn ? 'Announcement only' : 'إعلان إداري'}
                        </span>
                      ) : null}
                    </div>

                    {hasReward ? (
                      isClaimed ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-950/60 px-4 py-2 text-xs font-black text-emerald-300">
                          <CheckCircle2 className="h-4 w-4" />
                          {isEn ? 'Claimed' : 'تم الاستلام'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(claimingEventId)}
                          onClick={() => onClaimReward(ev)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200/70 bg-gradient-to-b from-amber-400 to-amber-600 px-5 py-2 text-sm font-black text-[#1a1202] shadow-[0_6px_18px_rgba(245,158,11,0.35)] transition hover:brightness-110 active:scale-95 disabled:opacity-60"
                        >
                          <Gift className="h-4 w-4" />
                          {isClaiming
                            ? isEn
                              ? 'Claiming...'
                              : 'جاري الاستلام...'
                            : isEn
                              ? 'Claim Reward'
                              : 'استلام الجائزة'}
                        </button>
                      )
                    ) : null}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
