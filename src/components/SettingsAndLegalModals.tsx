import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Lock,
  Monitor,
  Moon,
  Server,
  ShieldCheck,
  Sun,
  Sunrise,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { AutoSendServerStatus } from './ToolModals';
import {
  formatHourLabel,
  type ResponseTone,
  type ThemePreference,
  type UserProfilePreferences,
} from '../lib/userProfile';

interface SettingsProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfilePreferences;
  onSaveProfile: (partial: Partial<UserProfilePreferences>) => void;
  serverStatus: AutoSendServerStatus | null;
  onExportData: () => void;
  onClearAllData: () => void;
  onOpenLegal: (tab: 'privacy' | 'terms' | 'oauth') => void;
  isSignedIn?: boolean;
  signedInEmail?: string;
  signedInName?: string;
  onSignOut?: () => void;
}

export const SettingsProfileModal: React.FC<SettingsProfileModalProps> = ({
  isOpen,
  onClose,
  profile,
  onSaveProfile,
  serverStatus,
  onExportData,
  onClearAllData,
  onOpenLegal,
  isSignedIn = false,
  signedInEmail = '',
  signedInName = '',
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [signature, setSignature] = useState(profile.signature);
  const [themePreference, setThemePreference] = useState<ThemePreference>(profile.themePreference);
  const [dayStartHour, setDayStartHour] = useState<number>(profile.autoThemeDayStartHour);
  const [nightStartHour, setNightStartHour] = useState<number>(profile.autoThemeNightStartHour);
  const [defaultVoiceRate, setDefaultVoiceRate] = useState<number>(profile.defaultVoiceRate);
  const [preferredVoiceName, setPreferredVoiceName] = useState<string>(profile.preferredVoiceName);
  const [responseTone, setResponseTone] = useState<ResponseTone>(profile.responseTone);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDisplayName(profile.displayName);
    setEmail(profile.email);
    setPhone(profile.phone);
    setSignature(profile.signature);
    setThemePreference(profile.themePreference);
    setDayStartHour(profile.autoThemeDayStartHour);
    setNightStartHour(profile.autoThemeNightStartHour);
    setDefaultVoiceRate(profile.defaultVoiceRate);
    setPreferredVoiceName(profile.preferredVoiceName);
    setResponseTone(profile.responseTone);
    setConfirmReset(false);
    setSavedNotice(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => setAvailableVoices(window.speechSynthesis.getVoices().slice(0, 40));
      loadVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    }
  }, [isOpen, profile]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      displayName,
      email,
      phone,
      signature,
      themePreference,
      autoThemeDayStartHour: dayStartHour,
      autoThemeNightStartHour: nightStartHour,
      defaultVoiceRate,
      preferredVoiceName,
      responseTone,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  const carriers = serverStatus?.carriers;
  const carrierRows = [
    { label: 'WhatsApp Cloud API', active: Boolean(carriers?.whatsappCloudApi) },
    { label: 'Twilio WhatsApp', active: Boolean(carriers?.twilioWhatsapp) },
    { label: 'Twilio SMS', active: Boolean(carriers?.twilioSms) },
    { label: 'Resend Email', active: Boolean(carriers?.resendEmail) },
    { label: 'External Webhook Relay', active: Boolean(carriers?.webhookRelay) },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#1e1f20] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full h-[100dvh] bg-white dark:bg-[#1e1f20] flex flex-col overflow-hidden pt-safe pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-[#282a2c] flex items-center justify-center text-blue-600 dark:text-[#a8c7fa]">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 id="settings-modal-title" className="text-base font-semibold text-slate-900 dark:text-white">
                Settings &amp; Profile
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8e918f]">
                Identity, appearance, carrier connections, and data controls
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-slate-600 dark:text-[#c4c7c5] flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain mobile-scroll space-y-5 flex-1 min-h-0 min-w-0">
          {/* Saved Account Status */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  isSignedIn ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {isSignedIn
                    ? signedInEmail || signedInName || profile.displayName || 'Signed in'
                    : 'Not signed in'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-[#8e918f]">
                  {isSignedIn
                    ? 'Your login, chats, contacts, and preferences stay saved across reloads.'
                    : 'Enter your name and email below and click Save to stay signed in.'}
                </div>
              </div>
            </div>
            {isSignedIn && onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-[#c4c7c5] hover:bg-slate-100 dark:hover:bg-white/10 transition shrink-0"
              >
                Sign out
              </button>
            )}
          </div>

          {/* Profile & Preferences Form */}
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="profile-name" className="block text-xs font-medium text-slate-700 dark:text-[#c4c7c5] mb-1">
                  Your Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label htmlFor="profile-email" className="block text-xs font-medium text-slate-700 dark:text-[#c4c7c5] mb-1">
                  Email (for drafts &amp; replies)
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="profile-phone" className="block text-xs font-medium text-slate-700 dark:text-[#c4c7c5] mb-1">
                  Phone Number (optional)
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 555 000 0000"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label htmlFor="profile-voice-rate" className="block text-xs font-medium text-slate-700 dark:text-[#c4c7c5] mb-1">
                  Default Voice Speed ({defaultVoiceRate.toFixed(2)}x)
                </label>
                <input
                  id="profile-voice-rate"
                  type="range"
                  min={0.75}
                  max={1.4}
                  step={0.05}
                  value={defaultVoiceRate}
                  onChange={(e) => setDefaultVoiceRate(Number(e.target.value))}
                  className="w-full accent-blue-600 mt-2"
                />
              </div>
            </div>

            <div>
              <label htmlFor="profile-signature" className="block text-xs font-medium text-slate-700 dark:text-[#c4c7c5] mb-1">
                Email / Message Signature
              </label>
              <textarea
                id="profile-signature"
                rows={2}
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                placeholder="Warm regards, Your Name"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none focus:border-blue-500 resize-none"
              />
            </div>

            {/* Theme Preference */}
            <div>
              <div className="text-xs font-medium text-slate-700 dark:text-[#c4c7c5] mb-2">Appearance</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {([
                  { id: 'auto', label: 'Auto', icon: Sunrise },
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                  { id: 'system', label: 'System', icon: Monitor },
                ] as const).map((opt) => {
                  const Icon = opt.icon;
                  const active = themePreference === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setThemePreference(opt.id)}
                      className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition whitespace-nowrap ${
                        active
                          ? 'bg-blue-50 dark:bg-blue-500/20 border-blue-400 dark:border-blue-400/50 text-blue-700 dark:text-[#a8c7fa]'
                          : 'bg-slate-50 dark:bg-[#131314] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#c4c7c5] hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
              {themePreference === 'auto' && (
                <div className="mt-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 space-y-2.5">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-[#c4c7c5]">
                      Light theme starts
                      <select
                        value={dayStartHour}
                        onChange={(e) => setDayStartHour(Number(e.target.value))}
                        className="mt-1 w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#1e1f20] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none"
                      >
                        {[4, 5, 6, 7, 8, 9, 10, 11].map((h) => (
                          <option key={h} value={h}>
                            {formatHourLabel(h)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-[#c4c7c5]">
                      Dark theme starts
                      <select
                        value={nightStartHour}
                        onChange={(e) => setNightStartHour(Number(e.target.value))}
                        className="mt-1 w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#1e1f20] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none"
                      >
                        {[15, 16, 17, 18, 19, 20, 21, 22, 23].map((h) => (
                          <option key={h} value={h}>
                            {formatHourLabel(h)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-[#8e918f]">
                    Switches automatically to Light at {formatHourLabel(dayStartHour)} and Dark at {formatHourLabel(nightStartHour)}.
                  </p>
                </div>
              )}
            </div>

            {/* Tone & Preferred Voice */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="text-xs font-medium text-slate-700 dark:text-[#c4c7c5] mb-1.5">Response Tone</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {([
                    { id: 'balanced', label: 'Balanced' },
                    { id: 'concise', label: 'Concise' },
                    { id: 'friendly', label: 'Friendly' },
                    { id: 'detailed', label: 'Detailed' },
                  ] as const).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setResponseTone(t.id)}
                      className={`px-2 py-1.5 rounded-xl border text-[11px] font-medium transition ${
                        responseTone === t.id
                          ? 'bg-blue-50 dark:bg-blue-500/20 border-blue-400 dark:border-blue-400/50 text-blue-700 dark:text-[#a8c7fa]'
                          : 'bg-slate-50 dark:bg-[#131314] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#c4c7c5]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-xs font-medium text-slate-700 dark:text-[#c4c7c5]">
                Preferred Voice
                <select
                  value={preferredVoiceName}
                  onChange={(e) => setPreferredVoiceName(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none"
                >
                  <option value="">Default system voice</option>
                  {availableVoices.map((v) => (
                    <option key={`${v.name}-${v.lang}`} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 min-h-[18px]" aria-live="polite">
                {savedNotice && (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Preferences saved</span>
                  </>
                )}
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-[#a8c7fa] dark:hover:bg-[#8ab4f8] text-white dark:text-slate-950 font-semibold text-xs transition whitespace-nowrap"
              >
                {email.trim() ? 'Save & Stay Signed In' : 'Save Preferences'}
              </button>
            </div>
          </form>

          {/* Honest Carrier & Background Delivery Status */}
          <div className="rounded-2xl bg-slate-50 dark:bg-[#141518] border border-slate-200 dark:border-white/10 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <Server className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>External Messaging Carrier Status</span>
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-[#9aa0a6]">
                {carriers?.hasExternalCarrier ? 'Live delivery enabled' : 'Local queue mode'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
              {carrierRows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1e1f20] border border-slate-200/70 dark:border-white/5"
                >
                  <span className="text-slate-700 dark:text-[#c4c7c5]">{row.label}</span>
                  <span className={row.active ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-slate-400 dark:text-[#8e918f]'}>
                    {row.active ? 'Connected' : 'Not configured'}
                  </span>
                </div>
              ))}
            </div>
            {!carriers?.hasExternalCarrier && (
              <p className="text-[11px] text-slate-500 dark:text-[#8e918f] leading-relaxed">
                Without carrier credentials set in server environment variables, scheduled messages are queued and marked in preview mode rather than sent via WhatsApp, SMS, or email.
              </p>
            )}
          </div>

          {/* Data Controls & Legal Links */}
          <div className="rounded-2xl bg-slate-50 dark:bg-[#141518] border border-slate-200 dark:border-white/10 p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">Your Data &amp; Privacy</div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onExportData}
                className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#282a2c] hover:bg-slate-100 dark:hover:bg-[#35373a] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-800 dark:text-[#e3e3e3] flex items-center gap-1.5 transition whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Data (JSON)</span>
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 border border-rose-200 dark:border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-1.5 transition whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Local Vault</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllData();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Confirm Clear All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-[#282a2c] text-slate-700 dark:text-[#c4c7c5] text-xs whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap items-center gap-4 text-xs text-blue-600 dark:text-[#a8c7fa]">
              <button type="button" onClick={() => onOpenLegal('privacy')} className="hover:underline inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Privacy Policy</span>
              </button>
              <button type="button" onClick={() => onOpenLegal('terms')} className="hover:underline inline-flex items-center gap-1">
                <FileText className="w-3.5 h-3.5" />
                <span>Terms of Service</span>
              </button>
              <button type="button" onClick={() => onOpenLegal('oauth')} className="hover:underline inline-flex items-center gap-1">
                <Lock className="w-3.5 h-3.5" />
                <span>OAuth &amp; Data Usage</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface LegalPrivacyModalProps {
  isOpen: boolean;
  initialTab?: 'privacy' | 'terms' | 'oauth';
  onClose: () => void;
}

export const LegalPrivacyModal: React.FC<LegalPrivacyModalProps> = ({
  isOpen,
  initialTab = 'privacy',
  onClose,
}) => {
  const [tab, setTab] = useState<'privacy' | 'terms' | 'oauth'>(initialTab);

  useEffect(() => {
    if (isOpen) setTab(initialTab);
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#1e1f20] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full h-[100dvh] bg-white dark:bg-[#1e1f20] flex flex-col overflow-hidden pt-safe pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-[#282a2c] flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="legal-modal-title" className="text-base font-semibold text-slate-900 dark:text-white">
                Privacy, Terms &amp; Data Usage
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8e918f]">Last updated December 2026</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy and terms"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-slate-600 dark:text-[#c4c7c5] flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 sm:px-6 pt-3 flex items-center gap-2 border-b border-slate-200 dark:border-white/10 shrink-0 overflow-x-auto no-scrollbar">
          {([
            { id: 'privacy', label: 'Privacy Policy' },
            { id: 'terms', label: 'Terms of Service' },
            { id: 'oauth', label: 'OAuth Data Usage' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition whitespace-nowrap ${
                tab === t.id
                  ? 'border-blue-600 dark:border-[#a8c7fa] text-blue-700 dark:text-[#a8c7fa]'
                  : 'border-transparent text-slate-500 dark:text-[#8e918f] hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain mobile-scroll space-y-3 flex-1 min-h-0 min-w-0 text-sm text-slate-700 dark:text-[#d1d5db] leading-relaxed">
          {tab === 'privacy' && (
            <>
              <h3 className="font-semibold text-slate-900 dark:text-white">How Your Data Is Handled</h3>
              <p>
                Friday stores your chats, contacts, schedules, saved memories, and profile preferences in your secure Cloud SQL (PostgreSQL) database so your data syncs across sessions and devices. You can export or permanently delete this data at any time from <strong>Settings &amp; Profile</strong>.
              </p>
              <p>
                Prompts and uploaded images are sent over encrypted HTTPS to the server solely to generate requested responses and continue completing in the background even if you close the app. Data is never sold or shared with third-party advertisers.
              </p>
              <p>
                Scheduled messages are queued in Cloud SQL and processed on the server even when the app is closed. External delivery (WhatsApp, SMS, or email) only occurs if valid carrier credentials are configured by the deployment owner.
              </p>
            </>
          )}
          {tab === 'terms' && (
            <>
              <h3 className="font-semibold text-slate-900 dark:text-white">Acceptable Use &amp; Service Terms</h3>
              <p>
                You are responsible for reviewing AI-generated drafts, code, scheduled messages, and automation actions before sending or deploying them.
              </p>
              <p>
                Do not use automated messaging or social studio tools for spam, harassment, or unlawful activity. Comply with the terms of service of any connected third-party platform (Google Workspace, Instagram, WhatsApp, or SMS carriers).
              </p>
              <p>
                External web search results, pricing estimates, and third-party embeds are provided for convenience and may change over time.
              </p>
            </>
          )}
          {tab === 'oauth' && (
            <>
              <h3 className="font-semibold text-slate-900 dark:text-white">Least-Privilege Google Workspace Access</h3>
              <p>Friday requests only the minimal OAuth scopes required for the actions you explicitly confirm:</p>
              <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
                <li><strong>Gmail (<code>gmail.send</code>)</strong>: Sends an email only after you click Confirm &amp; Send.</li>
                <li><strong>Google Calendar (<code>calendar.events</code>)</strong>: Creates calendar events you explicitly confirm.</li>
                <li><strong>Google Tasks (<code>tasks</code>)</strong>: Adds checklist items you explicitly confirm.</li>
                <li><strong>Google Drive (<code>drive.file</code>)</strong>: Saves only posters or files created inside Friday.</li>
                <li><strong>Google Contacts (<code>contacts.readonly</code>)</strong>: Imports contact names and addresses only when you click Sync Contacts.</li>
              </ul>
              <p>You can disconnect at any time from the Automation Studio or revoke access in your Google Account security settings.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
