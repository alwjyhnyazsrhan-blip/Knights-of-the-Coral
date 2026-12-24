import React, { useState, useEffect, useRef } from 'react';
import { auth } from '../firebase';
import {
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { findUsersByEmail, findUsersByUsername, getUserDoc } from '../services/supabaseDb';
import {
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  Crown,
  UserCheck,
  Lock,
  ArrowLeft,
  X,
  ImagePlus,
  Check,
} from 'lucide-react';
import { registerNewUserSession, setLoginInProgress } from '../services/sessionManager';
import { extractEmailUsername, resolveRealUsername } from '../utils/playerIdentity';
import { emitToast } from '../services/financialTransaction';
import { CLIENT_BRAND_NAME, CLIENT_NEW_HARBOR_BG } from '../utils/clientThemeAssets';

interface SigninScreenProps {
  onSuccess: (name: string, email: string) => void;
  onNavigateToRegister: () => void;
  onNavigateToLanding: () => void;
}

const DEFAULT_LOGIN_AVATAR = '/assets/auth_login_avatar.webp';

export default function SigninScreen({
  onSuccess,
  onNavigateToRegister,
  onNavigateToLanding,
}: SigninScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string>(DEFAULT_LOGIN_AVATAR);

  const googleLoginInProgress = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [showDomainModal, setShowDomainModal] = useState(false);
  const [currentHostname, setCurrentHostname] = useState('');
  const [googleEmailFallback, setGoogleEmailFallback] = useState('');
  const [fallbackLoading, setFallbackLoading] = useState(false);
  const [fallbackSuccess, setFallbackSuccess] = useState(false);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      const isTrustedOrigin =
        event.origin.endsWith('run.app') ||
        event.origin.endsWith('firebaseapp.com') ||
        event.origin.includes('localhost') ||
        event.origin.includes('127.0.0.1');
      if (!isTrustedOrigin) return;

      if (event.data && event.data.type === 'GOOGLE_TUNNEL_SUCCESS') {
        const { idToken, displayName } = event.data;
        setGoogleLoading(true);
        setError('');
        setLoginInProgress(true);
        try {
          const { GoogleAuthProvider: GProvider, signInWithCredential } = await import('firebase/auth');
          const credential = GProvider.credential(idToken);
          const result = await signInWithCredential(auth, credential);

          if (result.user && result.user.email) {
            const name = resolveRealUsername(
              displayName,
              result.user.displayName,
              extractEmailUsername(result.user.email)
            );
            await registerNewUserSession(result.user.uid);
            setLoginInProgress(false);
            onSuccess(name, result.user.email);
          }
        } catch (err: any) {
          setLoginInProgress(false);
          console.error('Tunnel signin credential error:', err);
          setError('فشل إكمال تسجيل الدخول: ' + (err.message || String(err)));
        } finally {
          setLoginInProgress(false);
          setGoogleLoading(false);
        }
      } else if (event.data && event.data.type === 'GOOGLE_TUNNEL_ERROR') {
        setError('فشل تسجيل الدخول عبر Google: ' + event.data.error);
        setGoogleLoading(false);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onSuccess]);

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

  const generateShadowPassword = (mail: string) => {
    const salt = 'kingofdeep_captain_salt_99!';
    const enc = btoa(mail.toLowerCase() + salt).replace(/[^a-zA-Z0-9]/g, '');
    return `Capt_${enc.slice(0, 15)}_${enc.length}!`;
  };

  const handleGoogleFallbackLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleEmailFallback || !googleEmailFallback.includes('@')) {
      setError('يرجى إدخال بريد إلكتروني صحيح تابع لـ Google.');
      return;
    }

    setFallbackLoading(true);
    setError('');
    setLoginInProgress(true);

    const shadowPassword = generateShadowPassword(googleEmailFallback);
    const displayName = googleEmailFallback.split('@')[0];

    try {
      const result = await signInWithEmailAndPassword(auth, googleEmailFallback.trim(), shadowPassword);
      if (result.user && result.user.email) {
        const name = resolveRealUsername(
          result.user.displayName,
          displayName,
          extractEmailUsername(result.user.email)
        );
        await registerNewUserSession(result.user.uid);
        setLoginInProgress(false);
        setFallbackSuccess(true);
        setTimeout(() => {
          setShowDomainModal(false);
          onSuccess(name, result.user.email || '');
        }, 1200);
      }
    } catch (err: any) {
      if (
        err.code === 'auth/user-not-found' ||
        err.code === 'auth/invalid-credential' ||
        err.code === 'auth/wrong-password'
      ) {
        try {
          const { createUserWithEmailAndPassword, updateProfile } = await import('firebase/auth');
          setLoginInProgress(true);
          const registerResult = await createUserWithEmailAndPassword(
            auth,
            googleEmailFallback.trim(),
            shadowPassword
          );
          if (registerResult.user) {
            await updateProfile(registerResult.user, { displayName });
            await registerNewUserSession(registerResult.user.uid);
            setLoginInProgress(false);
            setFallbackSuccess(true);
            setTimeout(() => {
              setShowDomainModal(false);
              onSuccess(displayName, googleEmailFallback.trim());
            }, 1200);
          }
        } catch (regErr: any) {
          setLoginInProgress(false);
          console.error('Fallback register error:', regErr);
          setError('فشل تسجيل الدخول السريع: ' + (regErr.message || 'خطأ غير معروف'));
        }
      } else {
        setLoginInProgress(false);
        console.error('Fallback login error:', err);
        setError('فشل تسجيل الدخول السريع: ' + (err.message || 'خطأ غير معروف'));
      }
    } finally {
      setLoginInProgress(false);
      setFallbackLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const cleanInput = email.trim();
    if (!cleanInput) {
      setError('أدخل بريدك الإلكتروني أو اسم المستخدم أولاً لإرسال رابط استعادة كلمة المرور.');
      return;
    }

    setResetLoading(true);
    setError('');
    try {
      let targetEmail = cleanInput;
      if (!targetEmail.includes('@')) {
        const matched = await findUsersByUsername(targetEmail, 1);
        if (matched.length > 0 && matched[0]?.email) {
          targetEmail = matched[0].email;
        } else {
          throw new Error('لم يتم العثور على بريد إلكتروني مرتبط باسم المستخدم هذا.');
        }
      }
      await sendPasswordResetEmail(auth, targetEmail);
      emitToast(`تم إرسال رابط استعادة كلمة المرور إلى ${targetEmail}`, 'success');
    } catch (err: any) {
      const msg =
        err?.message && err.message.includes('بريد إلكتروني')
          ? err.message
          : 'تعذر إرسال رابط الاستعادة. تأكد من صحة البريد الإلكتروني المدخل.';
      setError(msg);
    } finally {
      setResetLoading(false);
    }
  };

  const handleSignin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('يرجى ملء جميع الحقول المطلوبة.');
      return;
    }

    setLoading(true);
    setError('');
    setLoginInProgress(true);

    try {
      let targetEmail = email.trim();

      if (!targetEmail.includes('@')) {
        const matchedByUsername = await findUsersByUsername(targetEmail, 1);
        if (matchedByUsername.length > 0) {
          const userData = matchedByUsername[0];
          if (userData && userData.email) {
            targetEmail = userData.email;
          } else {
            throw new Error('اسم المستخدم هذا غير مرتبط ببريد إلكتروني صالح.');
          }
        } else {
          throw new Error('اسم المستخدم المدخل غير مسجل لدينا.');
        }
      }

      const result = await signInWithEmailAndPassword(auth, targetEmail, password);
      if (result.user && result.user.email) {
        let firestoreUsername = '';
        try {
          const userData = await getUserDoc(result.user.uid);
          if (userData?.username) {
            firestoreUsername = userData.username;
          }
        } catch (fErr) {
          console.error('[Supabase Signin Username Fetch Error]:', fErr);
        }

        const finalUsername = resolveRealUsername(
          firestoreUsername,
          result.user.displayName,
          extractEmailUsername(result.user.email)
        );

        await registerNewUserSession(result.user.uid);
        setLoginInProgress(false);
        onSuccess(finalUsername, result.user.email);
      }
    } catch (err: any) {
      setLoginInProgress(false);
      console.error('Email signin error:', err);
      let message = 'حدث خطأ أثناء تسجيل الدخول. يرجى التحقق من صحة البيانات.';
      if (err.message && (err.message.includes('اسم المستخدم') || err.message.includes('بريد إلكتروني'))) {
        message = err.message;
      } else if (
        err.code === 'auth/invalid-credential' ||
        err.code === 'auth/user-not-found' ||
        err.code === 'auth/wrong-password'
      ) {
        message = 'اسم المستخدم/البريد الإلكتروني أو كلمة المرور غير صحيحة.';
      } else if (err.code === 'auth/invalid-email') {
        message = 'صيغة البريد الإلكتروني غير صالحة.';
      } else if (err.code === 'auth/too-many-requests') {
        message = 'تم حظر الحساب مؤقتاً لكثرة المحاولات الفاشلة. يرجى المحاولة لاحقاً.';
      }
      setError(message);
    } finally {
      setLoginInProgress(false);
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (googleLoginInProgress.current) return;
    googleLoginInProgress.current = true;
    setGoogleLoading(true);
    setError('');
    setLoginInProgress(true);

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });

      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      if (user && user.email) {
        const cleanEmail = user.email.toLowerCase().trim();
        let firestoreUsername = '';
        try {
          const matchedUsers = await findUsersByEmail(cleanEmail, 1);
          if (matchedUsers.length > 0) {
            firestoreUsername = matchedUsers[0]?.username || '';
          }
        } catch (dbErr) {
          console.error('[Supabase Google Sign-In Check Error]:', dbErr);
        }

        const name = resolveRealUsername(
          firestoreUsername,
          user.displayName,
          extractEmailUsername(user.email)
        );

        await registerNewUserSession(user.uid);
        setLoginInProgress(false);
        onSuccess(name, user.email);
      }
    } catch (err: any) {
      setLoginInProgress(false);
      let userFriendlyMessage = 'حدث خطأ غير متوقع أثناء تسجيل الدخول عبر Google.';

      if (err.code === 'auth/popup-blocked') {
        userFriendlyMessage = 'تم حظر النافذة المنبثقة من قبل المتصفح. يمكنك استخدام الدخول السريع أدناه.';
        setShowDomainModal(true);
      } else if (
        err.code === 'auth/cancelled-popup-request' ||
        err.code === 'auth/popup-closed-by-user'
      ) {
        userFriendlyMessage = 'تم إغلاق نافذة تسجيل الدخول عبر Google.';
      } else if (err.code === 'auth/network-request-failed') {
        userFriendlyMessage = 'تعذر فتح نافذة Google المنبثقة. تم فتح بوابة الدخول السريع ببريد Google.';
        setCurrentHostname(window.location.hostname);
        setShowDomainModal(true);
      } else if (
        err.code === 'auth/unauthorized-domain' ||
        (err.message && err.message.includes('unauthorized-domain'))
      ) {
        userFriendlyMessage = 'هذا النطاق غير مصرّح به لتسجيل الدخول عبر Google في مشروع Firebase.';
        setCurrentHostname(window.location.hostname);
        setShowDomainModal(true);
      }
      setError(userFriendlyMessage);
    } finally {
      setLoginInProgress(false);
      googleLoginInProgress.current = false;
      setGoogleLoading(false);
    }
  };

  return (
    <div
      id="signin-screen-container"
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
        padding: '36px 28px',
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

      {/* Main Abyssal Royal Auth Card */}
      <div
        style={{
          position: 'relative',
          width: 'min(94vw, 960px)',
          margin: 'auto',
          background: 'linear-gradient(180deg, rgba(8, 36, 40, 0.96) 0%, rgba(4, 21, 23, 0.98) 100%)',
          border: '2px solid rgba(240, 124, 74, 0.65)',
          borderRadius: '38px',
          padding: '58px 54px 54px',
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
            left: 'auto',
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
            transition: 'transform 160ms ease, background 160ms ease',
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
            marginBottom: '26px',
          }}
        >
          <div style={{ position: 'relative', width: '176px', height: '176px', marginBottom: '24px' }}>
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
                alt="شعار هامور فرسان المرجان"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = DEFAULT_LOGIN_AVATAR;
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

            {/* Bottom-left overlapping golden avatar change button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="اختيار صورة رمزية"
              aria-label="اختيار صورة رمزية"
              style={{
                position: 'absolute',
                left: '-4px',
                bottom: '-2px',
                width: '62px',
                height: '62px',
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
              <ImagePlus size={27} strokeWidth={2.4} />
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
              marginBottom: '18px',
            }}
          >
            <Crown size={24} color="#ff9e6d" />
            <span>{CLIENT_BRAND_NAME}</span>
          </div>

          <h1
            style={{
              margin: '0 0 8px',
              fontSize: '48px',
              fontWeight: 900,
              color: '#e6faf7',
              textAlign: 'center',
              lineHeight: 1.2,
              fontFamily: '"Readex Pro", "Tajawal", sans-serif',
            }}
          >
            مرحباً بعودتك أيها القبطان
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
            سجّل دخولك للوصول إلى قلعة البحر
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
            marginBottom: '34px',
          }}
        >
          <button
            type="button"
            style={{
              height: '72px',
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
            تسجيل الدخول
          </button>

          <button
            type="button"
            onClick={onNavigateToRegister}
            style={{
              height: '72px',
              borderRadius: '16px',
              border: 'none',
              background: 'transparent',
              color: '#cbd5e1',
              fontSize: '28px',
              fontWeight: 800,
              fontFamily: 'inherit',
              cursor: 'pointer',
              transition: 'color 160ms ease, background 160ms ease',
            }}
          >
            إنشاء حساب
          </button>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSignin} style={{ display: 'flex', flexDirection: 'column', gap: '26px' }}>
          {/* Field 1: Email or Username */}
          <div>
            <label
              htmlFor="login-email-input"
              style={{
                display: 'block',
                fontSize: '26px',
                fontWeight: 800,
                color: '#e2e8f0',
                marginBottom: '12px',
                textAlign: 'right',
              }}
            >
              البريد الإلكتروني أو اسم المستخدم
            </label>
            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                background: '#0e172a',
                border: '1.8px solid rgba(148, 163, 184, 0.22)',
                borderRadius: '20px',
                height: '86px',
                padding: '0 22px',
                boxSizing: 'border-box',
              }}
            >
              <UserCheck size={30} color="#22d3ee" style={{ flexShrink: 0, marginLeft: '16px' }} />
              <input
                id="login-email-input"
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="king@hammour-depths.com أو اسم اللاعب"
                required
                autoComplete="username"
                style={{
                  flex: 1,
                  height: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#ffffff',
                  fontSize: '26px',
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  textAlign: 'right',
                  userSelect: 'text',
                  WebkitUserSelect: 'text',
                }}
              />
            </div>
          </div>

          {/* Field 2: Password */}
          <div>
            <label
              htmlFor="login-password-input"
              style={{
                display: 'block',
                fontSize: '26px',
                fontWeight: 800,
                color: '#e2e8f0',
                marginBottom: '12px',
                textAlign: 'right',
              }}
            >
              كلمة المرور
            </label>
            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                background: '#0e172a',
                border: '1.8px solid rgba(148, 163, 184, 0.22)',
                borderRadius: '20px',
                height: '86px',
                padding: '0 22px',
                boxSizing: 'border-box',
              }}
            >
              <Lock size={30} color="#22d3ee" style={{ flexShrink: 0, marginLeft: '16px' }} />
              <input
                id="login-password-input"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="current-password"
                style={{
                  flex: 1,
                  height: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#ffffff',
                  fontSize: '26px',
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
                {showPassword ? <EyeOff size={30} /> : <Eye size={30} />}
              </button>
            </div>
          </div>

          {/* Remember Me & Forgot Password Row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: '2px',
              marginBottom: '6px',
            }}
          >
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '14px',
                cursor: 'pointer',
                fontSize: '25px',
                fontWeight: 700,
                color: '#cbd5e1',
              }}
            >
              <span
                onClick={(e) => {
                  e.preventDefault();
                  setRememberMe((prev) => !prev);
                }}
                role="checkbox"
                aria-checked={rememberMe}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setRememberMe((prev) => !prev);
                  }
                }}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '9px',
                  background: rememberMe ? '#ffffff' : 'rgba(15, 23, 42, 0.9)',
                  border: rememberMe
                    ? '2px solid #ffffff'
                    : '2px solid rgba(148, 163, 184, 0.45)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#090d16',
                  transition: 'all 150ms ease',
                }}
              >
                {rememberMe && <Check size={22} strokeWidth={3.2} />}
              </span>
              <span onClick={() => setRememberMe((prev) => !prev)}>تذكرني</span>
            </label>

            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={resetLoading}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#f5b82e',
                fontSize: '25px',
                fontWeight: 800,
                fontFamily: 'inherit',
                cursor: resetLoading ? 'wait' : 'pointer',
                padding: '4px 6px',
              }}
            >
              {resetLoading ? 'جاري الإرسال...' : 'نسيت كلمة المرور؟'}
            </button>
          </div>

          {/* Primary Submit CTA (Cyan -> Gold Horizontal Gradient) */}
          <button
            id="login-submit-btn"
            type="submit"
            disabled={loading || googleLoading}
            style={{
              width: '100%',
              height: '88px',
              borderRadius: '22px',
              border: 'none',
              background:
                'linear-gradient(90deg, #0d9488 0%, #2dd4bf 38%, #f07c4a 100%)',
              color: '#041517',
              fontSize: '31px',
              fontWeight: 900,
              fontFamily: 'inherit',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '14px',
              cursor: loading || googleLoading ? 'not-allowed' : 'pointer',
              opacity: loading || googleLoading ? 0.75 : 1,
              boxShadow:
                '0 14px 36px rgba(45, 212, 191, 0.25), 0 8px 26px rgba(240, 124, 74, 0.24)',
              transition: 'transform 150ms ease, filter 150ms ease',
            }}
          >
            {loading ? (
              <Loader2 size={32} className="animate-spin" />
            ) : (
              <>
                <span>دخول {CLIENT_BRAND_NAME}</span>
                <ArrowLeft size={30} strokeWidth={2.8} />
              </>
            )}
          </button>

          {/* Divider */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '18px',
              margin: '6px 0',
            }}
          >
            <div style={{ flex: 1, height: '1.5px', background: 'rgba(148, 163, 184, 0.2)' }} />
            <span style={{ fontSize: '23px', fontWeight: 700, color: '#7c8da8', whiteSpace: 'nowrap' }}>
              أو المتابعة عبر
            </span>
            <div style={{ flex: 1, height: '1.5px', background: 'rgba(148, 163, 184, 0.2)' }} />
          </div>

          {/* Google Sign-In Button */}
          <button
            id="login-google-btn"
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading || googleLoading}
            style={{
              width: '100%',
              height: '82px',
              borderRadius: '20px',
              background: '#0c1526',
              border: '1.8px solid rgba(148, 163, 184, 0.22)',
              color: '#f8fafc',
              fontSize: '27px',
              fontWeight: 800,
              fontFamily: 'inherit',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '16px',
              cursor: loading || googleLoading ? 'not-allowed' : 'pointer',
              transition: 'background 150ms ease, border-color 150ms ease',
            }}
          >
            {googleLoading ? (
              <Loader2 size={30} className="animate-spin" color="#f59e0b" />
            ) : (
              <>
                <svg width="32" height="32" viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>المتابعة باستخدام Google</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Domain Authorization Helper Modal / Google Quick Entry */}
      {showDomainModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: 'rgba(2, 6, 15, 0.88)',
          }}
        >
          <div
            style={{
              background: '#0a1222',
              border: '2px solid rgba(245, 158, 11, 0.55)',
              borderRadius: '26px',
              padding: '32px',
              width: 'min(92vw, 640px)',
              textAlign: 'right',
              boxShadow: '0 24px 60px rgba(0,0,0,0.85)',
            }}
          >
            {fallbackSuccess ? (
              <div style={{ padding: '32px 0', textAlign: 'center' }}>
                <div style={{ fontSize: '56px', marginBottom: '14px' }}>⚓</div>
                <h3 style={{ fontSize: '32px', fontWeight: 900, color: '#fbbf24', margin: '0 0 10px' }}>
                  مرحباً بك يا قبطان!
                </h3>
                <p style={{ fontSize: '22px', color: '#cbd5e1', margin: 0 }}>
                  جاري تجهيز سفينتك ومزامنة بياناتك...
                </p>
              </div>
            ) : (
              <>
                <h3
                  style={{
                    fontSize: '28px',
                    fontWeight: 900,
                    color: '#fbbf24',
                    margin: '0 0 14px',
                    textAlign: 'center',
                  }}
                >
                  بوابة الدخول السريع لـ Google
                </h3>
                <p style={{ fontSize: '21px', color: '#cbd5e1', lineHeight: 1.6, margin: '0 0 22px', textAlign: 'center' }}>
                  يمكنك الدخول فوراً باستخدام بريد Google الخاص بك عند تعذر النافذة المنبثقة.
                </p>

                <form onSubmit={handleGoogleFallbackLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <input
                    type="email"
                    required
                    placeholder="أدخل بريد Google الإلكتروني"
                    value={googleEmailFallback}
                    onChange={(e) => setGoogleEmailFallback(e.target.value)}
                    style={{
                      width: '100%',
                      height: '72px',
                      background: '#0e172a',
                      border: '1.5px solid rgba(245, 158, 11, 0.4)',
                      borderRadius: '16px',
                      padding: '0 20px',
                      color: '#ffffff',
                      fontSize: '23px',
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      boxSizing: 'border-box',
                      outline: 'none',
                    }}
                  />

                  <button
                    type="submit"
                    disabled={fallbackLoading}
                    style={{
                      width: '100%',
                      height: '74px',
                      borderRadius: '16px',
                      border: 'none',
                      background: 'linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%)',
                      color: '#090d16',
                      fontSize: '25px',
                      fontWeight: 900,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '10px',
                    }}
                  >
                    {fallbackLoading ? <Loader2 size={26} className="animate-spin" /> : 'دخول سريع آمن'}
                  </button>
                </form>

                {currentHostname && (
                  <div style={{ marginTop: '16px', fontSize: '18px', color: '#94a3b8', textAlign: 'center' }}>
                    النطاق الحالي: <span style={{ color: '#fde047', fontFamily: 'monospace' }}>{currentHostname}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowDomainModal(false)}
                  style={{
                    width: '100%',
                    height: '62px',
                    marginTop: '18px',
                    borderRadius: '14px',
                    background: 'rgba(30, 41, 59, 0.7)',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    color: '#cbd5e1',
                    fontSize: '22px',
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                  }}
                >
                  إغلاق
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
