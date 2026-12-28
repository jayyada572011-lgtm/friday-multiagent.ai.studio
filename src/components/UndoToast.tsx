import React from 'react';
import { RotateCcw, X } from 'lucide-react';

export interface UndoToastProps {
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
}

export const UndoToast: React.FC<UndoToastProps> = ({ message, onUndo, onDismiss }) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] sm:bottom-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] px-4 py-2.5 rounded-2xl bg-slate-900 text-white dark:bg-[#23252c] border border-white/15 shadow-xl flex items-center gap-3 text-xs sm:text-sm"
    >
      <span className="max-w-[200px] sm:max-w-[260px] truncate">{message}</span>
      <button
        type="button"
        onClick={onUndo}
        className="px-2.5 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-sky-200 font-semibold flex items-center gap-1 transition whitespace-nowrap"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Undo</span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="p-1 rounded-lg hover:bg-white/10 text-slate-300"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
