import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Crown, Shield, Users, Award, Coins, X, Anchor, ScrollText } from 'lucide-react';
import { getTribeDoc } from '../services/supabaseDb';
import { extractEmailUsername, resolveRealUsername } from '../utils/playerIdentity';
import { getTribeLevelFromPower, getTribeMaxMembers, MAX_TRIBE_LEVEL } from '../utils/tribeProgression';
import { CLIENT_BG_LEADERBOARD_HALL } from '../utils/clientThemeAssets';

interface TribePublicDetailsViewProps {
  tribe: any;
  tribes?: any[];
  setTribes?: React.Dispatch<React.SetStateAction<any[]>>;
  realPlayers: any[];
  currentUser: any;
  currentTribeId?: string;
  outgoingTribeJoinRequests?: Array<{ id: string; tribeId: string; status?: string; tribeName?: string }>;
  onJoinTribe?: (tribe: any) => Promise<boolean> | boolean;
  onCancelTribeJoin?: (req: any) => Promise<void> | void;
  onOpenMyTribe?: () => void;
  onVisitPlayerHarbor: (player: any) => void;
  onClose: () => void;
  zIndex?: number;
}

const CrestMark: React.FC<{ emblem?: string; size?: number }> = ({ emblem, size = 84 }) => {
  const gradId = React.useId();
  const sym = (emblem || '⚔️').trim();
  if (sym === '⚔️' || !sym) {
    return (
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="52%" stopColor="#2dd4bf" />
            <stop offset="100%" stopColor="#0f766e" />
          </linearGradient>
        </defs>
        <path d="M13 11L20 13L48 44L44 48L15 17L13 11Z" fill={`url(#${gradId})`} stroke="#031013" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M40 50L52 38" stroke="#f5b942" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M46 46L53 53" stroke="#b45309" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M51 11L44 13L16 44L20 48L49 17L51 11Z" fill={`url(#${gradId})`} stroke="#031013" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M24 50L12 38" stroke="#f5b942" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M18 46L11 53" stroke="#b45309" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (sym === '⚓') {
    return (
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="18" r="5" stroke="#5eead4" strokeWidth="3.2" />
        <path d="M32 23V48M22 29H42M16 38C16 47 23 51 32 51C41 51 48 47 48 38" stroke="#5eead4" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <span className="select-none leading-none" style={{ fontSize: `${Math.round(size * 0.52)}px` }}>
      {sym}
    </span>
  );
};

function renderMemberAvatar(avatar?: string) {
  const val = String(avatar || '').trim();
  if (val && (val.startsWith('/') || val.startsWith('http://') || val.startsWith('https://') || val.startsWith('data:image'))) {
    return (
      <img
        src={val}
        alt="صورة العضو"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover block"
      />
    );
  }
  return <span className="text-2xl leading-none select-none">{val || '⚓'}</span>;
}

export const TribePublicDetailsView: React.FC<TribePublicDetailsViewProps> = ({
  tribe,
  tribes = [],
  setTribes,
  realPlayers,
  currentUser,
  currentTribeId = '',
  outgoingTribeJoinRequests = [],
  onJoinTribe,
  onCancelTribeJoin,
  onOpenMyTribe,
  onVisitPlayerHarbor,
  onClose,
  zIndex = 10020,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'info' | 'members'>('info');
  const [freshTribeData, setFreshTribeData] = useState<any | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const cleanTribeId = String(tribe?.id || '').trim();

  useEffect(() => {
    setActiveSubTab('info');
    setFreshTribeData(null);
  }, [cleanTribeId]);

  useEffect(() => {
    if (!cleanTribeId) return;
    let cancelled = false;
    getTribeDoc(cleanTribeId)
      .then((doc) => {
        if (cancelled || !doc) return;
        setFreshTribeData(doc);
        if (setTribes) {
          setTribes((prev) => {
            const exists = prev.some((t) => String(t.id) === String(doc.id));
            if (!exists) return [doc, ...prev];
            return prev.map((t) => (String(t.id) === String(doc.id) ? { ...t, ...doc } : t));
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cleanTribeId, setTribes]);

  const resolvedTribe = useMemo(() => {
    const fromList = tribes.find((t) => String(t.id) === cleanTribeId);
    const merged = { ...(tribe || {}), ...(fromList || {}), ...(freshTribeData || {}) };
    const points = Math.max(0, Number(merged.power ?? merged.points ?? merged.donations ?? 0) || 0);
    const donations = Math.max(0, Number(merged.donations ?? 0) || 0);
    const level = Math.max(1, Number(merged.level) || getTribeLevelFromPower(points));
    const maxMembers = Math.max(1, Number(merged.maxMembers) || getTribeMaxMembers(level));
    const membersCount = Math.max(
      0,
      Number(merged.membersCount ?? (Array.isArray(merged.members) ? merged.members.length : 0)) || 0
    );
    return {
      ...merged,
      id: cleanTribeId || String(merged.id || ''),
      name: String(merged.name || 'قبيلة').trim(),
      emblem: String(merged.emblem || '⚔️').trim() || '⚔️',
      leaderId: String(merged.leaderId || '').trim(),
      leaderName: resolveRealUsername(merged.leaderName) || String(merged.leaderName || '').trim(),
      statement: String(merged.statement || '').trim(),
      description: String(merged.description || '').trim(),
      points,
      donations,
      level,
      maxMembers,
      membersCount,
    };
  }, [tribe, tribes, freshTribeData, cleanTribeId]);

  const myUid = String(currentUser?.uid || '').trim();
  const isMember = Boolean(
    (currentTribeId && String(currentTribeId) === String(resolvedTribe.id)) ||
      (myUid && Array.isArray(resolvedTribe.members) && resolvedTribe.members.includes(myUid))
  );
  const pendingReq = !isMember
    ? outgoingTribeJoinRequests.find(
        (r) => String(r.tribeId) === String(resolvedTribe.id) && r.status === 'PENDING'
      )
    : undefined;
  const isFull = !isMember && resolvedTribe.membersCount >= resolvedTribe.maxMembers;

  const tribeMembers = useMemo(() => {
    const tid = String(resolvedTribe.id || '').trim();
    const memberIds = Array.isArray(resolvedTribe.members)
      ? resolvedTribe.members.map((m: any) => String(m || '').trim()).filter(Boolean)
      : [];
    const leaderUid = String(resolvedTribe.leaderId || '').trim();

    const matched = realPlayers.filter((p) => {
      const pId = String(p.userId || p.id || '').trim();
      return (pId && memberIds.includes(pId)) || (tid && String(p.tribeId || '').trim() === tid);
    });

    const mapped = matched.map((p) => {
      const pId = String(p.userId || p.id || '').trim();
      const displayName =
        resolveRealUsername(p.username, p.displayName, extractEmailUsername(p.email)) || 'قبطان';
      const isLeader = Boolean(
        (leaderUid && pId === leaderUid) ||
          (resolvedTribe.leaderName && displayName === resolvedTribe.leaderName)
      );
      const isSelf = Boolean(myUid && pId === myUid);
      const monsterPts = Number(resolvedTribe.monster?.contributions?.[pId]?.points || 0) || 0;
      const memberDonations = Math.max(
        Number(p.tribeDonations ?? p.donations ?? 0) || 0,
        monsterPts
      );
      return {
        id: pId,
        name: displayName,
        avatar: p.avatar || '⚓',
        donations: memberDonations,
        isLeader,
        isSelf,
        player: p,
      };
    });

    const hasLeader = mapped.some((m) => m.isLeader);
    if (!hasLeader && (leaderUid || resolvedTribe.leaderName)) {
      mapped.unshift({
        id: leaderUid || `leader_${tid}`,
        name: resolvedTribe.leaderName || 'شيخ القبيلة',
        avatar: '👑',
        donations: 0,
        isLeader: true,
        isSelf: Boolean(myUid && leaderUid === myUid),
        player: leaderUid
          ? {
              id: leaderUid,
              userId: leaderUid,
              username: resolvedTribe.leaderName || 'شيخ القبيلة',
              tribeId: tid,
              tribeName: resolvedTribe.name,
            }
          : null,
      });
    }

    mapped.sort((a, b) => {
      if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;
      return b.donations - a.donations;
    });

    return mapped;
  }, [resolvedTribe, realPlayers, myUid]);

  const leaderMember = tribeMembers.find((m) => m.isLeader) || null;
  const statementText = resolvedTribe.statement || resolvedTribe.description;

  const handleJoinAction = async () => {
    if (isBusy) return;
    if (isMember) {
      onClose();
      onOpenMyTribe?.();
      return;
    }
    if (pendingReq && onCancelTribeJoin) {
      setIsBusy(true);
      try {
        await onCancelTribeJoin(pendingReq);
      } finally {
        setIsBusy(false);
      }
      return;
    }
    if (isFull || !onJoinTribe) return;
    setIsBusy(true);
    try {
      const joined = await onJoinTribe(resolvedTribe);
      if (joined) {
        onClose();
        onOpenMyTribe?.();
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleOpenMemberOrLeaderHarbor = (playerObj: any | null) => {
    if (!playerObj) return;
    onClose();
    onVisitPlayerHarbor(playerObj);
  };

  const fillPct = Math.min(100, Math.round((resolvedTribe.membersCount / Math.max(1, resolvedTribe.maxMembers)) * 100));

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 flex items-center justify-center p-2.5 sm:p-5 bg-black/72 backdrop-blur-sm select-none"
      style={{ zIndex, fontFamily: "'Cairo', 'Tajawal', system-ui, sans-serif" }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[940px] max-h-[95dvh] flex flex-col overflow-hidden rounded-2xl border-2 border-[#e0ae4d]/70 text-white shadow-[0_28px_80px_rgba(0,0,0,0.92)]"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(10, 16, 34, 0.56) 0%, rgba(10, 15, 30, 0.68) 55%, rgba(8, 12, 24, 0.78) 100%), url("${CLIENT_BG_LEADERBOARD_HALL}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        {/* Top Royal Gold Accent Hairline */}
        <div className="h-[3px] w-full bg-gradient-to-r from-transparent via-[#f5c451] to-transparent shrink-0" />

        {/* Architectural Header */}
        <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-4 border-b border-[#e0ae4d]/35 bg-[#0b1326]/84 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-2xl border-2 border-[#f5c451]/70 bg-[#131e38]/90 flex items-center justify-center shrink-0 shadow-lg">
              <CrestMark emblem={resolvedTribe.emblem} size={56} />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-black text-[#fff9eb] truncate leading-tight drop-shadow">
                {resolvedTribe.name}
              </h1>
              <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#dbe6f5] mt-0.5 tabular-nums whitespace-nowrap">
                <span>المستوى <strong className="text-[#ffd770]">{resolvedTribe.level}</strong> من {MAX_TRIBE_LEVEL}</span>
                <span aria-hidden="true" className="text-[#8ba0c2]">·</span>
                <span className="text-[#7dd3fc]">{resolvedTribe.membersCount}/{resolvedTribe.maxMembers} عضو</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق تفاصيل القبيلة"
            className="w-12 h-12 rounded-xl border-2 border-[#e0ae4d]/50 bg-[#14203b]/90 text-white hover:bg-[#b91c1c] hover:border-[#fda4af] transition-colors flex items-center justify-center shrink-0 cursor-pointer shadow-md"
          >
            <X className="w-6 h-6" />
          </button>
        </header>

        {/* Segmented Sub-Navigation */}
        <div className="px-4 sm:px-6 pt-3.5 pb-3 border-b border-[#e0ae4d]/25 bg-[#0b1326]/74 backdrop-blur-md shrink-0">
          <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-[#070c1a]/88 border border-[#e0ae4d]/35">
            <button
              type="button"
              onClick={() => setActiveSubTab('info')}
              className={`h-13 rounded-lg text-base sm:text-lg font-black transition-colors whitespace-nowrap cursor-pointer ${
                activeSubTab === 'info'
                  ? 'bg-gradient-to-l from-[#f5c451] to-[#d99026] text-[#1c1002] shadow-md'
                  : 'text-[#e2eaf7] hover:bg-[#162340] hover:text-white'
              }`}
            >
              بيانات القبيلة
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('members')}
              className={`h-13 rounded-lg text-base sm:text-lg font-black transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                activeSubTab === 'members'
                  ? 'bg-gradient-to-l from-[#f5c451] to-[#d99026] text-[#1c1002] shadow-md'
                  : 'text-[#e2eaf7] hover:bg-[#162340] hover:text-white'
              }`}
            >
              الأعضاء ({tribeMembers.length || resolvedTribe.membersCount})
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-5 space-y-4">
          {activeSubTab === 'info' ? (
            <>
              {/* Hero Identity Panel */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 p-5 rounded-2xl border-2 border-[#e0ae4d]/40 bg-[#0d152b]/82 backdrop-blur-md shadow-xl">
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border-2 border-[#f5c451]/75 flex items-center justify-center shrink-0 shadow-lg"
                    style={{
                      background: 'radial-gradient(circle at 50% 45%, rgba(245, 196, 81, 0.24) 0%, rgba(11, 18, 36, 0.96) 78%)',
                    }}
                  >
                    <CrestMark emblem={resolvedTribe.emblem} size={96} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-[#ffd770] mb-1">تحالف بحري</div>
                    <div className="text-2xl sm:text-4xl font-black text-white break-words leading-tight drop-shadow">
                      {resolvedTribe.name}
                    </div>
                    <div className="mt-2.5 w-44 sm:w-56">
                      <div className="flex items-center justify-between text-sm font-bold text-[#e2eaf7] tabular-nums mb-1">
                        <span>امتلاء السعة</span>
                        <span className="text-[#7dd3fc] font-black">{fillPct}%</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#060b18] border border-white/15 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-l from-[#f5c451] to-[#38bdf8]"
                          style={{ width: `${Math.max(5, fillPct)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 flex sm:justify-end">
                  {isMember ? (
                    <button
                      type="button"
                      onClick={handleJoinAction}
                      className="h-13 px-7 rounded-xl bg-gradient-to-l from-[#10b981] to-[#059669] hover:brightness-110 text-white font-black text-base sm:text-lg transition-all whitespace-nowrap cursor-pointer shadow-lg"
                    >
                      دخول قبيلتك
                    </button>
                  ) : pendingReq ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleJoinAction}
                      className="h-13 px-6 rounded-xl border-2 border-[#f5c451]/70 bg-[#2d210b]/90 hover:bg-[#3f2f10] text-[#ffe599] font-black text-base transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 shadow-lg"
                    >
                      {isBusy ? 'جاري التنفيذ...' : 'بانتظار موافقة الشيخ'}
                    </button>
                  ) : isFull ? (
                    <div className="h-13 px-6 rounded-xl border-2 border-[#8ba0c2]/45 bg-[#121d36]/90 text-[#dbe6f5] font-black text-base flex items-center whitespace-nowrap tabular-nums">
                      مكتملة ({resolvedTribe.membersCount}/{resolvedTribe.maxMembers})
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleJoinAction}
                      className="h-13 px-8 rounded-xl bg-gradient-to-l from-[#f5c451] to-[#d99026] hover:brightness-110 text-[#1c1002] font-black text-base sm:text-lg transition-all whitespace-nowrap cursor-pointer disabled:opacity-60 shadow-lg"
                    >
                      {isBusy ? 'جاري الإرسال...' : 'طلب الانضمام'}
                    </button>
                  )}
                </div>
              </div>

              {/* 4-Column Ledger KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 border-2 border-[#e0ae4d]/35 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#e0ae4d]/25 bg-[#0d152b]/84 backdrop-blur-md rounded-2xl overflow-hidden shadow-xl">
                <div className="p-4 sm:p-5 flex flex-col gap-1.5">
                  <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#e2eaf7]">
                    <Shield className="w-5 h-5 text-[#f5c451]" />
                    <span>المستوى</span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">
                    {resolvedTribe.level} <span className="text-base font-bold text-[#b8c7de]">/ {MAX_TRIBE_LEVEL}</span>
                  </div>
                </div>
                <div className="p-4 sm:p-5 flex flex-col gap-1.5">
                  <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#e2eaf7]">
                    <Users className="w-5 h-5 text-[#7dd3fc]" />
                    <span>الأعضاء</span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-[#bae6fd] tabular-nums">
                    {resolvedTribe.membersCount} <span className="text-base font-bold text-[#b8c7de]">/ {resolvedTribe.maxMembers}</span>
                  </div>
                </div>
                <div className="p-4 sm:p-5 flex flex-col gap-1.5">
                  <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#e2eaf7]">
                    <Award className="w-5 h-5 text-[#ffd770]" />
                    <span>قوة القبيلة</span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-[#ffe599] tabular-nums">
                    {resolvedTribe.points.toLocaleString('en-US')}
                  </div>
                </div>
                <div className="p-4 sm:p-5 flex flex-col gap-1.5">
                  <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#e2eaf7]">
                    <Coins className="w-5 h-5 text-[#ff9c73]" />
                    <span>التبرعات</span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-[#ffd5bd] tabular-nums">
                    {resolvedTribe.donations.toLocaleString('en-US')}
                  </div>
                </div>
              </div>

              {/* Leader Row */}
              <div className="flex items-center justify-between gap-4 py-4 px-5 rounded-2xl border-2 border-[#e0ae4d]/35 bg-[#0d152b]/84 backdrop-blur-md shadow-xl flex-wrap">
                <div className="flex items-center gap-2.5 text-base sm:text-lg font-extrabold text-[#fff4d6]">
                  <Crown className="w-6 h-6 text-[#f5c451]" />
                  <span>شيخ القبيلة</span>
                </div>
                {leaderMember?.player ? (
                  <button
                    type="button"
                    onClick={() => handleOpenMemberOrLeaderHarbor(leaderMember.player)}
                    className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-xl border-2 border-[#5ea0e8]/60 bg-[#15284c]/90 hover:bg-[#1e3869] text-white font-black text-base transition-colors cursor-pointer whitespace-nowrap shadow-md"
                  >
                    <span className="text-[#ffe599]">{resolvedTribe.leaderName || leaderMember.name}</span>
                    <span aria-hidden="true" className="text-[#93b4e0]">·</span>
                    <span className="inline-flex items-center gap-1.5 text-sm text-[#93c5fd]">
                      <Anchor className="w-4 h-4" />
                      زيارة الميناء
                    </span>
                  </button>
                ) : (
                  <span className="text-base sm:text-lg font-black text-white">
                    {resolvedTribe.leaderName || 'غير محدد'}
                  </span>
                )}
              </div>

              {/* Tribe Statement */}
              <div className="p-5 rounded-2xl border-2 border-[#e0ae4d]/35 bg-[#0d152b]/84 backdrop-blur-md space-y-2.5 shadow-xl">
                <div className="flex items-center gap-2 text-base font-black text-[#ffd770]">
                  <ScrollText className="w-5 h-5" />
                  <span>تصريح القبيلة</span>
                </div>
                <p className="text-base sm:text-lg font-bold text-[#f4f7fc] leading-relaxed whitespace-pre-wrap break-words">
                  {statementText || 'كن قائداً، اجمع أصدقاءك، لتغزو العالم!'}
                </p>
              </div>
            </>
          ) : (
            /* Members Roster Ledger */
            <div className="rounded-2xl border-2 border-[#e0ae4d]/35 bg-[#0d152b]/84 backdrop-blur-md overflow-hidden divide-y divide-[#e0ae4d]/20 shadow-xl">
              {tribeMembers.length > 0 ? (
                tribeMembers.map((member, index) => {
                  const clickable = Boolean(member.player);
                  return (
                    <button
                      key={member.id}
                      type="button"
                      disabled={!clickable}
                      onClick={() => {
                        if (clickable && member.player) {
                          handleOpenMemberOrLeaderHarbor(member.player);
                        }
                      }}
                      className={`w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-4 text-right transition-colors ${
                        clickable ? 'hover:bg-[#172547]/85 cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <span className="w-7 text-center text-sm sm:text-base font-black text-[#ffd770] tabular-nums shrink-0">
                          {index + 1}
                        </span>
                        <div className={`w-14 h-14 rounded-xl border-2 ${member.isLeader ? 'border-[#f5c451] bg-[#2a200a]' : 'border-[#5ea0e8]/55 bg-[#0b1326]'} flex items-center justify-center overflow-hidden shrink-0 shadow-md`}>
                          {renderMemberAvatar(member.avatar)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-base sm:text-xl font-black text-white truncate">
                              {member.name}
                            </span>
                            {member.isLeader && (
                              <Crown className="w-5 h-5 text-[#f5c451] shrink-0" />
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-sm font-bold text-[#d4e1f4] mt-0.5 whitespace-nowrap">
                            <span className={member.isLeader ? 'text-[#ffd770] font-black' : ''}>
                              {member.isLeader ? 'قائد القبيلة' : 'عضو'}
                            </span>
                            {member.isSelf && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#7dd3fc] font-black">أنت</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-left">
                          <div className="text-base sm:text-xl font-black text-[#ffe599] tabular-nums">
                            {member.donations.toLocaleString('en-US')}
                          </div>
                          <div className="text-xs sm:text-sm font-bold text-[#d4e1f4]">نقطة</div>
                        </div>
                        {clickable && <ChevronLeft className="w-6 h-6 text-[#ffd770]" />}
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="py-14 px-5 text-center text-base sm:text-lg font-bold text-[#e2eaf7]">
                  لا توجد بيانات للأعضاء حالياً.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="px-4 sm:px-6 py-3.5 border-t border-[#e0ae4d]/30 bg-[#0b1326]/86 backdrop-blur-md shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full h-13 rounded-xl border-2 border-[#e0ae4d]/50 bg-[#14203b]/90 hover:bg-[#1e2f56] text-white font-black text-base sm:text-lg transition-colors cursor-pointer whitespace-nowrap shadow-md"
          >
            عودة
          </button>
        </footer>
      </div>
    </div>
  );
};
