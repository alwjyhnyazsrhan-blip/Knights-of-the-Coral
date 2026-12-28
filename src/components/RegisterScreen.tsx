import React, { useState, useRef } from 'react';
import { auth } from '../firebase';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { findUsersByEmail, findUsersByUsername, upsertUserDoc } from '../services/supabaseDb';
import {
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  Crown,
  User,
  Mail,
  Lock,
  CheckCircle2,
  X,
  ImagePlus,
  Check,
} from 'lucide-react';
import { registerNewUserSession, setLoginInProgress } from '../services/sessionManager';
import { isDisallowedDefaultUsername } from '../utils/playerIdentity';
import { CLIENT_BRAND_NAME, CLIENT_NEW_HARBOR_BG } from '../utils/clientThemeAssets';
import { DEFAULT_BG_THEME } from '../data';

interface RegisterScreenProps {
  onSuccess: (name: string, email: string) => void;
  onNavigateToLogin: () => void;
  onNavigateToLanding: () => void;
}

const DEFAULT_REGISTER_AVATAR = '/assets/auth_register_avatar.webp';
const SAVED_REGISTER_AVATAR_KEY = 'kod_register_avatar_v2';

export default function RegisterScreen({
  onSuccess,
  onNavigateToLogin,
  onNavigateToLanding,
}: RegisterScreenProps) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(true);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string>(DEFAULT_REGISTER_AVATAR);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        setAvatarPreview(result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !email.trim() || !password || !confirmPassword) {
      setError('يرجى ملء جميع الحقول المطلوبة.');
      return;
    }

    if (password.length < 6) {
      setError('يجب أن تحتوي كلمة المرور على 6 أحرف على الأقل.');
      return;
    }

    if (password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين. يرجى التأكد وإعادة المحاولة.');
      return;
    }

    if (!agreedToTerms) {
      setError('يرجى الموافقة على الشروط والأحكام وسياسة الخصوصية للمتابعة.');
      return;
    }

    setLoading(true);
    setError('');
    setLoginInProgress(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
      const cleanUsername = username.trim();

      if (isDisallowedDefaultUsername(cleanUsername)) {
        setLoginInProgress(false);
        setError('يرجى إدخال اسم حقيقي ومميز لحسابك.');
        setLoading(false);
        return;
      }

      const existingEmailUsers = await findUsersByEmail(cleanEmail, 1);
      if (existingEmailUsers.length > 0) {
        setLoginInProgress(false);
        setError('هذا البريد الإلكتروني مستخدم بالفعل لحساب آخر. لا يمكن إنشاء أكثر من حساب بنفس البريد الإلكتروني.');
        setLoading(false);
        return;
      }

      const existingUsernameUsers = await findUsersByUsername(cleanUsername, 1);
      if (existingUsernameUsers.length > 0) {
        setLoginInProgress(false);
        setError('اسم المستخدم هذا مسجل بالفعل لدى لاعب آخر. يرجى اختيار اسم غير مكرر.');
        setLoading(false);
        return;
      }

      const result = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      if (result.user && result.user.email) {
        await updateProfile(result.user, { displayName: cleanUsername }).catch(() => {});
        const nowIso = new Date().toISOString();

        try {
          await upsertUserDoc(result.user.uid, {
            userId: result.user.uid,
            authProvider: 'password',
            username: cleanUsername,
            email: cleanEmail,
            avatar: '⚓',
            server: 'سيرفر الأسطورة 1',
            pirateClass: 'صياد البحار',
            gold: 500,
            gems: 25,
            exp: 0,
            redGems: 2450,
            fishStorageLevel: 1,
            fishStorageUpgrade: null,
            shipTowerLevel: 1,
            shipTowerUpgrade: null,
            ships: [
              {
                id: 's1',
                name: 'قارب',
                status: 'docked',
                left: '45%',
                top: '38%',
                scaleX: 1,
                moving: false,
                exists: true,
                crewPower: 0,
                hasNetUpgrade: false,
                hasEngineUpgrade: false,
                level: 1,
                hook: 50,
                cargo: 500,
                heart: 500,
                maxHeart: 500,
                energySyncedToCargo: true,
                durationStr: '4د',
                power: 10,
                armor: 10,
                fishTypes: ['هامور'],
                imgEmoji: '🛶',
              },
              {
                id: 's2',
                name: 'قارب',
                status: 'docked',
                left: '45%',
                top: '47%',
                scaleX: 1,
                moving: false,
                exists: false,
                crewPower: 0,
                hasNetUpgrade: false,
                hasEngineUpgrade: false,
                level: 1,
                hook: 50,
                cargo: 500,
                heart: 500,
                maxHeart: 500,
                energySyncedToCargo: true,
                durationStr: '4د',
                power: 10,
                armor: 10,
                fishTypes: ['هامور'],
                imgEmoji: '🛶',
              },
              {
                id: 's3',
                name: 'قارب',
                status: 'docked',
                left: '45%',
                top: '56%',
                scaleX: 1,
                moving: false,
                exists: false,
                crewPower: 0,
                hasNetUpgrade: false,
                hasEngineUpgrade: false,
                level: 1,
                hook: 50,
                cargo: 500,
                heart: 500,
                maxHeart: 500,
                energySyncedToCargo: true,
                durationStr: '4د',
                power: 10,
                armor: 10,
                fishTypes: ['هامور'],
                imgEmoji: '🛶',
              },
            ],
            crew: [
              { id: 'c1', name: 'القبطان صخر', role: 'قبطان البحار', power: 30, cost: 150, avatar: '👨‍✈️', hired: false },
              { id: 'c2', name: 'الملاح رعد', role: 'ملاح الميناء', power: 15, cost: 80, avatar: '🧭', hired: false },
              { id: 'c3', name: 'المدفعجي غضب', role: 'رئيس المدفعية', power: 45, cost: 250, avatar: '💣', hired: false },
              { id: 'c4', name: 'البحار سندباد', role: 'مستكشف الجزر', power: 20, cost: 120, avatar: '🌊', hired: false },
            ],
            quests: [
              { id: 'q1', title: 'صياد الأنشوجة النشيط', target: 'أرسل السفن للصيد 3 مرات', progress: 0, max: 3, rewardGold: 100, rewardGems: 2, completed: false, claimed: false },
              { id: 'q2', title: 'توسيع طاقم القيادة', target: 'قم بتعيين بحار واحد على الأقل', progress: 0, max: 1, rewardGold: 150, rewardGems: 5, completed: false, claimed: false },
              { id: 'q3', title: 'دعم التحالف الحليف', target: 'تبرع للتحالف بـ 50 ذهب', progress: 0, max: 50, rewardGold: 80, rewardGems: 1, completed: false, claimed: false },
            ],
            battleReports: [],
            attackLogs: [],
            supportGifts: [],
            fishInventory: {
              'أنشوجة المياه الدافئة 🐟': 15,
              'سردين أسطول الظلام 🐟': 8,
            },
            discoveredFish: {},
            weapons: {
              smallRocket: 0,
              mediumRocket: 0,
              largeRocket: 0,
              atomicBomb: 0,
              adBomb: 0,
              antiRocketDisabler: 6,
              antiNukeDisabler: 6,
              antiAdDisabler: 7,
              smallRepair: 2,
              mediumRepair: 0,
              largeRepair: 0,
              legendaryRepair: 0,
            },
            crewServices: {
              luck: false,
              sailors: false,
              guide: false,
              police: false,
              thief: false,
              merchant: false,
              repairer_small: 5,
              repairer_medium: 3,
              repairer_large: 1,
              repairer_legendary: 0,
            },
            crewInventory: {
              guide: 1,
              luck: 1,
              sailor: 0,
              thief: 1,
              cop: 1,
              merchant: 0,
              fixer_sm: 5,
              fixer_md: 3,
              fixer_lg: 1,
              fixer_epic: 0,
              market_expert: 1,
              gold_fisher: 1,
            },
            crewExpirations: {},
            shieldInventory: {
              shield_4h: 1,
              shield_1d: 0,
              shield_2d: 0,
              anti_nuke: 0,
              anti_emp: 0,
              disable_anti_range: 0,
              disable_anti_core: 0,
            },
            friends: [],
            friendRequests: [],
            tribeId: '',
            tribeName: '',
            portDestroyed: false,
            bgTheme: DEFAULT_BG_THEME,
            profileTheme: 'default',
            createdAt: nowIso,
            updatedAt: nowIso,
          }, { allowCreate: true });
        } catch (dbErr) {
          console.error('[Supabase Register Error] Error setting initial profile:', dbErr);
        }

        await registerNewUserSession(result.user.uid);
        setLoginInProgress(false);
        onSuccess(cleanUsername, result.user.email);
      }
    } catch (err: any) {
      setLoginInProgress(false);
      console.error('Email registration error:', err);
      let message = 'حدث خطأ أثناء إنشاء الحساب. يرجى إعادة المحاولة.';
      if (err.code === 'auth/email-already-in-use') {
        message = 'هذا البريد الإلكتروني مستخدم بالفعل لدى قبطان آخر.';
      } else if (err.code === 'auth/invalid-email') {
        message = 'صيغة البريد الإلكتروني المدخل غير صالحة.';
      } else if (err.code === 'auth/weak-password') {
        message = 'كلمة المرور ضعيفة للغاية. يرجى اختيار كلمة مرور أقوى.';
      }
      setError(message);
    } finally {
      setLoginInProgress(false);
      setLoading(false);
    }
  };

  return (
    <div
      id="register-screen-container"
      dir="rtl"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        minWidth: '1024px',
        height: '100dvh',
        overflowY: 'auto',
        overflowX: 'hidden',
        backgroundImage: `linear-gradient(180deg, rgba(4, 21, 23, 0.86) 0%, rgba(4, 21, 23, 0.94) 100%), url("${CLIENT_NEW_HARBOR_BG}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 28px',
        boxSizing: 'border-box',
        fontFamily: '"Tajawal", system-ui, sans-serif',
        color: '#e6faf7',
      }}
    >
      {/* Hidden Avatar File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleAvatarFileChange}
        style={{ display: 'none' }}
      />

      {/* Error Toast Banner */}
      {error && (
        <div
          style={{
            position: 'fixed',
            top: '28px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 80,
            width: 'min(90vw, 760px)',
            background: 'rgba(69, 10, 10, 0.96)',
            border: '2px solid rgba(239, 68, 68, 0.65)',
            borderRadius: '20px',
            padding: '18px 22px',
            color: '#fee2e2',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.75)',
          }}
        >
          <AlertCircle size={30} color="#f87171" style={{ flexShrink: 0 }} />
          <div style={{ flex: 1, fontSize: '23px', fontWeight: 700, lineHeight: 1.45 }}>{error}</div>
          <button
            type="button"
            onClick={() => setError('')}
            aria-label="إغلاق التنبيه"
            style={{
              background: 'rgba(239, 68, 68, 0.18)',
              border: 'none',
              color: '#fca5a5',
              borderRadius: '10px',
              width: '40px',
              height: '40px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={22} />
          </button>
        </div>
      )}

      {/* Main Abyssal Royal Register Card */}
      <div
        style={{
          position: 'relative',
          width: 'min(94vw, 960px)',
          margin: 'auto',
          background: 'linear-gradient(180deg, rgba(8, 36, 40, 0.96) 0%, rgba(4, 21, 23, 0.98) 100%)',
          border: '2px solid rgba(240, 124, 74, 0.65)',
          borderRadius: '38px',
          padding: '54px 54px 50px',
          boxSizing: 'border-box',
          boxShadow:
            '0 32px 80px rgba(0, 0, 0, 0.85), 0 0 60px rgba(45, 212, 191, 0.12), inset 0 1px 0 rgba(94, 234, 212, 0.2)',
        }}
      >
        {/* Top-Right Close Button */}
        <button
          type="button"
          onClick={onNavigateToLanding}
          aria-label="العودة للشاشة الرئيسية"
          style={{
            position: 'absolute',
            top: '-22px',
            right: '-22px',
            width: '74px',
            height: '74px',
            borderRadius: '50%',
            background: 'rgba(30, 41, 59, 0.92)',
            border: '2px solid rgba(148, 163, 184, 0.35)',
            color: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 10px 26px rgba(0, 0, 0, 0.65)',
          }}
        >
          <X size={34} strokeWidth={2.4} />
        </button>

        {/* Top Circular Avatar Medallion with Golden Halo & Image-Upload Trigger */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            marginBottom: '22px',
          }}
        >
          <div style={{ position: 'relative', width: '164px', height: '164px', marginBottom: '20px' }}>
            <div
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                padding: '5px',
                background: 'linear-gradient(135deg, #fde047 0%, #f59e0b 55%, #b45309 100%)',
                boxShadow:
                  '0 0 42px rgba(245, 158, 11, 0.45), 0 12px 30px rgba(0, 0, 0, 0.75)',
                boxSizing: 'border-box',
              }}
            >
              <img
                src={avatarPreview}
                alt="شعار مملكة أسطول الظلام"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = DEFAULT_REGISTER_AVATAR;
                }}
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: '50%',
                  objectFit: 'cover',
                  display: 'block',
                  background: '#0b172a',
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="اختيار صورة رمزية"
              aria-label="اختيار صورة رمزية"
              style={{
                position: 'absolute',
                left: '-4px',
                bottom: '-2px',
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
                border: '4px solid #050a16',
                color: '#0b0f17',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 6px 16px rgba(0, 0, 0, 0.65)',
              }}
            >
              <ImagePlus size={26} strokeWidth={2.4} />
            </button>
          </div>

          {/* Royal Brand Crown Tag */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              padding: '8px 28px',
              borderRadius: '999px',
              background: 'rgba(240, 124, 74, 0.14)',
              border: '1.5px solid rgba(240, 124, 74, 0.62)',
              color: '#ffd5bd',
              fontSize: '25px',
              fontWeight: 800,
              marginBottom: '16px',
            }}
          >
            <Crown size={24} color="#ff9e6d" />
            <span>{CLIENT_BRAND_NAME}</span>
          </div>

          <h1
            style={{
              margin: '0 0 8px',
              fontSize: '46px',
              fontWeight: 900,
              color: '#e6faf7',
              textAlign: 'center',
              lineHeight: 1.2,
              fontFamily: '"Readex Pro", "Tajawal", sans-serif',
            }}
          >
            إنشاء حساب قبطان جديد
          </h1>

          <p
            style={{
              margin: 0,
              fontSize: '26px',
              fontWeight: 600,
              color: '#99f6e4',
              textAlign: 'center',
            }}
          >
            انضم إلى أسطول {CLIENT_BRAND_NAME}
          </p>
        </div>

        {/* Segmented Auth Mode Switcher */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '10px',
            padding: '9px',
            borderRadius: '22px',
            background: '#051a1d',
            border: '1.5px solid rgba(45, 212, 191, 0.25)',
            marginBottom: '28px',
          }}
        >
          <button
            type="button"
            onClick={onNavigateToLogin}
            style={{
              height: '70px',
              borderRadius: '16px',
              border: 'none',
              background: 'transparent',
              color: '#ccfbf1',
              fontSize: '28px',
              fontWeight: 800,
              fontFamily: 'inherit',
              cursor: 'pointer',
            }}
          >
            تسجيل الدخول
          </button>

          <button
            type="button"
            style={{
              height: '70px',
              borderRadius: '16px',
              border: 'none',
              background: 'linear-gradient(135deg, #f07c4a 0%, #ea580c 100%)',
              color: '#ffffff',
              fontSize: '28px',
              fontWeight: 900,
              fontFamily: 'inherit',
              cursor: 'default',
              boxShadow: '0 8px 24px rgba(240, 124, 74, 0.34)',
            }}
          >
            إنشاء حساب
          </button>
        </div>

        {/* Registration Form */}
        <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Field 1: Full Name / Player Name */}
          <div>
            <label
              htmlFor="register-username-input"
              style={{
                display: 'block',
                fontSize: '25px',
                fontWeight: 800,
                color: '#e2e8f0',
                marginBottom: '10px',
                textAlign: 'right',
              }}
            >
              الاسم الكامل / اسم اللاعب
            </label>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: '#0e172a',
                border: '1.8px solid rgba(148, 163, 184, 0.22)',
                borderRadius: '20px',
                height: '82px',
                padding: '0 22px',
                boxSizing: 'border-box',
              }}
            >
              <User size={29} color="#22d3ee" style={{ flexShrink: 0, marginLeft: '16px' }} />
              <input
                id="register-username-input"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="أدخل اسمك الملكي"
                required
                autoComplete="nickname"
                style={{
                  flex: 1,
                  height: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#ffffff',
                  fontSize: '25px',
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  textAlign: 'right',
                  userSelect: 'text',
                  WebkitUserSelect: 'text',
                }}
              />
            </div>
          </div>

          {/* Field 2: Email */}
          <div>
            <label
              htmlFor="register-email-input"
              style={{
                display: 'block',
                fontSize: '25px',
                fontWeight: 800,
                color: '#e2e8f0',
                marginBottom: '10px',
                textAlign: 'right',
              }}
            >
              البريد الإلكتروني
            </label>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: '#0e172a',
                border: '1.8px solid rgba(148, 163, 184, 0.22)',
                borderRadius: '20px',
                height: '82px',
                padding: '0 22px',
                boxSizing: 'border-box',
              }}
            >
              <Mail size={29} color="#22d3ee" style={{ flexShrink: 0, marginLeft: '16px' }} />
              <input
                id="register-email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="king@hammour-depths.com"
                required
                autoComplete="email"
                style={{
                  flex: 1,
                  height: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#ffffff',
                  fontSize: '25px',
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  textAlign: 'right',
                  userSelect: 'text',
                  WebkitUserSelect: 'text',
                }}
              />
            </div>
          </div>

          {/* Field 3: Password */}
          <div>
            <label
              htmlFor="register-password-input"
              style={{
                display: 'block',
                fontSize: '25px',
                fontWeight: 800,
                color: '#e2e8f0',
                marginBottom: '10px',
                textAlign: 'right',
              }}
            >
              كلمة المرور
            </label>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: '#0e172a',
                border: '1.8px solid rgba(148, 163, 184, 0.22)',
                borderRadius: '20px',
                height: '82px',
                padding: '0 22px',
                boxSizing: 'border-box',
              }}
            >
              <Lock size={29} color="#22d3ee" style={{ flexShrink: 0, marginLeft: '16px' }} />
              <input
                id="register-password-input"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="أنشئ كلمة مرور قوية"
                required
                minLength={6}
                autoComplete="new-password"
                style={{
                  flex: 1,
                  height: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#ffffff',
                  fontSize: '25px',
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  textAlign: 'right',
                  userSelect: 'text',
                  WebkitUserSelect: 'text',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {showPassword ? <EyeOff size={29} /> : <Eye size={29} />}
              </button>
            </div>
          </div>

          {/* Field 4: Confirm Password */}
          <div>
            <label
              htmlFor="register-confirm-password-input"
              style={{
                display: 'block',
                fontSize: '25px',
                fontWeight: 800,
                color: '#e2e8f0',
                marginBottom: '10px',
                textAlign: 'right',
              }}
            >
              تأكيد كلمة المرور
            </label>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: '#0e172a',
                border:
                  confirmPassword && confirmPassword !== password
                    ? '1.8px solid rgba(239, 68, 68, 0.7)'
                    : '1.8px solid rgba(148, 163, 184, 0.22)',
                borderRadius: '20px',
                height: '82px',
                padding: '0 22px',
                boxSizing: 'border-box',
              }}
            >
              <CheckCircle2
                size={29}
                color={confirmPassword && confirmPassword === password ? '#22c55e' : '#22d3ee'}
                style={{ flexShrink: 0, marginLeft: '16px' }}
              />
              <input
                id="register-confirm-password-input"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعد إدخال كلمة المرور"
                required
                minLength={6}
                autoComplete="new-password"
                style={{
                  flex: 1,
                  height: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#ffffff',
                  fontSize: '25px',
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  textAlign: 'right',
                  userSelect: 'text',
                  WebkitUserSelect: 'text',
                }}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'إخفاء تأكيد كلمة المرور' : 'إظهار تأكيد كلمة المرور'}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {showConfirmPassword ? <EyeOff size={29} /> : <Eye size={29} />}
              </button>
            </div>
          </div>

          {/* Terms & Privacy Checkbox */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-start',
              gap: '14px',
              marginTop: '6px',
              marginBottom: '6px',
            }}
          >
            <button
              type="button"
              role="checkbox"
              aria-checked={agreedToTerms}
              onClick={() => setAgreedToTerms((prev) => !prev)}
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '9px',
                background: agreedToTerms ? '#ffffff' : 'rgba(15, 23, 42, 0.9)',
                border: agreedToTerms
                  ? '2px solid #ffffff'
                  : '2px solid rgba(148, 163, 184, 0.45)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#090d16',
                cursor: 'pointer',
                flexShrink: 0,
                padding: 0,
              }}
            >
              {agreedToTerms && <Check size={22} strokeWidth={3.2} />}
            </button>

            <span style={{ fontSize: '24px', fontWeight: 700, color: '#cbd5e1', lineHeight: 1.4 }}>
              أوافق على{' '}
              <button
                type="button"
                onClick={() => setShowTermsModal(true)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  color: '#f5b82e',
                  fontSize: 'inherit',
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                }}
              >
                الشروط والأحكام
              </button>{' '}
              و{' '}
              <button
                type="button"
                onClick={() => setShowTermsModal(true)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  color: '#f5b82e',
                  fontSize: 'inherit',
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                }}
              >
                سياسة الخصوصية
              </button>
            </span>
          </div>

          {/* Primary Golden CTA Button */}
          <button
            id="register-submit-btn"
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              height: '88px',
              borderRadius: '22px',
              border: 'none',
              background: 'linear-gradient(90deg, #0d9488 0%, #2dd4bf 38%, #f07c4a 100%)',
              color: '#041517',
              fontSize: '31px',
              fontWeight: 900,
              fontFamily: 'inherit',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '14px',
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.78 : 1,
              boxShadow: '0 14px 36px rgba(45, 212, 191, 0.28)',
              marginTop: '4px',
            }}
          >
            {loading ? (
              <Loader2 size={32} className="animate-spin" />
            ) : (
              <>
                <span>انضم إلى {CLIENT_BRAND_NAME}</span>
                <Crown size={30} strokeWidth={2.5} />
              </>
            )}
          </button>
        </form>
      </div>

      {/* Terms & Privacy Info Modal */}
      {showTermsModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 95,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: 'rgba(2, 6, 15, 0.85)',
          }}
        >
          <div
            style={{
              background: '#0a1222',
              border: '2px solid rgba(245, 158, 11, 0.5)',
              borderRadius: '26px',
              padding: '32px',
              width: 'min(92vw, 660px)',
              textAlign: 'right',
              boxShadow: '0 24px 60px rgba(0,0,0,0.85)',
            }}
          >
            <h3 style={{ fontSize: '30px', fontWeight: 900, color: '#fbbf24', margin: '0 0 16px' }}>
              الشروط والأحكام وسياسة الخصوصية
            </h3>
            <p style={{ fontSize: '22px', color: '#cbd5e1', lineHeight: 1.7, margin: '0 0 24px' }}>
              تُستخدم بيانات حسابك (الاسم والبريد الإلكتروني) فقط لحفظ تقدمك في لعبة هامور أسطول الظلام ومزامنة أسطولك ومينائك بأمان، مع الالتزام باللعب النظيف واحترام جميع اللاعبين داخل الدردشة والتحالفات.
            </p>
            <button
              type="button"
              onClick={() => {
                setAgreedToTerms(true);
                setShowTermsModal(false);
              }}
              style={{
                width: '100%',
                height: '70px',
                borderRadius: '16px',
                border: 'none',
                background: 'linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%)',
                color: '#090d16',
                fontSize: '25px',
                fontWeight: 900,
                fontFamily: 'inherit',
                cursor: 'pointer',
              }}
            >
              موافق وإغلاق
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
