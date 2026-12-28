import React, { useEffect } from 'react';
import { ExternalLink, Info, StickyNote, X } from 'lucide-react';

interface GoogleKeepModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GoogleKeepModal: React.FC<GoogleKeepModalProps> = ({ isOpen, onClose }) => {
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
      aria-labelledby="google-keep-modal-title"
    >
      <div className="w-full h-[100dvh] bg-white dark:bg-[#1e1f20] flex flex-col overflow-hidden pt-safe pb-safe">
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-yellow-50 dark:bg-yellow-500/15 flex items-center justify-center text-yellow-600 dark:text-yellow-300 shrink-0">
              <StickyNote className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="google-keep-modal-title" className="text-base font-semibold text-slate-900 dark:text-white truncate">
                Google Keep
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8e918f] truncate">
                Direct integration availability notice
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Keep"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-slate-600 dark:text-[#c4c7c5] flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center p-6 overflow-y-auto overscroll-contain mobile-scroll">
          <div className="max-w-md w-full rounded-3xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 p-6 sm:p-8 text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-yellow-100 dark:bg-yellow-500/15 flex items-center justify-center text-yellow-600 dark:text-yellow-300">
              <Info className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Google Keep is unavailable here
              </h3>
              <p className="text-sm text-slate-600 dark:text-[#c4c7c5] leading-relaxed">
                Google Keep only allows direct connections for enterprise Google Workspace accounts with admin domain-wide delegation. Personal Gmail accounts cannot grant access through standard Sign in with Google.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <a
                href="https://keep.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-yellow-500 hover:bg-yellow-600 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Google Keep</span>
              </a>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-[#c4c7c5] hover:bg-slate-100 dark:hover:bg-white/10 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
