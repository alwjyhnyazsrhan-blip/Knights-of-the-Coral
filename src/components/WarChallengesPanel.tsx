import React, { useMemo, useState, useEffect, useCallback } from 'react';
import {
  Swords,
  Trophy,
  Clock,
  RefreshCw,
  Shield,
  Flame,
  Gem,
  Coins,
  CheckCircle2,
  XCircle,
  Send,
} from 'lucide-react';
import {
  WarChallengeItem,
  acceptWarChallengeApi,
  cancelWarChallengeApi,
  claimWarChallengePrizeApi,
  createWarChallengeApi,
  syncWarChallengeSpendApi,
} from '../services/warChallengesApi';

interface WarChallengesPanelProps {
  currentUser: {
    userId?: string;
    uid?: string;
    id?: string;
    email?: string;
    username?: string;
    name?: string;
  } | null;
  challenges: WarChallengeItem[];
  myCooldownEndsAt: string | null;
  myActiveChallengeId: string | null;
  loading: boolean;
  onRefresh: () => void | Promise<void>;
  onChallengesUpdate: (
    nextChallenges: WarChallengeItem[],
    nextCooldownEndsAt?: string | null,
    nextActiveId?: string | null
  ) => void;
  showToast?: (msg: string, type?: 'success' | 'error') => void;
  onWarPrizeClaimed?: (newGems: number, prizeGems: number) => void;
}

type FilterKey = 'all' | 'open' | 'active' | 'finished';

function formatNum(n: number): string {
  const safe = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  return safe.toLocaleString('en-US');
}

function formatRemaining(targetIso: string | null, nowMs: number): string {
  if (!targetIso) return '';
  const targetMs = Date.parse(targetIso);
  if (!Number.isFinite(targetMs)) return '';
  const diff = Math.max(0, targetMs - nowMs);
  if (diff <= 0) return 'انتهى الوقت';
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return `${days}ي ${hours}س ${mins}د`;
  if (hours > 0) return `${hours}س ${mins}د`;
  return `${Math.max(1, mins)}د`;
}

function renderAvatar(rawAvatar?: string | null, fallback = '⚓') {
  const raw = String(rawAvatar || '').trim();
  const isImg =
    raw.startsWith('data:image') ||
    raw.startsWith('/assets/') ||
    raw.startsWith('http://') ||
    raw.startsWith('https://');
  if (isImg) {
    return (
      <img
        src={raw}
        alt="صورة القبطان"
        referrerPolicy="no-referrer"
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
    );
  }
  return <span>{raw || fallback}</span>;
}

export const WarChallengesPanel: React.FC<WarChallengesPanelProps> = ({
  currentUser,
  challenges,
  myCooldownEndsAt,
  myActiveChallengeId,
  loading,
  onRefresh,
  onChallengesUpdate,
  showToast,
  onWarPrizeClaimed,
}) => {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [noteInput, setNoteInput] = useState('');
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const myUid = String(currentUser?.userId || currentUser?.uid || currentUser?.id || '').trim();
  const authLite = useMemo(
    () =>
      myUid
        ? {
            userId: myUid,
            email: currentUser?.email,
            name: currentUser?.username || currentUser?.name,
          }
        : null,
    [myUid, currentUser?.email, currentUser?.username, currentUser?.name]
  );

  const cooldownActive = useMemo(() => {
    if (!myCooldownEndsAt) return false;
    const ms = Date.parse(myCooldownEndsAt);
    return Number.isFinite(ms) && ms > nowMs;
  }, [myCooldownEndsAt, nowMs]);

  const counts = useMemo(() => {
    let open = 0;
    let active = 0;
    let finished = 0;
    for (const c of challenges) {
      if (c.status === 'open') open += 1;
      else if (c.status === 'prep' || c.status === 'war') active += 1;
      else if (c.status === 'finished') finished += 1;
    }
    return { all: challenges.length, open, active, finished };
  }, [challenges]);

  const filteredChallenges = useMemo(() => {
    if (filter === 'open') return challenges.filter((c) => c.status === 'open');
    if (filter === 'active') return challenges.filter((c) => c.status === 'prep' || c.status === 'war');
    if (filter === 'finished') return challenges.filter((c) => c.status === 'finished');
    return challenges;
  }, [challenges, filter]);

  const handleCreateChallenge = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!authLite) {
        showToast?.('يرجى تسجيل الدخول أولاً لإرسال تحدي حرب.', 'error');
        return;
      }
      if (busyActionId) return;
      setBusyActionId('create');
      try {
        const res = await createWarChallengeApi(authLite, noteInput.trim());
        if (!res.success || !res.challenge) {
          showToast?.(res.error || 'تعذر إرسال التحدي.', 'error');
          return;
        }
        setNoteInput('');
        onChallengesUpdate(
          [res.challenge, ...challenges.filter((c) => c.id !== res.challenge!.id)],
          res.myCooldownEndsAt || myCooldownEndsAt,
          res.challenge.id
        );
        showToast?.(res.message || 'تم نشر تحدي الحرب في الدردشة العامة!', 'success');
      } finally {
        setBusyActionId(null);
      }
    },
    [authLite, busyActionId, noteInput, challenges, myCooldownEndsAt, onChallengesUpdate, showToast]
  );

  const handleAccept = useCallback(
    async (challengeId: string) => {
      if (!authLite) {
        showToast?.('يرجى تسجيل الدخول أولاً لقبول التحدي.', 'error');
        return;
      }
      if (busyActionId) return;
      setBusyActionId(`accept:${challengeId}`);
      try {
        const res = await acceptWarChallengeApi(authLite, challengeId);
        if (!res.success || !res.challenge) {
          showToast?.(res.error || 'تعذر قبول التحدي.', 'error');
          return;
        }
        onChallengesUpdate(
          challenges.map((c) => (c.id === challengeId ? res.challenge! : c)),
          myCooldownEndsAt,
          challengeId
        );
        showToast?.(res.message || 'تم قبول التحدي! بدأ يوم الاستعداد.', 'success');
      } finally {
        setBusyActionId(null);
      }
    },
    [authLite, busyActionId, challenges, myCooldownEndsAt, onChallengesUpdate, showToast]
  );

  const handleCancel = useCallback(
    async (challengeId: string) => {
      if (!authLite || busyActionId) return;
      setBusyActionId(`cancel:${challengeId}`);
      try {
        const res = await cancelWarChallengeApi(authLite, challengeId);
        if (!res.success) {
          showToast?.(res.error || 'تعذر إلغاء التحدي.', 'error');
          return;
        }
        onChallengesUpdate(
          challenges.filter((c) => c.id !== challengeId),
          myCooldownEndsAt,
          myActiveChallengeId === challengeId ? null : myActiveChallengeId
        );
        showToast?.('تم إلغاء التحدي.', 'success');
      } finally {
        setBusyActionId(null);
      }
    },
    [authLite, busyActionId, challenges, myCooldownEndsAt, myActiveChallengeId, onChallengesUpdate, showToast]
  );

  const handleSyncSpend = useCallback(
    async (challengeId: string) => {
      if (!authLite || busyActionId) return;
      setBusyActionId(`sync:${challengeId}`);
      try {
        const res = await syncWarChallengeSpendApi(authLite, challengeId);
        if (!res.success) {
          showToast?.(res.error || 'تعذر تحديث الاستهلاك.', 'error');
          return;
        }
        onChallengesUpdate(res.challenges, res.myCooldownEndsAt, res.myActiveChallengeId);
        showToast?.('تم تحديث استهلاك الجواهر والذهب من الخادم.', 'success');
      } finally {
        setBusyActionId(null);
      }
    },
    [authLite, busyActionId, onChallengesUpdate, showToast]
  );

  const handleClaimPrize = useCallback(
    async (challenge: WarChallengeItem) => {
      if (!authLite || busyActionId) return;
      setBusyActionId(`claim:${challenge.id}`);
      try {
        const res = await claimWarChallengePrizeApi(authLite, challenge.id);
        if (!res.success) {
          showToast?.(res.error || 'تعذر استلام الجائزة.', 'error');
          return;
        }
        if (res.challenge) {
          onChallengesUpdate(
            challenges.map((c) => (c.id === challenge.id ? res.challenge! : c)),
            myCooldownEndsAt,
            myActiveChallengeId
          );
        }
        if (typeof res.newGems === 'number') {
          onWarPrizeClaimed?.(res.newGems, res.prizeGems || 0);
        }
        showToast?.(
          res.message || `تم استلام جائزة الحرب (${formatNum(res.prizeGems || 0)} جوهرة)!`,
          'success'
        );
      } finally {
        setBusyActionId(null);
      }
    },
    [
      authLite,
      busyActionId,
      challenges,
      myCooldownEndsAt,
      myActiveChallengeId,
      onChallengesUpdate,
      onWarPrizeClaimed,
      showToast,
    ]
  );

  return (
    <div
      dir="rtl"
      style={{
        flex: '1 1 0%',
        minHeight: 0,
        overflowY: 'auto',
        overflowX: 'hidden',
        WebkitOverflowScrolling: 'touch',
        overscrollBehavior: 'none',
        touchAction: 'pan-y',
        padding: '4px 4px 18px 4px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      {/* Challenge Composer Card */}
      <form
        onSubmit={handleCreateChallenge}
        style={{
          background: 'linear-gradient(180deg, rgba(14, 52, 58, 0.96) 0%, rgba(6, 26, 30, 0.98) 100%)',
          border: '2px solid rgba(245, 196, 81, 0.72)',
          borderRadius: '14px',
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Swords style={{ width: '26px', height: '26px', color: '#facc15', flexShrink: 0 }} />
            <span style={{ fontSize: '23px', fontWeight: '900', color: '#fef08a' }}>
              ساحة التحديات والمباريات العامة
            </span>
          </div>
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={loading}
            style={{
              background: 'rgba(11, 56, 62, 0.95)',
              border: '1.5px solid rgba(45, 212, 191, 0.6)',
              color: '#ccfbf1',
              borderRadius: '10px',
              padding: '6px 12px',
              fontSize: '16px',
              fontWeight: '800',
              cursor: loading ? 'wait' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontFamily: 'inherit',
            }}
          >
            <RefreshCw style={{ width: '16px', height: '16px' }} />
            تحديث
          </button>
        </div>

        <div
          style={{
            fontSize: '16px',
            fontWeight: '700',
            color: '#cbd5e1',
            lineHeight: 1.5,
            background: 'rgba(4, 18, 22, 0.65)',
            border: '1px solid rgba(45, 212, 191, 0.25)',
            borderRadius: '10px',
            padding: '8px 12px',
          }}
        >
          • أرسل تحدياً في العام: يوم استعداد (24س) + يوم حرب (24س) ثم استراحة 3 أيام.
          <br />• الجائزة للفائز = <span style={{ color: '#facc15', fontWeight: '900' }}>50%</span> من إجمالي الجواهر المستهلكة من الطرفين وقت الحرب.
        </div>

        {myActiveChallengeId ? (
          <div
            style={{
              fontSize: '17px',
              fontWeight: '800',
              color: '#fde047',
              background: 'rgba(202, 138, 4, 0.2)',
              border: '1.5px solid #eab308',
              borderRadius: '10px',
              padding: '9px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Shield style={{ width: '20px', height: '20px', flexShrink: 0 }} />
            لديك تحدٍ أو حرب نشطة حالياً! لا يمكنك إرسال تحدٍ جديد حتى تنتهي.
          </div>
        ) : cooldownActive ? (
          <div
            style={{
              fontSize: '17px',
              fontWeight: '800',
              color: '#fdba74',
              background: 'rgba(194, 65, 12, 0.22)',
              border: '1.5px solid #fb923c',
              borderRadius: '10px',
              padding: '9px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Clock style={{ width: '20px', height: '20px', flexShrink: 0 }} />
            فترة الاستراحة: يمكنك إرسال تحدٍ جديد بعد {formatRemaining(myCooldownEndsAt, nowMs)}
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <input
              type="text"
              value={noteInput}
              maxLength={140}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="اكتب رسالة التحدي (اختياري)..."
              style={{
                flex: '1 1 200px',
                minWidth: 0,
                background: 'rgba(4, 20, 24, 0.92)',
                border: '1.5px solid rgba(45, 212, 191, 0.55)',
                borderRadius: '10px',
                padding: '10px 14px',
                color: '#ffffff',
                fontFamily: 'inherit',
                fontSize: '18px',
                fontWeight: '700',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              disabled={busyActionId === 'create' || !authLite}
              style={{
                background: 'linear-gradient(180deg, #f07c4a 0%, #c2410c 100%)',
                border: '2px solid #ffd5bd',
                color: '#ffffff',
                borderRadius: '10px',
                padding: '10px 18px',
                fontSize: '18px',
                fontWeight: '900',
                cursor: busyActionId === 'create' ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                fontFamily: 'inherit',
                whiteSpace: 'nowrap',
                boxShadow: '0 4px 12px rgba(240, 124, 74, 0.4)',
              }}
            >
              <Send style={{ width: '18px', height: '18px' }} />
              {busyActionId === 'create' ? 'جاري النشر...' : 'إرسال تحدي في العام'}
            </button>
          </div>
        )}
      </form>

      {/* Filter Bar */}
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '2px' }}>
        {([
          { key: 'all', label: `الكل (${counts.all})` },
          { key: 'open', label: `مفتوحة (${counts.open})` },
          { key: 'active', label: `استعداد وحرب (${counts.active})` },
          { key: 'finished', label: `منتهية (${counts.finished})` },
        ] as Array<{ key: FilterKey; label: string }>).map((item) => {
          const selected = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              style={{
                background: selected
                  ? 'linear-gradient(180deg, #f5c451 0%, #b45309 100%)'
                  : 'rgba(6, 32, 38, 0.92)',
                color: selected ? '#041418' : '#ccfbf1',
                border: selected ? '2px solid #fef08a' : '1.5px solid rgba(45, 212, 191, 0.4)',
                borderRadius: '10px',
                padding: '7px 14px',
                fontSize: '16px',
                fontWeight: '900',
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                fontFamily: 'inherit',
                flexShrink: 0,
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Matches List */}
      {loading && filteredChallenges.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '32px 16px',
            color: '#99f6e4',
            fontSize: '20px',
            fontWeight: '800',
          }}
        >
          جاري تحميل المباريات والتحديات...
        </div>
      ) : filteredChallenges.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '34px 16px',
            background: 'rgba(6, 32, 38, 0.72)',
            border: '1.5px dashed rgba(45, 212, 191, 0.35)',
            borderRadius: '14px',
            color: '#cbd5e1',
            fontSize: '19px',
            fontWeight: '800',
          }}
        >
          لا توجد مباريات في هذا القسم حالياً. كن أول من يرسل تحدياً في العام!
        </div>
      ) : (
        filteredChallenges.map((ch) => {
          const isChallenger = myUid && ch.challengerId === myUid;
          const isOpponent = myUid && ch.opponentId === myUid;
          const isParticipant = Boolean(isChallenger || isOpponent);
          const isWinner = Boolean(myUid && !ch.isDraw && ch.winnerId === myUid);
          const hasClaimed = Boolean(myUid && Array.isArray(ch.prizeClaimedBy) && ch.prizeClaimedBy.includes(myUid));
          const myPrizeShare = ch.isDraw
            ? Math.floor((ch.prizePoolGems || 0) / 2)
            : ch.prizePoolGems || 0;
          const canClaimPrize =
            ch.status === 'finished' &&
            isParticipant &&
            (ch.isDraw || isWinner) &&
            myPrizeShare > 0 &&
            !hasClaimed;

          const statusMeta =
            ch.status === 'open'
              ? { label: 'مفتوح للقبول', bg: 'rgba(20, 83, 45, 0.85)', border: '#4ade80', color: '#bbf7d0' }
              : ch.status === 'prep'
              ? { label: 'يوم الاستعداد', bg: 'rgba(113, 63, 18, 0.88)', border: '#facc15', color: '#fef08a' }
              : ch.status === 'war'
              ? { label: 'حرب جارية الآن', bg: 'rgba(127, 29, 29, 0.92)', border: '#f87171', color: '#fecaca' }
              : { label: 'انتهت الحرب', bg: 'rgba(30, 41, 59, 0.92)', border: '#94a3b8', color: '#e2e8f0' };

          const totalBar = Math.max(1, ch.challengerGemsSpent + ch.opponentGemsSpent);
          const cPct = ch.totalGemsSpent > 0 ? Math.round((ch.challengerGemsSpent / totalBar) * 100) : 50;
          const oPct = ch.totalGemsSpent > 0 ? 100 - cPct : 50;

          return (
            <div
              key={ch.id}
              style={{
                background: 'linear-gradient(180deg, rgba(10, 44, 50, 0.95) 0%, rgba(5, 22, 26, 0.98) 100%)',
                border:
                  ch.status === 'war'
                    ? '2px solid #f87171'
                    : ch.status === 'finished' && !ch.isDraw
                    ? '2px solid rgba(245, 196, 81, 0.7)'
                    : '1.5px solid rgba(45, 212, 191, 0.48)',
                borderRadius: '14px',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                boxShadow: '0 4px 14px rgba(0,0,0,0.4)',
              }}
            >
              {/* Status Row */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    background: statusMeta.bg,
                    border: `1.5px solid ${statusMeta.border}`,
                    color: statusMeta.color,
                    borderRadius: '8px',
                    padding: '4px 10px',
                    fontSize: '15px',
                    fontWeight: '900',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  {ch.status === 'war' && <Flame style={{ width: '16px', height: '16px' }} />}
                  {ch.status === 'prep' && <Shield style={{ width: '16px', height: '16px' }} />}
                  {ch.status === 'finished' && <Trophy style={{ width: '16px', height: '16px' }} />}
                  {statusMeta.label}
                </span>

                {ch.status === 'prep' && ch.warStartsAt && (
                  <span style={{ fontSize: '15px', fontWeight: '800', color: '#fde047', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Clock style={{ width: '15px', height: '15px' }} />
                    تبدأ الحرب بعد: {formatRemaining(ch.warStartsAt, nowMs)}
                  </span>
                )}
                {ch.status === 'war' && ch.warEndsAt && (
                  <span style={{ fontSize: '15px', fontWeight: '800', color: '#fca5a5', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Clock style={{ width: '15px', height: '15px' }} />
                    متبقي من الحرب: {formatRemaining(ch.warEndsAt, nowMs)}
                  </span>
                )}
                {ch.status === 'finished' && ch.restEndsAt && Date.parse(ch.restEndsAt) > nowMs && (
                  <span style={{ fontSize: '14px', fontWeight: '700', color: '#cbd5e1' }}>
                    استراحة: {formatRemaining(ch.restEndsAt, nowMs)}
                  </span>
                )}
              </div>

              {/* Players Versus Row */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  background: 'rgba(4, 16, 20, 0.72)',
                  borderRadius: '12px',
                  padding: '10px 12px',
                  border: '1px solid rgba(45, 212, 191, 0.22)',
                }}
              >
                {/* Challenger */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '50%',
                      border:
                        ch.status === 'finished' && ch.winnerId === ch.challengerId
                          ? '2.5px solid #facc15'
                          : '2px solid #2dd4bf',
                      overflow: 'hidden',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: '#052229',
                      fontSize: '22px',
                      flexShrink: 0,
                    }}
                  >
                    {renderAvatar(ch.challengerAvatar)}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '18px',
                        fontWeight: '900',
                        color: '#f8fafc',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {ch.challengerName}
                    </div>
                    {ch.status === 'finished' && !ch.isDraw && (
                      <div
                        style={{
                          fontSize: '14px',
                          fontWeight: '900',
                          color: ch.winnerId === ch.challengerId ? '#facc15' : '#f87171',
                        }}
                      >
                        {ch.winnerId === ch.challengerId ? '🏆 فائز' : 'خاسِر'}
                      </div>
                    )}
                    {ch.status === 'finished' && ch.isDraw && (
                      <div style={{ fontSize: '14px', fontWeight: '900', color: '#93c5fd' }}>⚖️ تعادل</div>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    fontSize: '19px',
                    fontWeight: '900',
                    color: '#f07c4a',
                    padding: '0 6px',
                    flexShrink: 0,
                  }}
                >
                  VS
                </div>

                {/* Opponent */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', flex: 1, minWidth: 0 }}>
                  <div style={{ minWidth: 0, textAlign: 'left' }}>
                    <div
                      style={{
                        fontSize: '18px',
                        fontWeight: '900',
                        color: ch.opponentName ? '#f8fafc' : '#94a3b8',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {ch.opponentName || 'بانتظار خصم'}
                    </div>
                    {ch.status === 'finished' && !ch.isDraw && ch.opponentId && (
                      <div
                        style={{
                          fontSize: '14px',
                          fontWeight: '900',
                          color: ch.winnerId === ch.opponentId ? '#facc15' : '#f87171',
                        }}
                      >
                        {ch.winnerId === ch.opponentId ? '🏆 فائز' : 'خاسِر'}
                      </div>
                    )}
                    {ch.status === 'finished' && ch.isDraw && ch.opponentId && (
                      <div style={{ fontSize: '14px', fontWeight: '900', color: '#93c5fd' }}>⚖️ تعادل</div>
                    )}
                  </div>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '50%',
                      border:
                        ch.status === 'finished' && ch.opponentId && ch.winnerId === ch.opponentId
                          ? '2.5px solid #facc15'
                          : '2px solid rgba(148, 163, 184, 0.5)',
                      overflow: 'hidden',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: '#052229',
                      fontSize: '22px',
                      flexShrink: 0,
                    }}
                  >
                    {renderAvatar(ch.opponentAvatar, ch.opponentId ? '⚔️' : '؟')}
                  </div>
                </div>
              </div>

              {/* Challenge Note */}
              {ch.status === 'open' && ch.note && (
                <div style={{ fontSize: '17px', fontWeight: '700', color: '#e2e8f0', padding: '0 4px' }}>
                  «{ch.note}»
                </div>
              )}

              {/* Live / Final Consumption Scoreboard */}
              {(ch.status === 'war' || ch.status === 'finished') && (
                <div
                  style={{
                    background: 'rgba(3, 15, 18, 0.8)',
                    border: '1px solid rgba(245, 196, 81, 0.35)',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '15px', fontWeight: '800', gap: '8px' }}>
                    <span style={{ color: '#5eead4', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Gem style={{ width: '15px', height: '15px' }} />
                      {formatNum(ch.challengerGemsSpent)}
                    </span>
                    <span style={{ color: '#fde047', fontWeight: '900' }}>
                      إجمالي المستهلك: {formatNum(ch.totalGemsSpent)} جوهرة
                    </span>
                    <span style={{ color: '#fb923c', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      {formatNum(ch.opponentGemsSpent)}
                      <Gem style={{ width: '15px', height: '15px' }} />
                    </span>
                  </div>

                  {/* Tug-of-war consumption bar */}
                  <div
                    style={{
                      width: '100%',
                      height: '10px',
                      borderRadius: '9999px',
                      overflow: 'hidden',
                      display: 'flex',
                      background: 'rgba(15, 23, 42, 0.9)',
                    }}
                  >
                    <div style={{ width: `${cPct}%`, background: '#2dd4bf', transition: 'width 0.3s ease' }} />
                    <div style={{ width: `${oPct}%`, background: '#f07c4a', transition: 'width 0.3s ease' }} />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', fontSize: '15px', fontWeight: '800' }}>
                    <span style={{ color: '#cbd5e1', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Coins style={{ width: '15px', height: '15px', color: '#facc15' }} />
                      الذهب المستهلك: {formatNum(ch.challengerGoldSpent)} / {formatNum(ch.opponentGoldSpent)}
                    </span>
                    <span
                      style={{
                        color: '#fef08a',
                        background: 'rgba(202, 138, 4, 0.25)',
                        border: '1px solid rgba(250, 204, 21, 0.6)',
                        borderRadius: '8px',
                        padding: '3px 10px',
                        fontWeight: '900',
                      }}
                    >
                      جائزة 50%: {formatNum(ch.prizePoolGems)} جوهرة
                    </span>
                  </div>
                </div>
              )}

              {/* Actions Row */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                {ch.status === 'open' && !isChallenger && authLite && (
                  <button
                    type="button"
                    disabled={busyActionId === `accept:${ch.id}`}
                    onClick={() => void handleAccept(ch.id)}
                    style={{
                      background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                      border: '1.5px solid #86efac',
                      color: '#ffffff',
                      borderRadius: '10px',
                      padding: '8px 18px',
                      fontSize: '17px',
                      fontWeight: '900',
                      cursor: busyActionId === `accept:${ch.id}` ? 'wait' : 'pointer',
                      fontFamily: 'inherit',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <Swords style={{ width: '17px', height: '17px' }} />
                    {busyActionId === `accept:${ch.id}` ? 'جاري القبول...' : 'اقبل التحدي'}
                  </button>
                )}

                {ch.status === 'open' && isChallenger && (
                  <button
                    type="button"
                    disabled={busyActionId === `cancel:${ch.id}`}
                    onClick={() => void handleCancel(ch.id)}
                    style={{
                      background: 'rgba(127, 29, 29, 0.85)',
                      border: '1.5px solid #f87171',
                      color: '#fecaca',
                      borderRadius: '10px',
                      padding: '8px 16px',
                      fontSize: '16px',
                      fontWeight: '900',
                      cursor: busyActionId === `cancel:${ch.id}` ? 'wait' : 'pointer',
                      fontFamily: 'inherit',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <XCircle style={{ width: '17px', height: '17px' }} />
                    {busyActionId === `cancel:${ch.id}` ? 'جاري الإلغاء...' : 'إلغاء التحدي'}
                  </button>
                )}

                {ch.status === 'war' && authLite && (
                  <button
                    type="button"
                    disabled={busyActionId === `sync:${ch.id}`}
                    onClick={() => void handleSyncSpend(ch.id)}
                    style={{
                      background: 'linear-gradient(180deg, #0d5c63 0%, #07383d 100%)',
                      border: '1.5px solid #2dd4bf',
                      color: '#ccfbf1',
                      borderRadius: '10px',
                      padding: '7px 14px',
                      fontSize: '16px',
                      fontWeight: '900',
                      cursor: busyActionId === `sync:${ch.id}` ? 'wait' : 'pointer',
                      fontFamily: 'inherit',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <RefreshCw style={{ width: '16px', height: '16px' }} />
                    {busyActionId === `sync:${ch.id}` ? 'جاري التحديث...' : 'تحديث الاستهلاك'}
                  </button>
                )}

                {canClaimPrize && (
                  <button
                    type="button"
                    disabled={busyActionId === `claim:${ch.id}`}
                    onClick={() => void handleClaimPrize(ch)}
                    style={{
                      background: 'linear-gradient(180deg, #facc15 0%, #b45309 100%)',
                      border: '2px solid #fef08a',
                      color: '#041418',
                      borderRadius: '10px',
                      padding: '9px 18px',
                      fontSize: '17px',
                      fontWeight: '900',
                      cursor: busyActionId === `claim:${ch.id}` ? 'wait' : 'pointer',
                      fontFamily: 'inherit',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: '0 0 14px rgba(250, 204, 21, 0.45)',
                    }}
                  >
                    <Trophy style={{ width: '18px', height: '18px' }} />
                    {busyActionId === `claim:${ch.id}`
                      ? 'جاري الاستلام...'
                      : `استلام الجائزة (${formatNum(myPrizeShare)} جوهرة)`}
                  </button>
                )}

                {ch.status === 'finished' && isParticipant && hasClaimed && (
                  <span
                    style={{
                      color: '#86efac',
                      fontSize: '16px',
                      fontWeight: '900',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <CheckCircle2 style={{ width: '18px', height: '18px' }} />
                    تم استلام الجائزة
                  </span>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};
