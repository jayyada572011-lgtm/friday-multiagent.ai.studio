import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Video,
  X,
} from 'lucide-react';
import {
  createGoogleMeetSpace,
  formatWorkspaceAuthError,
  getGoogleMeetSpace,
  hasLiveGoogleOAuthToken,
  listGoogleMeetConferenceRecords,
  signInWithGoogleForDocs,
  updateGoogleMeetSpaceAccess,
  type FriendlyAuthError,
  type GoogleMeetAccessType,
  type GoogleMeetConferenceRecord,
  type GoogleMeetSpace,
} from '../lib/googleWorkspace';
import { safeExternalUrl } from '../lib/safeUrl';
import { WorkspaceAccountChip, WorkspaceAuthGate, WorkspaceConfirmDialog } from './WorkspaceAuthGate';

interface GoogleMeetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendToChat?: (prompt: string) => void;
  initialQuery?: string;
}

export const GoogleMeetModal: React.FC<GoogleMeetModalProps> = ({
  isOpen,
  onClose,
  onSendToChat,
  initialQuery = '',
}) => {
  const [hasToken, setHasToken] = useState(() => hasLiveGoogleOAuthToken('meet'));
  const [isConnecting, setIsConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | FriendlyAuthError | null>(null);

  const [activeSpace, setActiveSpace] = useState<GoogleMeetSpace | null>(null);
  const [lookupCode, setLookupCode] = useState('');
  const [createAccess, setCreateAccess] = useState<GoogleMeetAccessType>('TRUSTED');
  const [pendingAccess, setPendingAccess] = useState<GoogleMeetAccessType | null>(null);

  const [records, setRecords] = useState<GoogleMeetConferenceRecord[]>([]);
  const [isLoadingRecords, setIsLoadingRecords] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadRecords = useCallback(async () => {
    setIsLoadingRecords(true);
    setError(null);
    try {
      const items = await listGoogleMeetConferenceRecords(20);
      setRecords(items);
      setHasToken(true);
    } catch (err: any) {
      const msg = String(err?.message || 'Unable to load recent meetings.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') {
        setHasToken(false);
        setRecords([]);
        setAuthError(
          msg === 'AUTH_EXPIRED'
            ? 'Your Google session expired. Please sign in again to access Google Meet.'
            : null
        );
      } else {
        setError(msg);
      }
    } finally {
      setIsLoadingRecords(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const live = hasLiveGoogleOAuthToken('meet');
    setHasToken(live);
    setAuthError(null);
    setNotice(null);
    const nextCode = initialQuery.trim();
    if (nextCode) setLookupCode(nextCode);
    if (live) {
      void loadRecords();
      if (nextCode) {
        void getGoogleMeetSpace(nextCode)
          .then(setActiveSpace)
          .catch((err: any) => setError(String(err?.message || 'Could not find that meeting space.')));
      }
    }
  }, [isOpen, initialQuery, loadRecords]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingAccess) setPendingAccess(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, pendingAccess, onClose]);

  if (!isOpen) return null;

  const handleConnect = async () => {
    setIsConnecting(true);
    setAuthError(null);
    try {
      await signInWithGoogleForDocs('meet');
      setHasToken(true);
      await loadRecords();
    } catch (err: any) {
      setAuthError(formatWorkspaceAuthError(err));
    } finally {
      setIsConnecting(false);
    }
  };

  const handleCreateSpace = async () => {
    setIsCreating(true);
    setError(null);
    setNotice(null);
    try {
      const space = await createGoogleMeetSpace(createAccess);
      setActiveSpace(space);
      setNotice(`Created Google Meet space ${space.meetingCode}.`);
    } catch (err: any) {
      const msg = String(err?.message || 'Could not create Google Meet space.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') setHasToken(false);
      else setError(msg);
    } finally {
      setIsCreating(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    setIsLookingUp(true);
    setError(null);
    setNotice(null);
    try {
      const space = await getGoogleMeetSpace(lookupCode.trim());
      setActiveSpace(space);
    } catch (err: any) {
      const msg = String(err?.message || 'Could not find that meeting space.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') setHasToken(false);
      else setError(msg);
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleConfirmAccessUpdate = async () => {
    if (!activeSpace || !pendingAccess) return;
    setIsMutating(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateGoogleMeetSpaceAccess(activeSpace.name, pendingAccess);
      setActiveSpace(updated);
      setNotice(`Updated meeting access to ${pendingAccess}.`);
      setPendingAccess(null);
    } catch (err: any) {
      const msg = String(err?.message || 'Could not update meeting settings.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') setHasToken(false);
      else setError(msg);
      setPendingAccess(null);
    } finally {
      setIsMutating(false);
    }
  };

  const copyUri = async (uri: string) => {
    try {
      await navigator.clipboard?.writeText(uri);
      setNotice('Copied meeting link to clipboard.');
    } catch {
      setNotice(`Meeting link: ${uri}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#1e1f20] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-meet-modal-title"
    >
      <div className="w-full h-[100dvh] bg-white dark:bg-[#1e1f20] flex flex-col overflow-hidden pt-safe pb-safe">
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-500/15 flex items-center justify-center text-teal-600 dark:text-teal-300 shrink-0">
              <Video className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="google-meet-modal-title" className="text-base font-semibold text-slate-900 dark:text-white truncate">
                Google Meet
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8e918f] truncate">
                Create instant meeting spaces, adjust access settings, and view past conferences
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasToken && <WorkspaceAccountChip />}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Google Meet"
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-slate-600 dark:text-[#c4c7c5] flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!hasToken ? (
          <WorkspaceAuthGate
            icon={<Video className="w-7 h-7" />}
            iconBgClass="bg-teal-100 dark:bg-teal-500/15 text-teal-600 dark:text-teal-300"
            title="Connect Google Meet"
            description="Sign in with your Google account to manage Google Meet spaces inside Friday."
            capabilities={[
              'Create instant Google Meet rooms and share links',
              'Browse recent meeting conference records',
              'Update meeting access settings with confirmation',
            ]}
            error={authError}
            isConnecting={isConnecting}
            onConnect={() => void handleConnect()}
          />
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain mobile-scroll p-4 sm:p-6 space-y-5 max-w-4xl w-full mx-auto">
            {notice && (
              <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
                <span>{error}</span>
                <button type="button" onClick={() => void loadRecords()} className="underline font-semibold shrink-0">
                  Retry
                </button>
              </div>
            )}

            {/* Create Instant Space */}
            <div className="p-4 sm:p-5 rounded-3xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Create a meeting space</h3>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={createAccess}
                  onChange={(e) => setCreateAccess(e.target.value as GoogleMeetAccessType)}
                  className="px-3 py-2 rounded-xl bg-white dark:bg-[#1e1f20] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none"
                >
                  <option value="OPEN">Open (anyone with link)</option>
                  <option value="TRUSTED">Trusted (organization &amp; invited)</option>
                  <option value="RESTRICTED">Restricted (host approves)</option>
                </select>
                <button
                  type="button"
                  onClick={() => void handleCreateSpace()}
                  disabled={isCreating}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                >
                  {isCreating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>New Google Meet</span>
                </button>
              </div>
            </div>

            {/* Lookup Space */}
            <form
              onSubmit={handleLookup}
              className="p-4 rounded-3xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-2"
            >
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="Look up by meeting code (e.g., abc-defg-hij)"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-[#1e1f20] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-teal-500"
                />
              </div>
              <button
                type="submit"
                disabled={!lookupCode.trim() || isLookingUp}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 dark:text-slate-950 text-white text-xs font-semibold disabled:opacity-50 transition"
              >
                {isLookingUp ? 'Looking up...' : 'Find Space'}
              </button>
            </form>

            {/* Active Space Details */}
            {activeSpace && (
              <div className="p-4 sm:p-5 rounded-3xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-500/30 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-teal-700 dark:text-teal-300">Active Meeting Space</div>
                    <div className="text-base font-semibold font-mono text-slate-900 dark:text-white">
                      {activeSpace.meetingCode || activeSpace.name}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-[#c4c7c5] break-all">{activeSpace.meetingUri}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void copyUri(activeSpace.meetingUri)}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#282a2c] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-[#c4c7c5] inline-flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                    {(() => {
                      const safeUrl = safeExternalUrl(activeSpace.meetingUri);
                      if (!safeUrl) return null;
                      return (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Join</span>
                        </a>
                      );
                    })()}
                    {onSendToChat && (
                      <button
                        type="button"
                        onClick={() =>
                          onSendToChat(
                            `Please draft a short meeting invite message with this Google Meet link:\n${activeSpace.meetingUri}`
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#282a2c] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-[#c4c7c5] inline-flex items-center gap-1.5"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Ask Friday</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-teal-200/70 dark:border-teal-500/20">
                  <span className="text-[11px] text-slate-600 dark:text-[#c4c7c5]">Access setting:</span>
                  {(['OPEN', 'TRUSTED', 'RESTRICTED'] as GoogleMeetAccessType[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        if (mode !== activeSpace.accessType) setPendingAccess(mode);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                        activeSpace.accessType === mode
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white dark:bg-[#1e1f20] text-slate-700 dark:text-[#c4c7c5] border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Recent Conference Records */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent meetings</h3>
                <button
                  type="button"
                  onClick={() => void loadRecords()}
                  disabled={isLoadingRecords}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-xs text-slate-600 dark:text-[#c4c7c5] inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingRecords ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
              {isLoadingRecords && records.length === 0 ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-14 rounded-2xl bg-slate-100 dark:bg-white/5 animate-pulse" />
                  ))}
                </div>
              ) : records.length === 0 ? (
                <div className="p-6 rounded-2xl border border-dashed border-slate-200 dark:border-white/10 text-center text-xs text-slate-500 dark:text-[#8e918f]">
                  No recent Google Meet conference records found.
                </div>
              ) : (
                <div className="space-y-2">
                  {records.map((rec) => (
                    <div
                      key={rec.name}
                      className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {rec.space || rec.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#8e918f]">
                          {rec.startTime ? new Date(rec.startTime).toLocaleString() : 'Start time unavailable'}
                          {rec.endTime ? ` — ${new Date(rec.endTime).toLocaleTimeString()}` : ''}
                        </div>
                      </div>
                      {rec.space && (
                        <button
                          type="button"
                          onClick={() => {
                            setLookupCode(rec.space || '');
                            void getGoogleMeetSpace(rec.space || '').then(setActiveSpace).catch(() => {});
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#282a2c] border border-slate-200 dark:border-white/10 text-[11px] font-medium text-slate-700 dark:text-[#c4c7c5]"
                        >
                          Open Space
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {activeSpace && pendingAccess && (
        <WorkspaceConfirmDialog
          title="Update Google Meet access?"
          description={`Change access setting for "${activeSpace.meetingCode || activeSpace.name}" from ${activeSpace.accessType || 'default'} to ${pendingAccess}?`}
          confirmLabel="Update Setting"
          isBusy={isMutating}
          onCancel={() => setPendingAccess(null)}
          onConfirm={() => void handleConfirmAccessUpdate()}
        />
      )}
    </div>
  );
};
