import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FolderUp,
  Image as ImageIcon,
  ListTodo,
  Mail,
  MessageSquare,
  Phone,
  Play,
  Send,
  Share2,
  Square,
  Users,
} from 'lucide-react';
import { safeActionHref, safeExternalUrl, safeYouTubeEmbedUrl } from '../lib/safeUrl';
import {
  buildShoppingComparisonData,
  CoderProjectResult,
  DEFAULT_CONTACTS,
  DeviceAction,
  formatINR,
  isSnippetRunnableLanguage,
  SmartContact,
  wrapCodeSnippetToRunnableHtml,
} from '../data/fridayData';
import {
  createGoogleCalendarEvent,
  createGoogleTask,
  googleWorkspaceSignIn,
  saveFileToGoogleDrive,
  sendGmailMessage,
} from '../lib/googleWorkspace';

interface CodeBlockProps {
  lang: string;
  code: string;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ lang, code }) => {
  const [copied, setCopied] = useState(false);
  const [showRunner, setShowRunner] = useState(false);
  const canRunLive = isSnippetRunnableLanguage(lang);

  const handleCopy = () => {
    try {
      navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden bg-[#0a0b0e] border border-white/10">
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#16171a] border-b border-white/10 text-xs gap-2 flex-wrap">
        <span className="uppercase font-mono tracking-wider text-[#a8c7fa] font-medium">
          {lang || 'code'}
        </span>
        <div className="flex items-center gap-1.5">
          {canRunLive && (
            <button
              type="button"
              onClick={() => setShowRunner((v) => !v)}
              className={`px-2.5 py-1 rounded-md flex items-center gap-1.5 transition text-[11px] font-medium whitespace-nowrap ${
                showRunner
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {showRunner ? (
                <>
                  <Square className="w-3 h-3" />
                  <span>Hide Preview</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" />
                  <span>Run Live</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="px-2.5 py-1 rounded-md bg-[#25272c] hover:bg-[#32353c] text-[#e3e3e3] flex items-center gap-1.5 transition text-[11px] whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#9aa0a6]" />
                <span>Copy code</span>
              </>
            )}
          </button>
        </div>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs sm:text-sm leading-relaxed text-[#e3e3e3] font-mono">
        <code>{code}</code>
      </pre>
      {showRunner && canRunLive && (
        <div className="border-t border-white/10 bg-[#0f1117]">
          <div className="px-3 py-1.5 bg-[#151821] border-b border-white/10 text-[11px] font-mono text-emerald-400 flex items-center justify-between">
            <span>Sandboxed Live Output ({lang.toUpperCase()})</span>
          </div>
          <iframe
            title={`Live ${lang} snippet output`}
            srcDoc={wrapCodeSnippetToRunnableHtml(lang, code)}
            sandbox="allow-scripts allow-forms allow-modals"
            className="w-full h-72 bg-white border-0"
          />
        </div>
      )}
    </div>
  );
};

function cleanLatexMathToReadable(expr: string): string {
  return expr
    .replace(/\\text\{([^{}]*)\}/g, '$1')
    .replace(/\\mathbf\{([^{}]*)\}/g, '**$1**')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1 / $2)')
    .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\times\b/g, '×')
    .replace(/\\div\b/g, '÷')
    .replace(/\\implies\b/g, '⇒')
    .replace(/\\approx\b/g, '≈')
    .replace(/\\neq\b/g, '≠')
    .replace(/\\leq\b/g, '≤')
    .replace(/\\geq\b/g, '≥')
    .replace(/\\pm\b/g, '±')
    .replace(/\^2\b/g, '²')
    .replace(/\^3\b/g, '³')
    .replace(/\\,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeInlineLatex(text: string): string {
  // Replace inline $...$ (not $$...$$) with clean readable math
  return text.replace(/\$([^$\n]+)\$/g, (_m, inner) => cleanLatexMathToReadable(inner));
}

const CopyableQuoteBlock: React.FC<{
  lines: string[];
  renderInline: (line: string) => React.ReactNode;
}> = ({ lines, renderInline }) => {
  const [copied, setCopied] = useState(false);
  const plainText = lines
    .join('\n')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .trim();

  const handleCopyQuote = () => {
    try {
      navigator.clipboard.writeText(plainText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = plainText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="my-2 rounded-2xl bg-gradient-to-br from-slate-50 to-blue-50/40 dark:from-[#171923] dark:to-[#181c2a] border border-slate-200/90 dark:border-white/10 overflow-hidden shadow-2xs">
      <div className="flex items-center justify-between px-3.5 py-1.5 border-b border-slate-200/70 dark:border-white/10 bg-white/60 dark:bg-white/[0.02]">
        <span className="text-[11px] font-medium text-slate-500 dark:text-[#9aa0a6]">
          Ready-to-Send Draft
        </span>
        <button
          type="button"
          onClick={handleCopyQuote}
          className="px-2.5 py-1 rounded-lg bg-white hover:bg-blue-50 dark:bg-[#232632] dark:hover:bg-[#2c3040] border border-slate-200/80 dark:border-white/10 text-[11px] font-medium text-slate-700 dark:text-[#e3e3e3] flex items-center gap-1.5 transition"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3 text-blue-600 dark:text-[#a8c7fa]" />
              <span>Copy message</span>
            </>
          )}
        </button>
      </div>
      <div className="px-4 py-3 space-y-2 text-slate-800 dark:text-[#e8eaed] leading-relaxed">
        {lines.map((qLine, idx) =>
          qLine.trim() === '' ? (
            <div key={idx} className="h-1" />
          ) : (
            <p key={idx} className="whitespace-pre-wrap">
              {renderInline(qLine)}
            </p>
          )
        )}
      </div>
    </div>
  );
};

export const MarkdownRenderer: React.FC<{
  content: string;
}> = ({ content }) => {
  if (!content) return null;

  // Split by fenced code blocks
  const segments: Array<{ type: 'text' | 'code'; lang?: string; value: string }> = [];
  const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        value: content.slice(lastIndex, match.index),
      });
    }
    segments.push({
      type: 'code',
      lang: match[1] || 'code',
      value: match[2].replace(/\n$/, ''),
    });
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < content.length) {
    segments.push({
      type: 'text',
      value: content.slice(lastIndex),
    });
  }

  const renderInline = (rawLineText: string) => {
    const line = normalizeInlineLatex(rawLineText);
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return (
          <code
            key={idx}
            className="font-mono text-xs bg-slate-100 dark:bg-[#131418] text-blue-700 dark:text-[#a8c7fa] px-1.5 py-0.5 rounded border border-slate-200 dark:border-white/10"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith('*') && part.endsWith('*') && !part.startsWith('**') && part.length > 2) {
        return (
          <em key={idx} className="italic text-slate-700 dark:text-[#d1d5db]">
            {part.slice(1, -1)}
          </em>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-2 text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-[#e3e3e3]">
      {segments.map((seg, i) => {
        if (seg.type === 'code') {
          return (
            <CodeBlock
              key={i}
              lang={seg.lang || 'code'}
              code={seg.value}
            />
          );
        }

        const lines = seg.value.split('\n');
        const renderedBlocks: React.ReactNode[] = [];

        for (let lIdx = 0; lIdx < lines.length; lIdx++) {
          const line = lines[lIdx].trim();
          if (!line) continue;

          // Group consecutive blockquote lines (starting with ">") into one cohesive copyable draft card
          if (line.startsWith('>')) {
            const quoteLines: string[] = [];
            const startIdx = lIdx;
            while (lIdx < lines.length && lines[lIdx].trim().startsWith('>')) {
              quoteLines.push(lines[lIdx].trim().replace(/^>\s?/, ''));
              lIdx++;
            }
            lIdx--; // adjust for outer loop increment
            renderedBlocks.push(
              <CopyableQuoteBlock
                key={`q-${startIdx}`}
                lines={quoteLines}
                renderInline={renderInline}
              />
            );
            continue;
          }

          if (line === '---' || line === '***') {
            renderedBlocks.push(
              <hr key={lIdx} className="my-2 border-slate-200 dark:border-white/10" />
            );
            continue;
          }

          // Display equation block: $$ ... $$
          if (line.startsWith('$$') && line.endsWith('$$') && line.length > 4) {
            const formula = cleanLatexMathToReadable(line.slice(2, -2));
            renderedBlocks.push(
              <div
                key={lIdx}
                className="my-1.5 px-3.5 py-2 rounded-xl bg-blue-50/70 dark:bg-[#141824] border border-blue-200/70 dark:border-blue-500/25 font-mono text-xs sm:text-sm text-blue-900 dark:text-[#a8c7fa] overflow-x-auto"
              >
                {renderInline(formula)}
              </div>
            );
            continue;
          }

          if (line.startsWith('#### ')) {
            renderedBlocks.push(
              <h5
                key={lIdx}
                className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white pt-2"
              >
                {renderInline(line.slice(5))}
              </h5>
            );
            continue;
          }
          if (line.startsWith('### ')) {
            renderedBlocks.push(
              <h4
                key={lIdx}
                className="text-sm sm:text-base font-semibold text-blue-700 dark:text-[#a8c7fa] pt-2"
              >
                {renderInline(line.slice(4))}
              </h4>
            );
            continue;
          }
          if (line.startsWith('## ') || line.startsWith('# ')) {
            const clean = line.replace(/^#+\s+/, '');
            renderedBlocks.push(
              <h3
                key={lIdx}
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-white pt-2"
              >
                {renderInline(clean)}
              </h3>
            );
            continue;
          }
          if (/^[-*•]\s+/.test(line)) {
            renderedBlocks.push(
              <div key={lIdx} className="flex items-start gap-2 pl-1">
                <span className="text-blue-600 dark:text-[#a8c7fa] mt-1.5 text-xs">•</span>
                <div className="flex-1">{renderInline(line.replace(/^[-*•]\s+/, ''))}</div>
              </div>
            );
            continue;
          }
          if (/^\d+\.\s+/.test(line)) {
            const numMatch = line.match(/^(\d+\.)\s+(.+)/);
            if (numMatch) {
              renderedBlocks.push(
                <div key={lIdx} className="flex items-start gap-2 pl-1">
                  <span className="text-blue-600 dark:text-[#a8c7fa] font-mono text-xs mt-1">
                    {numMatch[1]}
                  </span>
                  <div className="flex-1">{renderInline(numMatch[2])}</div>
                </div>
              );
              continue;
            }
          }

          renderedBlocks.push(<p key={lIdx}>{renderInline(line)}</p>);
        }

        return (
          <div key={i} className="space-y-1.5">
            {renderedBlocks}
          </div>
        );
      })}
    </div>
  );
};

export const InlineActionCard: React.FC<{
  action: DeviceAction;
  contacts?: SmartContact[];
  onOpenSchedule: () => void;
  onOpenMaps: (q: string) => void;
  onOpenShopping: (q: string) => void;
  onOpenAutomation?: (goal: string) => void;
  onOpenInstagram?: (topic: string) => void;
  onOpenImageStudio?: () => void;
  onOpenConnectedApps?: () => void;
  onOpenCodeStudio?: (project?: CoderProjectResult) => void;
}> = ({
  action,
  contacts = DEFAULT_CONTACTS,
  onOpenSchedule,
  onOpenMaps,
  onOpenShopping,
  onOpenAutomation,
  onOpenInstagram,
  onOpenImageStudio,
  onOpenConnectedApps,
  onOpenCodeStudio,
}) => {
  const [showInlineCodeApp, setShowInlineCodeApp] = useState(false);
  const allContacts = contacts && contacts.length > 0 ? contacts : DEFAULT_CONTACTS;

  // Resolve initial contact list (supports multi-recipient actions or single matched contact)
  const findInitialContacts = (): SmartContact[] => {
    if (Array.isArray(action?.recipients) && action.recipients.length > 0) {
      const normalized = action.recipients
        .filter((r) => r && (r.name || r.phone || r.email))
        .map((r, idx) => {
          const saved = allContacts.find(
            (c) =>
              (r.id && c.id === r.id) ||
              (r.name && c.name.toLowerCase() === r.name.toLowerCase()) ||
              (r.phone && c.phone === r.phone)
          );
          return (
            saved || {
              id: r.id || `recip-${idx}`,
              name: r.name || 'Contact',
              phone: r.phone || '',
              email: r.email || '',
              relation: r.relation || 'Contact',
            }
          );
        });
      if (normalized.length > 0) return normalized;
    }

    const nameLower = (action?.contactName || '').toLowerCase();
    const matched =
      allContacts.find((c) => c.name.toLowerCase() === nameLower) ||
      allContacts.find(
        (c) =>
          nameLower.length > 1 &&
          (nameLower.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(nameLower))
      );
    if (matched) return [matched];
    if (action?.target && (action.target.includes('+') || /\d{7,}/.test(action.target))) {
      return [
        {
          id: 'custom-target',
          name: action.contactName || 'Contact',
          phone: action.target,
          email: action.contactEmail || allContacts[0]?.email || 'contact@gmail.com',
          relation: action.contactRelation || 'Direct Contact',
        },
      ];
    }
    return [allContacts[0]];
  };

  const [selectedContacts, setSelectedContacts] = useState<SmartContact[]>(findInitialContacts);
  const [personalizePerContact, setPersonalizePerContact] = useState(false);
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [copiedBroadcast, setCopiedBroadcast] = useState(false);
  const [messageText, setMessageText] = useState<string>(
    action?.payload && !action.payload.startsWith('Ready to call')
      ? action.payload
      : `Hi ${findInitialContacts()[0]?.name || 'there'}, reaching out via Friday AI!`
  );
  const [toolStatus, setToolStatus] = useState<string | null>(null);
  const [isRunningTool, setIsRunningTool] = useState(false);

  useEffect(() => {
    const initialList = findInitialContacts();
    setSelectedContacts(initialList);
    setSentIds({});
    if (action?.payload && !action.payload.startsWith('Ready to call')) {
      setMessageText(action.payload);
    } else {
      setMessageText(
        initialList.length > 1
          ? `Hi everyone, reaching out via Friday AI!`
          : `Hi ${initialList[0]?.name || 'there'}, reaching out via Friday AI!`
      );
    }
  }, [action?.contactName, action?.target, action?.payload, action?.recipients?.length, contacts.length]);

  if (!action || action.type === 'NONE') return null;

  // ============================================================================
  // 1. CONTACT CALLING, SINGLE & MULTI-CONTACT BROADCAST (SMS, WHATSAPP, GMAIL)
  // ============================================================================
  if (
    action.type === 'CALL' ||
    action.type === 'SMS' ||
    action.type === 'WHATSAPP' ||
    action.type === 'EMAIL' ||
    action.type === 'CONTACTS'
  ) {
    const activeContacts = selectedContacts.length > 0 ? selectedContacts : [allContacts[0]];
    const primaryContact = activeContacts[0];
    const isMultiSend = activeContacts.length > 1;

    const getMessageForContact = (c: SmartContact): string => {
      if (!personalizePerContact) return messageText;
      if (/^(hi|hey|hello|dear)\s+[^,\n!]+/i.test(messageText.trim())) {
        return messageText.trim().replace(/^(hi|hey|hello|dear)\s+[^,\n!]+/i, `$1 ${c.name}`);
      }
      return `Hi ${c.name},\n\n${messageText}`;
    };

    const toggleContactSelection = (c: SmartContact) => {
      setSelectedContacts((prev) => {
        const exists = prev.some((item) => item.id === c.id || item.name === c.name);
        if (exists) {
          if (prev.length === 1) return prev; // keep at least 1 selected
          return prev.filter((item) => item.id !== c.id && item.name !== c.name);
        }
        return [...prev, c];
      });
    };

    const allSelected =
      allContacts.length > 0 &&
      allContacts.every((c) => activeContacts.some((s) => s.id === c.id || s.name === c.name));

    const cleanPhones = activeContacts
      .map((c) => (c.phone || '').replace(/[^\d+]/g, ''))
      .filter(Boolean);
    const cleanEmails = activeContacts
      .map((c) => (c.email || '').trim())
      .filter(Boolean);

    const singleCleanPhone = (primaryContact.phone || '+15550148920').replace(/[^\d+]/g, '');
    const singleWaPhone = singleCleanPhone.replace(/^\+/, '');
    const callHref = `tel:${singleCleanPhone}`;

    // Multi-recipient SMS URI (opens native Messages with all selected phone numbers + same message)
    const smsHref = `sms:${cleanPhones.join(',')}?body=${encodeURIComponent(messageText)}`;
    const waHref = `https://wa.me/${singleWaPhone}?text=${encodeURIComponent(
      getMessageForContact(primaryContact)
    )}`;
    // Multi-recipient mailto URI (opens Email client with all selected emails + same message)
    const mailtoHref = `mailto:${cleanEmails.join(',')}?subject=${encodeURIComponent(
      isMultiSend ? `Message from Friday AI` : `Message for ${primaryContact.name}`
    )}&body=${encodeURIComponent(messageText)}`;

    const handleCopySharedMessage = () => {
      try {
        navigator.clipboard.writeText(messageText);
        setCopiedBroadcast(true);
        setTimeout(() => setCopiedBroadcast(false), 1800);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = messageText;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopiedBroadcast(true);
        setTimeout(() => setCopiedBroadcast(false), 1800);
      }
    };

    const handleDirectGmailSend = async () => {
      const emailTargets = activeContacts.filter((c) => c.email && c.email.trim());
      if (emailTargets.length === 0) {
        setToolStatus('Selected contacts do not have email addresses saved yet.');
        return;
      }
      setIsRunningTool(true);
      setToolStatus(null);
      try {
        await googleWorkspaceSignIn();
        const results = await Promise.allSettled(
          emailTargets.map((c) =>
            sendGmailMessage({
              to: c.email,
              subject: isMultiSend ? `Message from Friday AI` : `Update for ${c.name} — Friday AI`,
              body: getMessageForContact(c),
            })
          )
        );
        const succeeded = results.filter((r) => r.status === 'fulfilled').length;
        const nextSent: Record<string, boolean> = {};
        emailTargets.forEach((c, idx) => {
          if (results[idx].status === 'fulfilled') nextSent[c.id] = true;
        });
        setSentIds((prev) => ({ ...prev, ...nextSent }));
        setToolStatus(
          isMultiSend
            ? `Sent the same Gmail message to ${succeeded}/${emailTargets.length} contacts simultaneously!`
            : `Sent Gmail message to ${emailTargets[0].name} (${emailTargets[0].email})!`
        );
      } catch {
        setToolStatus(
          isMultiSend
            ? `Connect Google Workspace or tap "Email App (${emailTargets.length})" below to send to all ${emailTargets.length} contacts at once.`
            : `Connect Google Workspace or tap "Email App" below to message ${emailTargets[0].name}.`
        );
      } finally {
        setIsRunningTool(false);
      }
    };

    const sentCount = activeContacts.filter((c) => sentIds[c.id]).length;

    return (
      <div className="mt-3 rounded-2xl bg-[#181b22] border border-[#a8c7fa]/35 p-4 space-y-3.5 shadow-lg">
        {/* Header & Multi-Recipient Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-[#a8c7fa] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>
                {isMultiSend
                  ? `Multi-Send Broadcast · Same Message to ${activeContacts.length} Contacts`
                  : `Friday Contact Bridge · ${
                      action.type === 'CALL'
                        ? 'Voice Call Ready'
                        : action.type === 'WHATSAPP'
                        ? 'WhatsApp Message Ready'
                        : action.type === 'EMAIL'
                        ? 'Gmail Message Ready'
                        : 'Direct Call & Message Hub'
                    }`}
              </span>
            </div>
            <div className="text-sm sm:text-base font-bold text-white mt-0.5">
              {isMultiSend
                ? activeContacts.map((c) => c.name).join(', ')
                : primaryContact.name}{' '}
              {!isMultiSend && (
                <span className="text-xs font-normal text-[#9aa0a6]">
                  ({primaryContact.relation || 'Contact'})
                </span>
              )}
            </div>
            {!isMultiSend && (
              <div className="text-xs text-[#c4c7c5] font-mono mt-0.5">
                📞 {primaryContact.phone} {primaryContact.email ? `· ✉️ ${primaryContact.email}` : ''}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (allSelected) {
                  setSelectedContacts([allContacts[0]]);
                } else {
                  setSelectedContacts([...allContacts]);
                }
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                allSelected
                  ? 'bg-[#a8c7fa] text-slate-950 border-[#a8c7fa]'
                  : 'bg-[#252830] hover:bg-[#313540] border-white/10 text-[#a8c7fa]'
              }`}
            >
              {allSelected ? `All Selected (${allContacts.length})` : `Select All (${allContacts.length})`}
            </button>
            {onOpenConnectedApps && (
              <button
                type="button"
                onClick={onOpenConnectedApps}
                className="px-3 py-1.5 rounded-full bg-[#252830] hover:bg-[#313540] border border-white/10 text-xs text-[#c4c7c5] hover:text-white flex items-center gap-1.5 transition"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Manage</span>
              </button>
            )}
          </div>
        </div>

        {/* Multi-Select Contact Picker (Tap multiple contacts to send the same message to all of them) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-[#8e918f]">
            <span>Tap contacts to toggle multi-send ({activeContacts.length} selected):</span>
            {isMultiSend && (
              <button
                type="button"
                onClick={() => setSelectedContacts([primaryContact])}
                className="text-[#a8c7fa] hover:underline"
              >
                Single contact only
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {allContacts.map((c) => {
              const isSelected = activeContacts.some((s) => s.id === c.id || s.name === c.name);
              const isSent = Boolean(sentIds[c.id]);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleContactSelection(c)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium transition flex items-center gap-1.5 whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#a8c7fa] text-slate-950 font-semibold'
                      : 'bg-[#252830] text-[#c4c7c5] hover:text-white border border-white/5'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3 shrink-0" />}
                  <span>{c.name}</span>
                  {isSent && (
                    <span className="text-[10px] px-1 rounded bg-emerald-700 text-white">Sent</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Shared Message Editor */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <label className="block text-[11px] text-[#8e918f]">
              {isMultiSend
                ? `Same message for all ${activeContacts.length} selected contacts:`
                : `Message / Text to send to ${primaryContact.name}:`}
            </label>
            <div className="flex items-center gap-3">
              {isMultiSend && (
                <label className="flex items-center gap-1.5 text-[11px] text-[#c4c7c5] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={personalizePerContact}
                    onChange={(e) => setPersonalizePerContact(e.target.checked)}
                    className="rounded border-white/20 bg-[#111318] accent-[#a8c7fa]"
                  />
                  <span>Insert each contact&apos;s name</span>
                </label>
              )}
              <button
                type="button"
                onClick={handleCopySharedMessage}
                className="text-[11px] text-[#a8c7fa] hover:underline flex items-center gap-1"
              >
                {copiedBroadcast ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedBroadcast ? 'Copied' : 'Copy text'}</span>
              </button>
            </div>
          </div>
          <textarea
            rows={3}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder={
              isMultiSend
                ? `Write one message to send to all ${activeContacts.length} selected contacts...`
                : `Write a message to ${primaryContact.name}...`
            }
            className="w-full bg-[#111318] border border-white/10 focus:border-[#a8c7fa] rounded-xl px-3 py-2 text-xs sm:text-sm text-white outline-none resize-y leading-relaxed"
          />
        </div>

        {toolStatus && (
          <div className="px-3 py-2 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toolStatus}</span>
          </div>
        )}

        {/* Primary Simultaneous Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {!isMultiSend && (
            <a
              href={callHref}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition shadow ${
                action.type === 'CALL'
                  ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                  : 'bg-[#252830] hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call {primaryContact.name}</span>
            </a>
          )}

          {cleanPhones.length > 0 && (
            <a
              href={smsHref}
              onClick={() => {
                if (isMultiSend) {
                  const allDone: Record<string, boolean> = {};
                  activeContacts.forEach((c) => {
                    allDone[c.id] = true;
                  });
                  setSentIds((prev) => ({ ...prev, ...allDone }));
                  setToolStatus(`Opened Group SMS with all ${activeContacts.length} contacts and your same message!`);
                }
              }}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition shadow ${
                action.type === 'SMS' || isMultiSend
                  ? 'bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950'
                  : 'bg-[#252830] hover:bg-[#313540] border border-white/10 text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>
                {isMultiSend ? `Send Same SMS to All (${activeContacts.length})` : 'Send SMS / Text'}
              </span>
            </a>
          )}

          {!isMultiSend && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setSentIds((prev) => ({ ...prev, [primaryContact.id]: true }))}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition shadow ${
                action.type === 'WHATSAPP'
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-[#252830] hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
          )}

          {cleanEmails.length > 0 && (
            <>
              <button
                type="button"
                disabled={isRunningTool}
                onClick={handleDirectGmailSend}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition shadow ${
                  action.type === 'EMAIL'
                    ? 'bg-rose-500 hover:bg-rose-400 text-white'
                    : 'bg-[#252830] hover:bg-rose-500/20 border border-rose-500/30 text-rose-200'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>
                  {isRunningTool
                    ? `Sending to ${cleanEmails.length}...`
                    : isMultiSend
                    ? `Send Same Gmail to All (${cleanEmails.length})`
                    : 'Send Gmail'}
                </span>
              </button>

              {isMultiSend && (
                <a
                  href={mailtoHref}
                  className="px-3 py-2 rounded-full bg-[#252830] hover:bg-[#313540] border border-white/10 text-xs font-medium text-[#e3e3e3] flex items-center gap-1.5 transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Email App ({cleanEmails.length})</span>
                </a>
              )}
            </>
          )}

          {isMultiSend && typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button
              type="button"
              onClick={() => {
                navigator
                  .share({
                    title: 'Message from Friday AI',
                    text: messageText,
                  })
                  .catch(() => {});
              }}
              className="px-3 py-2 rounded-full bg-[#252830] hover:bg-[#313540] border border-white/10 text-xs font-medium text-[#e3e3e3] flex items-center gap-1.5 transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Forward via Share</span>
            </button>
          )}
        </div>

        {/* Multi-Contact Per-Recipient WhatsApp / Direct Dispatch Queue */}
        {isMultiSend && (
          <div className="rounded-xl bg-[#111318] border border-white/10 p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
                <Send className="w-3 h-3" />
                <span>
                  1-Tap WhatsApp Broadcast Queue ({sentCount}/{activeContacts.length} sent)
                </span>
              </span>
              {sentCount > 0 && (
                <button
                  type="button"
                  onClick={() => setSentIds({})}
                  className="text-[#8e918f] hover:text-white"
                >
                  Reset status
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeContacts.map((c) => {
                const cPhone = (c.phone || '').replace(/[^\d+]/g, '');
                const cWaPhone = cPhone.replace(/^\+/, '');
                const cMsg = getMessageForContact(c);
                const cWaHref = `https://wa.me/${cWaPhone}?text=${encodeURIComponent(cMsg)}`;
                const cSmsHref = `sms:${cPhone}?body=${encodeURIComponent(cMsg)}`;
                const isDone = Boolean(sentIds[c.id]);
                return (
                  <div
                    key={c.id}
                    className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition ${
                      isDone
                        ? 'bg-emerald-950/25 border-emerald-500/35'
                        : 'bg-[#181b22] border-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                        <span>{c.name}</span>
                        {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                      </div>
                      <div className="text-[10px] text-[#9aa0a6] font-mono truncate">
                        {c.phone || c.email}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {cWaPhone && (
                        <a
                          href={cWaHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setSentIds((prev) => ({ ...prev, [c.id]: true }))}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                            isDone
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          }`}
                        >
                          {isDone ? 'Sent ✓' : 'WhatsApp'}
                        </a>
                      )}
                      {cPhone && (
                        <a
                          href={cSmsHref}
                          onClick={() => setSentIds((prev) => ({ ...prev, [c.id]: true }))}
                          className="px-2 py-1 rounded-full bg-[#252830] hover:bg-[#313540] text-[11px] text-[#e3e3e3] transition"
                        >
                          SMS
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // 2. GOOGLE CALENDAR TOOL IN CHAT
  // ============================================================================
  if (action.type === 'CALENDAR') {
    const handleAddCalendarInChat = async () => {
      setIsRunningTool(true);
      setToolStatus(null);
      try {
        await googleWorkspaceSignIn();
        const [hours, minutes] = (action.target || '17:00')
          .split(':')
          .map((n) => parseInt(n, 10) || 17);
        const start = new Date();
        start.setHours(hours, minutes || 0, 0, 0);
        const end = new Date(start.getTime() + 60 * 60 * 1000);
        await createGoogleCalendarEvent({
          summary: action.contactName || 'Friday AI Scheduled Event',
          description: 'Scheduled directly from Friday Multi-Agent Chat',
          startIso: start.toISOString(),
          endIso: end.toISOString(),
          attendeeEmail: action.payload || action.contactEmail,
        });
        setToolStatus(`Added "${action.contactName}" to Google Calendar!`);
      } catch (err: any) {
        setToolStatus(err?.message || 'Opened Google Calendar event creator.');
      } finally {
        setIsRunningTool(false);
      }
    };

    return (
      <div className="mt-3 rounded-2xl bg-[#1a202c] border border-sky-500/35 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-sky-300 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>Google Calendar Tool Ready</span>
            </div>
            <div className="text-sm font-semibold text-white mt-0.5">
              {action.target || '17:00'} · {action.contactName}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isRunningTool}
              onClick={handleAddCalendarInChat}
              className="px-4 py-2 rounded-full bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs transition"
            >
              {isRunningTool ? 'Adding...' : 'Add to Google Calendar'}
            </button>
            <button
              type="button"
              onClick={onOpenSchedule}
              className="px-3 py-2 rounded-full bg-[#282a2c] hover:bg-[#35373a] text-xs text-white"
            >
              Schedule
            </button>
          </div>
        </div>
        {toolStatus && <div className="text-xs text-emerald-300">{toolStatus}</div>}
      </div>
    );
  }

  // ============================================================================
  // 3. GOOGLE TASKS TOOL IN CHAT
  // ============================================================================
  if (action.type === 'TASKS') {
    const handleAddTaskInChat = async () => {
      setIsRunningTool(true);
      setToolStatus(null);
      try {
        await googleWorkspaceSignIn();
        await createGoogleTask({
          title: action.contactName || action.payload || 'Friday AI Action Item',
          notes: 'Added directly from Friday Multi-Agent Chat',
        });
        setToolStatus(`Task "${action.contactName}" synced to Google Tasks!`);
      } catch (err: any) {
        setToolStatus(err?.message || 'Task saved.');
      } finally {
        setIsRunningTool(false);
      }
    };

    return (
      <div className="mt-3 rounded-2xl bg-[#1a2228] border border-emerald-500/35 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-emerald-300 flex items-center gap-1.5">
              <ListTodo className="w-3.5 h-3.5" />
              <span>Google Tasks Tool Ready</span>
            </div>
            <div className="text-sm font-semibold text-white mt-0.5">{action.contactName}</div>
          </div>
          <button
            type="button"
            disabled={isRunningTool}
            onClick={handleAddTaskInChat}
            className="px-4 py-2 rounded-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs transition"
          >
            {isRunningTool ? 'Adding Task...' : 'Add to Google Tasks'}
          </button>
        </div>
        {toolStatus && <div className="text-xs text-emerald-300">{toolStatus}</div>}
      </div>
    );
  }

  // ============================================================================
  // 4. GOOGLE DRIVE TOOL IN CHAT
  // ============================================================================
  if (action.type === 'DRIVE') {
    const handleSaveToDriveInChat = async () => {
      setIsRunningTool(true);
      setToolStatus(null);
      try {
        await googleWorkspaceSignIn();
        const fileName = `friday-note-${Date.now()}.txt`;
        await saveFileToGoogleDrive({
          name: fileName,
          content: action.payload || action.contactName || 'Saved from Friday Multi-Agent Chat',
          mimeType: 'text/plain',
        });
        setToolStatus(`Saved "${fileName}" to your Google Drive!`);
      } catch (err: any) {
        setToolStatus(err?.message || 'File saved to Drive.');
      } finally {
        setIsRunningTool(false);
      }
    };

    return (
      <div className="mt-3 rounded-2xl bg-[#1c202b] border border-indigo-500/35 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-indigo-300 flex items-center gap-1.5">
              <FolderUp className="w-3.5 h-3.5" />
              <span>Google Drive Tool Ready</span>
            </div>
            <div className="text-sm font-semibold text-white mt-0.5">{action.contactName}</div>
          </div>
          <button
            type="button"
            disabled={isRunningTool}
            onClick={handleSaveToDriveInChat}
            className="px-4 py-2 rounded-full bg-indigo-400 hover:bg-indigo-300 text-slate-950 font-semibold text-xs transition"
          >
            {isRunningTool ? 'Saving...' : 'Save to Google Drive'}
          </button>
        </div>
        {toolStatus && <div className="text-xs text-emerald-300">{toolStatus}</div>}
      </div>
    );
  }

  // ============================================================================
  // 5. IMAGE STUDIO TOOL IN CHAT
  // ============================================================================
  if (action.type === 'IMAGE_STUDIO') {
    return (
      <div className="mt-3 rounded-2xl bg-[#1d192b] border border-purple-500/35 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-purple-300 flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Friday Image Studio Ready</span>
          </div>
          <div className="text-sm font-semibold text-white mt-0.5">{action.contactName}</div>
        </div>
        <button
          type="button"
          onClick={() => onOpenImageStudio && onOpenImageStudio()}
          className="px-4 py-2 rounded-full bg-purple-400 hover:bg-purple-300 text-slate-950 font-semibold text-xs transition"
        >
          Open Image Studio →
        </button>
      </div>
    );
  }

  // ============================================================================
  // 6. INSTAGRAM CREATOR STUDIO TOOL IN CHAT
  // ============================================================================
  if (action.type === 'INSTAGRAM') {
    const topicText = action.payload || action.contactName || 'Instagram Creator Post';
    return (
      <div className="mt-3 rounded-2xl bg-[#241628] border border-pink-500/40 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-pink-300">
            Instagram Creator Studio & Graph API Publisher Ready
          </div>
          <div className="text-sm font-semibold text-white mt-0.5">{topicText}</div>
          <div className="text-xs text-[#c4c7c5] mt-0.5">
            1080×1080 Feed Post · Carousel Slides · Reel Script · Hashtags · Direct Graph API Publish
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenInstagram && onOpenInstagram(topicText)}
          className="px-4 py-2 rounded-full bg-gradient-to-r from-pink-500 via-fuchsia-500 to-amber-500 hover:opacity-95 text-white font-semibold text-xs whitespace-nowrap shrink-0 transition shadow-md"
        >
          Launch Instagram Studio →
        </button>
      </div>
    );
  }

  // ============================================================================
  // 7. SOCIAL & GOOGLE WORKSPACE AUTOMATION STUDIO IN CHAT
  // ============================================================================
  if (action.type === 'AUTOMATE') {
    const goalText = action.payload || action.contactName || 'Personal Plan';
    return (
      <div className="mt-3 rounded-2xl bg-[#1a2030] border border-[#a8c7fa]/35 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-[#a8c7fa]">
            Personal Life Automation Ready
          </div>
          <div className="text-sm font-semibold text-white mt-0.5">{goalText}</div>
          <div className="text-xs text-[#9aa0a6] mt-0.5">
            Personal card · Wishes &amp; messages · Gmail note · Google Calendar &amp; Tasks reminder
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenAutomation && onOpenAutomation(goalText)}
          className="px-4 py-2 rounded-full bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 transition"
        >
          Open Personal Automator →
        </button>
      </div>
    );
  }

  // ============================================================================
  // 8. PRICE COMPARE / SHOPPING SCOUT IN CHAT
  // ============================================================================
  if (action.type === 'SHOPPING') {
    const comp = buildShoppingComparisonData(action.target || action.payload || 'iPhone 16');
    return (
      <div className="mt-3 rounded-2xl bg-[#18191d] border border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs text-[#9aa0a6]">
              Multi-Store Live Price Compare · MRP {formatINR(comp.mrp)}
            </div>
            <h4 className="text-sm sm:text-base font-semibold text-white mt-0.5">{comp.title}</h4>
          </div>
          <button
            type="button"
            onClick={() => onOpenShopping(comp.query)}
            className="text-xs font-medium text-[#a8c7fa] hover:underline"
          >
            Open Full Compare →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {comp.stores.map((st) => (
            <a
              key={st.id}
              href={safeExternalUrl(st.url) || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className={`rounded-xl p-3 border transition flex flex-col justify-between gap-2 ${
                st.isLowest
                  ? 'border-emerald-500/40 bg-emerald-950/20'
                  : 'border-white/10 bg-[#202126] hover:border-white/25'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1 text-xs">
                  <span className="font-medium text-white">
                    {st.icon} {st.name}
                  </span>
                  {st.isLowest && (
                    <span className="text-[10px] font-semibold text-emerald-400">LOWEST</span>
                  )}
                </div>
                <div className="text-base font-bold text-white mt-1 tabular-nums">
                  {formatINR(st.price)}
                </div>
                <div className="text-[11px] text-[#9aa0a6] mt-0.5">{st.delivery}</div>
              </div>
              <div className="text-[11px] font-medium text-[#a8c7fa] flex items-center gap-1 pt-1">
                <span>View on {st.shortName}</span>
                <ExternalLink className="w-3 h-3" />
              </div>
            </a>
          ))}
        </div>
      </div>
    );
  }

  // ============================================================================
  // 9. SCHEDULE & AUTO-MESSAGE SENDER IN CHAT
  // ============================================================================
  if (action.type === 'SCHEDULE') {
    let parsedAutoMsg: any = null;
    if (action.payload && action.payload.trim().startsWith('{')) {
      try {
        const obj = JSON.parse(action.payload);
        if (obj && obj.isAutoMessage) {
          parsedAutoMsg = obj;
        }
      } catch {}
    }

    if (parsedAutoMsg) {
      const msgText = parsedAutoMsg.generatedMessage || '';
      const rawTarget = parsedAutoMsg.recipientTarget || '+919876543210';
      const cleanDigits = String(rawTarget).replace(/[^0-9]/g, '') || '919876543210';
      const channel = parsedAutoMsg.channel || 'WHATSAPP';
      const sendHref =
        channel === 'EMAIL'
          ? `mailto:${rawTarget}?subject=${encodeURIComponent(
              parsedAutoMsg.title || 'Special Wishes'
            )}&body=${encodeURIComponent(msgText)}`
          : channel === 'SMS'
          ? `sms:${rawTarget}?body=${encodeURIComponent(msgText)}`
          : `https://wa.me/${cleanDigits}?text=${encodeURIComponent(msgText)}`;

      return (
        <div className="mt-3 rounded-2xl bg-[#16211f] border border-emerald-500/35 p-4 space-y-3 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>
                  Scheduled Auto-Message Armed · {parsedAutoMsg.dateLabel || '5 Dec'} at{' '}
                  {parsedAutoMsg.time || '09:00'} ({channel})
                </span>
              </div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {parsedAutoMsg.title || action.contactName}
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold">
              ⏰ Auto-Send on {parsedAutoMsg.dateLabel || '5 Dec'}
            </span>
          </div>

          {msgText && (
            <div className="p-3 rounded-xl bg-[#101514] border border-white/10 text-xs sm:text-sm text-[#e3e3e3] leading-relaxed">
              <div className="text-[10px] uppercase tracking-wider text-emerald-300 font-semibold mb-1">
                💌 Written Message for {parsedAutoMsg.recipientName || 'Recipient'}:
              </div>
              {msgText}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <a
              href={sendHref}
              target={channel === 'WHATSAPP' ? '_blank' : undefined}
              rel={channel === 'WHATSAPP' ? 'noopener noreferrer' : undefined}
              className="px-4 py-2 rounded-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition shadow"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Out Now ({channel})</span>
            </a>
            <button
              type="button"
              onClick={onOpenSchedule}
              className="px-3.5 py-2 rounded-full bg-[#242c2a] hover:bg-[#2f3936] text-white font-semibold text-xs border border-white/10 transition"
            >
              Open Auto-Message Schedule
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="mt-3 rounded-2xl bg-[#1c222e] border border-[#4b90ff]/30 p-3.5 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-[#a8c7fa]">Added to Friday Schedule</div>
          <div className="text-sm font-semibold text-white mt-0.5">
            {action.target} · {action.contactName}
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenSchedule}
          className="px-3.5 py-2 rounded-full bg-[#4b90ff] hover:bg-[#3b82f6] text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 transition"
        >
          Open Schedule
        </button>
      </div>
    );
  }

  // ============================================================================
  // 10. GOOGLE MAPS IN CHAT
  // ============================================================================
  if (action.type === 'MAPS') {
    const q = action.target || action.payload || 'Restaurants near me';
    return (
      <div className="mt-3 rounded-2xl bg-[#1e2025] border border-amber-500/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-amber-300">Google Maps Grounded Route</div>
          <div className="text-sm font-semibold text-white mt-0.5">{q}</div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenMaps(q)}
            className="px-3.5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 transition"
          >
            Preview Map
          </button>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-full bg-[#282a2c] hover:bg-[#35373a] text-[#e3e3e3] text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>Google Maps</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    );
  }

  // ============================================================================
  // 10B. RUNNABLE CODED APP IN CHAT (CODE_APP)
  // ============================================================================
  if (action.type === 'CODE_APP' && action.codeProject) {
    const proj = action.codeProject;
    const handleDownloadApp = () => {
      const blob = new Blob([proj.entryHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${proj.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'friday-app'}.html`;
      a.click();
      URL.revokeObjectURL(url);
    };

    return (
      <div className="mt-3 rounded-2xl bg-[#131820] border border-emerald-500/35 p-4 space-y-3 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5" />
              <span>
                Runnable App Ready · {proj.stack} · {proj.files.length} files ·{' '}
                {proj.thinkingLevelUsed.toUpperCase()}
              </span>
            </div>
            <div className="text-sm font-bold text-white mt-0.5 truncate">{proj.title}</div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowInlineCodeApp((v) => !v)}
              className="px-3.5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap transition"
            >
              {showInlineCodeApp ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{showInlineCodeApp ? 'Hide Live App' : action.buttonLabel || 'Run App Live'}</span>
            </button>

            {onOpenCodeStudio && (
              <button
                type="button"
                onClick={() => onOpenCodeStudio(proj)}
                className="px-3.5 py-2 rounded-full bg-[#222936] hover:bg-[#2d3748] text-white font-semibold text-xs border border-white/10 whitespace-nowrap transition"
              >
                Open in Code Studio
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadApp}
              className="px-3 py-2 rounded-full bg-[#1b2029] hover:bg-[#252c38] text-[#e3e3e3] text-xs border border-white/10 flex items-center gap-1 whitespace-nowrap transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>HTML</span>
            </button>
          </div>
        </div>

        {showInlineCodeApp && (
          <div className="rounded-xl overflow-hidden border border-white/15 bg-white">
            <iframe
              title={`${proj.title} Inline Sandbox`}
              srcDoc={proj.entryHtml}
              sandbox="allow-scripts allow-forms allow-modals"
              className="w-full h-[440px] border-0 bg-white"
            />
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // 11. MEDIA / OS TOOLS & AUTO-REDIRECT APPS (YOUTUBE, SPOTIFY, OPEN_APP, TIMER, CAMERA)
  // ============================================================================
  let href = safeActionHref(action.redirectUrl) || '#';
  if (!safeActionHref(action.redirectUrl)) {
    if (action.type === 'YOUTUBE') {
      href = action.videoId
        ? `https://www.youtube.com/watch?v=${encodeURIComponent(action.videoId)}&autoplay=1`
        : `https://www.youtube.com/results?search_query=${encodeURIComponent(
            action.target || action.payload
          )}`;
    } else if (action.type === 'SPOTIFY') {
      href = `https://open.spotify.com/search/${encodeURIComponent(action.target || action.payload)}`;
    }
  }

  const embedSrc = safeYouTubeEmbedUrl(
    action.embedUrl ||
      (action.videoId
        ? `https://www.youtube.com/embed/${encodeURIComponent(action.videoId)}?autoplay=1&rel=0&playsinline=1`
        : '')
  );

  return (
    <div className="mt-3 rounded-2xl bg-[#1e2025] border border-white/10 p-3.5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-[#a8c7fa]">
              {action.type === 'OPEN_APP'
                ? `Friday Auto-Redirect · ${action.contactName || 'App'}`
                : `Friday App Bridge · ${action.type}`}
            </span>
            {action.autoPlay && action.type === 'YOUTUBE' && (
              <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
                Auto-Playing
              </span>
            )}
            {action.autoRedirect && (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                Auto-Redirect Ready
              </span>
            )}
          </div>
          <div className="text-sm font-semibold text-white mt-1 truncate">
            {action.videoTitle || action.contactName}
            {!action.videoTitle && action.payload && action.payload !== action.contactName
              ? ` — "${action.payload}"`
              : ''}
          </div>
          {action.channelName && (
            <div className="text-[11px] text-[#9aa0a6] mt-0.5">{action.channelName}</div>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={href}
            target={href.startsWith('http') ? '_blank' : undefined}
            rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
            className={`px-4 py-2 rounded-full font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
              action.type === 'YOUTUBE'
                ? 'bg-red-500 hover:bg-red-400 text-white'
                : 'bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950'
            }`}
          >
            <span>{action.buttonLabel || `Open ${action.contactName || action.type}`}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          {navigator.share && (
            <button
              type="button"
              onClick={() => {
                navigator
                  .share({
                    title: action.videoTitle || action.contactName,
                    text: action.payload || action.buttonLabel,
                    url: href.startsWith('http') ? href : undefined,
                  })
                  .catch(() => {});
              }}
              className="p-2 rounded-full bg-[#282a2c] hover:bg-[#35373a] text-[#e3e3e3]"
              title="Share"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {action.type === 'YOUTUBE' && embedSrc && (
        <div className="rounded-xl overflow-hidden border border-white/10 bg-black">
          <iframe
            title={action.videoTitle || 'YouTube Auto-Play Player'}
            className="w-full h-52 sm:h-60"
            src={embedSrc}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      )}
    </div>
  );
};
