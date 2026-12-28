import React from 'react';
import { ArrowRight, X } from 'lucide-react';

export interface WelcomeGuideCardProps {
  onDismiss: () => void;
  onTryPrompt: (prompt: string) => void;
  onOpenPalette: () => void;
  ideas?: string[];
}

const DEFAULT_STARTERS = [
  'Explain inflation in simple words with an example',
  'Make a birthday card for Mom',
  'Help me plan a small homemade bakery idea',
];

export const WelcomeGuideCard: React.FC<WelcomeGuideCardProps> = ({
  onDismiss,
  onTryPrompt,
  onOpenPalette,
  ideas,
}) => {
  const starterList = ideas && ideas.length > 0 ? ideas : DEFAULT_STARTERS;
  return (
    <section
      aria-label="Getting started guide"
      className="mt-5 w-full max-w-xl rounded-2xl bg-white/90 dark:bg-[#191a1e] border border-slate-200/90 dark:border-white/10 p-4 text-left shadow-xs"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Fresh ideas to try
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#9aa0a6]">
            Tap a starter idea below or type <span className="font-mono">/</span> for quick tools
            <span className="hidden sm:inline">
              , or press{' '}
              <button
                type="button"
                onClick={onOpenPalette}
                className="underline underline-offset-2 text-blue-600 dark:text-[#a8c7fa] hover:opacity-80"
              >
                Ctrl/Cmd + K
              </button>{' '}
              to jump anywhere
            </span>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss getting started guide"
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 space-y-2">
        {starterList.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onTryPrompt(prompt)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 active:scale-[0.99] dark:bg-[#222429] dark:hover:bg-[#252c38] text-[13px] sm:text-xs text-slate-700 dark:text-[#d7dae0] flex items-center justify-between gap-2 transition text-left"
          >
            <span className="line-clamp-2">{prompt}</span>
            <ArrowRight className="w-4 h-4 text-blue-600 dark:text-[#a8c7fa] shrink-0" />
          </button>
        ))}
      </div>
    </section>
  );
};
