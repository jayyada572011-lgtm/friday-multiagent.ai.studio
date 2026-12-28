import React from 'react';
import { AlertCircle, AlertTriangle, Check, ExternalLink, Info, Loader2, ShieldCheck } from 'lucide-react';
import {
  extractFirstDisplayName,
  getCurrentGoogleUser,
  type FriendlyAuthError,
} from '../lib/googleWorkspace';
import { safeExternalUrl } from '../lib/safeUrl';

interface WorkspaceAuthGateProps {
  icon: React.ReactNode;
  iconBgClass: string;
  title: string;
  description: string;
  capabilities?: string[];
  error: string | FriendlyAuthError | null;
  isConnecting: boolean;
  onConnect: () => void;
}

export const WorkspaceAuthGate: React.FC<WorkspaceAuthGateProps> = ({
  icon,
  iconBgClass,
  title,
  description,
  capabilities,
  error,
  isConnecting,
  onConnect,
}) => {
  const normalizedError: FriendlyAuthError | null =
    !error
      ? null
      : typeof error === 'string'
      ? {
          title: 'Sign-in notice',
          message: error.replace(/^Firebase:\s*Error\s*\(([^)]+)\)\.?/i, (_, code: string) =>
            code.includes('popup-closed')
              ? 'The Google sign-in window was closed before completing. Tap Sign in with Google again to retry.'
              : 'Google sign-in couldn’t finish. Please allow pop-ups and try again.'
          ),
          isCancellation: error.toLowerCase().includes('popup-closed'),
        }
      : error;

  const isInIframe = (() => {
    try {
      return typeof window !== 'undefined' && window.self !== window.top;
    } catch {
      return true;
    }
  })();
  const directBrowserUrl =
    typeof window !== 'undefined' ? safeExternalUrl(window.location.href) : null;

  return (
    <div className="flex-1 flex items-center justify-center p-5 sm:p-8 overflow-y-auto overscroll-contain mobile-scroll bg-slate-50/70 dark:bg-[#000000] relative">
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-[40vh] friday-home-glow -z-0 opacity-70" />

      <div className="relative z-10 max-w-md w-full rounded-[28px] bg-white dark:bg-[#121318] border border-slate-200/90 dark:border-white/[0.08] p-6 sm:p-8 shadow-xl dark:shadow-[0_24px_80px_rgba(0,0,0,0.65)] space-y-6">
        <div className="text-center space-y-3.5">
          <div
            className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center ring-1 ring-inset ring-black/5 dark:ring-white/10 ${iconBgClass}`}
          >
            {icon}
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#f1f3f4]">
              {title}
            </h3>
            <p className="text-sm text-slate-600 dark:text-[#a8adb8] leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        {capabilities && capabilities.length > 0 && (
          <ul className="rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] divide-y divide-slate-200/70 dark:divide-white/[0.06]">
            {capabilities.map((item) => (
              <li
                key={item}
                className="px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-slate-700 dark:text-[#d2d5dc]"
              >
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={2.2} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        {normalizedError && (
          <div
            role="status"
            className={`p-3.5 rounded-2xl border flex items-start gap-2.5 text-left ${
              normalizedError.isCancellation
                ? 'bg-amber-50/90 dark:bg-amber-500/[0.09] border-amber-200 dark:border-amber-400/25 text-amber-900 dark:text-amber-100'
                : 'bg-rose-50/90 dark:bg-rose-500/[0.09] border-rose-200 dark:border-rose-400/25 text-rose-900 dark:text-rose-100'
            }`}
          >
            {normalizedError.isCancellation ? (
              <Info className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-semibold">{normalizedError.title}</div>
              <p className="text-xs opacity-90 leading-relaxed">{normalizedError.message}</p>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            onClick={onConnect}
            disabled={isConnecting}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-3 px-5 py-2.5 rounded-xl bg-white hover:bg-slate-50 active:scale-[0.99] disabled:opacity-70 text-[#1f1f1f] border border-slate-300/90 dark:border-white/20 text-sm font-medium shadow-sm transition"
          >
            {isConnecting ? (
              <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
            ) : (
              <svg
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="w-5 h-5 shrink-0"
                aria-hidden="true"
              >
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
            )}
            <span>{isConnecting ? 'Opening Google sign-in…' : 'Sign in with Google'}</span>
          </button>

          {normalizedError && isInIframe && directBrowserUrl && (
            <a
              href={directBrowserUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/10 text-slate-800 dark:text-[#e3e3e3] border border-slate-200 dark:border-white/10 text-xs font-medium transition"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>Open Friday in a browser tab to sign in</span>
            </a>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-[#8b8e95]">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Accessed only with your permission. Disconnect anytime in Settings.</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const WorkspaceAccountChip: React.FC = () => {
  const user = getCurrentGoogleUser();
  if (!user) return null;
  const firstName = extractFirstDisplayName(user.displayName, user.email, 'Account');
  const initial = firstName.charAt(0).toUpperCase();

  return (
    <div
      className="hidden sm:inline-flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 shrink-0"
      title={user.email ? `Signed in as ${user.displayName || firstName} (${user.email})` : firstName}
    >
      {user.photoURL ? (
        <img
          src={user.photoURL}
          alt={firstName}
          referrerPolicy="no-referrer"
          className="w-5 h-5 rounded-full object-cover shrink-0"
        />
      ) : (
        <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-semibold flex items-center justify-center shrink-0">
          {initial}
        </span>
      )}
      <span className="text-xs font-medium text-slate-700 dark:text-[#e8eaed] max-w-[110px] truncate">
        {firstName}
      </span>
    </div>
  );
};

interface WorkspaceConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  isBusy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const WorkspaceConfirmDialog: React.FC<WorkspaceConfirmDialogProps> = ({
  title,
  description,
  confirmLabel,
  tone = 'primary',
  isBusy,
  onCancel,
  onConfirm,
}) => (
  <div
    className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
    role="alertdialog"
    aria-modal="true"
  >
    <div className="max-w-sm w-full rounded-3xl bg-white dark:bg-[#191b22] border border-slate-200 dark:border-white/10 p-5 shadow-2xl space-y-4">
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
            tone === 'danger'
              ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400'
              : 'bg-blue-100 dark:bg-blue-500/15 text-blue-600 dark:text-[#a8c7fa]'
          }`}
        >
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="space-y-1 min-w-0">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h4>
          <p className="text-xs text-slate-600 dark:text-[#c4c7c5] leading-relaxed">{description}</p>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={onCancel}
          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-[#c4c7c5] hover:bg-slate-100 dark:hover:bg-white/10 transition"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={onConfirm}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 transition disabled:opacity-60 ${
            tone === 'danger' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{confirmLabel}</span>
        </button>
      </div>
    </div>
  </div>
);
