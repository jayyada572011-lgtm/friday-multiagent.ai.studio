import React, { useState, useRef, useEffect } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Loader2,
  Mail,
  Presentation,
  Sheet,
  LayoutGrid,
} from 'lucide-react';
import type { GroundingSource } from '../data/fridayData';
import type { ActiveToolModal } from './ToolModals';
import {
  createGoogleDoc,
  createGoogleSpreadsheet,
  createStyledGoogleDeck,
  formatWorkspaceAuthError,
  hasLiveGoogleOAuthToken,
  saveFileToGoogleDrive,
  signInWithGoogleForDocs,
  updateGoogleSheetValues,
  type WorkspaceServiceKey,
} from '../lib/googleWorkspace';
import {
  deriveSmartWorkspaceTitle,
  extractSheetRowsFromMarkdown,
  stripMarkdownForDoc,
} from '../lib/workspaceExport';
import {
  downloadExcelCsv,
  downloadMarkdownFile,
  downloadPowerPointPptx,
  downloadProfessionalPdf,
  downloadWordDocument,
  parseStructuredDeck,
  type DeckThemeId,
} from '../lib/documentGenerator';
import { detectDocumentOutputIntent } from '../lib/chatCommandRouter';
import { safeExternalUrl } from '../lib/safeUrl';
import { WorkspaceConfirmDialog } from './WorkspaceAuthGate';

interface ChatWorkspaceActionsProps {
  promptText: string;
  answerText: string;
  sources?: GroundingSource[];
  onOpenModal?: (modal: Exclude<ActiveToolModal, null>) => void;
}

type GoogleTarget = 'docs' | 'sheets' | 'slides' | 'drive';

export const ChatWorkspaceActions: React.FC<ChatWorkspaceActionsProps> = ({
  promptText,
  answerText,
  sources,
  onOpenModal,
}) => {
  const [pendingTarget, setPendingTarget] = useState<GoogleTarget | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [selectedTheme, setSelectedTheme] = useState<DeckThemeId>('midnight');
  const [status, setStatus] = useState<{
    kind: 'ok' | 'err';
    text: string;
    url?: string | null;
  } | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showMore) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMore(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [showMore]);

  if (!answerText || answerText.trim().length < 20) return null;

  const title = deriveSmartWorkspaceTitle(promptText, answerText);
  const requestedFormat = detectDocumentOutputIntent(promptText);

  const labelMap: Record<GoogleTarget, { name: string; service: WorkspaceServiceKey }> = {
    docs: { name: 'Google Doc', service: 'docs' },
    sheets: { name: 'Google Sheet', service: 'sheets' },
    slides: { name: 'Google Slides deck', service: 'slides' },
    drive: { name: 'Google Drive file', service: 'docs' },
  };

  const handleDownloadPptx = async (theme: DeckThemeId = selectedTheme) => {
    setIsBusy(true);
    setBusyLabel('Building PPTX…');
    setStatus(null);
    setShowMore(false);
    try {
      const filename = await downloadPowerPointPptx({
        promptText,
        answerText,
        title,
        sources,
        theme,
      });
      setStatus({ kind: 'ok', text: `Downloaded ${filename}` });
    } catch (err: any) {
      setStatus({ kind: 'err', text: err?.message || 'Could not generate PPTX.' });
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const handleDownloadPdf = async (theme: DeckThemeId = selectedTheme) => {
    setIsBusy(true);
    setBusyLabel('Building PDF…');
    setStatus(null);
    setShowMore(false);
    try {
      const filename = await downloadProfessionalPdf({
        promptText,
        answerText,
        title,
        sources,
        theme,
      });
      setStatus({ kind: 'ok', text: `Downloaded ${filename}` });
    } catch (err: any) {
      setStatus({ kind: 'err', text: err?.message || 'Could not generate PDF.' });
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const handleDownloadWord = () => {
    setShowMore(false);
    try {
      const filename = downloadWordDocument({ promptText, answerText, title, sources });
      setStatus({ kind: 'ok', text: `Downloaded ${filename}` });
    } catch (err: any) {
      setStatus({ kind: 'err', text: err?.message || 'Could not generate Word document.' });
    }
  };

  const handleDownloadCsv = () => {
    setShowMore(false);
    try {
      const filename = downloadExcelCsv({ promptText, answerText, title });
      setStatus({ kind: 'ok', text: `Downloaded ${filename}` });
    } catch (err: any) {
      setStatus({ kind: 'err', text: err?.message || 'Could not generate CSV file.' });
    }
  };

  const handleDownloadMd = () => {
    setShowMore(false);
    try {
      const filename = downloadMarkdownFile({ promptText, answerText, title, sources });
      setStatus({ kind: 'ok', text: `Downloaded ${filename}` });
    } catch (err: any) {
      setStatus({ kind: 'err', text: err?.message || 'Could not generate Markdown file.' });
    }
  };

  const handleEmailDraft = () => {
    setShowMore(false);
    const body = stripMarkdownForDoc(answerText).slice(0, 1600);
    const mailUrl = `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(
      title
    )}&body=${encodeURIComponent(body)}`;
    const link = document.createElement('a');
    link.href = mailUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setStatus({ kind: 'ok', text: 'Opened Gmail draft composer' });
  };

  const handleConfirmGoogleExport = async () => {
    if (!pendingTarget) return;
    const target = pendingTarget;
    setIsBusy(true);
    setBusyLabel(`Saving to Google…`);
    setStatus(null);
    try {
      const serviceNeeded = labelMap[target].service;
      if (!hasLiveGoogleOAuthToken(serviceNeeded)) {
        await signInWithGoogleForDocs(serviceNeeded);
      }
      if (target === 'docs') {
        const plain = stripMarkdownForDoc(answerText);
        const created = await createGoogleDoc(title, plain);
        setStatus({
          kind: 'ok',
          text: `Saved to Google Docs: ${created.name}`,
          url: safeExternalUrl(created.webViewLink),
        });
      } else if (target === 'sheets') {
        const rows = extractSheetRowsFromMarkdown(answerText);
        const header = rows[0] || ['Section', 'Details'];
        const created = await createGoogleSpreadsheet(title, 'Executive Data', header);
        if (rows.length > 1) {
          await updateGoogleSheetValues(created.id, 'Executive Data', rows.slice(1), 'A2');
        }
        setStatus({
          kind: 'ok',
          text: `Saved to Google Sheets: ${created.name}`,
          url: safeExternalUrl(created.webViewLink),
        });
      } else if (target === 'drive') {
        const plain = stripMarkdownForDoc(answerText);
        const saved = await saveFileToGoogleDrive({
          name: `${title.replace(/\s+/g, '-')}.txt`,
          content: plain,
          mimeType: 'text/plain',
        });
        setStatus({
          kind: 'ok',
          text: hasLiveGoogleOAuthToken('docs')
            ? `Saved to Google Drive`
            : `Downloaded for Google Drive upload`,
          url: safeExternalUrl(saved.webViewLink),
        });
      } else {
        const deck = parseStructuredDeck(promptText, answerText, title);
        const created = await createStyledGoogleDeck({
          title: deck.title,
          subtitle: deck.subtitle,
          slides: deck.slides,
          sources,
        });
        setStatus({
          kind: 'ok',
          text: `Created styled Slides deck (${deck.slides.length + 1} slides)`,
          url: safeExternalUrl(created.webViewLink),
        });
      }
      setPendingTarget(null);
    } catch (err) {
      const friendly = formatWorkspaceAuthError(err);
      const rawMsg = String((err as any)?.message || '');
      const text =
        rawMsg &&
        !rawMsg.toLowerCase().includes('firebase:') &&
        !rawMsg.toLowerCase().includes('popup') &&
        !rawMsg.toLowerCase().includes('auth/')
          ? rawMsg
          : friendly.message;
      setStatus({ kind: 'err', text });
      setPendingTarget(null);
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const highlightClass = (fmt: 'pptx' | 'pdf' | 'doc' | 'sheet') =>
    requestedFormat === fmt
      ? 'font-semibold text-sky-600 dark:text-sky-400 underline underline-offset-4'
      : '';

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-slate-400 dark:text-[#8e918f]">
      {/* Direct Downloadable Executive Formats */}
      <button
        type="button"
        disabled={isBusy}
        onClick={() => void handleDownloadPptx()}
        className={`hover:text-amber-600 dark:hover:text-amber-400 inline-flex items-center gap-1 transition disabled:opacity-40 ${highlightClass(
          'pptx'
        )}`}
        title="Download real PowerPoint (.pptx) presentation"
      >
        <Presentation className="w-3.5 h-3.5" />
        <span>PPTX</span>
      </button>

      <button
        type="button"
        disabled={isBusy}
        onClick={() => void handleDownloadPdf()}
        className={`hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center gap-1 transition disabled:opacity-40 ${highlightClass(
          'pdf'
        )}`}
        title="Download executive PDF report"
      >
        <FileDown className="w-3.5 h-3.5" />
        <span>PDF</span>
      </button>

      <span className="text-slate-300 dark:text-white/15 select-none" aria-hidden="true">
        |
      </span>

      {/* Live Google Apps Creation */}
      <button
        type="button"
        disabled={isBusy}
        onClick={() => setPendingTarget('slides')}
        className="hover:text-amber-600 dark:hover:text-amber-400 inline-flex items-center gap-1 transition disabled:opacity-40"
        title="Create styled executive Google Slides deck"
      >
        <Presentation className="w-3.5 h-3.5" />
        <span>Slides</span>
      </button>

      <button
        type="button"
        disabled={isBusy}
        onClick={() => setPendingTarget('docs')}
        className={`hover:text-sky-600 dark:hover:text-sky-400 inline-flex items-center gap-1 transition disabled:opacity-40 ${highlightClass(
          'doc'
        )}`}
        title="Save as a new Google Doc"
      >
        <FileText className="w-3.5 h-3.5" />
        <span>Doc</span>
      </button>

      <button
        type="button"
        disabled={isBusy}
        onClick={() => setPendingTarget('sheets')}
        className={`hover:text-emerald-600 dark:hover:text-emerald-400 inline-flex items-center gap-1 transition disabled:opacity-40 ${highlightClass(
          'sheet'
        )}`}
        title="Save structured data to a new Google Sheet"
      >
        <Sheet className="w-3.5 h-3.5" />
        <span>Sheet</span>
      </button>

      {/* Subtle More Dropdown for Word / CSV / Drive / Gmail / Apps Hub */}
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => setShowMore((v) => !v)}
          className="hover:text-slate-700 dark:hover:text-slate-200 inline-flex items-center gap-0.5 transition disabled:opacity-40"
          aria-expanded={showMore}
        >
          <span>More</span>
          <ChevronDown className="w-3 h-3" />
        </button>

        {showMore && (
          <div className="absolute left-0 bottom-full mb-2 z-40 w-52 max-h-80 overflow-y-auto rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161820] shadow-xl py-1.5 text-xs text-slate-700 dark:text-slate-200">
            <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-slate-400">
              Deck & PDF Style
            </div>
            <div className="px-2.5 pb-1.5 flex items-center gap-1">
              {(
                [
                  { id: 'midnight', label: 'Navy' },
                  { id: 'indigo', label: 'Indigo' },
                  { id: 'minimal', label: 'Clean' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTheme(t.id)}
                  className={`flex-1 py-1 rounded-md text-[10px] font-medium transition ${
                    selectedTheme === t.id
                      ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                      : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-500'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="my-1 border-t border-slate-100 dark:border-white/10" />
            <button
              type="button"
              onClick={handleDownloadWord}
              className="w-full px-3 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2"
            >
              <FileText className="w-3.5 h-3.5 text-sky-500" />
              <span>Word Doc (.doc)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="w-full px-3 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
              <span>Excel / CSV (.csv)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMd}
              className="w-full px-3 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2"
            >
              <Download className="w-3.5 h-3.5 text-slate-400" />
              <span>Markdown (.md)</span>
            </button>
            <div className="my-1 border-t border-slate-100 dark:border-white/10" />
            <button
              type="button"
              onClick={() => {
                setShowMore(false);
                setPendingTarget('drive');
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2"
            >
              <HardDrive className="w-3.5 h-3.5 text-blue-500" />
              <span>Save to Google Drive</span>
            </button>
            <button
              type="button"
              onClick={handleEmailDraft}
              className="w-full px-3 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2"
            >
              <Mail className="w-3.5 h-3.5 text-rose-500" />
              <span>Draft in Gmail</span>
            </button>
            {onOpenModal && (
              <button
                type="button"
                onClick={() => {
                  setShowMore(false);
                  onOpenModal('connected-apps');
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-indigo-500" />
                <span>Manage All Google Apps</span>
              </button>
            )}
          </div>
        )}
      </div>

      {isBusy && !pendingTarget && (
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
          <Loader2 className="w-3 h-3 animate-spin" />
          <span>{busyLabel || 'Working…'}</span>
        </span>
      )}

      {status && (
        <span
          role="status"
          className={`inline-flex items-center gap-1.5 text-[11px] ${
            status.kind === 'ok'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {status.kind === 'ok' && <CheckCircle2 className="w-3 h-3 shrink-0" />}
          <span className="truncate max-w-[240px]">{status.text}</span>
          {status.url && (
            <a
              href={status.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-medium inline-flex items-center gap-0.5 shrink-0"
            >
              <span>Open</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
        </span>
      )}

      {pendingTarget && (
        <WorkspaceConfirmDialog
          title={`Create ${labelMap[pendingTarget].name}?`}
          description={`Friday will create a new ${labelMap[pendingTarget].name} titled "${title}" in your Google account using this full answer. You will be asked to sign in if not connected yet.`}
          confirmLabel={`Create ${labelMap[pendingTarget].name.replace('Google ', '')}`}
          isBusy={isBusy}
          onCancel={() => {
            if (!isBusy) setPendingTarget(null);
          }}
          onConfirm={() => void handleConfirmGoogleExport()}
        />
      )}
    </div>
  );
};
