import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Share2,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));
    setIsAndroid(/android/.test(userAgent));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    isAndroid,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] sm:bottom-4 left-4 right-4 sm:right-auto z-50 flex items-center gap-2 rounded-2xl bg-amber-500/95 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">Offline Mode — Saved locally</span>
    </div>
  );
};

export const PWAInstallButton: React.FC<{
  variant?: 'header' | 'drawer';
}> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const installed = await install();
      if (installed) return;
    }
    setShowGuideModal(true);
  };

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const appUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://ais-pre-xbtqlk42pn7kzjaaxvv3qp-212026163964.asia-southeast1.run.app';

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleInstallClick}
          className="w-10 h-10 sm:w-auto sm:h-auto sm:px-3.5 sm:py-2 rounded-full bg-gradient-to-r from-[#4b90ff] to-[#9b72cb] hover:opacity-95 text-white font-semibold flex items-center justify-center gap-1.5 text-xs sm:text-sm transition whitespace-nowrap shadow-md shrink-0"
          title="Install Friday AI on Android, iOS, or Desktop"
          aria-label="Install Friday AI App"
        >
          <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
          <span className="hidden sm:inline">Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleInstallClick}
          className="w-full px-3.5 py-2.5 rounded-full bg-gradient-to-r from-[#4b90ff]/15 to-[#9b72cb]/15 hover:from-[#4b90ff]/25 hover:to-[#9b72cb]/25 border border-[#4b90ff]/35 flex items-center gap-3.5 text-sm text-slate-800 dark:text-white font-medium transition whitespace-nowrap"
        >
          <Smartphone className="w-4 h-4 text-blue-600 dark:text-[#a8c7fa] shrink-0" />
          <span className="truncate">Install on Android / Home Screen</span>
        </button>
      )}

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#1e1f20] border border-white/15 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4 animate-mobile-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1 mb-1 sm:hidden" />
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#4b90ff] to-[#9b72cb] flex items-center justify-center text-white shadow">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Install Friday AI on Your Device
                  </h3>
                  <p className="text-xs text-[#8e918f]">
                    Full-screen Android, iOS & Desktop Progressive Web App
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-8 h-8 rounded-full bg-[#282a2c] hover:bg-[#35373a] text-[#c4c7c5] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInstallable && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await install();
                  if (ok) setShowGuideModal(false);
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#4b90ff] to-[#9b72cb] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg"
              >
                <Download className="w-4 h-4" />
                <span>Tap Here to Install Immediately</span>
              </button>
            )}

            {isInIframe && (
              <div className="p-3.5 rounded-2xl bg-blue-950/40 border border-blue-500/30 space-y-2">
                <div className="text-xs font-semibold text-[#a8c7fa]">
                  Step 1: Open Direct App URL in Chrome
                </div>
                <p className="text-xs text-[#c4c7c5] leading-relaxed">
                  Android browsers require opening the app outside the preview frame to install it to your home screen:
                </p>
                <a
                  href={appUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4b90ff] text-slate-950 font-semibold text-xs"
                >
                  <span>Open Direct App in Chrome</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {!isIOS ? (
              <div className="p-4 rounded-2xl bg-[#141518] border border-white/10 space-y-2.5">
                <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isAndroid
                      ? 'How to Install on Your Android Phone'
                      : 'How to Install on Android Chrome / Desktop'}
                  </span>
                </div>
                <ol className="text-xs text-[#e3e3e3] space-y-2 list-decimal list-inside leading-relaxed">
                  <li>
                    Open this app in <strong>Google Chrome</strong> on your Android device.
                  </li>
                  <li>
                    Tap the <strong>⋮ (Three Dots)</strong> menu at the top-right corner of Chrome.
                  </li>
                  <li>
                    Tap <strong>&quot;Install app&quot;</strong> or{' '}
                    <strong>&quot;Add to Home screen&quot;</strong> and confirm.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#141518] border border-white/10 space-y-2.5">
                <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                  <Share2 className="w-4 h-4" />
                  <span>How to Install on iPhone / iPad (Safari)</span>
                </div>
                <ol className="text-xs text-[#e3e3e3] space-y-2 list-decimal list-inside leading-relaxed">
                  <li>
                    Tap the <strong>Share</strong> button in the Safari bottom toolbar.
                  </li>
                  <li>
                    Scroll down and tap <strong>&quot;Add to Home Screen&quot;</strong>.
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-2xl bg-[#282a2c] hover:bg-[#35373a] text-xs font-semibold text-white transition"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
