import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Code2,
  Database,
  FileText,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Instagram,
  Keyboard,
  LayoutGrid,
  MapPin,
  MessageSquare,
  Microscope,
  Moon,
  Palette,
  Plus,
  Presentation,
  Search,
  Settings,
  Sheet,
  ShoppingBag,
  Sparkles,
  StickyNote,
  Sun,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import type { ChatThread } from '../data/fridayData';
import type { ActiveToolModal } from './ToolModals';

export interface CommandPaletteAction {
  id: string;
  label: string;
  hint: string;
  group: 'Actions' | 'Tools' | 'Recent Chats';
  icon: React.ReactNode;
  onSelect: () => void;
}

export interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  threads: ChatThread[];
  isDark: boolean;
  onNewChat: () => void;
  onSelectThread: (threadId: string) => void;
  onToggleTheme: () => void;
  onOpenModal: (modal: Exclude<ActiveToolModal, null>) => void;
  onOpenCardCreator: () => void;
  onOpenImageCreator: () => void;
  onRunSmartSearch: () => void;
  onOpenShortcuts: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  threads,
  isDark,
  onNewChat,
  onSelectThread,
  onToggleTheme,
  onOpenModal,
  onOpenCardCreator,
  onOpenImageCreator,
  onRunSmartSearch,
  onOpenShortcuts,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const actions = useMemo<CommandPaletteAction[]>(() => {
    const base: CommandPaletteAction[] = [
      {
        id: 'new-chat',
        label: 'New Chat',
        hint: 'Ctrl/Cmd + N',
        group: 'Actions',
        icon: <Plus className="w-4 h-4 text-blue-600 dark:text-[#a8c7fa]" />,
        onSelect: onNewChat,
      },
      {
        id: 'toggle-theme',
        label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        hint: 'Appearance',
        group: 'Actions',
        icon: isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />,
        onSelect: onToggleTheme,
      },
      {
        id: 'shortcuts',
        label: 'Keyboard Shortcuts',
        hint: 'Quick reference',
        group: 'Actions',
        icon: <Keyboard className="w-4 h-4 text-slate-500 dark:text-slate-300" />,
        onSelect: onOpenShortcuts,
      },
      {
        id: 'make-card',
        label: 'Make Message Card',
        hint: 'Direct in chat',
        group: 'Tools',
        icon: <Palette className="w-4 h-4 text-rose-500" />,
        onSelect: onOpenCardCreator,
      },
      {
        id: 'make-image',
        label: 'Generate Image',
        hint: 'Direct in chat',
        group: 'Tools',
        icon: <ImageIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        onSelect: onOpenImageCreator,
      },
      {
        id: 'smart-search',
        label: 'Smart Search',
        hint: 'Live web results',
        group: 'Tools',
        icon: <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
        onSelect: onRunSmartSearch,
      },
      {
        id: 'deep-research',
        label: 'Deep Research',
        hint: 'Sources & analysis',
        group: 'Tools',
        icon: <Microscope className="w-4 h-4 text-purple-600 dark:text-purple-400" />,
        onSelect: () => onOpenModal('deep-research'),
      },
      {
        id: 'code-studio',
        label: 'Code Studio & App Runner',
        hint: 'Build & preview apps',
        group: 'Tools',
        icon: <Code2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
        onSelect: () => onOpenModal('code-studio'),
      },
      {
        id: 'schedule',
        label: 'Schedule & Auto-Messages',
        hint: 'WhatsApp, SMS & Email',
        group: 'Tools',
        icon: <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        onSelect: () => onOpenModal('schedule'),
      },
      {
        id: 'image-studio',
        label: 'Image Studio',
        hint: 'Full visual editor',
        group: 'Tools',
        icon: <Wand2 className="w-4 h-4 text-indigo-500" />,
        onSelect: () => onOpenModal('image-studio'),
      },
      {
        id: 'instagram',
        label: 'Instagram Creator Studio',
        hint: 'Posts & captions',
        group: 'Tools',
        icon: <Instagram className="w-4 h-4 text-pink-500" />,
        onSelect: () => onOpenModal('instagram-studio'),
      },
      {
        id: 'maps',
        label: 'Google Maps',
        hint: 'Find places nearby',
        group: 'Tools',
        icon: <MapPin className="w-4 h-4 text-amber-500" />,
        onSelect: () => onOpenModal('maps'),
      },
      {
        id: 'price-compare',
        label: 'Price Compare',
        hint: 'Compare deals',
        group: 'Tools',
        icon: <ShoppingBag className="w-4 h-4 text-orange-500" />,
        onSelect: () => onOpenModal('price-compare'),
      },
      {
        id: 'google-docs',
        label: 'Google Docs',
        hint: '/docs',
        group: 'Tools',
        icon: <FileText className="w-4 h-4 text-blue-600 dark:text-[#a8c7fa]" />,
        onSelect: () => onOpenModal('google-docs'),
      },
      {
        id: 'google-slides',
        label: 'Google Slides',
        hint: '/slides',
        group: 'Tools',
        icon: <Presentation className="w-4 h-4 text-amber-600 dark:text-amber-300" />,
        onSelect: () => onOpenModal('google-slides'),
      },
      {
        id: 'google-sheets',
        label: 'Google Sheets',
        hint: '/sheets',
        group: 'Tools',
        icon: <Sheet className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />,
        onSelect: () => onOpenModal('google-sheets'),
      },
      {
        id: 'google-meet',
        label: 'Google Meet',
        hint: '/meet',
        group: 'Tools',
        icon: <Video className="w-4 h-4 text-teal-600 dark:text-teal-300" />,
        onSelect: () => onOpenModal('google-meet'),
      },
      {
        id: 'google-classroom',
        label: 'Google Classroom',
        hint: '/classroom',
        group: 'Tools',
        icon: <GraduationCap className="w-4 h-4 text-green-700 dark:text-green-300" />,
        onSelect: () => onOpenModal('google-classroom'),
      },
      {
        id: 'google-keep',
        label: 'Google Keep',
        hint: '/keep',
        group: 'Tools',
        icon: <StickyNote className="w-4 h-4 text-yellow-600 dark:text-yellow-300" />,
        onSelect: () => onOpenModal('google-keep'),
      },
      {
        id: 'occasion-blast',
        label: 'Occasion Cards',
        hint: '/occasions',
        group: 'Tools',
        icon: <Sparkles className="w-4 h-4 text-amber-500" />,
        onSelect: () => onOpenModal('occasion-blast'),
      },
      {
        id: 'connected-apps',
        label: 'Connected Apps',
        hint: '/apps',
        group: 'Tools',
        icon: <LayoutGrid className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
        onSelect: () => onOpenModal('connected-apps'),
      },
      {
        id: 'local-vault',
        label: 'Local Vault & Self-Heal',
        hint: 'Memories & diagnostics',
        group: 'Tools',
        icon: <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        onSelect: () => onOpenModal('local-vault'),
      },
      {
        id: 'settings',
        label: 'Settings & Profile',
        hint: 'Preferences & backup',
        group: 'Tools',
        icon: <Settings className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
        onSelect: () => onOpenModal('settings'),
      },
    ];

    const chatItems: CommandPaletteAction[] = threads.slice(0, 12).map((t) => ({
      id: `chat-${t.id}`,
      label: t.title || 'Untitled chat',
      hint: `${t.messages.length} msg${t.messages.length === 1 ? '' : 's'}`,
      group: 'Recent Chats',
      icon: <MessageSquare className="w-4 h-4 text-slate-400 dark:text-[#9aa0a6]" />,
      onSelect: () => onSelectThread(t.id),
    }));

    return [...base, ...chatItems];
  }, [
    isDark,
    threads,
    onNewChat,
    onToggleTheme,
    onOpenShortcuts,
    onOpenCardCreator,
    onOpenImageCreator,
    onRunSmartSearch,
    onOpenModal,
    onSelectThread,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.hint.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      filtered[activeIdx].onSelect();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
    >
      <div
        className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#191a1f] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-white/10">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a tool, search chats, or run an action..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8e918f] outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-[#9aa0a6]">
              No matches for &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.onSelect();
                  onClose();
                }}
                onMouseEnter={() => setActiveIdx(idx)}
                className={`w-full px-3 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition ${
                  idx === activeIdx
                    ? 'bg-blue-50 dark:bg-[#262a34] text-blue-800 dark:text-white'
                    : 'hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-[#e3e3e3]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="shrink-0">{item.icon}</span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{item.label}</div>
                    <div className="text-[11px] text-slate-400 dark:text-[#8e918f]">
                      {item.group}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-400 dark:text-[#8e918f] shrink-0">
                  {item.hint}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-[11px] text-slate-400 dark:text-[#8e918f]">
          <span>Use arrow keys and Enter to select</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
};
