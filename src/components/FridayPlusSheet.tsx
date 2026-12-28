import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  AudioLines,
  Calendar,
  Camera,
  Code2,
  Database,
  FileText,
  FolderOpen,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  ImagePlus,
  Instagram,
  LayoutGrid,
  MapPin,
  Microscope,
  Palette,
  Pin,
  Presentation,
  Send,
  Settings,
  Sheet,
  Shield,
  ShoppingBag,
  Sparkles,
  StickyNote,
  Video,
  Wand2,
} from 'lucide-react';
import type { ActiveToolModal } from './ToolModals';
import type { SmartContact } from '../data/fridayData';
import type { InlineCardSubmitPayload } from './ChatToolsGridPanel';
import { DEFAULT_PINNED_TOOL_IDS } from '../lib/userProfile';

export type PlusSheetView = 'menu' | 'card' | 'image';

export interface FridayPlusSheetProps {
  isOpen: boolean;
  initialView?: PlusSheetView;
  onClose: () => void;
  contacts: SmartContact[];
  defaultSenderName?: string;
  onOpenModal: (modal: Exclude<ActiveToolModal, null>, legalTab?: 'privacy' | 'terms' | 'oauth') => void;
  onRunSmartSearch: () => void;
  onTriggerPhotos: () => void;
  onTriggerCamera: () => void;
  onTriggerFiles: () => void;
  onOpenLive: () => void;
  onOpenMaps: () => void;
  onCreateCardInChat: (payload: InlineCardSubmitPayload) => void;
  onGenerateImageInChat: (prompt: string) => void;
  pinnedToolIds?: string[];
  onUpdatePinnedToolIds?: (nextIds: string[]) => void;
}

const CARD_OCCASIONS = [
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

const CARD_THEMES = [
  { id: 'festive-gold', label: 'Gold', swatch: 'linear-gradient(135deg, #f59e0b, #78350f)' },
  { id: 'rose-blush', label: 'Rose', swatch: 'linear-gradient(135deg, #ec4899, #831843)' },
  { id: 'midnight-neon', label: 'Neon', swatch: 'linear-gradient(135deg, #38bdf8, #7c3aed)' },
  { id: 'botanical-sage', label: 'Sage', swatch: 'linear-gradient(135deg, #10b981, #064e3b)' },
  { id: 'ocean-breeze', label: 'Ocean', swatch: 'linear-gradient(135deg, #06b6d4, #1e3a8a)' },
  { id: 'minimal-cream', label: 'Cream', swatch: 'linear-gradient(135deg, #f3e8d2, #b48a5a)' },
];

const IMAGE_STYLES = ['Photorealistic', 'Minimalist', 'Watercolor', '3D Render', 'Festive Gold'];

export const FridayPlusSheet: React.FC<FridayPlusSheetProps> = ({
  isOpen,
  initialView = 'menu',
  onClose,
  contacts,
  defaultSenderName = '',
  onOpenModal,
  onRunSmartSearch,
  onTriggerPhotos,
  onTriggerCamera,
  onTriggerFiles,
  onOpenLive,
  onOpenMaps,
  onCreateCardInChat,
  onGenerateImageInChat,
  pinnedToolIds = DEFAULT_PINNED_TOOL_IDS,
  onUpdatePinnedToolIds,
}) => {
  const [view, setView] = useState<PlusSheetView>(initialView);
  const [isEditingPins, setIsEditingPins] = useState(false);
  const [occasion, setOccasion] = useState('Birthday');
  const [recipientName, setRecipientName] = useState('');
  const [messageText, setMessageText] = useState('');
  const [senderName, setSenderName] = useState(defaultSenderName);
  const [themeId, setThemeId] = useState('rose-blush');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '9:16' | '16:9'>('1:1');

  const [imgPrompt, setImgPrompt] = useState('');
  const [imgStyle, setImgStyle] = useState('Photorealistic');
  const [imgRatio, setImgRatio] = useState<'1:1' | '9:16' | '16:9'>('1:1');

  useEffect(() => {
    if (isOpen) {
      setView(initialView);
      setIsEditingPins(false);
      if (defaultSenderName && !senderName) setSenderName(defaultSenderName);
    }
  }, [isOpen, initialView, defaultSenderName, senderName]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (view !== 'menu') setView('menu');
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, view, onClose]);

  if (!isOpen) return null;

  const baseMediaTiles = [
    {
      id: 'photos',
      label: 'Photos',
      icon: <ImagePlus className="w-6 h-6 stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onTriggerPhotos();
      },
    },
    {
      id: 'camera',
      label: 'Camera',
      icon: <Camera className="w-6 h-6 stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onTriggerCamera();
      },
    },
    {
      id: 'files',
      label: 'Files',
      icon: <FolderOpen className="w-6 h-6 stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onTriggerFiles();
      },
    },
  ];

  const featureRows: {
    id: string;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    onClick: () => void;
  }[] = [
    {
      id: 'create-images',
      title: 'Create images',
      subtitle: 'Visualize and edit directly in chat',
      icon: <ImageIcon className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => setView('image'),
    },
    {
      id: 'create-cards',
      title: 'Create message cards',
      subtitle: 'Design wishes and greeting cards',
      icon: <Palette className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => setView('card'),
    },
    {
      id: 'image-studio',
      title: 'Image & Card Studio',
      subtitle: 'Full editor with themes and export',
      icon: <Wand2 className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('image-studio');
      },
    },
    {
      id: 'code-studio',
      title: 'Code Studio',
      subtitle: 'Code, build, and preview live apps',
      icon: <Code2 className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('code-studio');
      },
    },
    {
      id: 'deep-research',
      title: 'Deep research',
      subtitle: 'Get detailed reports with sources',
      icon: <Microscope className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('deep-research');
      },
    },
    {
      id: 'smart-search',
      title: 'Smart search',
      subtitle: 'Search live news and web updates',
      icon: <Globe className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onRunSmartSearch();
      },
    },
    {
      id: 'schedule',
      title: 'Schedule & Auto-Message',
      subtitle: 'Send WhatsApp, SMS, or Email on time',
      icon: <Calendar className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('schedule');
      },
    },
    {
      id: 'occasion-blast',
      title: 'Occasion cards',
      subtitle: 'Personalized cards for multiple contacts',
      icon: <Sparkles className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('occasion-blast');
      },
    },
    {
      id: 'instagram-studio',
      title: 'Instagram Studio',
      subtitle: 'Captions, post ideas, and reply helper',
      icon: <Instagram className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('instagram-studio');
      },
    },
    {
      id: 'automation-studio',
      title: 'Personal plan',
      subtitle: 'Automate wishes, reminders, and habits',
      icon: <Sparkles className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('automation-studio');
      },
    },
    {
      id: 'maps',
      title: 'Explore Maps',
      subtitle: 'Find places, routes, and spots nearby',
      icon: <MapPin className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenMaps();
      },
    },
    {
      id: 'price-compare',
      title: 'Price compare',
      subtitle: 'Compare product prices across stores',
      icon: <ShoppingBag className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('price-compare');
      },
    },
    {
      id: 'google-docs',
      title: 'Google Docs',
      subtitle: 'Browse, create, read, and edit documents',
      icon: <FileText className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('google-docs');
      },
    },
    {
      id: 'google-slides',
      title: 'Google Slides',
      subtitle: 'Read presentations and add new slides',
      icon: <Presentation className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('google-slides');
      },
    },
    {
      id: 'google-sheets',
      title: 'Google Sheets',
      subtitle: 'Browse tabs and edit spreadsheet cells',
      icon: <Sheet className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('google-sheets');
      },
    },
    {
      id: 'google-meet',
      title: 'Google Meet',
      subtitle: 'Create meeting links and check past calls',
      icon: <Video className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('google-meet');
      },
    },
    {
      id: 'google-classroom',
      title: 'Google Classroom',
      subtitle: 'Classes, assignments, and announcements',
      icon: <GraduationCap className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('google-classroom');
      },
    },
    {
      id: 'google-keep',
      title: 'Google Keep',
      subtitle: 'Notes availability and direct web link',
      icon: <StickyNote className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('google-keep');
      },
    },
    {
      id: 'connected-apps',
      title: 'Connected apps',
      subtitle: 'Manage Google Workspace connections',
      icon: <LayoutGrid className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('connected-apps');
      },
    },
    {
      id: 'local-vault',
      title: 'Memory vault',
      subtitle: 'Saved memories, contacts, and logs',
      icon: <Database className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('local-vault');
      },
    },
    {
      id: 'friday-live',
      title: 'Friday Live',
      subtitle: 'Start a real-time voice conversation',
      icon: <AudioLines className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenLive();
      },
    },
    {
      id: 'settings',
      title: 'Settings & Profile',
      subtitle: 'Theme, account, name, and backups',
      icon: <Settings className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('settings');
      },
    },
    {
      id: 'legal',
      title: 'Privacy & Terms',
      subtitle: 'Data usage and app permissions',
      icon: <Shield className="w-[22px] h-[22px] stroke-[1.7]" />,
      onClick: () => {
        onClose();
        onOpenModal('legal', 'privacy');
      },
    },
  ];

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
      className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Friday tools and features"
    >
      <div
        className="w-full max-w-xl mx-auto rounded-t-[32px] bg-white dark:bg-[#17181b] text-slate-900 dark:text-[#f1f3f4] shadow-2xl max-h-[82dvh] flex flex-col overflow-hidden pb-safe animate-mobile-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close tools sheet"
          className="w-full pt-3 pb-2 flex items-center justify-center shrink-0"
        >
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/30" />
        </button>

        {view === 'menu' ? (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain mobile-scroll pb-6">
            {/* Horizontal Quick-Action Rounded Square Tiles (Media + User's Pinned Favorites) */}
            <div className="px-4 pt-2 pb-4 flex items-center gap-3 overflow-x-auto no-scrollbar">
              {[
                ...baseMediaTiles,
                ...pinnedToolIds
                  .map((pid) => featureRows.find((r) => r.id === pid))
                  .filter((r): r is NonNullable<typeof r> => Boolean(r))
                  .map((r) => ({
                    id: r.id,
                    label: r.title.replace(/^Google\s+/i, '').split(' ')[0],
                    icon: r.icon,
                    onClick: r.onClick,
                  })),
              ].map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  onClick={tile.onClick}
                  className="shrink-0 w-[104px] h-[104px] rounded-[24px] bg-slate-100 hover:bg-slate-200 dark:bg-[#222327] dark:hover:bg-[#2c2e33] active:scale-[0.97] flex flex-col items-center justify-center gap-2.5 text-slate-800 dark:text-[#f1f3f4] transition"
                >
                  {tile.icon}
                  <span className="text-[13px] font-medium whitespace-nowrap">{tile.label}</span>
                </button>
              ))}
            </div>

            {onUpdatePinnedToolIds && (
              <div className="px-5 pb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-[#8e918f]">
                  {isEditingPins
                    ? `Select up to 4 shortcuts (${pinnedToolIds.length}/4 pinned)`
                    : 'All Friday tools'}
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditingPins((v) => !v)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition ${
                    isEditingPins
                      ? 'bg-blue-600 text-white dark:bg-[#a8c7fa] dark:text-slate-950'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-[#c4c7c5] dark:hover:bg-white/10'
                  }`}
                >
                  <Pin className="w-3 h-3" />
                  <span>{isEditingPins ? 'Done' : 'Pin shortcuts'}</span>
                </button>
              </div>
            )}

            {/* Vertical Scrollable List of ALL Friday Tools & Features */}
            <div className="px-2 space-y-0.5">
              {featureRows.map((item) => {
                const isPinned = pinnedToolIds.includes(item.id);
                const handleTogglePin = () => {
                  if (!onUpdatePinnedToolIds) return;
                  if (isPinned) {
                    onUpdatePinnedToolIds(pinnedToolIds.filter((id) => id !== item.id));
                  } else if (pinnedToolIds.length < 4) {
                    onUpdatePinnedToolIds([...pinnedToolIds, item.id]);
                  }
                };
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={isEditingPins ? handleTogglePin : item.onClick}
                    className={`w-full px-4 py-3.5 min-h-[60px] rounded-2xl hover:bg-slate-100 dark:hover:bg-white/[0.06] active:bg-slate-200/70 dark:active:bg-white/10 flex items-center gap-5 text-left transition ${
                      isEditingPins && isPinned ? 'bg-blue-50/70 dark:bg-blue-500/10' : ''
                    }`}
                  >
                    <span className="text-slate-700 dark:text-[#e8eaed] shrink-0 flex items-center justify-center w-6">
                      {item.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[15.5px] font-medium text-slate-900 dark:text-[#f1f3f4] leading-snug truncate">
                        {item.title}
                      </div>
                      <div className="text-[13px] text-slate-500 dark:text-[#9aa0a6] leading-snug truncate mt-0.5">
                        {item.subtitle}
                      </div>
                    </div>
                    {isEditingPins && (
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition ${
                          isPinned
                            ? 'bg-blue-600 text-white dark:bg-[#a8c7fa] dark:text-slate-950'
                            : pinnedToolIds.length >= 4
                            ? 'bg-slate-100 dark:bg-white/[0.04] text-slate-300 dark:text-white/20'
                            : 'bg-slate-100 dark:bg-white/[0.08] text-slate-500 dark:text-[#c4c7c5]'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : view === 'card' ? (
          <form onSubmit={handleCardSubmit} className="flex-1 min-h-0 overflow-y-auto overscroll-contain mobile-scroll px-5 pb-6 space-y-3.5">
            <div className="flex items-center gap-2 pb-1">
              <button
                type="button"
                onClick={() => setView('menu')}
                className="w-9 h-9 -ml-2 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center"
                aria-label="Back to tools"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h3 className="text-base font-semibold">Create message card</h3>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CARD_OCCASIONS.map((occ) => (
                <button
                  key={occ}
                  type="button"
                  onClick={() => {
                    setOccasion(occ);
                    if (occ === 'Birthday' || occ === 'Love & Care') setThemeId('rose-blush');
                    else if (occ === 'Anniversary' || occ === 'Festival') setThemeId('festive-gold');
                    else if (occ === 'Thank You') setThemeId('botanical-sage');
                    else if (occ === 'Good Morning') setThemeId('minimal-cream');
                    else setThemeId('ocean-breeze');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition ${
                    occasion === occ
                      ? 'bg-blue-600 text-white dark:bg-[#a8c7fa] dark:text-slate-950'
                      : 'bg-slate-100 text-slate-700 dark:bg-[#222327] dark:text-[#c4c7c5]'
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
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-[#222327] text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
              />
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="From (optional)"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-[#222327] text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>

            {contacts.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {contacts.slice(0, 5).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setRecipientName(c.name)}
                    className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#222327] dark:hover:bg-[#2e3036] text-xs text-slate-700 dark:text-[#c4c7c5]"
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}

            <textarea
              rows={3}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Write a wish (or leave blank for Friday to craft one)..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-[#222327] text-sm outline-none focus:ring-2 focus:ring-blue-500/40 resize-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {CARD_THEMES.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setThemeId(th.id)}
                    title={th.label}
                    aria-label={`${th.label} theme`}
                    className={`w-7 h-7 rounded-full border-2 transition ${
                      themeId === th.id ? 'border-blue-500 scale-110 dark:border-white' : 'border-transparent'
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
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono ${
                      aspectRatio === ratio
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                        : 'bg-slate-100 text-slate-600 dark:bg-[#222327] dark:text-[#c4c7c5]'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-2xl bg-[#1f42a6] hover:bg-[#274ec0] text-white text-sm font-semibold flex items-center justify-center gap-2 transition"
            >
              <Send className="w-4 h-4" />
              <span>Create Card in Chat</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleImageSubmit} className="flex-1 min-h-0 overflow-y-auto overscroll-contain mobile-scroll px-5 pb-6 space-y-3.5">
            <div className="flex items-center gap-2 pb-1">
              <button
                type="button"
                onClick={() => setView('menu')}
                className="w-9 h-9 -ml-2 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center"
                aria-label="Back to tools"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h3 className="text-base font-semibold">Create images</h3>
            </div>

            <textarea
              rows={3}
              value={imgPrompt}
              onChange={(e) => setImgPrompt(e.target.value)}
              placeholder="Describe the image, logo, or artwork you want to create..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-[#222327] text-sm outline-none focus:ring-2 focus:ring-blue-500/40 resize-none"
            />

            <div className="flex flex-wrap gap-1.5">
              {IMAGE_STYLES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setImgStyle(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium ${
                    imgStyle === st
                      ? 'bg-blue-600 text-white dark:bg-[#a8c7fa] dark:text-slate-950'
                      : 'bg-slate-100 text-slate-700 dark:bg-[#222327] dark:text-[#c4c7c5]'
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
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono ${
                    imgRatio === ratio
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                      : 'bg-slate-100 text-slate-600 dark:bg-[#222327] dark:text-[#c4c7c5]'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={!imgPrompt.trim()}
              className="w-full h-12 rounded-2xl bg-[#1f42a6] hover:bg-[#274ec0] disabled:opacity-45 text-white text-sm font-semibold flex items-center justify-center gap-2 transition"
            >
              <Sparkles className="w-4 h-4" />
              <span>Generate in Chat</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
