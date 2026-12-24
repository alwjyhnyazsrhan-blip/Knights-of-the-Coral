import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  Bell,
  Check,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Film,
  Globe,
  Lock,
  Mail,
  Monitor,
  Palette,
  RefreshCw,
  Send,
  Settings,
  Trash2,
  User,
} from 'lucide-react';
import { auth } from '../firebase';
import { CLIENT_BRAND_NAME, CLIENT_NEW_HARBOR_BG } from '../utils/clientThemeAssets';
import {
  setupWebPushNotifications,
  getNotificationPermissionStatus,
  showSystemNotification,
  playNavalAlertSound,
} from '../services/notificationService';

export type GraphicsQuality = 'high' | 'medium' | 'low';

interface SettingsViewProps {
  playerId: string;
  userEmail?: string;
  language?: string;
  setLanguage?: (lang: string) => void;
  graphicsQuality?: GraphicsQuality;
  setGraphicsQuality?: (quality: GraphicsQuality) => void;
  disableAnimatedBackground?: boolean;
  setDisableAnimatedBackground?: (val: boolean) => void;
  powerSaver?: boolean;
  setPowerSaver?: (val: boolean) => void;
  handleSendPasswordReset: () => Promise<void> | void;
  handleLogout: () => Promise<void> | void;
  handleDeleteAccountPermanently: () => Promise<void> | void;
  showToast: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  onClose: () => void;
}

type ActiveModal = 'password' | 'logout' | 'delete' | null;
type OpenDropdown = 'language' | 'graphics' | null;

const LANGUAGE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'ar', label: 'العربية' },
  { value: 'en', label: 'English' },
];

const GRAPHICS_OPTIONS: Record<'ar' | 'en', Array<{ value: GraphicsQuality; label: string }>> = {
  ar: [
    { value: 'high', label: 'عالية' },
    { value: 'medium', label: 'متوسطة' },
    { value: 'low', label: 'منخفضة' },
  ],
  en: [
    { value: 'high', label: 'High' },
    { value: 'medium', label: 'Medium' },
    { value: 'low', label: 'Low' },
  ],
};

export const SettingsView: React.FC<SettingsViewProps> = ({
  playerId,
  userEmail,
  language = 'ar',
  setLanguage,
  graphicsQuality: controlledGraphicsQuality,
  setGraphicsQuality: setControlledGraphicsQuality,
  disableAnimatedBackground = false,
  setDisableAnimatedBackground,
  powerSaver = false,
  setPowerSaver,
  handleSendPasswordReset,
  handleLogout,
  handleDeleteAccountPermanently,
  showToast,
  onClose,
}) => {
  const [copiedId, setCopiedId] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [openDropdown, setOpenDropdown] = useState<OpenDropdown>(null);

  const [selectedLang, setSelectedLang] = useState<string>(language || 'ar');
  const [localGraphicsQuality, setLocalGraphicsQuality] = useState<GraphicsQuality>(
    controlledGraphicsQuality || 'high'
  );
  const graphicsQuality = controlledGraphicsQuality || localGraphicsQuality;

  useEffect(() => {
    setSelectedLang(language === 'en' ? 'en' : 'ar');
  }, [language]);

  useEffect(() => {
    if (controlledGraphicsQuality) {
      setLocalGraphicsQuality(controlledGraphicsQuality);
    }
  }, [controlledGraphicsQuality]);

  // Change password modal states
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [resetLinkLoading, setResetLinkLoading] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Action loading states
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const dropdownContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (language === 'ar' || language === 'en') {
      setSelectedLang(language);
    }
  }, [language]);

  const isEn = selectedLang === 'en';
  const activeGraphicsOptions = isEn ? GRAPHICS_OPTIONS.en : GRAPHICS_OPTIONS.ar;

  useEffect(() => {
    document.documentElement.dataset.graphicsQuality = graphicsQuality;
  }, [graphicsQuality]);

  const [notifPermission, setNotifPermission] = useState<'granted' | 'denied' | 'default' | 'unsupported'>('default');
  const [notifLoading, setNotifLoading] = useState(false);

  useEffect(() => {
    setNotifPermission(getNotificationPermissionStatus());
  }, []);

  const handleToggleNotifications = async () => {
    setNotifLoading(true);
    try {
      const res = await setupWebPushNotifications(playerId, { promptIfDefault: true });
      setNotifPermission(getNotificationPermissionStatus());
      if (res.success && res.subscribed) {
        showToast(
          isEn
            ? 'Attack push notifications enabled and linked to your account! 🔔'
            : 'تم تفعيل إشعارات الهجوم الخارجية (Web Push) وربطها بحسابك بنجاح! 🔔',
          'success'
        );
      } else if (res.success) {
        showToast(
          res.error || (isEn ? 'Notification permission granted 🔔' : 'تم منح إذن الإشعارات بنجاح 🔔'),
          'info'
        );
      } else {
        showToast(
          res.error || (isEn ? 'Could not enable notifications right now' : 'تعذر تفعيل الإشعارات حالياً'),
          'warning'
        );
      }
    } catch (_err) {
      showToast(isEn ? 'Error enabling notifications' : 'خطأ أثناء تفعيل الإشعارات', 'error');
    } finally {
      setNotifLoading(false);
    }
  };

  const handleTestNotification = () => {
    const isGranted = getNotificationPermissionStatus() === 'granted';
    if (!isGranted) {
      showToast(
        isEn
          ? 'Please enable notification permission first using the button above'
          : 'يرجى أولاً تفعيل إذن الإشعارات عبر الزر أعلاه',
        'warning'
      );
      return;
    }
    playNavalAlertSound();
    void showSystemNotification({
      id: `test_${Date.now()}`,
      attackerId: 'test_pirate',
      attackerName: isEn ? 'Masked Pirate' : 'القرصان الملثم',
      attackerAvatar: '🏴‍☠️',
      weaponTitle: isEn ? 'Test Rocket' : 'صاروخ تجريبي',
      weaponIcon: '🚀',
      summary: isEn
        ? 'This is a test notification to verify attack alerts reach your device!'
        : 'هذا إشعار تجريبي للتحقق من وصول تنبيهات الهجوم إلى جهازك بنجاح!',
      damage: 1500,
      time: new Date().toLocaleTimeString(isEn ? 'en-US' : 'ar-EG', { hour: '2-digit', minute: '2-digit' }),
      eventType: 'ROCKET',
    });
    showToast(
      isEn
        ? 'Test notification sent to your device! 🚀'
        : 'تم إرسال إشعار تجريبي إلى جهازك بنجاح! 🚀',
      'success'
    );
  };

  useEffect(() => {
    if (!openDropdown) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(event.target as Node)
      ) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [openDropdown]);

  const resolvedPlayerId = playerId || auth.currentUser?.uid || '';
  const resolvedEmail = userEmail || auth.currentUser?.email || '';

  const currentLanguageLabel =
    LANGUAGE_OPTIONS.find((opt) => opt.value === selectedLang)?.label || 'العربية';
  const currentGraphicsLabel =
    activeGraphicsOptions.find((opt) => opt.value === graphicsQuality)?.label || (isEn ? 'High' : 'عالية');

  const handleSelectLanguage = (value: string) => {
    const nextLang = value === 'en' ? 'en' : 'ar';
    setSelectedLang(nextLang);
    setLanguage?.(nextLang);
    document.documentElement.lang = nextLang;
    document.documentElement.dataset.lang = nextLang;
    setOpenDropdown(null);
    showToast(
      nextLang === 'en'
        ? 'Game language changed to English'
        : 'تم تغيير لغة اللعبة إلى العربية',
      'success'
    );
  };

  const handleSelectGraphics = (value: GraphicsQuality) => {
    setLocalGraphicsQuality(value);
    setControlledGraphicsQuality?.(value);
    document.documentElement.dataset.graphicsQuality = value;
    setOpenDropdown(null);
    const label = activeGraphicsOptions.find((opt) => opt.value === value)?.label || value;
    showToast(
      isEn ? `Graphics quality set to: ${label}` : `تم ضبط جودة الرسوم على: ${label}`,
      'success'
    );
  };

  const handleCopyPlayerId = async () => {
    if (!resolvedPlayerId) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(resolvedPlayerId);
      } else {
        const tempInput = document.createElement('textarea');
        tempInput.value = resolvedPlayerId;
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }
      setCopiedId(true);
      showToast(isEn ? 'Player ID copied!' : 'تم نسخ معرّف اللاعب بنجاح', 'success');
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      showToast(isEn ? 'Could not copy Player ID' : 'تعذر نسخ معرّف اللاعب', 'error');
    }
  };

  const openPasswordModal = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowPasswords(false);
    setPasswordFeedback(null);
    setActiveModal('password');
  };

  const handleSubmitPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!currentPassword.trim()) {
      setPasswordFeedback({ type: 'error', text: isEn ? 'Please enter your current password.' : 'يرجى إدخال كلمة المرور الحالية.' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordFeedback({ type: 'error', text: isEn ? 'New password must be at least 6 characters.' : 'يجب أن تتكون كلمة المرور الجديدة من 6 أحرف على الأقل.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ type: 'error', text: isEn ? 'New password and confirmation do not match.' : 'كلمة المرور الجديدة وتأكيدها غير متطابقتين.' });
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) {
      setPasswordFeedback({ type: 'error', text: isEn ? 'No email account is currently linked.' : 'لا يوجد حساب متصل بالبريد الإلكتروني حالياً.' });
      return;
    }

    setPasswordLoading(true);
    try {
      const { EmailAuthProvider, reauthenticateWithCredential, updatePassword } = await import('firebase/auth');
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({ type: 'success', text: isEn ? 'Password changed successfully.' : 'تم تغيير كلمة المرور بنجاح.' });
      showToast(isEn ? 'Password changed successfully' : 'تم تغيير كلمة المرور بنجاح', 'success');
    } catch (err: any) {
      const code = String(err?.code || '');
      let msg = isEn
        ? 'Could not change password. Please check your details and try again.'
        : 'تعذر تغيير كلمة المرور. يرجى التحقق من البيانات والمحاولة مجدداً.';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        msg = isEn ? 'Current password is incorrect.' : 'كلمة المرور الحالية غير صحيحة.';
      } else if (code === 'auth/weak-password') {
        msg = isEn ? 'New password is too weak. Choose a stronger password.' : 'كلمة المرور الجديدة ضعيفة جداً. اختر كلمة مرور أقوى.';
      } else if (code === 'auth/requires-recent-login') {
        msg = isEn ? 'Please sign in again and try again.' : 'يرجى إعادة تسجيل الدخول ثم المحاولة مرة أخرى.';
      } else if (code === 'auth/too-many-requests') {
        msg = isEn ? 'Too many attempts. Please wait a moment.' : 'تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار قليلاً.';
      }
      setPasswordFeedback({ type: 'error', text: msg });
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleSendResetEmailClick = async () => {
    setPasswordFeedback(null);
    setResetLinkLoading(true);
    try {
      await handleSendPasswordReset();
      setPasswordFeedback({
        type: 'success',
        text: isEn
          ? 'Password reset link sent to your email.'
          : 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.',
      });
    } catch {
      setPasswordFeedback({
        type: 'error',
        text: isEn
          ? 'Could not send reset link right now.'
          : 'تعذر إرسال رابط إعادة التعيين حالياً.',
      });
    } finally {
      setResetLinkLoading(false);
    }
  };

  const handleConfirmLogout = async () => {
    setLogoutLoading(true);
    try {
      await handleLogout();
    } finally {
      setLogoutLoading(false);
      setActiveModal(null);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleteLoading(true);
    try {
      await handleDeleteAccountPermanently();
    } finally {
      setDeleteLoading(false);
      setActiveModal(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9990] flex flex-col overflow-y-auto overflow-x-hidden select-none text-[#e6faf7]"
      style={{
        fontFamily: "'Tajawal', system-ui, -apple-system, sans-serif",
        background:
          'radial-gradient(circle at 50% 15%, #0d3d43 0%, #062125 42%, #041517 100%)',
      }}
    >
      {/* Top Coral Citadel Harbor Banner */}
      <div className="relative mx-auto w-full max-w-[924px] shrink-0 h-[170px] overflow-hidden rounded-b-[28px] border-b-[3px] border-[#f07c4a]/70 shadow-2xl">
        <img
          src={CLIENT_NEW_HARBOR_BG}
          alt={isEn ? 'Coral Knights' : CLIENT_BRAND_NAME}
          referrerPolicy="no-referrer"
          className="block w-full h-full object-cover object-center opacity-60"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(4,21,23,0.45) 0%, rgba(4,21,23,0.92) 100%)',
          }}
        />
        <div className="absolute inset-0 flex items-center justify-between px-6">
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Back' : 'العودة'}
            className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#5eead4]/75 bg-[#062125]/90 text-[#e6faf7] transition-transform hover:scale-105 active:scale-95 cursor-pointer shadow-lg"
          >
            <ArrowLeft size={28} />
          </button>
          <div className="text-center">
            <div
              className="text-3xl font-black text-[#ffd5bd]"
              style={{ fontFamily: "'Readex Pro', 'Tajawal', sans-serif" }}
            >
              {isEn ? 'Coral Knights' : CLIENT_BRAND_NAME}
            </div>
            <div className="text-sm font-bold text-[#99f6e4]">
              {isEn ? 'Command & Preferences' : 'مركز التحكم والإعدادات'}
            </div>
          </div>
          <div className="w-14" aria-hidden="true" />
        </div>
      </div>

      {/* Main Content Container */}
      <div dir={isEn ? 'ltr' : 'rtl'} className="relative z-10 mx-auto flex w-full max-w-[924px] flex-1 flex-col px-6 pb-3">
        {/* Emerald-Obsidian & Rose-Copper Settings Frame */}
        <div
          className="relative -mt-4 flex w-full flex-col rounded-[34px] border-[3px] border-[#f07c4a]/80 px-6 pt-13 pb-8"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,36,40,0.97) 0%, rgba(4,21,23,0.99) 100%)',
            boxShadow:
              '0 18px 46px rgba(0,0,0,0.75), inset 0 0 28px rgba(45,212,191,0.12)',
          }}
        >
          {/* Decorative Aquamarine Corner Accents */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[-5px] right-[-5px] h-7 w-7 rounded-tr-[22px] border-t-[5px] border-r-[5px] border-[#5eead4]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[-5px] left-[-5px] h-7 w-7 rounded-tl-[22px] border-t-[5px] border-l-[5px] border-[#5eead4]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[-5px] right-[-5px] h-7 w-7 rounded-br-[22px] border-b-[5px] border-r-[5px] border-[#5eead4]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[-5px] left-[-5px] h-7 w-7 rounded-bl-[22px] border-b-[5px] border-l-[5px] border-[#5eead4]"
          />

          {/* Overlapping Top Title Plaque */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2">
            <div
              className="flex h-[76px] min-w-[340px] items-center justify-center gap-3.5 rounded-2xl border-[3px] border-[#f07c4a] px-9"
              style={{
                background:
                  'linear-gradient(180deg, #0d3d43 0%, #041517 100%)',
                boxShadow:
                  '0 8px 22px rgba(0,0,0,0.78), inset 0 2px 0 rgba(94,234,212,0.32)',
              }}
            >
              <span className="text-[36px] font-black tracking-wide text-[#ffd5bd]">
                {isEn ? 'Settings' : 'الإعدادات'}
              </span>
              <Settings
                size={38}
                strokeWidth={2.4}
                className="shrink-0 text-[#5eead4]"
              />
            </div>
          </div>

          {/* ==================== SECTION 1: معلومات الحساب / Account Info ==================== */}
          <section className="mt-3.5 w-full">
            <div className="flex justify-start">
              <div
                className="relative z-10 -mb-[3px] inline-flex items-center gap-3 rounded-t-[22px] border-t-[3px] border-x-[3px] border-[#D9A73E] px-6 py-2.5"
                style={{
                  background:
                    'linear-gradient(180deg, #0B2E59 0%, #061D3B 100%)',
                }}
              >
                <User
                  size={36}
                  strokeWidth={2.5}
                  className="shrink-0 text-[#FACC15] fill-[#FACC15]/90"
                />
                <h2 className="m-0 text-[32px] font-black text-[#F8D062] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                  {isEn ? 'Account Info' : 'معلومات الحساب'}
                </h2>
              </div>
            </div>

            {/* Account Info Card */}
            <div
              className="relative flex w-full items-center justify-between gap-5 rounded-b-[26px] rounded-tl-[26px] border-[3px] border-[#D9A73E] px-6 py-5"
              style={{
                background:
                  'linear-gradient(180deg, rgba(6,28,58,0.92) 0%, rgba(4,20,44,0.96) 100%)',
                boxShadow: 'inset 0 2px 18px rgba(0,0,0,0.45)',
              }}
            >
              <div className="flex min-w-0 flex-1 flex-col">
                {/* Row 1: Player ID */}
                <button
                  type="button"
                  onClick={handleCopyPlayerId}
                  title={isEn ? 'Tap to copy Player ID' : 'اضغط لنسخ معرّف اللاعب'}
                  className={`group flex w-full items-center justify-between gap-4 rounded-[16px] px-2 py-2.5 ${isEn ? 'text-left' : 'text-right'} transition-colors hover:bg-white/5 active:scale-[0.995] cursor-pointer`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <div className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-[16px] bg-[#0B2D57] border-[2px] border-[#EAB84B]/60 text-[#FACC15]">
                      <User size={38} strokeWidth={2.4} className="fill-[#FACC15]/85" />
                    </div>
                    <div className={`min-w-0 flex-1 ${isEn ? 'text-left' : 'text-right'}`}>
                      <div className="flex items-center gap-3">
                        <span className="text-[29px] font-black leading-tight text-white">
                          {isEn ? 'Player ID' : 'معرّف اللاعب'}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[21px] font-extrabold text-[#FDE047] opacity-85 group-hover:opacity-100">
                          {copiedId ? (
                            <>
                              <Check size={23} strokeWidth={3} className="text-[#4ADE80]" />
                              <span className="text-[#4ADE80]">{isEn ? 'Copied' : 'تم النسخ'}</span>
                            </>
                          ) : (
                            <Copy size={21} strokeWidth={2.4} />
                          )}
                        </span>
                      </div>
                      <div
                        dir="ltr"
                        className={`mt-1 break-all ${isEn ? 'text-left' : 'text-right'} font-mono text-[26px] font-bold leading-snug tabular-nums text-[#E2F0FF] select-text`}
                      >
                        {resolvedPlayerId || '—'}
                      </div>
                    </div>
                  </div>
                </button>

                {/* Gold Hairline Divider */}
                <div
                  className="my-2 h-[2.5px] w-full"
                  style={{
                    background:
                      'linear-gradient(270deg, rgba(217,167,62,0.85) 0%, rgba(217,167,62,0.5) 75%, rgba(217,167,62,0) 100%)',
                  }}
                />

                {/* Row 2: Email */}
                <div className="flex w-full items-center gap-4 px-2 py-2.5">
                  <div className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-[16px] bg-[#0B2D57] border-[2px] border-[#EAB84B]/60 text-[#FACC15]">
                    <Mail size={36} strokeWidth={2.4} />
                  </div>
                  <div className={`min-w-0 flex-1 ${isEn ? 'text-left' : 'text-right'}`}>
                    <div className="text-[29px] font-black leading-tight text-white">
                      {isEn ? 'Email Address' : 'البريد الإلكتروني'}
                    </div>
                    <div
                      dir="ltr"
                      className={`mt-1 break-all ${isEn ? 'text-left' : 'text-right'} text-[26px] font-bold leading-snug text-[#E2F0FF] select-text`}
                    >
                      {resolvedEmail || (isEn ? 'No email linked' : 'غير مرتبط ببريد إلكتروني')}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-center pl-1">
                <img
                  src="/assets/aistudio/settings_crown_shield.webp"
                  alt={isEn ? 'Captain Emblem' : 'شعار القائد'}
                  referrerPolicy="no-referrer"
                  className="h-[182px] w-auto object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.8)]"
                />
              </div>
            </div>
          </section>

          {/* ==================== SECTION 2: اللغة والواجهة / Language & Interface ==================== */}
          <section ref={dropdownContainerRef} className="mt-6 w-full">
            <div className="flex justify-start">
              <div
                className="relative z-10 -mb-[3px] inline-flex items-center gap-3 rounded-t-[22px] border-t-[3px] border-x-[3px] border-[#D9A73E] px-6 py-2.5"
                style={{
                  background:
                    'linear-gradient(180deg, #0B2E59 0%, #061D3B 100%)',
                }}
              >
                <Palette
                  size={36}
                  strokeWidth={2.4}
                  className="shrink-0 text-[#FACC15]"
                />
                <h2 className="m-0 text-[32px] font-black text-[#F8D062] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                  {isEn ? 'Language & Interface' : 'اللغة والواجهة'}
                </h2>
              </div>
            </div>

            <div
              className="flex w-full flex-col gap-4 rounded-b-[26px] rounded-tl-[26px] border-[3px] border-[#D9A73E] px-6 py-5"
              style={{
                background:
                  'linear-gradient(180deg, rgba(6,28,58,0.92) 0%, rgba(4,20,44,0.96) 100%)',
                boxShadow: 'inset 0 2px 18px rgba(0,0,0,0.45)',
              }}
            >
              {/* Row 1: Game Language */}
              <div className="flex items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <Globe size={42} strokeWidth={2.3} className="shrink-0 text-[#FACC15]" />
                  <span className="text-[32px] font-black text-white whitespace-nowrap">
                    {isEn ? 'Game Language' : 'لغة اللعبة'}
                  </span>
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenDropdown((prev) => (prev === 'language' ? null : 'language'))
                    }
                    aria-expanded={openDropdown === 'language'}
                    className="flex h-[78px] min-w-[342px] items-center justify-between rounded-full border-[3.5px] border-[#FEF08A] px-6 text-[31px] font-black text-[#1E1202] transition-all hover:brightness-105 active:scale-[0.98] cursor-pointer"
                    style={{
                      background:
                        'linear-gradient(180deg, #FEF08A 0%, #FACC15 45%, #CA8A04 100%)',
                      boxShadow:
                        '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.75)',
                    }}
                  >
                    <span className="flex-1 text-center">{currentLanguageLabel}</span>
                    <ChevronDown
                      size={34}
                      strokeWidth={3}
                      className={`shrink-0 text-[#1E1202] transition-transform duration-150 ${
                        openDropdown === 'language' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openDropdown === 'language' && (
                    <div className={`absolute ${isEn ? 'right-0' : 'left-0'} top-[86px] z-30 w-full overflow-hidden rounded-[20px] border-[3px] border-[#FACC15] bg-[#061C3A] shadow-[0_14px_34px_rgba(0,0,0,0.85)]`}>
                      {LANGUAGE_OPTIONS.map((opt) => {
                        const isSelected = selectedLang === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleSelectLanguage(opt.value)}
                            className={`flex w-full items-center justify-between px-6 py-3.5 text-[28px] font-black transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#EAB308]/25 text-[#FDE047]'
                                : 'text-white hover:bg-white/10'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {isSelected && <Check size={28} strokeWidth={3} className="text-[#FDE047]" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Row 2: Graphics Quality */}
              <div className="flex items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <Monitor size={42} strokeWidth={2.3} className="shrink-0 text-[#FACC15]" />
                  <span className="text-[32px] font-black text-white whitespace-nowrap">
                    {isEn ? 'Graphics Quality' : 'جودة الرسوم'}
                  </span>
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenDropdown((prev) => (prev === 'graphics' ? null : 'graphics'))
                    }
                    aria-expanded={openDropdown === 'graphics'}
                    className="flex h-[78px] min-w-[342px] items-center justify-between rounded-full border-[3.5px] border-[#FEF08A] px-6 text-[31px] font-black text-[#1E1202] transition-all hover:brightness-105 active:scale-[0.98] cursor-pointer"
                    style={{
                      background:
                        'linear-gradient(180deg, #FEF08A 0%, #FACC15 45%, #CA8A04 100%)',
                      boxShadow:
                        '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.75)',
                    }}
                  >
                    <span className="flex-1 text-center">{currentGraphicsLabel}</span>
                    <ChevronDown
                      size={34}
                      strokeWidth={3}
                      className={`shrink-0 text-[#1E1202] transition-transform duration-150 ${
                        openDropdown === 'graphics' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openDropdown === 'graphics' && (
                    <div className={`absolute ${isEn ? 'right-0' : 'left-0'} top-[86px] z-30 w-full overflow-hidden rounded-[20px] border-[3px] border-[#FACC15] bg-[#061C3A] shadow-[0_14px_34px_rgba(0,0,0,0.85)]`}>
                      {activeGraphicsOptions.map((opt) => {
                        const isSelected = graphicsQuality === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleSelectGraphics(opt.value)}
                            className={`flex w-full items-center justify-between px-6 py-3.5 text-[28px] font-black transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#EAB308]/25 text-[#FDE047]'
                                : 'text-white hover:bg-white/10'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {isSelected && <Check size={28} strokeWidth={3} className="text-[#FDE047]" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Row 3: Animated Background */}
              <div className="flex items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <Film size={42} strokeWidth={2.3} className="shrink-0 text-[#FACC15]" />
                  <span className="text-[32px] font-black text-white whitespace-nowrap">
                    {isEn ? 'Animated Background' : 'الخلفية المتحركة'}
                  </span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={!disableAnimatedBackground}
                  onClick={() => {
                    const nextDisable = !disableAnimatedBackground;
                    setDisableAnimatedBackground?.(nextDisable);
                    showToast(
                      isEn
                        ? nextDisable
                          ? 'Animated background turned off'
                          : 'Animated background turned on'
                        : nextDisable
                        ? 'تم إيقاف الخلفية المتحركة'
                        : 'تم تفعيل الخلفية المتحركة',
                      'success'
                    );
                  }}
                  className="flex h-[78px] min-w-[342px] items-center justify-between rounded-full border-[3.5px] px-6 text-[31px] font-black transition-all hover:brightness-105 active:scale-[0.98] cursor-pointer"
                  style={
                    !disableAnimatedBackground
                      ? {
                          borderColor: '#86EFAC',
                          color: '#FFFFFF',
                          background:
                            'linear-gradient(180deg, #4ADE80 0%, #16A34A 48%, #15803D 100%)',
                          boxShadow:
                            '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.45)',
                        }
                      : {
                          borderColor: '#94A3B8',
                          color: '#E2E8F0',
                          background:
                            'linear-gradient(180deg, #334155 0%, #1E293B 55%, #0F172A 100%)',
                          boxShadow:
                            '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.18)',
                        }
                  }
                >
                  <span className="flex-1 text-center drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]">
                    {!disableAnimatedBackground ? (isEn ? 'Enabled' : 'مفعّلة') : isEn ? 'Disabled' : 'متوقفة'}
                  </span>
                  <span
                    className={`flex h-[42px] w-[78px] shrink-0 items-center rounded-full border-[2.5px] p-1 transition-all ${
                      !disableAnimatedBackground
                        ? 'justify-start border-[#FEF08A] bg-[#14532D]'
                        : 'justify-end border-slate-400 bg-slate-900'
                    }`}
                  >
                    <span
                      className={`h-[30px] w-[30px] rounded-full shadow-md transition-all ${
                        !disableAnimatedBackground ? 'bg-[#FEF08A]' : 'bg-slate-300'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Row 4: Power Saver */}
              <div className="flex items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <BatteryCharging size={42} strokeWidth={2.3} className="shrink-0 text-[#FACC15]" />
                  <span className="text-[32px] font-black text-white whitespace-nowrap">
                    {isEn ? 'Power Saver' : 'توفير الطاقة'}
                  </span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={powerSaver}
                  onClick={() => {
                    const nextPowerSaver = !powerSaver;
                    setPowerSaver?.(nextPowerSaver);
                    showToast(
                      isEn
                        ? nextPowerSaver
                          ? 'Power saver mode enabled'
                          : 'Power saver mode disabled'
                        : nextPowerSaver
                        ? 'تم تفعيل وضع توفير الطاقة'
                        : 'تم إيقاف وضع توفير الطاقة',
                      'success'
                    );
                  }}
                  className="flex h-[78px] min-w-[342px] items-center justify-between rounded-full border-[3.5px] px-6 text-[31px] font-black transition-all hover:brightness-105 active:scale-[0.98] cursor-pointer"
                  style={
                    powerSaver
                      ? {
                          borderColor: '#86EFAC',
                          color: '#FFFFFF',
                          background:
                            'linear-gradient(180deg, #4ADE80 0%, #16A34A 48%, #15803D 100%)',
                          boxShadow:
                            '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.45)',
                        }
                      : {
                          borderColor: '#94A3B8',
                          color: '#E2E8F0',
                          background:
                            'linear-gradient(180deg, #334155 0%, #1E293B 55%, #0F172A 100%)',
                          boxShadow:
                            '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.18)',
                        }
                  }
                >
                  <span className="flex-1 text-center drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]">
                    {powerSaver ? (isEn ? 'Enabled' : 'مفعّل') : isEn ? 'Disabled' : 'متوقف'}
                  </span>
                  <span
                    className={`flex h-[42px] w-[78px] shrink-0 items-center rounded-full border-[2.5px] p-1 transition-all ${
                      powerSaver
                        ? 'justify-start border-[#FEF08A] bg-[#14532D]'
                        : 'justify-end border-slate-400 bg-slate-900'
                    }`}
                  >
                    <span
                      className={`h-[30px] w-[30px] rounded-full shadow-md transition-all ${
                        powerSaver ? 'bg-[#FEF08A]' : 'bg-slate-300'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Row 5: Push Notifications */}
              <div className="flex flex-col gap-3 pt-3 border-t border-[#D9A73E]/30">
                <div className="flex items-center justify-between gap-5">
                  <div className="flex items-center gap-4">
                    <Bell size={42} strokeWidth={2.3} className="shrink-0 text-[#FACC15]" />
                    <div className={`flex flex-col ${isEn ? 'text-left' : 'text-right'}`}>
                      <span className="text-[32px] font-black text-white whitespace-nowrap">
                        {isEn ? 'Attack Push Alerts' : 'إشعارات الهجوم الخارجية'}
                      </span>
                      <span className="text-[20px] font-semibold text-[#CBD5E1]">
                        {isEn
                          ? 'Instant alerts when your ship is attacked, even when closed'
                          : 'تنبيهات فورية عند مهاجمة سفينتك حتى واللعبة مغلقة'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={notifLoading}
                      onClick={handleToggleNotifications}
                      className="flex h-[78px] min-w-[280px] items-center justify-center rounded-full border-[3.5px] px-6 text-[28px] font-black transition-all hover:brightness-105 active:scale-[0.98] cursor-pointer"
                      style={
                        notifPermission === 'granted'
                          ? {
                              borderColor: '#86EFAC',
                              color: '#FFFFFF',
                              background:
                                'linear-gradient(180deg, #4ADE80 0%, #16A34A 48%, #15803D 100%)',
                              boxShadow:
                                '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.45)',
                            }
                          : {
                              borderColor: '#FACC15',
                              color: '#FFFFFF',
                              background:
                                'linear-gradient(180deg, #EAB308 0%, #CA8A04 48%, #854D0E 100%)',
                              boxShadow:
                                '0 6px 16px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.3)',
                            }
                      }
                    >
                      {notifLoading
                        ? isEn
                          ? 'Enabling...'
                          : 'جاري التفعيل...'
                        : notifPermission === 'granted'
                        ? isEn
                          ? 'Enabled ✅'
                          : 'مفعّلة بنجاح ✅'
                        : isEn
                        ? 'Enable Alerts 🔔'
                        : 'تفعيل الإشعارات 🔔'}
                    </button>

                    {notifPermission === 'granted' && (
                      <button
                        type="button"
                        onClick={handleTestNotification}
                        title={isEn ? 'Send a test attack alert' : 'تجربة إشعار هجوم تجريبي'}
                        className="flex h-[78px] px-5 items-center justify-center rounded-full border-[3px] border-[#93C5FD] bg-gradient-to-b from-[#2563EB] to-[#1E40AF] text-white text-[24px] font-black hover:brightness-110 active:scale-[0.98] cursor-pointer shadow-lg"
                      >
                        {isEn ? 'Test 🧪' : 'اختبار 🧪'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ==================== 3 GLOSSY METALLIC ACTION BUTTONS ==================== */}
          <div className="mx-auto mt-7 flex w-[82%] flex-col gap-4">
            <button
              type="button"
              onClick={openPasswordModal}
              className="relative flex h-[90px] w-full items-center justify-center gap-4 overflow-hidden rounded-full border-[4px] border-[#F3C85A] px-7 text-[34px] font-black text-white transition-all hover:brightness-110 active:scale-[0.985] cursor-pointer"
              style={{
                background:
                  'linear-gradient(180deg, #3B82F6 0%, #1D4ED8 46%, #1E40AF 52%, #172554 100%)',
                boxShadow:
                  '0 8px 20px rgba(0,0,0,0.65), inset 0 3px 0 rgba(191,219,254,0.65), inset 0 -3px 6px rgba(0,0,0,0.45)',
              }}
            >
              <Lock
                size={40}
                strokeWidth={2.6}
                className="shrink-0 text-[#FDE047] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
              />
              <span className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                {isEn ? 'Change Password' : 'تغيير كلمة المرور'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('logout')}
              className="relative flex h-[90px] w-full items-center justify-center gap-4 overflow-hidden rounded-full border-[4px] border-[#F3C85A] px-7 text-[34px] font-black text-white transition-all hover:brightness-110 active:scale-[0.985] cursor-pointer"
              style={{
                background:
                  'linear-gradient(180deg, #4ADE80 0%, #16A34A 46%, #15803D 52%, #14532D 100%)',
                boxShadow:
                  '0 8px 20px rgba(0,0,0,0.65), inset 0 3px 0 rgba(187,247,208,0.65), inset 0 -3px 6px rgba(0,0,0,0.45)',
              }}
            >
              <RefreshCw
                size={40}
                strokeWidth={2.7}
                className="shrink-0 text-[#FDE047] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
              />
              <span className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                {isEn ? 'Sign Out' : 'تسجيل خروج'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('delete')}
              className="relative flex h-[90px] w-full items-center justify-center gap-4 overflow-hidden rounded-full border-[4px] border-[#F3C85A] px-7 text-[34px] font-black text-white transition-all hover:brightness-110 active:scale-[0.985] cursor-pointer"
              style={{
                background:
                  'linear-gradient(180deg, #F87171 0%, #DC2626 46%, #B91C1C 52%, #7F1D1D 100%)',
                boxShadow:
                  '0 8px 20px rgba(0,0,0,0.65), inset 0 3px 0 rgba(254,202,202,0.65), inset 0 -3px 6px rgba(0,0,0,0.45)',
              }}
            >
              <Trash2
                size={40}
                strokeWidth={2.6}
                className="shrink-0 text-[#FDE047] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
              />
              <span className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                {isEn ? 'Delete Account' : 'حذف الحساب'}
              </span>
            </button>
          </div>

          {/* ==================== GOLD WARNING BANNER ==================== */}
          <div
            className="mx-auto mt-6 flex w-[92%] items-center justify-between gap-4 rounded-[22px] border-[3px] border-[#D9A73E] px-6 py-4"
            style={{
              background:
                'linear-gradient(180deg, rgba(4,20,42,0.96) 0%, rgba(2,13,28,0.98) 100%)',
              boxShadow: 'inset 0 2px 12px rgba(0,0,0,0.6)',
            }}
          >
            <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center">
              <AlertTriangle
                size={60}
                strokeWidth={2.2}
                className="text-[#1A1002] fill-[#FACC15] drop-shadow-[0_4px_10px_rgba(250,204,21,0.45)]"
              />
            </div>
            <p className="m-0 flex-1 text-center text-[27px] font-black leading-relaxed text-[#FDE68A]">
              {isEn ? (
                <>
                  Account deletion is permanent and irreversible.
                  <br />
                  Make sure your data is saved before deleting.
                </>
              ) : (
                <>
                  حذف الحساب نهائي ولا يمكن استرجاعه
                  <br />
                  وتأكد من حفظ بياناتك قبل الحذف
                </>
              )}
            </p>
            <div className="w-[20px] shrink-0" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* ==================== BOTTOM OCEAN FLOOR & GOLD BACK BUTTON ==================== */}
      <footer className="relative mx-auto mt-auto flex min-h-[186px] w-full max-w-[924px] shrink-0 items-center justify-center px-6 pt-3 pb-7">
        <img
          src="/assets/aistudio/settings_bottom_chest.webp"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute bottom-0 left-0 z-0 w-[236px] object-contain select-none"
        />

        <img
          src="/assets/aistudio/settings_bottom_skull.webp"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute bottom-0 right-0 z-0 w-[250px] object-contain select-none"
        />

        <button
          type="button"
          onClick={onClose}
          dir={isEn ? 'ltr' : 'rtl'}
          className="relative z-10 flex h-[98px] min-w-[380px] items-center justify-center gap-4 rounded-[24px] border-[4px] border-[#FEF08A] px-11 text-[41px] font-black text-[#1B1002] transition-all hover:brightness-105 active:scale-95 cursor-pointer"
          style={{
            background:
              'linear-gradient(180deg, #FEF08A 0%, #FACC15 44%, #D97706 100%)',
            boxShadow:
              '0 10px 28px rgba(0,0,0,0.8), 0 0 22px rgba(250,204,21,0.38), inset 0 3px 0 rgba(255,255,255,0.85)',
          }}
        >
          <span>{isEn ? 'Back' : 'عودة'}</span>
          <ArrowLeft size={44} strokeWidth={3.2} className="shrink-0 text-[#1B1002]" />
        </button>
      </footer>

      {/* ==================== CHANGE PASSWORD MODAL ==================== */}
      {activeModal === 'password' && (
        <div
          dir={isEn ? 'ltr' : 'rtl'}
          onClick={() => !passwordLoading && !resetLinkLoading && setActiveModal(null)}
          className="fixed inset-0 z-[100010] flex items-center justify-center bg-black/75 p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[860px] rounded-[36px] border-[4px] border-[#EAB84B] bg-[#061C3A] p-10 text-white shadow-[0_24px_60px_rgba(0,0,0,0.9)]"
          >
            <div className="mb-8 flex items-center gap-5">
              <div className="flex h-[88px] w-[88px] shrink-0 items-center justify-center rounded-[24px] border-[2.5px] border-[#FACC15] bg-[#0B2D57] text-[#FDE047]">
                <Lock size={44} strokeWidth={2.4} />
              </div>
              <h3 className="m-0 text-[42px] font-black text-[#FDE047]">
                {isEn ? 'Change Password' : 'تغيير كلمة المرور'}
              </h3>
            </div>

            <form onSubmit={handleSubmitPasswordChange} className="flex flex-col gap-6">
              <div className="flex flex-col gap-3">
                <label className="text-[31px] font-extrabold text-[#E2F0FF]">
                  {isEn ? 'Current Password' : 'كلمة المرور الحالية'}
                </label>
                <div className="relative">
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder={isEn ? 'Enter current password' : 'أدخل كلمة المرور الحالية'}
                    className={`h-[100px] w-full rounded-[22px] border-[3px] border-[#D9A73E] bg-[#04142B] px-6 ${isEn ? 'pr-20' : 'pl-20'} text-[32px] font-bold text-white placeholder:text-slate-400 outline-none focus:border-[#FDE047]`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords((v) => !v)}
                    aria-label={isEn ? (showPasswords ? 'Hide password' : 'Show password') : showPasswords ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className={`absolute top-1/2 ${isEn ? 'right-5' : 'left-5'} -translate-y-1/2 p-2 text-[#FACC15] hover:text-[#FEF08A] cursor-pointer`}
                  >
                    {showPasswords ? <EyeOff size={40} strokeWidth={2.3} /> : <Eye size={40} strokeWidth={2.3} />}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <label className="text-[31px] font-extrabold text-[#E2F0FF]">
                  {isEn ? 'New Password' : 'كلمة المرور الجديدة'}
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={isEn ? 'At least 6 characters' : '6 أحرف على الأقل'}
                  className="h-[100px] w-full rounded-[22px] border-[3px] border-[#D9A73E] bg-[#04142B] px-6 text-[32px] font-bold text-white placeholder:text-slate-400 outline-none focus:border-[#FDE047]"
                />
              </div>

              <div className="flex flex-col gap-3">
                <label className="text-[31px] font-extrabold text-[#E2F0FF]">
                  {isEn ? 'Confirm New Password' : 'تأكيد كلمة المرور الجديدة'}
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={isEn ? 'Re-enter new password' : 'أعد إدخال كلمة المرور الجديدة'}
                  className="h-[100px] w-full rounded-[22px] border-[3px] border-[#D9A73E] bg-[#04142B] px-6 text-[32px] font-bold text-white placeholder:text-slate-400 outline-none focus:border-[#FDE047]"
                />
              </div>

              {passwordFeedback && (
                <div
                  className={`rounded-[20px] border-[3px] px-6 py-4 text-[29px] font-extrabold ${
                    passwordFeedback.type === 'success'
                      ? 'border-[#22C55E] bg-[#14532D]/80 text-[#BBF7D0]'
                      : 'border-[#EF4444] bg-[#7F1D1D]/80 text-[#FECACA]'
                  }`}
                >
                  {passwordFeedback.text}
                </div>
              )}

              <div className="mt-3 flex gap-5">
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="flex h-[104px] flex-1 items-center justify-center rounded-full border-[3.5px] border-[#FEF08A] bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] text-[35px] font-black text-white transition-all hover:brightness-110 active:scale-[0.985] disabled:opacity-60 cursor-pointer"
                >
                  {passwordLoading
                    ? isEn
                      ? 'Saving...'
                      : 'جاري الحفظ...'
                    : isEn
                    ? 'Save Password'
                    : 'حفظ كلمة المرور'}
                </button>
                <button
                  type="button"
                  disabled={passwordLoading}
                  onClick={() => setActiveModal(null)}
                  className="flex h-[104px] items-center justify-center rounded-full border-[3px] border-[#D9A73E] bg-[#0B2A52] px-10 text-[35px] font-black text-[#FDE047] transition-all hover:bg-[#12396B] cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'إلغاء'}
                </button>
              </div>
            </form>

            {resolvedEmail && (
              <div className="mt-8 border-t-[2px] border-[#D9A73E]/35 pt-6 text-center">
                <button
                  type="button"
                  disabled={resetLinkLoading}
                  onClick={handleSendResetEmailClick}
                  className="text-[28px] font-extrabold text-[#FDE047] underline underline-offset-8 hover:text-white disabled:opacity-60 cursor-pointer"
                >
                  {resetLinkLoading
                    ? isEn
                      ? 'Sending link...'
                      : 'جاري إرسال الرابط...'
                    : isEn
                    ? 'Forgot password? Send a reset link to your email'
                    : 'نسيت كلمة المرور؟ أرسل رابط إعادة التعيين إلى البريد الإلكتروني'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== LOGOUT CONFIRMATION MODAL ==================== */}
      {activeModal === 'logout' && (
        <div
          dir={isEn ? 'ltr' : 'rtl'}
          onClick={() => !logoutLoading && setActiveModal(null)}
          className="fixed inset-0 z-[100010] flex items-center justify-center bg-black/75 p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[820px] rounded-[36px] border-[4px] border-[#EAB84B] bg-[#061C3A] p-10 text-center text-white shadow-[0_24px_60px_rgba(0,0,0,0.9)]"
          >
            <div className="mx-auto mb-6 flex h-[104px] w-[104px] items-center justify-center rounded-[28px] border-[3px] border-[#4ADE80] bg-[#14532D] text-[#FDE047]">
              <RefreshCw size={52} strokeWidth={2.5} />
            </div>
            <h3 className="m-0 text-[44px] font-black text-[#FDE047]">
              {isEn ? 'Sign Out' : 'تسجيل خروج'}
            </h3>
            <p className="mt-5 mb-10 text-[33px] font-bold leading-relaxed text-[#E2F0FF]">
              {isEn
                ? 'Are you sure you want to sign out? Your progress is saved and you can sign back in anytime.'
                : 'هل تريد تسجيل الخروج من حسابك؟ سيتم حفظ تقدمك ويمكنك تسجيل الدخول مرة أخرى في أي وقت.'}
            </p>
            <div className="flex gap-5">
              <button
                type="button"
                disabled={logoutLoading}
                onClick={handleConfirmLogout}
                className="flex h-[104px] flex-1 items-center justify-center rounded-full border-[3.5px] border-[#F3C85A] bg-gradient-to-b from-[#22C55E] to-[#15803D] text-[35px] font-black text-white transition-all hover:brightness-110 active:scale-[0.985] disabled:opacity-60 cursor-pointer"
              >
                {logoutLoading
                  ? isEn
                    ? 'Signing out...'
                    : 'جاري الخروج...'
                  : isEn
                  ? 'Confirm Sign Out'
                  : 'تأكيد الخروج'}
              </button>
              <button
                type="button"
                disabled={logoutLoading}
                onClick={() => setActiveModal(null)}
                className="flex h-[104px] flex-1 items-center justify-center rounded-full border-[3px] border-[#D9A73E] bg-[#0B2A52] text-[35px] font-black text-[#FDE047] transition-all hover:bg-[#12396B] cursor-pointer"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PERMANENT DELETE ACCOUNT MODAL ==================== */}
      {activeModal === 'delete' && (
        <div
          dir={isEn ? 'ltr' : 'rtl'}
          onClick={() => !deleteLoading && setActiveModal(null)}
          className="fixed inset-0 z-[100010] flex items-center justify-center bg-black/80 p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[840px] rounded-[36px] border-[4px] border-[#EF4444] bg-[#061C3A] p-10 text-center text-white shadow-[0_24px_60px_rgba(0,0,0,0.92)]"
          >
            <div className="mx-auto mb-6 flex h-[104px] w-[104px] items-center justify-center rounded-[28px] border-[3px] border-[#FCA5A5] bg-[#7F1D1D] text-[#FDE047]">
              <Trash2 size={52} strokeWidth={2.5} />
            </div>
            <h3 className="m-0 text-[44px] font-black text-[#FCA5A5]">
              {isEn ? 'Delete Account Permanently' : 'حذف الحساب نهائياً'}
            </h3>
            <p className="mt-5 mb-10 text-[33px] font-bold leading-relaxed text-[#FDE68A]">
              {isEn
                ? 'Account deletion is permanent and cannot be undone. Make sure your data is saved before continuing. Proceed?'
                : 'حذف الحساب نهائي ولا يمكن استرجاعه، وتأكد من حفظ بياناتك قبل الحذف. هل أنت متأكد من المتابعة؟'}
            </p>
            <div className="flex gap-5">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={handleConfirmDelete}
                className="flex h-[104px] flex-1 items-center justify-center rounded-full border-[3.5px] border-[#F3C85A] bg-gradient-to-b from-[#EF4444] to-[#B91C1C] text-[35px] font-black text-white transition-all hover:brightness-110 active:scale-[0.985] disabled:opacity-60 cursor-pointer"
              >
                {deleteLoading
                  ? isEn
                    ? 'Deleting...'
                    : 'جاري الحذف...'
                  : isEn
                  ? 'Confirm Delete'
                  : 'تأكيد الحذف النهائي'}
              </button>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setActiveModal(null)}
                className="flex h-[104px] flex-1 items-center justify-center rounded-full border-[3px] border-[#D9A73E] bg-[#0B2A52] text-[35px] font-black text-[#FDE047] transition-all hover:bg-[#12396B] cursor-pointer"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
