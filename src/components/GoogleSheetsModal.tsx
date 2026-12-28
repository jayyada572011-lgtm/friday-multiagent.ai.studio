import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sheet,
  Trash2,
  X,
} from 'lucide-react';
import {
  createGoogleSpreadsheet,
  deleteGoogleSpreadsheet,
  formatWorkspaceAuthError,
  getGoogleSpreadsheetMeta,
  hasLiveGoogleOAuthToken,
  listGoogleSpreadsheets,
  readGoogleSheetValues,
  signInWithGoogleForDocs,
  updateGoogleSheetValues,
  type FriendlyAuthError,
  type GoogleSheetSummary,
  type GoogleSpreadsheetMeta,
} from '../lib/googleWorkspace';
import { safeExternalUrl } from '../lib/safeUrl';
import { WorkspaceAccountChip, WorkspaceAuthGate, WorkspaceConfirmDialog } from './WorkspaceAuthGate';

interface GoogleSheetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendToChat?: (prompt: string) => void;
  initialQuery?: string;
}

type ConfirmAction =
  | { kind: 'update'; sheet: GoogleSheetSummary; tabTitle: string; rows: string[][] }
  | { kind: 'delete'; sheet: GoogleSheetSummary }
  | null;

export const GoogleSheetsModal: React.FC<GoogleSheetsModalProps> = ({
  isOpen,
  onClose,
  onSendToChat,
  initialQuery = '',
}) => {
  const [hasToken, setHasToken] = useState(() => hasLiveGoogleOAuthToken('sheets'));
  const [isConnecting, setIsConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | FriendlyAuthError | null>(null);

  const [sheets, setSheets] = useState<GoogleSheetSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedSheet, setSelectedSheet] = useState<GoogleSheetSummary | null>(null);
  const [meta, setMeta] = useState<GoogleSpreadsheetMeta | null>(null);
  const [activeTabTitle, setActiveTabTitle] = useState('');
  const [rows, setRows] = useState<string[][]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isLoadingGrid, setIsLoadingGrid] = useState(false);
  const [gridError, setGridError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTabName, setNewTabName] = useState('Data');
  const [newHeaders, setNewHeaders] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [isMutating, setIsMutating] = useState(false);

  const loadSheets = useCallback(async (query = '') => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const items = await listGoogleSpreadsheets(query);
      setSheets(items);
      setHasToken(true);
    } catch (err: any) {
      const msg = String(err?.message || 'Unable to load Google Sheets.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') {
        setHasToken(false);
        setSheets([]);
        setSelectedSheet(null);
        setMeta(null);
        setRows([]);
        setAuthError(
          msg === 'AUTH_EXPIRED'
            ? 'Your Google session expired. Please sign in again to access Google Sheets.'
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
    const live = hasLiveGoogleOAuthToken('sheets');
    setHasToken(live);
    setAuthError(null);
    setStatusNotice(null);
    const nextQuery = initialQuery.trim();
    if (nextQuery) setSearchQuery(nextQuery);
    if (live) void loadSheets(nextQuery || searchQuery);
  }, [isOpen, initialQuery, loadSheets]);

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
      await signInWithGoogleForDocs('sheets');
      setHasToken(true);
      await loadSheets(searchQuery);
    } catch (err: any) {
      setAuthError(formatWorkspaceAuthError(err));
    } finally {
      setIsConnecting(false);
    }
  };

  const loadTabValues = async (spreadsheetId: string, tabTitle: string) => {
    setIsLoadingGrid(true);
    setGridError(null);
    setHasUnsavedChanges(false);
    try {
      const vals = await readGoogleSheetValues(spreadsheetId, tabTitle, 'A1:L40');
      setRows(vals);
      setActiveTabTitle(tabTitle);
    } catch (err: any) {
      const msg = String(err?.message || 'Could not load sheet values.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') setHasToken(false);
      else setGridError(msg);
    } finally {
      setIsLoadingGrid(false);
    }
  };

  const handleOpenSheet = async (sheet: GoogleSheetSummary) => {
    setSelectedSheet(sheet);
    setMeta(null);
    setActiveTabTitle('');
    setRows([]);
    setGridError(null);
    setStatusNotice(null);
    setIsLoadingGrid(true);
    try {
      const info = await getGoogleSpreadsheetMeta(sheet.id);
      setMeta(info);
      const firstTab = info.sheets[0]?.title;
      if (firstTab) {
        await loadTabValues(sheet.id, firstTab);
      } else {
        setIsLoadingGrid(false);
      }
    } catch (err: any) {
      const msg = String(err?.message || 'Could not load spreadsheet.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') {
        setHasToken(false);
        setAuthError('Your Google session expired. Please sign in again.');
      } else {
        setGridError(msg);
      }
      setIsLoadingGrid(false);
    }
  };

  const handleCreateSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isCreating) return;
    setIsCreating(true);
    setListError(null);
    try {
      const headers = newHeaders
        .split(',')
        .map((h) => h.trim())
        .filter(Boolean);
      const created = await createGoogleSpreadsheet(newTitle.trim(), newTabName.trim() || 'Data', headers);
      setShowCreateForm(false);
      setNewTitle('');
      setNewTabName('Data');
      setNewHeaders('');
      await loadSheets(searchQuery);
      setStatusNotice(`Created "${created.name}" in Google Sheets.`);
      await handleOpenSheet(created);
    } catch (err: any) {
      const msg = String(err?.message || 'Could not create spreadsheet.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') setHasToken(false);
      else setListError(msg);
    } finally {
      setIsCreating(false);
    }
  };

  const colCount = Math.max(3, ...rows.map((r) => r.length));

  const handleCellChange = (rIdx: number, cIdx: number, value: string) => {
    setRows((prev) => {
      const next = prev.map((r) => [...r]);
      while (next.length <= rIdx) next.push([]);
      while (next[rIdx].length < colCount) next[rIdx].push('');
      next[rIdx][cIdx] = value;
      return next;
    });
    setHasUnsavedChanges(true);
  };

  const handleAddRow = () => {
    setRows((prev) => [...prev, Array.from({ length: colCount }, () => '')]);
    setHasUnsavedChanges(true);
  };

  const handleConfirmExecute = async () => {
    if (!confirmAction || isMutating) return;
    setIsMutating(true);
    setGridError(null);
    setStatusNotice(null);
    try {
      if (confirmAction.kind === 'update') {
        await updateGoogleSheetValues(confirmAction.sheet.id, confirmAction.tabTitle, confirmAction.rows, 'A1');
        setHasUnsavedChanges(false);
        setStatusNotice(`Saved changes to tab "${confirmAction.tabTitle}".`);
      } else if (confirmAction.kind === 'delete') {
        await deleteGoogleSpreadsheet(confirmAction.sheet.id);
        setSheets((prev) => prev.filter((s) => s.id !== confirmAction.sheet.id));
        if (selectedSheet?.id === confirmAction.sheet.id) {
          setSelectedSheet(null);
          setMeta(null);
          setRows([]);
        }
        setStatusNotice(`Deleted "${confirmAction.sheet.name}" from Google Drive.`);
      }
      setConfirmAction(null);
    } catch (err: any) {
      const msg = String(err?.message || 'Operation failed.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') setHasToken(false);
      else setGridError(msg);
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
      aria-labelledby="google-sheets-modal-title"
    >
      <div className="w-full h-[100dvh] bg-white dark:bg-[#1e1f20] flex flex-col overflow-hidden pt-safe pb-safe">
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 flex items-center justify-center text-emerald-600 dark:text-emerald-300 shrink-0">
              <Sheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="google-sheets-modal-title" className="text-base font-semibold text-slate-900 dark:text-white truncate">
                Google Sheets
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8e918f] truncate">
                Browse spreadsheets, switch tabs dynamically, and edit cells
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasToken && <WorkspaceAccountChip />}
            {hasToken && (
              <button
                type="button"
                onClick={() => setShowCreateForm((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Sheet</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Google Sheets"
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-slate-600 dark:text-[#c4c7c5] flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!hasToken ? (
          <WorkspaceAuthGate
            icon={<Sheet className="w-7 h-7" />}
            iconBgClass="bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
            title="Connect Google Sheets"
            description="Sign in with your Google account to view and update your spreadsheets inside Friday."
            capabilities={[
              'Browse spreadsheets and switch across tabs',
              'Send rows and tables directly into chat',
              'Create sheets and save cell edits with confirmation',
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
                  void loadSheets(searchQuery);
                }}
                className="p-3 border-b border-slate-200 dark:border-white/10 flex items-center gap-2 shrink-0"
              >
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search spreadsheets..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void loadSheets(searchQuery)}
                  disabled={isLoadingList}
                  aria-label="Refresh spreadsheets"
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-slate-600 dark:text-[#c4c7c5] transition"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingList ? 'animate-spin' : ''}`} />
                </button>
              </form>

              {showCreateForm && (
                <form
                  onSubmit={handleCreateSheet}
                  className="p-3 border-b border-slate-200 dark:border-white/10 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-2 shrink-0"
                >
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Spreadsheet title"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                  />
                  <input
                    type="text"
                    value={newTabName}
                    onChange={(e) => setNewTabName(e.target.value)}
                    placeholder="First tab name (e.g., Expenses)"
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                  />
                  <input
                    type="text"
                    value={newHeaders}
                    onChange={(e) => setNewHeaders(e.target.value)}
                    placeholder="Optional headers (comma-separated)"
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="px-2.5 py-1.5 rounded-lg text-xs text-slate-600 dark:text-[#c4c7c5]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!newTitle.trim() || isCreating}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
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
                    <button type="button" onClick={() => void loadSheets(searchQuery)} className="underline font-semibold">
                      Retry
                    </button>
                  </div>
                )}
                {isLoadingList && sheets.length === 0 ? (
                  <div className="p-2 space-y-2">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="h-14 rounded-2xl bg-slate-100 dark:bg-white/5 animate-pulse" />
                    ))}
                  </div>
                ) : sheets.length === 0 && !listError ? (
                  <div className="p-6 text-center space-y-2">
                    <Sheet className="w-8 h-8 mx-auto text-slate-300 dark:text-white/20" />
                    <div className="text-xs font-medium text-slate-700 dark:text-[#c4c7c5]">No spreadsheets found</div>
                    <p className="text-[11px] text-slate-500 dark:text-[#8e918f]">
                      Create a spreadsheet or try another search term.
                    </p>
                  </div>
                ) : (
                  sheets.map((sheet) => {
                    const active = selectedSheet?.id === sheet.id;
                    return (
                      <button
                        key={sheet.id}
                        type="button"
                        onClick={() => void handleOpenSheet(sheet)}
                        className={`w-full text-left p-3 rounded-2xl border transition flex items-start gap-2.5 ${
                          active
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-400/40'
                            : 'bg-transparent hover:bg-slate-50 dark:hover:bg-white/5 border-transparent'
                        }`}
                      >
                        <Sheet className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{sheet.name}</div>
                          <div className="text-[11px] text-slate-500 dark:text-[#8e918f] truncate">
                            {sheet.modifiedTime ? `Updated ${new Date(sheet.modifiedTime).toLocaleDateString()}` : 'Google Sheets'}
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

              {!selectedSheet ? (
                <div className="flex-1 flex items-center justify-center p-8 text-center">
                  <div className="max-w-sm space-y-2">
                    <Sheet className="w-10 h-10 mx-auto text-slate-300 dark:text-white/20" />
                    <h3 className="text-sm font-semibold text-slate-800 dark:text-white">Select a spreadsheet</h3>
                    <p className="text-xs text-slate-500 dark:text-[#8e918f]">
                      Pick a spreadsheet on the left to browse its tabs, edit cell values, or ask Friday to analyze rows.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-4 gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                        {meta?.title || selectedSheet.name}
                      </h3>
                      {hasUnsavedChanges && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-400">Unsaved changes</p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(() => {
                        const safeUrl = safeExternalUrl(selectedSheet.webViewLink);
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
                      {onSendToChat && activeTabTitle && (
                        <button
                          type="button"
                          onClick={() => {
                            const csv = rows.map((r) => r.join(', ')).join('\n');
                            onSendToChat(
                              `Please analyze the "${activeTabTitle}" tab of my Google Sheet "${meta?.title || selectedSheet.name}":\n\n${csv.slice(0, 6000)}`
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
                        onClick={handleAddRow}
                        disabled={!activeTabTitle || isLoadingGrid}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-xs font-medium text-slate-700 dark:text-[#c4c7c5] inline-flex items-center gap-1 transition disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Row</span>
                      </button>
                      <button
                        type="button"
                        disabled={!hasUnsavedChanges || !activeTabTitle || isMutating}
                        onClick={() =>
                          setConfirmAction({
                            kind: 'update',
                            sheet: selectedSheet,
                            tabTitle: activeTabTitle,
                            rows,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'delete', sheet: selectedSheet })}
                        aria-label={`Delete ${selectedSheet.name}`}
                        className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {meta && meta.sheets.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 pb-1">
                      {meta.sheets.map((tab) => (
                        <button
                          key={tab.sheetId}
                          type="button"
                          onClick={() => void loadTabValues(selectedSheet.id, tab.title)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition border ${
                            activeTabTitle === tab.title
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 dark:bg-[#131314] text-slate-700 dark:text-[#c4c7c5] border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5'
                          }`}
                        >
                          {tab.title}
                        </button>
                      ))}
                    </div>
                  )}

                  {gridError && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 shrink-0">
                      {gridError}
                    </div>
                  )}

                  {isLoadingGrid ? (
                    <div className="flex-1 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-[#8e918f]">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading sheet data...</span>
                    </div>
                  ) : rows.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
                      <p className="text-xs text-slate-500 dark:text-[#8e918f]">
                        No values in range A1:L40 on &ldquo;{activeTabTitle}&rdquo;.
                      </p>
                      <button
                        type="button"
                        onClick={handleAddRow}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add first row</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex-1 min-h-0 overflow-auto overscroll-contain mobile-scroll rounded-2xl border border-slate-200 dark:border-white/10">
                      <table className="min-w-full border-collapse text-xs">
                        <tbody>
                          {rows.map((row, rIdx) => (
                            <tr key={rIdx} className={rIdx === 0 ? 'bg-slate-100 dark:bg-[#282a2c]' : 'bg-white dark:bg-[#131314]'}>
                              <td className="px-2 py-1.5 border border-slate-200 dark:border-white/10 text-[10px] font-mono text-slate-400 select-none w-8 text-center">
                                {rIdx + 1}
                              </td>
                              {Array.from({ length: colCount }).map((_, cIdx) => (
                                <td key={cIdx} className="border border-slate-200 dark:border-white/10 p-0 min-w-[110px]">
                                  <input
                                    type="text"
                                    value={row[cIdx] ?? ''}
                                    onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                                    className={`w-full px-2.5 py-1.5 bg-transparent outline-none focus:bg-emerald-50 dark:focus:bg-emerald-500/10 text-slate-900 dark:text-[#e3e3e3] ${
                                      rIdx === 0 ? 'font-semibold' : ''
                                    }`}
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {confirmAction && (
        <WorkspaceConfirmDialog
          title={confirmAction.kind === 'delete' ? 'Delete spreadsheet?' : 'Save spreadsheet changes?'}
          description={
            confirmAction.kind === 'delete'
              ? `Delete "${confirmAction.sheet.name}" from Google Drive? This action cannot be undone from the app.`
              : `Overwrite cells starting at A1 on tab "${confirmAction.tabTitle}" in "${confirmAction.sheet.name}" with ${confirmAction.rows.length} row(s)?`
          }
          confirmLabel={confirmAction.kind === 'delete' ? 'Delete' : 'Confirm Save'}
          tone={confirmAction.kind === 'delete' ? 'danger' : 'primary'}
          isBusy={isMutating}
          onCancel={() => setConfirmAction(null)}
          onConfirm={() => void handleConfirmExecute()}
        />
      )}
    </div>
  );
};
