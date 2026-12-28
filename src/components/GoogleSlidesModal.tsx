import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquare,
  Plus,
  Presentation,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  addSlideToPresentation,
  createGooglePresentation,
  deleteGooglePresentation,
  formatWorkspaceAuthError,
  hasLiveGoogleOAuthToken,
  listGooglePresentations,
  readGooglePresentation,
  signInWithGoogleForDocs,
  type FriendlyAuthError,
  type GooglePresentationDetail,
  type GoogleSlideSummary,
} from '../lib/googleWorkspace';
import { safeExternalUrl } from '../lib/safeUrl';
import { WorkspaceAccountChip, WorkspaceAuthGate, WorkspaceConfirmDialog } from './WorkspaceAuthGate';

interface GoogleSlidesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendToChat?: (prompt: string) => void;
  initialQuery?: string;
}

type ConfirmAction =
  | { kind: 'add-slide'; deck: GoogleSlideSummary; heading: string; body: string }
  | { kind: 'delete'; deck: GoogleSlideSummary }
  | null;

export const GoogleSlidesModal: React.FC<GoogleSlidesModalProps> = ({
  isOpen,
  onClose,
  onSendToChat,
  initialQuery = '',
}) => {
  const [hasToken, setHasToken] = useState(() => hasLiveGoogleOAuthToken('slides'));
  const [isConnecting, setIsConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | FriendlyAuthError | null>(null);

  const [decks, setDecks] = useState<GoogleSlideSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedDeck, setSelectedDeck] = useState<GoogleSlideSummary | null>(null);
  const [detail, setDetail] = useState<GooglePresentationDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const [showAddSlide, setShowAddSlide] = useState(false);
  const [slideHeading, setSlideHeading] = useState('');
  const [slideBody, setSlideBody] = useState('');

  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [isMutating, setIsMutating] = useState(false);

  const loadDecks = useCallback(async (query = '') => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const items = await listGooglePresentations(query);
      setDecks(items);
      setHasToken(true);
    } catch (err: any) {
      const msg = String(err?.message || 'Unable to load Google Slides.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') {
        setHasToken(false);
        setDecks([]);
        setSelectedDeck(null);
        setDetail(null);
        setAuthError(
          msg === 'AUTH_EXPIRED'
            ? 'Your Google session expired. Please sign in again to access Google Slides.'
            : null
        );
      } else {
        setListError(msg);
      }
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const live = hasLiveGoogleOAuthToken('slides');
    setHasToken(live);
    setAuthError(null);
    setStatusNotice(null);
    const nextQuery = initialQuery.trim();
    if (nextQuery) setSearchQuery(nextQuery);
    if (live) void loadDecks(nextQuery || searchQuery);
  }, [isOpen, initialQuery, loadDecks]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmAction) setConfirmAction(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, confirmAction, onClose]);

  if (!isOpen) return null;

  const handleConnect = async () => {
    setIsConnecting(true);
    setAuthError(null);
    try {
      await signInWithGoogleForDocs('slides');
      setHasToken(true);
      await loadDecks(searchQuery);
    } catch (err: any) {
      setAuthError(formatWorkspaceAuthError(err));
    } finally {
      setIsConnecting(false);
    }
  };

  const handleOpenDeck = async (deck: GoogleSlideSummary) => {
    setSelectedDeck(deck);
    setDetail(null);
    setDetailError(null);
    setStatusNotice(null);
    setShowAddSlide(false);
    setIsLoadingDetail(true);
    try {
      const data = await readGooglePresentation(deck.id);
      setDetail(data);
    } catch (err: any) {
      const msg = String(err?.message || 'Could not load presentation.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') {
        setHasToken(false);
        setAuthError('Your Google session expired. Please sign in again.');
      } else {
        setDetailError(msg);
      }
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleCreateDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isCreating) return;
    setIsCreating(true);
    setListError(null);
    try {
      const created = await createGooglePresentation(newTitle.trim());
      setShowCreateForm(false);
      setNewTitle('');
      await loadDecks(searchQuery);
      setStatusNotice(`Created "${created.name}" in Google Slides.`);
      await handleOpenDeck(created);
    } catch (err: any) {
      const msg = String(err?.message || 'Could not create presentation.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') setHasToken(false);
      else setListError(msg);
    } finally {
      setIsCreating(false);
    }
  };

  const handleConfirmExecute = async () => {
    if (!confirmAction || isMutating) return;
    setIsMutating(true);
    setDetailError(null);
    setStatusNotice(null);
    try {
      if (confirmAction.kind === 'add-slide') {
        const updated = await addSlideToPresentation(
          confirmAction.deck.id,
          confirmAction.heading,
          confirmAction.body
        );
        setDetail(updated);
        setShowAddSlide(false);
        setSlideHeading('');
        setSlideBody('');
        setStatusNotice(`Added a new slide to "${updated.title}".`);
      } else if (confirmAction.kind === 'delete') {
        await deleteGooglePresentation(confirmAction.deck.id);
        setDecks((prev) => prev.filter((d) => d.id !== confirmAction.deck.id));
        if (selectedDeck?.id === confirmAction.deck.id) {
          setSelectedDeck(null);
          setDetail(null);
        }
        setStatusNotice(`Deleted "${confirmAction.deck.name}" from Google Drive.`);
      }
      setConfirmAction(null);
    } catch (err: any) {
      const msg = String(err?.message || 'Operation failed.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') setHasToken(false);
      else setDetailError(msg);
      setConfirmAction(null);
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#1e1f20] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-slides-modal-title"
    >
      <div className="w-full h-[100dvh] bg-white dark:bg-[#1e1f20] flex flex-col overflow-hidden pt-safe pb-safe">
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-500/15 flex items-center justify-center text-amber-600 dark:text-amber-300 shrink-0">
              <Presentation className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="google-slides-modal-title" className="text-base font-semibold text-slate-900 dark:text-white truncate">
                Google Slides
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8e918f] truncate">
                Browse presentations, inspect slide text, and add new slides
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasToken && <WorkspaceAccountChip />}
            {hasToken && (
              <button
                type="button"
                onClick={() => setShowCreateForm((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Deck</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Google Slides"
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-slate-600 dark:text-[#c4c7c5] flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!hasToken ? (
          <WorkspaceAuthGate
            icon={<Presentation className="w-7 h-7" />}
            iconBgClass="bg-amber-100 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300"
            title="Connect Google Slides"
            description="Sign in with your Google account to work directly with your presentations inside Friday."
            capabilities={[
              'Browse presentations and search by title',
              'Read slide text directly into chat',
              'Create decks and add slides with confirmation',
            ]}
            error={authError}
            isConnecting={isConnecting}
            onConnect={() => void handleConnect()}
          />
        ) : (
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            <div className="w-full lg:w-80 xl:w-96 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/10 flex flex-col min-h-0 max-h-[40dvh] lg:max-h-none shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadDecks(searchQuery);
                }}
                className="p-3 border-b border-slate-200 dark:border-white/10 flex items-center gap-2 shrink-0"
              >
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search presentations..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void loadDecks(searchQuery)}
                  disabled={isLoadingList}
                  aria-label="Refresh presentations"
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-slate-600 dark:text-[#c4c7c5] transition"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingList ? 'animate-spin' : ''}`} />
                </button>
              </form>

              {showCreateForm && (
                <form
                  onSubmit={handleCreateDeck}
                  className="p-3 border-b border-slate-200 dark:border-white/10 bg-amber-50/60 dark:bg-amber-950/20 space-y-2 shrink-0"
                >
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="New presentation title"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="px-2.5 py-1.5 rounded-lg text-xs text-slate-600 dark:text-[#c4c7c5] hover:bg-slate-100 dark:hover:bg-white/10"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!newTitle.trim() || isCreating}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      {isCreating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Create</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain mobile-scroll p-2 space-y-1">
                {listError && (
                  <div className="m-1 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 space-y-2">
                    <div>{listError}</div>
                    <button type="button" onClick={() => void loadDecks(searchQuery)} className="underline font-semibold">
                      Retry
                    </button>
                  </div>
                )}
                {isLoadingList && decks.length === 0 ? (
                  <div className="p-2 space-y-2">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="h-14 rounded-2xl bg-slate-100 dark:bg-white/5 animate-pulse" />
                    ))}
                  </div>
                ) : decks.length === 0 && !listError ? (
                  <div className="p-6 text-center space-y-2">
                    <Presentation className="w-8 h-8 mx-auto text-slate-300 dark:text-white/20" />
                    <div className="text-xs font-medium text-slate-700 dark:text-[#c4c7c5]">No presentations found</div>
                    <p className="text-[11px] text-slate-500 dark:text-[#8e918f]">
                      Create a new deck or adjust your search query.
                    </p>
                  </div>
                ) : (
                  decks.map((deck) => {
                    const active = selectedDeck?.id === deck.id;
                    return (
                      <button
                        key={deck.id}
                        type="button"
                        onClick={() => void handleOpenDeck(deck)}
                        className={`w-full text-left p-3 rounded-2xl border transition flex items-start gap-2.5 ${
                          active
                            ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-400/40'
                            : 'bg-transparent hover:bg-slate-50 dark:hover:bg-white/5 border-transparent'
                        }`}
                      >
                        <Presentation className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{deck.name}</div>
                          <div className="text-[11px] text-slate-500 dark:text-[#8e918f] truncate">
                            {deck.modifiedTime ? `Updated ${new Date(deck.modifiedTime).toLocaleDateString()}` : 'Google Slides'}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-white dark:bg-[#1e1f20]">
              {statusNotice && (
                <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2 shrink-0">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{statusNotice}</span>
                </div>
              )}

              {!selectedDeck ? (
                <div className="flex-1 flex items-center justify-center p-8 text-center">
                  <div className="max-w-sm space-y-2">
                    <Presentation className="w-10 h-10 mx-auto text-slate-300 dark:text-white/20" />
                    <h3 className="text-sm font-semibold text-slate-800 dark:text-white">Select a presentation</h3>
                    <p className="text-xs text-slate-500 dark:text-[#8e918f]">
                      Choose a deck on the left to review slides, add a new slide, or ask Friday to summarize it.
                    </p>
                  </div>
                </div>
              ) : isLoadingDetail ? (
                <div className="flex-1 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-[#8e918f]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading slides...</span>
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-4 gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                        {detail?.title || selectedDeck.name}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-[#8e918f]">
                        {detail ? `${detail.slides.length} slide${detail.slides.length === 1 ? '' : 's'}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(() => {
                        const safeUrl = safeExternalUrl(selectedDeck.webViewLink);
                        if (!safeUrl) return null;
                        return (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-xs font-medium text-slate-700 dark:text-[#c4c7c5] inline-flex items-center gap-1.5 transition"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Open</span>
                          </a>
                        );
                      })()}
                      {onSendToChat && detail && (
                        <button
                          type="button"
                          onClick={() => {
                            const textSummary = detail.slides
                              .map((s) => `Slide ${s.index}: ${s.texts.join(' | ') || '(empty)'}`)
                              .join('\n');
                            onSendToChat(
                              `Please review and summarize my Google Slides deck "${detail.title}":\n\n${textSummary.slice(0, 6000)}`
                            );
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-xs font-medium text-slate-700 dark:text-[#c4c7c5] inline-flex items-center gap-1.5 transition"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Ask Friday</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowAddSlide((v) => !v)}
                        className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Slide</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'delete', deck: selectedDeck })}
                        aria-label={`Delete ${selectedDeck.name}`}
                        className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {detailError && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 shrink-0">
                      {detailError}
                    </div>
                  )}

                  {showAddSlide && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!selectedDeck) return;
                        setConfirmAction({
                          kind: 'add-slide',
                          deck: selectedDeck,
                          heading: slideHeading,
                          body: slideBody,
                        });
                      }}
                      className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-500/30 space-y-2.5 shrink-0"
                    >
                      <input
                        type="text"
                        value={slideHeading}
                        onChange={(e) => setSlideHeading(e.target.value)}
                        placeholder="Slide heading"
                        required
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500"
                      />
                      <textarea
                        rows={3}
                        value={slideBody}
                        onChange={(e) => setSlideBody(e.target.value)}
                        placeholder="Slide body text (optional)"
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500 resize-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddSlide(false)}
                          className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-[#c4c7c5]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={!slideHeading.trim()}
                          className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold"
                        >
                          Review &amp; Add Slide
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain mobile-scroll space-y-3 pr-1">
                    {detail && detail.slides.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500 dark:text-[#8e918f]">
                        This presentation has no slides yet.
                      </div>
                    ) : (
                      detail?.slides.map((slide) => (
                        <div
                          key={slide.objectId}
                          className="p-4 rounded-2xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 space-y-2"
                        >
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-300">
                            Slide {slide.index}
                          </div>
                          {slide.texts.length === 0 ? (
                            <p className="text-xs italic text-slate-400 dark:text-[#8e918f]">No text elements on this slide.</p>
                          ) : (
                            slide.texts.map((txt, i) => (
                              <p key={i} className="text-sm text-slate-800 dark:text-[#e3e3e3] whitespace-pre-wrap leading-relaxed">
                                {txt}
                              </p>
                            ))
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {confirmAction && (
        <WorkspaceConfirmDialog
          title={confirmAction.kind === 'delete' ? 'Delete presentation?' : 'Add slide to presentation?'}
          description={
            confirmAction.kind === 'delete'
              ? `Delete "${confirmAction.deck.name}" from Google Drive? This action cannot be undone from the app.`
              : `Append a new slide titled "${confirmAction.heading.trim()}" to "${confirmAction.deck.name}"?`
          }
          confirmLabel={confirmAction.kind === 'delete' ? 'Delete' : 'Add Slide'}
          tone={confirmAction.kind === 'delete' ? 'danger' : 'primary'}
          isBusy={isMutating}
          onCancel={() => setConfirmAction(null)}
          onConfirm={() => void handleConfirmExecute()}
        />
      )}
    </div>
  );
};
