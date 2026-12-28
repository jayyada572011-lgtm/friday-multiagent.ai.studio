import React, { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

export interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS: Array<{ keys: string; description: string }> = [
  { keys: 'Ctrl / Cmd + K', description: 'Open quick command palette' },
  { keys: 'Ctrl / Cmd + N', description: 'Start a new chat' },
  { keys: '/', description: 'Open slash commands in the chat box' },
  { keys: 'Enter', description: 'Send message' },
  { keys: 'Esc', description: 'Close open popup or panel' },
  { keys: '?', description: 'Show this shortcuts guide (outside text box)' },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white dark:bg-[#191a1f] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-4 h-4 text-blue-600 dark:text-[#a8c7fa]" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-[#9aa0a6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-white/5 px-5 py-2">
          {SHORTCUTS.map((item) => (
            <div key={item.keys} className="py-3 flex items-center justify-between gap-4">
              <span className="text-sm text-slate-700 dark:text-[#c4c7c5]">{item.description}</span>
              <kbd className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#26282e] border border-slate-200 dark:border-white/10 font-mono text-[11px] text-slate-700 dark:text-[#e3e3e3] whitespace-nowrap">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
