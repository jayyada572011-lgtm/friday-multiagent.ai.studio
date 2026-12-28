import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  FileText,
  Loader2,
  MessageSquare,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  createGoogleDoc,
  deleteGoogleDoc,
  formatWorkspaceAuthError,
  hasLiveGoogleOAuthToken,
  listGoogleDocs,
  readGoogleDoc,
  replaceGoogleDocContent,
  signInWithGoogleForDocs,
  type FriendlyAuthError,
  type GoogleDocContent,
  type GoogleDocSummary,
} from '../lib/googleWorkspace';
import { safeExternalUrl } from '../lib/safeUrl';
import { WorkspaceAccountChip, WorkspaceAuthGate } from './WorkspaceAuthGate';

interface GoogleDocsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendDocToChat?: (prompt: string) => void;
  initialQuery?: string;
}

type ConfirmAction =
  | { kind: 'update'; doc: GoogleDocSummary; nextText: string }
  | { kind: 'delete'; doc: GoogleDocSummary }
  | null;

export const GoogleDocsModal: React.FC<GoogleDocsModalProps> = ({
  isOpen,
  onClose,
  onSendDocToChat,
  initialQuery = '',
}) => {
  const [hasToken, setHasToken] = useState<boolean>(() => hasLiveGoogleOAuthToken('docs'));
  const [isConnecting, setIsConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | FriendlyAuthError | null>(null);

  const [docs, setDocs] = useState<GoogleDocSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedDoc, setSelectedDoc] = useState<GoogleDocSummary | null>(null);
  const [docContent, setDocContent] = useState<GoogleDocContent | null>(null);
  const [draftText, setDraftText] = useState('');
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [isMutating, setIsMutating] = useState(false);

  const loadDocs = useCallback(async (query = '') => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const items = await listGoogleDocs(query);
      setDocs(items);
      setHasToken(true);
    } catch (err: any) {
      const msg = String(err?.message || 'Unable to load Google Docs.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') {
        setHasToken(false);
        setDocs([]);
        setSelectedDoc(null);
        setDocContent(null);
        setAuthError(
          msg === 'AUTH_EXPIRED'
            ? 'Your Google session expired. Please sign in again to access Google Docs.'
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
    const live = hasLiveGoogleOAuthToken('docs');
    setHasToken(live);
    setAuthError(null);
    setStatusNotice(null);
    const nextQuery = initialQuery.trim();
    if (nextQuery) setSearchQuery(nextQuery);
    if (live) {
      void loadDocs(nextQuery || searchQuery);
    }
  }, [isOpen, initialQuery, loadDocs]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmAction) {
          setConfirmAction(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, confirmAction, onClose]);

  if (!isOpen) return null;

  const handleGoogleConnect = async () => {
    setIsConnecting(true);
    setAuthError(null);
    try {
      await signInWithGoogleForDocs('docs');
      setHasToken(true);
      await loadDocs(searchQuery);
    } catch (err: any) {
      setAuthError(formatWorkspaceAuthError(err));
    } finally {
      setIsConnecting(false);
    }
  };

  const handleOpenDoc = async (doc: GoogleDocSummary) => {
    setSelectedDoc(doc);
    setDocContent(null);
    setDraftText('');
    setDocError(null);
    setStatusNotice(null);
    setIsLoadingDoc(true);
    try {
      const content = await readGoogleDoc(doc.id);
      setDocContent(content);
      setDraftText(content.text);
    } catch (err: any) {
      const msg = String(err?.message || 'Could not open this document.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') {
        setHasToken(false);
        setAuthError('Your Google session expired. Please sign in again.');
      } else {
        setDocError(msg);
      }
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const handleCreateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isCreating) return;
    setIsCreating(true);
    setListError(null);
    setStatusNotice(null);
    try {
      const created = await createGoogleDoc(newTitle.trim(), newBody);
      setShowCreateForm(false);
      setNewTitle('');
      setNewBody('');
      await loadDocs(searchQuery);
      setStatusNotice(`Created "${created.name}" in Google Docs.`);
      await handleOpenDoc(created);
    } catch (err: any) {
      const msg = String(err?.message || 'Failed to create Google Doc.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') {
        setHasToken(false);
      } else {
        setListError(msg);
      }
    } finally {
      setIsCreating(false);
    }
  };

  const handleConfirmExecute = async () => {
    if (!confirmAction || isMutating) return;
    setIsMutating(true);
    setDocError(null);
    setListError(null);
    setStatusNotice(null);
    try {
      if (confirmAction.kind === 'update') {
        const updated = await replaceGoogleDocContent(confirmAction.doc.id, confirmAction.nextText);
        setDocContent(updated);
        setDraftText(updated.text);
        setStatusNotice(`Saved changes to "${updated.title}".`);
      } else if (confirmAction.kind === 'delete') {
        await deleteGoogleDoc(confirmAction.doc.id);
        setDocs((prev) => prev.filter((d) => d.id !== confirmAction.doc.id));
        if (selectedDoc?.id === confirmAction.doc.id) {
          setSelectedDoc(null);
          setDocContent(null);
          setDraftText('');
        }
        setStatusNotice(`Deleted "${confirmAction.doc.name}" from Google Drive.`);
      }
      setConfirmAction(null);
    } catch (err: any) {
      const msg = String(err?.message || 'Operation failed.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') {
        setHasToken(false);
        setConfirmAction(null);
      } else {
        setDocError(msg);
        setConfirmAction(null);
      }
    } finally {
      setIsMutating(false);
    }
  };

  const hasUnsavedChanges = Boolean(docContent && draftText !== docContent.text);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#000000] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-docs-modal-title"
    >
      <div className="w-full h-[100dvh] bg-white dark:bg-[#000000] flex flex-col overflow-hidden pt-safe pb-safe">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0b0c10] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center text-blue-600 dark:text-[#a8c7fa] shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="google-docs-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-white truncate"
              >
                Google Docs
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8e918f] truncate">
                Browse, create, read, and edit your real Google Docs documents
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasToken && <WorkspaceAccountChip />}
            {hasToken && (
              <button
                type="button"
                onClick={() => setShowCreateForm((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>New Doc</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Google Docs"
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-slate-600 dark:text-[#c4c7c5] flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!hasToken ? (
          <WorkspaceAuthGate
            icon={<FileText className="w-7 h-7" />}
            iconBgClass="bg-blue-100 dark:bg-blue-500/15 text-blue-600 dark:text-[#a8c7fa]"
            title="Connect Google Docs"
            description="Sign in with your Google account to work directly with your documents inside Friday."
            capabilities={[
              'Browse and search documents from Google Drive',
              'Create new docs and pull text directly into chat',
              'Edit or delete documents only with your confirmation',
            ]}
            error={authError}
            isConnecting={isConnecting}
            onConnect={() => void handleGoogleConnect()}
          />
        ) : (
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            {/* Sidebar: Search + Document List */}
            <div className="w-full lg:w-80 xl:w-96 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/10 flex flex-col min-h-0 max-h-[42dvh] lg:max-h-none shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadDocs(searchQuery);
                }}
                className="p-3 border-b border-slate-200 dark:border-white/10 flex items-center gap-2 shrink-0"
              >
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search documents..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-blue-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void loadDocs(searchQuery)}
                  disabled={isLoadingList}
                  aria-label="Refresh documents"
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-slate-600 dark:text-[#c4c7c5] transition"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingList ? 'animate-spin' : ''}`} />
                </button>
              </form>

              {showCreateForm && (
                <form
                  onSubmit={handleCreateDoc}
                  className="p-3 border-b border-slate-200 dark:border-white/10 bg-blue-50/50 dark:bg-blue-950/20 space-y-2 shrink-0"
                >
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="New document title"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-blue-500"
                  />
                  <textarea
                    rows={2}
                    value={newBody}
                    onChange={(e) => setNewBody(e.target.value)}
                    placeholder="Optional starting text..."
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-blue-500 resize-none"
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
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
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
                    <button
                      type="button"
                      onClick={() => void loadDocs(searchQuery)}
                      className="underline font-semibold"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {isLoadingList && docs.length === 0 ? (
                  <div className="p-2 space-y-2">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="h-14 rounded-2xl bg-slate-100 dark:bg-white/5 animate-pulse"
                      />
                    ))}
                  </div>
                ) : docs.length === 0 && !listError ? (
                  <div className="p-6 text-center space-y-2">
                    <FileText className="w-8 h-8 mx-auto text-slate-300 dark:text-white/20" />
                    <div className="text-xs font-medium text-slate-700 dark:text-[#c4c7c5]">
                      No Google Docs found
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-[#8e918f]">
                      {searchQuery.trim()
                        ? 'Try another search term or create a new document.'
                        : 'Create your first document to get started.'}
                    </p>
                  </div>
                ) : (
                  docs.map((doc) => {
                    const active = selectedDoc?.id === doc.id;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => void handleOpenDoc(doc)}
                        className={`w-full text-left p-3 rounded-2xl border transition flex items-start gap-2.5 ${
                          active
                            ? 'bg-blue-50 dark:bg-blue-500/15 border-blue-300 dark:border-blue-400/40'
                            : 'bg-transparent hover:bg-slate-50 dark:hover:bg-white/5 border-transparent'
                        }`}
                      >
                        <FileText className="w-4 h-4 text-blue-600 dark:text-[#a8c7fa] shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {doc.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-[#8e918f] truncate">
                            {doc.modifiedTime
                              ? `Updated ${new Date(doc.modifiedTime).toLocaleDateString()}`
                              : 'Google Document'}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Editor Panel */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-white dark:bg-[#1e1f20]">
              {statusNotice && (
                <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2 shrink-0">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{statusNotice}</span>
                </div>
              )}

              {!selectedDoc ? (
                <div className="flex-1 flex items-center justify-center p-8 text-center">
                  <div className="max-w-sm space-y-2">
                    <FileText className="w-10 h-10 mx-auto text-slate-300 dark:text-white/20" />
                    <h3 className="text-sm font-semibold text-slate-800 dark:text-white">
                      Select a Google Doc
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-[#8e918f]">
                      Choose any document on the left to read, edit, or send to Friday chat.
                    </p>
                  </div>
                </div>
              ) : isLoadingDoc ? (
                <div className="flex-1 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-[#8e918f]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading document...</span>
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-4 gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                        {docContent?.title || selectedDoc.name}
                      </h3>
                      {hasUnsavedChanges && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-400">
                          Unsaved changes
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(() => {
                        const safeUrl = safeExternalUrl(selectedDoc.webViewLink);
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
                      {onSendDocToChat && docContent && (
                        <button
                          type="button"
                          onClick={() =>
                            onSendDocToChat(
                              `Please summarize and suggest improvements for my Google Doc "${docContent.title}":\n\n${draftText.slice(0, 6000)}`
                            )
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-xs font-medium text-slate-700 dark:text-[#c4c7c5] inline-flex items-center gap-1.5 transition"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Ask Friday</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!hasUnsavedChanges || isMutating}
                        onClick={() =>
                          setConfirmAction({
                            kind: 'update',
                            doc: selectedDoc,
                            nextText: draftText,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={() => setConfirmAction({ kind: 'delete', doc: selectedDoc })}
                        aria-label={`Delete ${selectedDoc.name}`}
                        className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {docError && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 shrink-0">
                      {docError}
                    </div>
                  )}

                  <textarea
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    placeholder="This document is currently empty. Type here to add content..."
                    className="flex-1 min-h-0 w-full p-4 rounded-2xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-[#e3e3e3] leading-relaxed outline-none focus:border-blue-500 resize-none overflow-y-auto overscroll-contain mobile-scroll"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mandatory Confirmation Dialog for Update / Delete */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="max-w-sm w-full rounded-3xl bg-white dark:bg-[#222429] border border-slate-200 dark:border-white/10 p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  confirmAction.kind === 'delete'
                    ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    : 'bg-blue-100 dark:bg-blue-500/15 text-blue-600 dark:text-[#a8c7fa]'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {confirmAction.kind === 'delete'
                    ? 'Delete Google Doc?'
                    : 'Update Google Doc?'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-[#c4c7c5] leading-relaxed">
                  {confirmAction.kind === 'delete'
                    ? `Delete "${confirmAction.doc.name}" from Google Drive? This action cannot be undone from the app.`
                    : `Replace the contents of "${confirmAction.doc.name}" with your edited text?`}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isMutating}
                onClick={() => setConfirmAction(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-[#c4c7c5] hover:bg-slate-100 dark:hover:bg-white/10 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={() => void handleConfirmExecute()}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 transition disabled:opacity-60 ${
                  confirmAction.kind === 'delete'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {isMutating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {confirmAction.kind === 'delete' ? 'Delete' : 'Confirm Update'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
