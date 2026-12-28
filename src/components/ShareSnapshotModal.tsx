import React, { useEffect } from 'react';
import { ExternalLink, MessageSquare, X } from 'lucide-react';
import type { SharedSnapshotPayload } from '../lib/chatUtils';
import { safeExternalUrl } from '../lib/safeUrl';
import { MarkdownRenderer } from './MarkdownRenderer';

export interface ShareSnapshotModalProps {
  snapshot: SharedSnapshotPayload | null;
  onClose: () => void;
  onContinueInChat: (snapshot: SharedSnapshotPayload) => void;
}

export const ShareSnapshotModal: React.FC<ShareSnapshotModalProps> = ({
  snapshot,
  onClose,
  onContinueInChat,
}) => {
  useEffect(() => {
    if (!snapshot) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snapshot, onClose]);

  if (!snapshot) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#16171b] overflow-hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Shared conversation"
    >
      <div
        className="w-full h-[100dvh] bg-white dark:bg-[#16171b] flex flex-col overflow-hidden pt-safe pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-white/10 shrink-0">
          <div className="min-w-0">
            <div className="text-xs text-slate-500 dark:text-[#9aa0a6]">
              Read-only shared snapshot
            </div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">
              {snapshot.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shared view"
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-[#9aa0a6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain mobile-scroll px-4 sm:px-6 py-5 space-y-5">
          {snapshot.messages.map((msg, idx) =>
            msg.role === 'user' ? (
              <div key={idx} className="flex justify-end">
                <div className="max-w-[85%] bg-blue-600 text-white dark:bg-[#282a2c] px-4 py-2.5 rounded-3xl rounded-tr-md text-sm leading-relaxed">
                  {msg.text}
                </div>
              </div>
            ) : (
              <div key={idx} className="space-y-2 border-b border-slate-100 dark:border-white/5 pb-4 last:border-b-0">
                <div className="text-xs text-slate-400 dark:text-[#8e918f]">
                  Friday {msg.badge ? `· ${msg.badge}` : ''} {msg.timestamp ? `· ${msg.timestamp}` : ''}
                </div>
                <MarkdownRenderer content={msg.text} />
                {msg.sources && msg.sources.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {msg.sources.map((src, sIdx) => {
                      const safe = safeExternalUrl(src.uri);
                      if (!safe) return null;
                      return (
                        <a
                          key={sIdx}
                          href={safe}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-600 dark:text-[#a8c7fa] hover:underline inline-flex items-center gap-1"
                        >
                          <span className="truncate max-w-[200px]">{src.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            )
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500 dark:text-[#9aa0a6]">
            Save a copy into your own chat history to keep exploring.
          </span>
          <button
            type="button"
            onClick={() => onContinueInChat(snapshot)}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 transition shrink-0"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Import to My Chats</span>
          </button>
        </div>
      </div>
    </div>
  );
};
