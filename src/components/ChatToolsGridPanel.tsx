import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Calendar,
  Code2,
  Database,
  FileText,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Instagram,
  LayoutGrid,
  MapPin,
  Microscope,
  Palette,
  Presentation,
  Send,
  Settings,
  Sheet,
  ShoppingBag,
  Sparkles,
  StickyNote,
  Upload,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import type { ActiveToolModal } from './ToolModals';
import type { SmartContact } from '../data/fridayData';
import type { SlashCommandItem } from '../lib/chatCommandRouter';

export type ToolsGridTab = 'tools' | 'card' | 'image';

export interface InlineCardSubmitPayload {
  mode: 'message-card';
  occasion: string;
  recipientName: string;
  messageText: string;
  senderName: string;
  themeId: string;
  aspectRatio: '1:1' | '9:16' | '16:9';
}

export interface ChatToolsGridPanelProps {
  isOpen: boolean;
  initialTab?: ToolsGridTab;
  onClose: () => void;
  contacts: SmartContact[];
  defaultSenderName?: string;
  scheduleCount: number;
  memoryCount: number;
  onOpenModal: (modal: Exclude<ActiveToolModal, null>, legalTab?: 'privacy' | 'terms' | 'oauth') => void;
  onRunSmartSearch: () => void;
  onTriggerUpload: () => void;
  onOpenLive: () => void;
  onOpenMaps: () => void;
  onCreateCardInChat: (payload: InlineCardSubmitPayload) => void;
  onGenerateImageInChat: (prompt: string) => void;
  placement?: 'home' | 'docked';
}

const CARD_OCCASION_OPTIONS = [
  'Birthday',
  'Anniversary',
  'Festival',
  'Thank You',
  'Congratulations',
  'Good Morning',
  'Love & Care',
  'Invitation',
  'Apology',
  'Custom',
];

const CARD_THEME_OPTIONS = [
  { id: 'festive-gold', label: 'Gold', swatch: 'linear-gradient(135deg, #f59e0b, #78350f)' },
  { id: 'rose-blush', label: 'Rose', swatch: 'linear-gradient(135deg, #ec4899, #831843)' },
  { id: 'midnight-neon', label: 'Neon', swatch: 'linear-gradient(135deg, #38bdf8, #7c3aed)' },
  { id: 'botanical-sage', label: 'Sage', swatch: 'linear-gradient(135deg, #10b981, #064e3b)' },
  { id: 'ocean-breeze', label: 'Ocean', swatch: 'linear-gradient(135deg, #06b6d4, #1e3a8a)' },
  { id: 'minimal-cream', label: 'Cream', swatch: 'linear-gradient(135deg, #f3e8d2, #b48a5a)' },
];

const IMAGE_STYLES = [
  'Photorealistic',
  'Cyberpunk Neon',
  'Minimalist',
  'Watercolor',
  '3D Render',
  'Festive Gold',
];

const IMAGE_QUICK_PROMPTS = [
  'Glowing lotus pond under moonlight',
  'Minimalist modern coffee brand logo',
  'Cozy mountain cabin at sunrise',
  'Festive golden diya poster background',
];

export const ChatToolsGridPanel: React.FC<ChatToolsGridPanelProps> = ({
  isOpen,
  initialTab = 'tools',
  onClose,
  contacts,
  defaultSenderName = '',
  scheduleCount,
  memoryCount,
  onOpenModal,
  onRunSmartSearch,
  onTriggerUpload,
  onOpenLive,
  onOpenMaps,
  onCreateCardInChat,
  onGenerateImageInChat,
  placement = 'docked',
}) => {
  const [tab, setTab] = useState<ToolsGridTab>(initialTab);
  const [occasion, setOccasion] = useState('Birthday');
  const [recipientName, setRecipientName] = useState('');
  const [messageText, setMessageText] = useState('');
  const [senderName, setSenderName] = useState(defaultSenderName);
  const [themeId, setThemeId] = useState('rose-blush');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '9:16' | '16:9'>('1:1');

  const [imgPrompt, setImgPrompt] = useState('');
  const [imgStyle, setImgStyle] = useState('Cyberpunk Neon');
  const [imgRatio, setImgRatio] = useState<'1:1' | '9:16' | '16:9'>('1:1');

  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      if (defaultSenderName && !senderName) {
        setSenderName(defaultSenderName);
      }
    }
  }, [isOpen, initialTab, defaultSenderName, senderName]);

  useEffect(() => {
    if (!isOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-tools-grid-trigger="true"]')) return;
        onClose();
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toolItems: {
    id: string;
    label: string;
    hint: string;
    icon: React.ReactNode;
    onClick: () => void;
    meta?: string;
  }[] = [
    {
      id: 'make-card',
      label: 'Make Card',
      hint: 'In chat',
      icon: <Palette className="w-4 h-4 text-rose-500" />,
      onClick: () => setTab('card'),
    },
    {
      id: 'make-image',
      label: 'Make Image',
      hint: 'In chat',
      icon: <ImageIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
      onClick: () => setTab('image'),
    },
    {
      id: 'image-studio',
      label: 'Image Studio',
      hint: 'Full editor',
      icon: <Wand2 className="w-4 h-4 text-indigo-500" />,
      onClick: () => {
        onClose();
        onOpenModal('image-studio');
      },
    },
    {
      id: 'deep-research',
      label: 'Deep Research',
      hint: 'Sources',
      icon: <Microscope className="w-4 h-4 text-purple-600 dark:text-purple-400" />,
      onClick: () => {
        onClose();
        onOpenModal('deep-research');
      },
    },
    {
      id: 'smart-search',
      label: 'Smart Search',
      hint: 'Live web',
      icon: <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
      onClick: () => {
        onClose();
        onRunSmartSearch();
      },
    },
    {
      id: 'auto-message',
      label: 'Auto-Message',
      hint: 'Schedule',
      meta: scheduleCount > 0 ? String(scheduleCount) : undefined,
      icon: <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
      onClick: () => {
        onClose();
        onOpenModal('schedule');
      },
    },
    {
      id: 'occasion-blast',
      label: 'Occasion Cards',
      hint: 'All contacts',
      icon: <Sparkles className="w-4 h-4 text-amber-500" />,
      onClick: () => {
        onClose();
        onOpenModal('occasion-blast');
      },
    },
    {
      id: 'instagram-studio',
      label: 'Instagram',
      hint: 'Studio',
      icon: <Instagram className="w-4 h-4 text-pink-600 dark:text-pink-400" />,
      onClick: () => {
        onClose();
        onOpenModal('instagram-studio');
      },
    },
    {
      id: 'code-studio',
      label: 'Code Studio',
      hint: 'App runner',
      icon: <Code2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
      onClick: () => {
        onClose();
        onOpenModal('code-studio');
      },
    },
    {
      id: 'maps',
      label: 'Explore Maps',
      hint: 'Nearby',
      icon: <MapPin className="w-4 h-4 text-amber-500" />,
      onClick: () => {
        onClose();
        onOpenMaps();
      },
    },
    {
      id: 'price-compare',
      label: 'Price Compare',
      hint: 'Stores',
      icon: <ShoppingBag className="w-4 h-4 text-orange-500" />,
      onClick: () => {
        onClose();
        onOpenModal('price-compare');
      },
    },
    {
      id: 'automation-studio',
      label: 'Personal Plan',
      hint: 'Wishes & habits',
      icon: <Sparkles className="w-4 h-4 text-sky-500" />,
      onClick: () => {
        onClose();
        onOpenModal('automation-studio');
      },
    },
    {
      id: 'upload',
      label: 'Upload & Ask',
      hint: 'Image/File',
      icon: <Upload className="w-4 h-4 text-blue-500" />,
      onClick: () => {
        onClose();
        onTriggerUpload();
      },
    },
    {
      id: 'google-docs',
      label: 'Google Docs',
      hint: 'Read & edit',
      icon: <FileText className="w-4 h-4 text-blue-600 dark:text-[#a8c7fa]" />,
      onClick: () => {
        onClose();
        onOpenModal('google-docs');
      },
    },
    {
      id: 'google-slides',
      label: 'Google Slides',
      hint: 'Decks & slides',
      icon: <Presentation className="w-4 h-4 text-amber-600 dark:text-amber-300" />,
      onClick: () => {
        onClose();
        onOpenModal('google-slides');
      },
    },
    {
      id: 'google-sheets',
      label: 'Google Sheets',
      hint: 'Tables & cells',
      icon: <Sheet className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />,
      onClick: () => {
        onClose();
        onOpenModal('google-sheets');
      },
    },
    {
      id: 'google-meet',
      label: 'Google Meet',
      hint: 'Rooms & calls',
      icon: <Video className="w-4 h-4 text-teal-600 dark:text-teal-300" />,
      onClick: () => {
        onClose();
        onOpenModal('google-meet');
      },
    },
    {
      id: 'google-classroom',
      label: 'Classroom',
      hint: 'Courses & work',
      icon: <GraduationCap className="w-4 h-4 text-green-700 dark:text-green-300" />,
      onClick: () => {
        onClose();
        onOpenModal('google-classroom');
      },
    },
    {
      id: 'google-keep',
      label: 'Google Keep',
      hint: 'Notes info',
      icon: <StickyNote className="w-4 h-4 text-yellow-600 dark:text-yellow-300" />,
      onClick: () => {
        onClose();
        onOpenModal('google-keep');
      },
    },
    {
      id: 'connected-apps',
      label: 'Connected Apps',
      hint: 'Workspace',
      icon: <LayoutGrid className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
      onClick: () => {
        onClose();
        onOpenModal('connected-apps');
      },
    },
    {
      id: 'local-vault',
      label: 'Local Vault',
      hint: 'Memory',
      meta: memoryCount > 0 ? String(memoryCount) : undefined,
      icon: <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
      onClick: () => {
        onClose();
        onOpenModal('local-vault');
      },
    },
    {
      id: 'friday-live',
      label: 'Friday Live',
      hint: 'Voice mode',
      icon: <AudioLines className="w-4 h-4 text-violet-500" />,
      onClick: () => {
        onClose();
        onOpenLive();
      },
    },
    {
      id: 'settings',
      label: 'Settings',
      hint: 'Profile',
      icon: <Settings className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
      onClick: () => {
        onClose();
        onOpenModal('settings');
      },
    },
    {
      id: 'legal',
      label: 'Privacy',
      hint: 'Terms',
      icon: <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />,
      onClick: () => {
        onClose();
        onOpenModal('legal', 'privacy');
      },
    },
  ];

  const handleOccasionPick = (nextOcc: string) => {
    setOccasion(nextOcc);
    if (nextOcc === 'Birthday' || nextOcc === 'Love & Care') setThemeId('rose-blush');
    else if (nextOcc === 'Anniversary' || nextOcc === 'Festival') setThemeId('festive-gold');
    else if (nextOcc === 'Thank You') setThemeId('botanical-sage');
    else if (nextOcc === 'Good Morning') setThemeId('minimal-cream');
    else if (nextOcc === 'Invitation' || nextOcc === 'Apology') setThemeId('ocean-breeze');
    else setThemeId('midnight-neon');
  };

  const handleCardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateCardInChat({
      mode: 'message-card',
      occasion,
      recipientName: recipientName.trim(),
      messageText: messageText.trim(),
      senderName: senderName.trim(),
      themeId,
      aspectRatio,
    });
    setMessageText('');
    onClose();
  };

  const handleImageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = imgPrompt.trim();
    if (!cleaned) return;
    const ratioHint =
      imgRatio === '9:16' ? ' in 9:16 story format' : imgRatio === '16:9' ? ' in 16:9 banner format' : '';
    onGenerateImageInChat(`Generate an image of ${cleaned} in ${imgStyle} style${ratioHint}`);
    setImgPrompt('');
    onClose();
  };

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Friday Tools and Creator Panel"
      className={`${
        placement === 'docked' ? 'max-w-3xl mx-auto mb-2.5' : 'w-full mt-3'
      } rounded-3xl bg-white dark:bg-[#191a1e] border border-slate-200 dark:border-white/10 shadow-xl overflow-hidden text-left flex flex-col max-h-[68dvh]`}
    >
      {/* Header Tabs */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-2.5 border-b border-slate-200/80 dark:border-white/10 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: 'tools' as const, label: 'All Tools', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
            { id: 'card' as const, label: 'Make Card', icon: <Palette className="w-3.5 h-3.5" /> },
            { id: 'image' as const, label: 'Make Image', icon: <ImageIcon className="w-3.5 h-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-2 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'border-blue-600 text-blue-700 dark:border-[#a8c7fa] dark:text-[#a8c7fa]'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-[#9aa0a6] dark:hover:text-white'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-[#9aa0a6] mb-1 shrink-0"
          aria-label="Close tools panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-3.5 flex-1 min-h-0 min-w-0 max-h-[55dvh] sm:max-h-[420px] overflow-y-auto overscroll-contain mobile-scroll">
        {tab === 'tools' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {toolItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="group p-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 dark:bg-[#222429] dark:hover:bg-[#2b2e35] border border-slate-200/70 dark:border-white/5 flex items-center gap-2.5 text-left transition min-w-0"
              >
                <div className="w-8 h-8 rounded-xl bg-white dark:bg-[#17181c] border border-slate-200/80 dark:border-white/10 flex items-center justify-center shrink-0">
                  {item.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-800 dark:text-[#e3e3e3] truncate flex items-center justify-between gap-1">
                    <span className="truncate">{item.label}</span>
                    {item.meta && (
                      <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-[#8e918f] shrink-0">
                        {item.meta}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#8e918f] truncate">
                    {item.hint}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {tab === 'card' && (
          <form onSubmit={handleCardSubmit} className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {CARD_OCCASION_OPTIONS.map((occ) => (
                <button
                  key={occ}
                  type="button"
                  onClick={() => handleOccasionPick(occ)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-medium border transition whitespace-nowrap ${
                    occasion === occ
                      ? 'bg-blue-600 text-white border-blue-600 dark:bg-[#a8c7fa] dark:text-slate-950 dark:border-[#a8c7fa]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 dark:bg-[#222429] dark:text-[#c4c7c5] dark:border-white/10'
                  }`}
                >
                  {occ}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="To (e.g., Mom, Rahul)"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#111215] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-blue-500"
              />
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="From (your name, optional)"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#111215] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-blue-500"
              />
            </div>

            {contacts.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-[#8e918f]">Contacts:</span>
                {contacts.slice(0, 5).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setRecipientName(c.name)}
                    className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-blue-50 dark:bg-[#25272d] dark:hover:bg-[#1e2d44] text-[11px] text-slate-700 dark:text-[#c4c7c5] transition whitespace-nowrap"
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}

            <textarea
              rows={2}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Write a custom wish (leave blank for Friday to craft one automatically)..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#111215] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-blue-500 resize-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5">
                {CARD_THEME_OPTIONS.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setThemeId(th.id)}
                    title={th.label}
                    aria-label={`${th.label} theme`}
                    className={`w-6 h-6 rounded-full border-2 transition ${
                      themeId === th.id
                        ? 'border-blue-500 scale-110 dark:border-white'
                        : 'border-slate-300/70 dark:border-white/20'
                    }`}
                    style={{ background: th.swatch }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {(['1:1', '9:16', '16:9'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-mono border transition ${
                      aspectRatio === ratio
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950'
                        : 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-[#222429] dark:text-[#c4c7c5] dark:border-white/10'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white dark:bg-[#a8c7fa] dark:hover:bg-[#8ab4f8] dark:text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Create Card in Chat</span>
              </button>
            </div>
          </form>
        )}

        {tab === 'image' && (
          <form onSubmit={handleImageSubmit} className="space-y-3">
            <textarea
              rows={2}
              value={imgPrompt}
              onChange={(e) => setImgPrompt(e.target.value)}
              placeholder="Describe the image, logo, poster, or artwork you want to generate in chat..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#111215] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-blue-500 resize-none"
            />

            <div className="flex flex-wrap gap-1.5">
              {IMAGE_QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => setImgPrompt(qp)}
                  className="px-2.5 py-1 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#222429] dark:hover:bg-[#2c2f36] border border-slate-200 dark:border-white/10 text-[11px] text-slate-600 dark:text-[#c4c7c5] transition"
                >
                  {qp}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1">
                {IMAGE_STYLES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setImgStyle(st)}
                    className={`px-2 py-1 rounded-lg text-[11px] border transition whitespace-nowrap ${
                      imgStyle === st
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-[#222429] dark:text-[#c4c7c5] dark:border-white/10'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {(['1:1', '9:16', '16:9'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setImgRatio(ratio)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-mono border transition ${
                      imgRatio === ratio
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950'
                        : 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-[#222429] dark:text-[#c4c7c5] dark:border-white/10'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
                <button
                  type="submit"
                  disabled={!imgPrompt.trim()}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate in Chat</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export interface SlashCommandMenuProps {
  commands: SlashCommandItem[];
  onSelect: (cmd: SlashCommandItem) => void;
  placement?: 'home' | 'docked';
}

export const SlashCommandMenu: React.FC<SlashCommandMenuProps> = ({
  commands,
  onSelect,
  placement = 'docked',
}) => {
  if (commands.length === 0) return null;
  return (
    <div
      className={`${
        placement === 'docked' ? 'max-w-3xl mx-auto mb-2' : 'w-full mt-2'
      } rounded-2xl bg-white dark:bg-[#191a1e] border border-slate-200 dark:border-white/10 shadow-lg p-1.5 max-h-56 overflow-y-auto overscroll-contain mobile-scroll text-left`}
    >
      <div className="px-2.5 py-1 text-[11px] font-medium text-slate-400 dark:text-[#8e918f]">
        Commands &amp; tools
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
        {commands.map((item) => (
          <button
            key={item.command}
            type="button"
            onClick={() => onSelect(item)}
            className="px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-[#26282e] flex items-center justify-between gap-2 text-left transition"
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <span className="font-mono text-blue-600 dark:text-[#a8c7fa]">{item.command}</span>
                <span className="truncate">{item.label}</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#9aa0a6] truncate">
                {item.description}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
