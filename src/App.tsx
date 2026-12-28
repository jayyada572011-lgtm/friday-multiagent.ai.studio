import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  AudioLines,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Database,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Instagram,
  Languages,
  LayoutGrid,
  MapPin,
  Menu,
  MessageSquare,
  Mic,
  Microscope,
  Moon,
  Pencil,
  Pin,
  Plus,
  Presentation,
  RefreshCw,
  RotateCw,
  Search,
  Send,
  Settings,
  Sheet,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Square,
  StickyNote,
  Sun,
  ThumbsUp,
  Trash2,
  Video,
  Volume2,
  Wallet,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AGENTS,
  ChatImageVisualScan,
  ChatMessage,
  ChatThread,
  CoderParameters,
  CoderProjectResult,
  DEFAULT_CODER_PARAMS,
  DeepResearchReport,
  DeviceAction,
  generateFallbackResponse,
  GroundingSource,
  parseLocalDeviceIntent,
  RoutingMode,
  scanChatImageAttachment,
  ScheduleItem,
  SmartContact,
  SUPPORTED_LANGUAGES,
  tryEvaluateInstantFastPath,
  computeScheduledAtUtc,
  isSentScheduleItemExpired,
  pruneExpiredSentScheduleItems,
} from './data/fridayData';
import { InlineActionCard, MarkdownRenderer } from './components/MarkdownRenderer';
import { ChatCardShareBar, type CardAssetPayload } from './components/ChatCardShareBar';
import {
  SlashCommandMenu,
  type InlineCardSubmitPayload,
  type ToolsGridTab,
} from './components/ChatToolsGridPanel';
import { FridayPlusSheet, type PlusSheetView } from './components/FridayPlusSheet';
import {
  detectDocumentOutputIntent,
  filterSlashCommands,
  parseChatCommand,
  type SlashCommandItem,
} from './lib/chatCommandRouter';
import { launchAppRedirect } from './lib/appAutoLauncher';
import { safeExternalUrl } from './lib/safeUrl';
import { sanitizeSvg } from './lib/sanitizeSvg';
import {
  formatHourLabel,
  getNextThemeTransitionDelayMs,
  getTimeBasedTheme,
  hydrateUserProfile,
  isValidThemePreference,
  loadUserProfile,
  resolveEffectiveTheme,
  saveUserProfile,
  type ThemePreference,
  type UserProfilePreferences,
} from './lib/userProfile';
import {
  getTodayIsoDate,
  isTaskCompletedToday,
  sanitizeTaskList,
  togglePersonalTask,
  type PersonalTaskItem,
} from './lib/tasksStore';
import {
  isWebHttpUrl,
  launchCustomOsApp,
  loadCustomOsAppsLocal,
  matchCustomOsAppCommand,
  sanitizeCustomOsAppList,
  saveCustomOsAppsLocal,
  type CustomOsApp,
} from './lib/customOsApps';
import {
  loadRoutinesLocal,
  matchRoutineCommand,
  sanitizeRoutineList,
  saveRoutinesLocal,
  type FridayRoutine,
} from './lib/routinesStore';
import {
  loadExpenseBudgetLocal,
  parseNaturalExpense,
  sanitizeExpenseBudgetState,
  saveExpenseBudgetLocal,
  type ExpenseBudgetState,
  type ExpenseEntry,
} from './lib/expensesStore';
import {
  loadQuickNotesLocal,
  parseQuickNoteCommand,
  sanitizeQuickNoteList,
  saveQuickNotesLocal,
  type QuickNote,
} from './lib/quickNotesStore';
import { DailyBriefingCard } from './components/DailyBriefingCard';
import { TaskHabitHub } from './components/TaskHabitHub';
import { ChatWorkspaceActions } from './components/ChatWorkspaceActions';
import { ArcReactorLogo } from './components/ArcReactorLogo';
import type {
  ActiveToolModal,
  AutoSendServerStatus,
} from './components/ToolModals';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallPrompt';
import {
  AutoSystemSettings,
  clearAllNonThemeLocalStorage,
  createInitialVaultState,
  createRepairEntry,
  extractLocalMemoriesFromPrompt,
  fetchWithSelfHeal,
  readLegacyLocalVaultForMigration,
  RepairLogEntry,
  SavedMemory,
  validateAndHealVault,
} from './lib/selfHealingStore';
import { extractInsightsFromChatHistory, hydrateWishHistory } from './lib/personalMemoryEngine';
import {
  extractFirstDisplayName,
  getCurrentGoogleUser,
  googleWorkspaceLogout,
  googleWorkspaceSignIn,
  hasLiveGoogleOAuthToken,
  initWorkspaceAuth,
  isGenericDisplayName,
  sendGmailMessage,
  subscribeWorkspaceAuthChange,
} from './lib/googleWorkspace';
import {
  auth,
  authFetch,
  establishWorkspaceSession,
  getOptionalIdToken,
  getWorkspaceSessionToken,
} from './lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import {
  decodeShareSnapshot,
  filterThreadsByQuery,
  type SharedSnapshotPayload,
} from './lib/chatUtils';
import { UndoToast } from './components/UndoToast';
import { pickNextNewChatIdeas, type NewChatIdea } from './lib/newChatIdeas';
import {
  autoOpenWhatsAppWithCard,
  buildAppShareUrl,
  resolveCardImageForAutoSend,
  shareRemoteImageWithText,
} from './lib/cardExport';
import {
  buildDefaultCardCopy,
  buildMessageCardSvg,
  extractOccasionFromPrompt,
  inferCardIconAndTheme,
} from './server/messageCardEngine';

const InstagramStudioModal = lazy(() =>
  import('./components/InstagramStudioModal').then((m) => ({
    default: m.InstagramStudioModal,
  }))
);
const CommandPaletteModal = lazy(() =>
  import('./components/CommandPaletteModal').then((m) => ({
    default: m.CommandPaletteModal,
  }))
);
const KeyboardShortcutsModal = lazy(() =>
  import('./components/KeyboardShortcutsModal').then((m) => ({
    default: m.KeyboardShortcutsModal,
  }))
);
const ShareSnapshotModal = lazy(() =>
  import('./components/ShareSnapshotModal').then((m) => ({
    default: m.ShareSnapshotModal,
  }))
);
const GoogleDocsModal = lazy(() =>
  import('./components/GoogleDocsModal').then((m) => ({
    default: m.GoogleDocsModal,
  }))
);
const GoogleSlidesModal = lazy(() =>
  import('./components/GoogleSlidesModal').then((m) => ({
    default: m.GoogleSlidesModal,
  }))
);
const GoogleSheetsModal = lazy(() =>
  import('./components/GoogleSheetsModal').then((m) => ({
    default: m.GoogleSheetsModal,
  }))
);
const GoogleMeetModal = lazy(() =>
  import('./components/GoogleMeetModal').then((m) => ({
    default: m.GoogleMeetModal,
  }))
);
const GoogleClassroomModal = lazy(() =>
  import('./components/GoogleClassroomModal').then((m) => ({
    default: m.GoogleClassroomModal,
  }))
);
const GoogleKeepModal = lazy(() =>
  import('./components/GoogleKeepModal').then((m) => ({
    default: m.GoogleKeepModal,
  }))
);

const FridayLiveOverlay = lazy(() =>
  import('./components/FridayLiveOverlay').then((m) => ({ default: m.FridayLiveOverlay }))
);
const ScheduleModal = lazy(() =>
  import('./components/ToolModals').then((m) => ({ default: m.ScheduleModal }))
);
const GoogleMapsModal = lazy(() =>
  import('./components/ToolModals').then((m) => ({ default: m.GoogleMapsModal }))
);
const ImageStudioModal = lazy(() =>
  import('./components/ToolModals').then((m) => ({ default: m.ImageStudioModal }))
);
const PriceCompareModal = lazy(() =>
  import('./components/ToolModals').then((m) => ({ default: m.PriceCompareModal }))
);
const ConnectedAppsModal = lazy(() =>
  import('./components/ToolModals').then((m) => ({ default: m.ConnectedAppsModal }))
);
const RoutinesModal = lazy(() =>
  import('./components/RoutinesModal').then((m) => ({ default: m.RoutinesModal }))
);
const ExpensesModal = lazy(() =>
  import('./components/ExpensesModal').then((m) => ({ default: m.ExpensesModal }))
);
const QuickNotesModal = lazy(() =>
  import('./components/QuickNotesModal').then((m) => ({ default: m.QuickNotesModal }))
);
const AutomationStudioModal = lazy(() =>
  import('./components/AutomationAndVaultModals').then((m) => ({
    default: m.AutomationStudioModal,
  }))
);
const LocalVaultModal = lazy(() =>
  import('./components/AutomationAndVaultModals').then((m) => ({ default: m.LocalVaultModal }))
);
const OccasionCardBlastModal = lazy(() =>
  import('./components/OccasionCardBlastModal').then((m) => ({
    default: m.OccasionCardBlastModal,
  }))
);
const DeepResearchModal = lazy(() =>
  import('./components/DeepResearchModal').then((m) => ({ default: m.DeepResearchModal }))
);
const CodeStudioModal = lazy(() =>
  import('./components/CodeStudioModal').then((m) => ({ default: m.CodeStudioModal }))
);
const SettingsProfileModal = lazy(() =>
  import('./components/SettingsAndLegalModals').then((m) => ({
    default: m.SettingsProfileModal,
  }))
);
const LegalPrivacyModal = lazy(() =>
  import('./components/SettingsAndLegalModals').then((m) => ({
    default: m.LegalPrivacyModal,
  }))
);

const INITIAL_INDIA_NEWS_THREAD: ChatThread = {
  id: 'thread-india-news',
  title: 'Latest news in India today',
  updatedAt: 'Today',
  messages: [
    {
      id: 'm-1',
      role: 'user',
      text: 'Latest news in India today',
      timestamp: '10:25 AM',
    },
    {
      id: 'm-2',
      role: 'assistant',
      text: 'Here is the live multi-agent digest of the top developments across India today.',
      timestamp: '10:25 AM',
      mode: 'search',
      ceoDispatchPlan:
        'Routed via **Friday Web Search (Google Search Grounding)** • Dispatched **Researcher** for live India technology, economy, and space updates.',
      selectedAgents: [
        {
          agentName: 'Researcher',
          taskFocus: 'Google Search Grounding & Fact Verification',
          contribution: `### Top Headlines in India Today\n- **AI & Semiconductor Mission**: India's sovereign AI compute clusters and semiconductor fabrication corridors in Gujarat and Assam reported accelerated milestone schedules.\n- **Digital Public Infrastructure (UPI & ONDC)**: Cross-border UPI instant settlement expanded to additional international corridors with record monthly volume.\n- **ISRO Space & Gaganyaan Program**: ISRO completed high-altitude recovery and propulsion verification tests ahead of upcoming orbital missions.\n- **Clean Energy & EV Grid**: Record solar-plus-storage tenders finalized alongside rapid expansion of national highway fast-charging hubs.`,
        },
      ],
      ceoFinalSynthesis:
        'Switch to **Friday Web Search** or tap any topic to pull real-time Google Search Grounding citations on a specific sector.',
      isGoogleGrounded: true,
      verificationBadge: 'Google Grounded · 2 Sources',
      webSearchQueries: ['latest technology and economy news India today', 'ISRO Gaganyaan updates'],
      sources: [
        { title: 'Google News India', uri: 'https://news.google.com' },
        { title: 'ISRO Official Updates', uri: 'https://www.isro.gov.in' },
      ],
    },
  ],
};

export default function App() {
  // Clean initial workspace state (hydrated from Cloud SQL when signed in)
  const initialVaultRef = useRef(createInitialVaultState([INITIAL_INDIA_NEWS_THREAD]));

  // User Profile, Preferences & Theme States (default: Auto — Light 6 AM–6 PM, Dark 6 PM–6 AM)
  const shouldPromoteAutoThemeRef = useRef(false);
  const [userProfile, setUserProfile] = useState<UserProfilePreferences>(() => {
    const base = loadUserProfile();
    try {
      const migrated = localStorage.getItem('friday_auto_theme_enabled_v1');
      if (!migrated) {
        shouldPromoteAutoThemeRef.current = true;
        localStorage.setItem('friday_auto_theme_enabled_v1', '1');
        localStorage.setItem('friday_ui_theme_mode_v1', 'auto');
        return saveUserProfile({ ...base, themePreference: 'auto' });
      }
      const savedMode = localStorage.getItem('friday_ui_theme_mode_v1');
      if (isValidThemePreference(savedMode)) {
        return saveUserProfile({ ...base, themePreference: savedMode });
      }
    } catch {}
    return base;
  });
  const [uiTheme, setUiTheme] = useState<'light' | 'dark'>(() => {
    try {
      const savedMode = localStorage.getItem('friday_ui_theme_mode_v1');
      if (savedMode === 'light' || savedMode === 'dark') return savedMode;
      if (savedMode === 'system') return resolveEffectiveTheme('system');
      const rawHours = localStorage.getItem('friday_auto_theme_hours_v1');
      if (rawHours) {
        const parsed = JSON.parse(rawHours) as { day?: number; night?: number };
        if (typeof parsed?.day === 'number' && typeof parsed?.night === 'number') {
          return getTimeBasedTheme(new Date(), parsed.day, parsed.night);
        }
      }
    } catch {}
    return getTimeBasedTheme(
      new Date(),
      userProfile.autoThemeDayStartHour,
      userProfile.autoThemeNightStartHour
    );
  });
  useEffect(() => {
    const dayHour = userProfile.autoThemeDayStartHour;
    const nightHour = userProfile.autoThemeNightStartHour;
    const apply = () => {
      const effective = resolveEffectiveTheme(
        userProfile.themePreference,
        new Date(),
        dayHour,
        nightHour
      );
      setUiTheme(effective);
      document.documentElement.classList.toggle('dark', effective === 'dark');
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', effective === 'dark' ? '#000000' : '#f8fafc');
      }
      try {
        localStorage.setItem('friday_ui_theme_v1', effective);
        localStorage.setItem('friday_ui_theme_mode_v1', userProfile.themePreference);
        localStorage.setItem(
          'friday_auto_theme_hours_v1',
          JSON.stringify({ day: dayHour, night: nightHour })
        );
      } catch {}
    };
    apply();

    if (userProfile.themePreference === 'auto') {
      let timerId: number | undefined;
      const scheduleNextBoundary = () => {
        if (timerId !== undefined) window.clearTimeout(timerId);
        const delay = getNextThemeTransitionDelayMs(new Date(), dayHour, nightHour);
        timerId = window.setTimeout(() => {
          apply();
          scheduleNextBoundary();
        }, delay);
      };
      scheduleNextBoundary();
      // Fallback interval handles device sleep/wake or manual clock changes cleanly
      const intervalId = window.setInterval(apply, 60 * 1000);
      const handleResume = () => {
        if (document.visibilityState === 'visible') {
          apply();
          scheduleNextBoundary();
        }
      };
      window.addEventListener('focus', handleResume);
      document.addEventListener('visibilitychange', handleResume);
      return () => {
        if (timerId !== undefined) window.clearTimeout(timerId);
        window.clearInterval(intervalId);
        window.removeEventListener('focus', handleResume);
        document.removeEventListener('visibilitychange', handleResume);
      };
    }

    if (userProfile.themePreference === 'system' && typeof window !== 'undefined' && window.matchMedia) {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      mql.addEventListener?.('change', apply);
      return () => mql.removeEventListener?.('change', apply);
    }
  }, [
    userProfile.themePreference,
    userProfile.autoThemeDayStartHour,
    userProfile.autoThemeNightStartHour,
  ]);

  const handleUpdateUserProfile = useCallback((partial: Partial<UserProfilePreferences>) => {
    setUserProfile((prev) => {
      const next = saveUserProfile({ ...prev, ...partial });
      const identityChanged =
        partial.email !== undefined ||
        partial.displayName !== undefined ||
        partial.phone !== undefined;
      if (identityChanged && (next.email || next.displayName)) {
        void establishWorkspaceSession({
          displayName: next.displayName,
          email: next.email,
          phone: next.phone,
        }).then((ws) => {
          if (!ws?.user) return;
          setSqlUid(ws.user.uid);
          sqlUidRef.current = ws.user.uid;
          setGoogleUser(
            ({
              uid: ws.user.uid,
              displayName: ws.user.displayName,
              email: ws.user.email,
              phoneNumber: ws.user.phone || '',
              photoURL: ws.user.photoURL,
              emailVerified: true,
              isAnonymous: false,
            } as unknown) as User
          );
          setIsGoogleAuthed(true);
          if (!sqlHydratedRef.current) {
            void hydrateFromCloudSqlRef.current?.();
          }
        });
      }
      return next;
    });
  }, []);

  const [legalTab, setLegalTab] = useState<'privacy' | 'terms' | 'oauth'>('privacy');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [routingMode, setRoutingMode] = useState<RoutingMode>('auto');
  const [showModeMenu, setShowModeMenu] = useState(false);
  const [language, setLanguage] = useState<string>('Auto');
  const [showTopLangMenu, setShowTopLangMenu] = useState(false);
  const [showInputLangMenu, setShowInputLangMenu] = useState(false);
  const [showPlusSheet, setShowPlusSheet] = useState(false);
  const [plusSheetView, setPlusSheetView] = useState<PlusSheetView>('menu');
  const [homeTab, setHomeTab] = useState<'chat' | 'task'>('chat');
  const [showMoreIdeas, setShowMoreIdeas] = useState(false);
  const [extraIdeas, setExtraIdeas] = useState<NewChatIdea[]>([]);
  const [searchToggle, setSearchToggle] = useState(false);
  const [deepResearchToggle, setDeepResearchToggle] = useState(false);
  const [isLiveOpen, setIsLiveOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveToolModal>(null);
  const [mapsInitialQuery, setMapsInitialQuery] = useState('Specialty Coffee & Tech Hubs in Bengaluru');
  const [shoppingInitialQuery, setShoppingInitialQuery] = useState('iPhone 16 128GB');
  const [automationInitialGoal, setAutomationInitialGoal] = useState('');
  const [instagramInitialTopic, setInstagramInitialTopic] = useState('');
  const [occasionBlastInitialOccasion, setOccasionBlastInitialOccasion] = useState('');
  const [deepResearchInitialQuery, setDeepResearchInitialQuery] = useState('');
  const [workspaceInitialQuery, setWorkspaceInitialQuery] = useState('');
  const [imageStudioSeed, setImageStudioSeed] = useState<CardAssetPayload | null>(null);

  // Everyday Chat Essentials, Command Palette, Onboarding & Share State
  const [threadSearch, setThreadSearch] = useState('');
  const [editingThreadId, setEditingThreadId] = useState<string | null>(null);
  const [editingThreadTitle, setEditingThreadTitle] = useState('');
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingMessageText, setEditingMessageText] = useState('');
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showWelcomeGuide, setShowWelcomeGuide] = useState<boolean>(true);
  const [sharedSnapshot, setSharedSnapshot] = useState<SharedSnapshotPayload | null>(null);
  const [freshChatIdeas, setFreshChatIdeas] = useState<NewChatIdea[]>(() => pickNextNewChatIdeas(3));
  const [undoToast, setUndoToast] = useState<{ thread: ChatThread; index: number } | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  // Coding Agent Parameters & Active Code Studio Project (Synced to Cloud SQL)
  const [coderParams, setCoderParams] = useState<CoderParameters>(DEFAULT_CODER_PARAMS);
  const [codeStudioProject, setCodeStudioProject] = useState<CoderProjectResult | null>(null);
  const [sqlUid, setSqlUid] = useState<string | null>(null);
  const [hasLegacyLocalData, setHasLegacyLocalData] = useState<boolean>(false);
  const [isMigratingLegacyData, setIsMigratingLegacyData] = useState<boolean>(false);
  const [legacyImportNotice, setLegacyImportNotice] = useState<string | null>(null);
  const sqlHydratedRef = useRef<boolean>(false);
  const sqlUidRef = useRef<string | null>(null);
  sqlUidRef.current = sqlUid;
  const hydrateFromCloudSqlRef = useRef<(() => Promise<void>) | null>(null);
  const deletedScheduleIdsRef = useRef<Set<string>>(new Set());
  const pendingAutoCreateIdsRef = useRef<Set<string>>(new Set());
  const igSyncTimerRef = useRef<number | null>(null);

  // Persisted Local Vault States
  const [threads, setThreads] = useState<ChatThread[]>(initialVaultRef.current.threads);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [scheduleItems, setScheduleItems] = useState<ScheduleItem[]>(
    initialVaultRef.current.scheduleItems
  );
  const [autoSendServerStatus, setAutoSendServerStatus] = useState<AutoSendServerStatus | null>(
    null
  );
  const [dismissedDueAlertIds, setDismissedDueAlertIds] = useState<string[]>([]);
  const [dueAlertBusyId, setDueAlertBusyId] = useState<string | null>(null);
  const [dueAlertStatus, setDueAlertStatus] = useState<string | null>(null);
  const [contacts, setContacts] = useState<SmartContact[]>(initialVaultRef.current.contacts);
  const [memories, setMemories] = useState<SavedMemory[]>(initialVaultRef.current.memories);
  const [personalTasks, setPersonalTasks] = useState<PersonalTaskItem[]>([]);
  const [customOsApps, setCustomOsApps] = useState<CustomOsApp[]>(() =>
    loadCustomOsAppsLocal()
  );
  const [routines, setRoutines] = useState<FridayRoutine[]>(() => loadRoutinesLocal());
  const [expenseBudget, setExpenseBudget] = useState<ExpenseBudgetState>(() =>
    loadExpenseBudgetLocal()
  );
  const [quickNotes, setQuickNotes] = useState<QuickNote[]>(() => loadQuickNotesLocal());
  const [repairLogs, setRepairLogs] = useState<RepairLogEntry[]>(
    initialVaultRef.current.repairLogs
  );
  const [autoSettings, setAutoSettings] = useState<AutoSystemSettings>(
    initialVaultRef.current.settings
  );
  const [isAutoUpdating, setIsAutoUpdating] = useState(false);

  // Google Workspace & Cloud Auth States (Backed by live Firebase Auth session)
  const [googleUser, setGoogleUser] = useState<User | null>(() => getCurrentGoogleUser());
  const [isGoogleAuthed, setIsGoogleAuthed] = useState<boolean>(false);

  // Input & Streaming States
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const [attachment, setAttachment] = useState<{
    name: string;
    mimeType: string;
    data: string;
    previewUrl: string;
    visualScan?: ChatImageVisualScan;
    isScanning?: boolean;
  } | null>(null);
  const [followUpTarget, setFollowUpTarget] = useState<{
    messageId: string;
    excerpt: string;
    topic: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const gmailAutoSendingIdsRef = useRef<Set<string>>(new Set());
  const autoOpenedWhatsAppIdsRef = useRef<Set<string>>(new Set());
  const [autoOpenWhatsApp, setAutoOpenWhatsApp] = useState<boolean>(true);
  const autoOpenWhatsAppRef = useRef(autoOpenWhatsApp);
  autoOpenWhatsAppRef.current = autoOpenWhatsApp;

  const handleToggleAutoOpenWhatsApp = useCallback((next: boolean) => {
    setAutoOpenWhatsApp(next);
    autoOpenWhatsAppRef.current = next;
  }, []);

  const appendRepairLog = useCallback((entry: RepairLogEntry) => {
    setRepairLogs((prev) => [entry, ...prev].slice(0, 50));
  }, []);

  const addOrMergeMemory = useCallback(
    (newMem: Omit<SavedMemory, 'id' | 'updatedAt'>) => {
      if (!newMem.content || !newMem.content.trim()) return;
      const incomingKey = String(newMem.key || 'Saved Note').trim() || 'Saved Note';
      setMemories((prev) => {
        const normKey = incomingKey.toLowerCase();
        const existsIdx = prev.findIndex(
          (m) => String(m?.key || (m as any)?.title || '').trim().toLowerCase() === normKey
        );
        if (existsIdx >= 0) {
          const updated = [...prev];
          updated[existsIdx] = {
            ...updated[existsIdx],
            key: String(updated[existsIdx]?.key || (updated[existsIdx] as any)?.title || incomingKey).trim(),
            content: newMem.content.trim(),
            updatedAt: new Date().toISOString(),
          };
          return updated;
        }
        return [
          {
            id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            key: incomingKey,
            content: newMem.content.trim(),
            category: newMem.category,
            source: newMem.source,
            updatedAt: new Date().toISOString(),
          },
          ...prev,
        ].slice(0, 50);
      });
    },
    []
  );

  const recordSavedSignInInVault = useCallback(
    (user: User) => {
      const email = user.email || '';
      const name = user.displayName || (email ? email.split('@')[0] : 'Workspace User');
      if (!email) return;
      addOrMergeMemory({
        key: 'Saved Google Sign-In Account',
        content: `${name} (${email}) — Connected & saved across sessions for Gmail, Calendar, Tasks, Drive, and Contacts`,
        category: 'Preference',
        source: 'user',
      });
      setContacts((prev) => {
        const hasSelf = prev.some((c) => c.email?.toLowerCase() === email.toLowerCase());
        if (hasSelf) return prev;
        return [
          {
            id: 'c-saved-signin',
            name,
            phone: user.phoneNumber || '',
            email,
            relation: 'Signed-In Owner',
          },
          ...prev,
        ];
      });
    },
    [addOrMergeMemory]
  );

  // Initialize Google Workspace / Cloud SQL Auth listener
  useEffect(() => {
    const unsub = initWorkspaceAuth(
      (user) => {
        setGoogleUser(user);
        setIsGoogleAuthed(true);
        recordSavedSignInInVault(user);
        if (user.uid) {
          setSqlUid(user.uid);
          sqlUidRef.current = user.uid;
          void hydrateFromCloudSqlRef.current?.();
        }
      },
      () => {
        setIsGoogleAuthed(false);
      }
    );
    return () => unsub();
  }, [recordSavedSignInInVault]);

  // Detect whether any legacy pre-SQL browser data exists (read-only) for optional one-time import
  useEffect(() => {
    try {
      const legacy = readLegacyLocalVaultForMigration([INITIAL_INDIA_NEWS_THREAD]);
      if (legacy && ((legacy.threads && legacy.threads.length > 0) || (legacy.contacts && legacy.contacts.length > 0))) {
        setHasLegacyLocalData(true);
      }
    } catch {}
  }, []);

  // Hydrate full Friday workspace from Cloud SQL for the active signed-in session
  const hydrateFromCloudSql = useCallback(async () => {
    try {
      const res = await authFetch('/api/db/workspace');
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.ok) return;
      if (data.user?.uid) {
        const uidStr = String(data.user.uid);
        setSqlUid(uidStr);
        sqlUidRef.current = uidStr;
        setIsGoogleAuthed(true);
        setGoogleUser((prev) => ({
          ...(prev || {}),
          uid: uidStr,
          email: String(data.user.email || prev?.email || ''),
          displayName: String(data.user.displayName || prev?.displayName || 'Friday User'),
          photoURL: data.user.photoUrl || data.user.photoURL || prev?.photoURL || null,
          phoneNumber: String(prev?.phoneNumber || ''),
          emailVerified: Boolean(data.user.email),
          isAnonymous: false,
        }) as unknown as User);
      }
      if (Array.isArray(data.threads) && data.threads.length > 0) {
        setThreads(data.threads);
      }
      if (Array.isArray(data.contacts)) {
        setContacts(
          data.contacts
            .filter((c: any) => c && typeof c === 'object')
            .map((c: any) => ({
              id: String(c.id || `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
              name: String(c.name || 'Contact'),
              phone: String(c.phone || ''),
              email: String(c.email || ''),
              relation: String(c.relation || c.relationship || 'Contact'),
            }))
        );
      }
      if (Array.isArray(data.memories)) {
        setMemories(
          data.memories
            .filter((m: any) => m && typeof m === 'object' && typeof m.content === 'string')
            .map((m: any) => ({
              id: String(m.id || `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
              key: String(m.key || m.title || 'Saved Note').trim() || 'Saved Note',
              content: String(m.content || ''),
              category: (m.category || 'Fact') as SavedMemory['category'],
              updatedAt: String(m.updatedAt || m.createdAt || new Date().toISOString()),
              source: (m.source === 'auto-learned' || m.source === 'auto-update' ? m.source : 'user') as SavedMemory['source'],
            }))
        );
      }
      if (Array.isArray(data.scheduleItems)) {
        const deletedIds = deletedScheduleIdsRef.current;
        setScheduleItems(
          data.scheduleItems.filter((item: ScheduleItem) => item?.id && !deletedIds.has(item.id))
        );
      }
      const logList = Array.isArray(data.repairLogs)
        ? data.repairLogs
        : Array.isArray(data.logs)
        ? data.logs
        : null;
      if (logList) {
        setRepairLogs(
          logList
            .filter((l: any) => l && typeof l === 'object')
            .map((l: any) => ({
              id: String(l.id || `log-${Date.now()}`),
              timestamp: String(l.timestamp || ''),
              issue: String(l.issue || l.title || 'System Log'),
              actionTaken: String(l.actionTaken || l.detail || ''),
              category: (l.category || l.type || 'storage') as RepairLogEntry['category'],
              status: l.status === 'updated' ? 'updated' : 'fixed',
            }))
        );
      }
      if (data.settings && typeof data.settings === 'object') {
        if (typeof data.settings.language === 'string' && data.settings.language) {
          setLanguage(data.settings.language);
        }
        if (typeof data.settings.autoOpenWhatsapp === 'boolean') {
          setAutoOpenWhatsApp(data.settings.autoOpenWhatsapp);
          autoOpenWhatsAppRef.current = data.settings.autoOpenWhatsapp;
        }
        if (typeof data.settings.welcomeDismissed === 'boolean') {
          setShowWelcomeGuide(!data.settings.welcomeDismissed);
        }
        if (data.settings.profile && typeof data.settings.profile === 'object') {
          const hydratedProfile = hydrateUserProfile(data.settings.profile);
          if (shouldPromoteAutoThemeRef.current) {
            hydratedProfile.themePreference = 'auto';
            shouldPromoteAutoThemeRef.current = false;
          } else if (isValidThemePreference(data.settings.theme)) {
            hydratedProfile.themePreference = data.settings.theme;
          }
          setUserProfile((prev) => {
            const incomingName = String(data.user?.displayName || '').trim();
            const currentName = !isGenericDisplayName(hydratedProfile.displayName)
              ? hydratedProfile.displayName
              : !isGenericDisplayName(prev.displayName)
              ? prev.displayName
              : '';
            const nextName =
              currentName || (!isGenericDisplayName(incomingName) ? incomingName : '');
            return {
              ...hydratedProfile,
              displayName: nextName,
              email: hydratedProfile.email || String(data.user?.email || prev.email || ''),
              phone: hydratedProfile.phone || prev.phone || '',
            };
          });
        } else if (shouldPromoteAutoThemeRef.current || isValidThemePreference(data.settings.theme)) {
          const nextThemePref = shouldPromoteAutoThemeRef.current ? 'auto' : data.settings.theme;
          shouldPromoteAutoThemeRef.current = false;
          setUserProfile((prev) => {
            const incomingName = String(data.user?.displayName || '').trim();
            const nextName = !isGenericDisplayName(prev.displayName)
              ? prev.displayName
              : !isGenericDisplayName(incomingName)
              ? incomingName
              : '';
            return {
              ...prev,
              themePreference: nextThemePref,
              displayName: nextName,
              email: prev.email || String(data.user?.email || ''),
            };
          });
        }
        if (data.settings.autoSystemSettings && typeof data.settings.autoSystemSettings === 'object') {
          setAutoSettings((prev) => ({ ...prev, ...data.settings.autoSystemSettings }));
        }
        if (data.settings.coderParams && typeof data.settings.coderParams === 'object') {
          setCoderParams((prev) => ({ ...prev, ...data.settings.coderParams }));
        }
      }
      const studio =
        data.studioState && typeof data.studioState === 'object'
          ? data.studioState
          : data.studioStates && typeof data.studioStates === 'object'
          ? data.studioStates
          : null;
      if (studio) {
        const codeProj = studio.code_studio_project || studio.code_studio;
        if (codeProj) {
          setCodeStudioProject(codeProj);
        }
        if (Array.isArray(studio.wish_history)) {
          hydrateWishHistory(studio.wish_history);
        }
        if (Array.isArray(studio.tasks_habits)) {
          setPersonalTasks(sanitizeTaskList(studio.tasks_habits));
        }
        if (Array.isArray(studio.custom_os_apps)) {
          const syncedApps = sanitizeCustomOsAppList(studio.custom_os_apps);
          setCustomOsApps((prev) => {
            // Preserve local apps if cloud record is empty and user already added apps locally
            const next = syncedApps.length > 0 || prev.length === 0 ? syncedApps : prev;
            saveCustomOsAppsLocal(next);
            return next;
          });
        }
        if (Array.isArray(studio.routines)) {
          const syncedRoutines = sanitizeRoutineList(studio.routines);
          if (syncedRoutines.length > 0) {
            setRoutines(syncedRoutines);
            saveRoutinesLocal(syncedRoutines);
          }
        }
        if (studio.expenses_budget && typeof studio.expenses_budget === 'object') {
          const syncedExp = sanitizeExpenseBudgetState(studio.expenses_budget);
          setExpenseBudget((prev) => {
            const next =
              syncedExp.entries.length > 0 || prev.entries.length === 0 ? syncedExp : prev;
            saveExpenseBudgetLocal(next);
            return next;
          });
        }
        if (Array.isArray(studio.quick_notes)) {
          const syncedNotes = sanitizeQuickNoteList(studio.quick_notes);
          setQuickNotes((prev) => {
            const next = syncedNotes.length > 0 || prev.length === 0 ? syncedNotes : prev;
            saveQuickNotesLocal(next);
            return next;
          });
        }
        const igSnap = studio.instagram_studio || studio.instagram;
        if (igSnap) {
          import('./components/InstagramStudioModal')
            .then((mod) => {
              mod.hydrateInstagramCloudState(igSnap);
            })
            .catch(() => {});
        }
      }
      sqlHydratedRef.current = true;
    } catch {
      // Keep interactive in-memory state if auth session is temporarily unavailable
    }
  }, []);

  hydrateFromCloudSqlRef.current = hydrateFromCloudSql;

  // Wire Firebase Auth state & cross-modal workspace auth events directly to Cloud SQL hydration
  useEffect(() => {
    const unsubFb = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        setSqlUid(fbUser.uid);
        sqlUidRef.current = fbUser.uid;
        void hydrateFromCloudSql();
      } else if (!sqlUidRef.current && !getWorkspaceSessionToken()) {
        sqlHydratedRef.current = false;
      }
    });
    const unsubWs = subscribeWorkspaceAuthChange((wsUser) => {
      if (wsUser) {
        setGoogleUser(wsUser);
        setIsGoogleAuthed(true);
        const wsName = String(wsUser.displayName || '').trim();
        const wsEmail = String(wsUser.email || '').trim();
        if ((wsName && !isGenericDisplayName(wsName)) || wsEmail) {
          setUserProfile((prev) => {
            const shouldUpdateName =
              Boolean(wsName && !isGenericDisplayName(wsName)) &&
              isGenericDisplayName(prev.displayName);
            const shouldUpdateEmail = Boolean(wsEmail) && !prev.email;
            if (!shouldUpdateName && !shouldUpdateEmail) return prev;
            const updated = saveUserProfile({
              displayName: shouldUpdateName ? wsName : prev.displayName,
              email: shouldUpdateEmail ? wsEmail : prev.email,
            });
            return updated;
          });
        }
        if (wsUser.uid) {
          setSqlUid(wsUser.uid);
          sqlUidRef.current = wsUser.uid;
          void hydrateFromCloudSql();
        }
      } else {
        setGoogleUser(null);
        setIsGoogleAuthed(false);
        setSqlUid(null);
        sqlUidRef.current = null;
        sqlHydratedRef.current = false;
      }
    });
    return () => {
      unsubFb();
      unsubWs();
    };
  }, [hydrateFromCloudSql]);

  // Register Instagram Studio Cloud SQL sync callback
  useEffect(() => {
    let active = true;
    import('./components/InstagramStudioModal')
      .then((mod) => {
        if (!active) return;
        mod.setInstagramCloudSyncHandler((snapshot) => {
          if (!sqlHydratedRef.current || !sqlUidRef.current) return;
          if (igSyncTimerRef.current) window.clearTimeout(igSyncTimerRef.current);
          igSyncTimerRef.current = window.setTimeout(() => {
            void authFetch('/api/db/studio/instagram', {
              method: 'PUT',
              body: JSON.stringify({ data: snapshot }),
            }).catch(() => {});
          }, 800);
        });
      })
      .catch(() => {});
    return () => {
      active = false;
      if (igSyncTimerRef.current) window.clearTimeout(igSyncTimerRef.current);
    };
  }, []);

  const handleImportLegacyBrowserData = useCallback(async () => {
    if (!sqlUidRef.current || isMigratingLegacyData) return;
    setIsMigratingLegacyData(true);
    setLegacyImportNotice(null);
    try {
      const legacy = readLegacyLocalVaultForMigration([INITIAL_INDIA_NEWS_THREAD]);
      const payload = {
        threads: legacy?.threads || threads,
        contacts: legacy?.contacts || contacts,
        memories: legacy?.memories || memories,
        scheduleItems: (legacy?.scheduleItems || scheduleItems).filter(
          (item) => item?.id && !deletedScheduleIdsRef.current.has(item.id)
        ),
        settings: {
          language,
          theme: userProfile.themePreference,
          autoOpenWhatsapp: autoOpenWhatsAppRef.current,
          welcomeDismissed: !showWelcomeGuide,
          profile: userProfile,
          autoSystemSettings: autoSettings,
          coderParams,
        },
        studioState: {
          ...(codeStudioProject ? { code_studio_project: codeStudioProject } : {}),
        },
        repairLogs: legacy?.repairLogs || repairLogs,
      };
      const res = await authFetch('/api/db/migrate-local', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Import failed');
      clearAllNonThemeLocalStorage();
      setHasLegacyLocalData(false);
      setLegacyImportNotice('Previous data imported and local cache cleared.');
      await hydrateFromCloudSql();
    } catch {
      setLegacyImportNotice('Could not import previous data right now.');
    } finally {
      setIsMigratingLegacyData(false);
    }
  }, [
    autoSettings,
    codeStudioProject,
    coderParams,
    contacts,
    hydrateFromCloudSql,
    isMigratingLegacyData,
    language,
    memories,
    repairLogs,
    scheduleItems,
    showWelcomeGuide,
    threads,
    userProfile,
  ]);

  // Debounced Cloud SQL persistence hooks (zero localStorage/IndexedDB writes)
  useEffect(() => {
    if (!sqlUid || !sqlHydratedRef.current) return;
    const t = window.setTimeout(() => {
      void authFetch('/api/db/threads', {
        method: 'PUT',
        body: JSON.stringify({ threads }),
      }).catch(() => {});
    }, 900);
    return () => window.clearTimeout(t);
  }, [sqlUid, threads]);

  useEffect(() => {
    if (!sqlUid || !sqlHydratedRef.current) return;
    const t = window.setTimeout(() => {
      void authFetch('/api/db/contacts', {
        method: 'PUT',
        body: JSON.stringify({ contacts }),
      }).catch(() => {});
    }, 800);
    return () => window.clearTimeout(t);
  }, [sqlUid, contacts]);

  useEffect(() => {
    if (!sqlUid || !sqlHydratedRef.current) return;
    const t = window.setTimeout(() => {
      void authFetch('/api/db/memories', {
        method: 'PUT',
        body: JSON.stringify({ memories }),
      }).catch(() => {});
    }, 800);
    return () => window.clearTimeout(t);
  }, [sqlUid, memories]);

  useEffect(() => {
    if (!sqlUid || !sqlHydratedRef.current) return;
    const t = window.setTimeout(() => {
      void authFetch('/api/db/settings', {
        method: 'PUT',
        body: JSON.stringify({
          language,
          theme: userProfile.themePreference,
          autoOpenWhatsapp: autoOpenWhatsApp,
          welcomeDismissed: !showWelcomeGuide,
          profile: userProfile,
          autoSystemSettings: autoSettings,
          coderParams,
        }),
      }).catch(() => {});
    }, 700);
    return () => window.clearTimeout(t);
  }, [sqlUid, language, autoOpenWhatsApp, showWelcomeGuide, userProfile, autoSettings, coderParams]);

  useEffect(() => {
    if (!sqlUid || !sqlHydratedRef.current) return;
    const t = window.setTimeout(() => {
      void authFetch('/api/db/studio/tasks_habits', {
        method: 'PUT',
        body: JSON.stringify({ data: personalTasks }),
      }).catch(() => {});
    }, 800);
    return () => window.clearTimeout(t);
  }, [sqlUid, personalTasks]);

  useEffect(() => {
    saveCustomOsAppsLocal(customOsApps);
    if (!sqlUid || !sqlHydratedRef.current) return;
    const t = window.setTimeout(() => {
      void authFetch('/api/db/studio/custom_os_apps', {
        method: 'PUT',
        body: JSON.stringify({ data: customOsApps }),
      }).catch(() => {});
    }, 800);
    return () => window.clearTimeout(t);
  }, [sqlUid, customOsApps]);

  useEffect(() => {
    saveRoutinesLocal(routines);
    if (!sqlUid || !sqlHydratedRef.current) return;
    const t = window.setTimeout(() => {
      void authFetch('/api/db/studio/routines', {
        method: 'PUT',
        body: JSON.stringify({ data: routines }),
      }).catch(() => {});
    }, 800);
    return () => window.clearTimeout(t);
  }, [sqlUid, routines]);

  useEffect(() => {
    saveExpenseBudgetLocal(expenseBudget);
    if (!sqlUid || !sqlHydratedRef.current) return;
    const t = window.setTimeout(() => {
      void authFetch('/api/db/studio/expenses_budget', {
        method: 'PUT',
        body: JSON.stringify({ data: expenseBudget }),
      }).catch(() => {});
    }, 800);
    return () => window.clearTimeout(t);
  }, [sqlUid, expenseBudget]);

  useEffect(() => {
    saveQuickNotesLocal(quickNotes);
    if (!sqlUid || !sqlHydratedRef.current) return;
    const t = window.setTimeout(() => {
      void authFetch('/api/db/studio/quick_notes', {
        method: 'PUT',
        body: JSON.stringify({ data: quickNotes }),
      }).catch(() => {});
    }, 800);
    return () => window.clearTimeout(t);
  }, [sqlUid, quickNotes]);

  const handleAddExpense = useCallback((entry: Omit<ExpenseEntry, 'id' | 'createdAt'>) => {
    setExpenseBudget((prev) => ({
      ...prev,
      entries: [
        {
          ...entry,
          id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          createdAt: new Date().toISOString(),
        },
        ...prev.entries,
      ].slice(0, 500),
    }));
  }, []);

  const handleAddQuickNote = useCallback(
    (note: Omit<QuickNote, 'id' | 'createdAt' | 'updatedAt'>) => {
      const nowIso = new Date().toISOString();
      setQuickNotes((prev) => [
        {
          ...note,
          id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        ...prev,
      ].slice(0, 200));
    },
    []
  );

  // Check due reminders & daily habits every 30s and fire browser notifications when permitted
  useEffect(() => {
    if (personalTasks.length === 0) return;
    const checkDue = () => {
      if (typeof window === 'undefined' || typeof Notification === 'undefined') return;
      if (Notification.permission !== 'granted') return;
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;
      const todayIso = getTodayIsoDate(now);
      const dueIds: string[] = [];
      for (const task of personalTasks) {
        if (!task.dueTime || task.dueTime !== currentHHMM) continue;
        if (task.lastNotifiedDate === todayIso) continue;
        if (isTaskCompletedToday(task, todayIso)) continue;
        try {
          new Notification(
            task.kind === 'habit' ? 'Daily habit reminder' : 'Friday reminder',
            { body: task.title, tag: `friday-task-${task.id}` }
          );
          dueIds.push(task.id);
        } catch {}
      }
      if (dueIds.length > 0) {
        setPersonalTasks((prev) =>
          prev.map((item) =>
            dueIds.includes(item.id) ? { ...item, lastNotifiedDate: todayIso } : item
          )
        );
      }
    };
    checkDue();
    const interval = window.setInterval(checkDue, 30 * 1000);
    return () => window.clearInterval(interval);
  }, [personalTasks]);

  // Poll Cloud SQL for any background answers still finishing from before the user reopened the app
  useEffect(() => {
    if (!sqlUid || !sqlHydratedRef.current) return;
    const hasPendingBgMessage = threads.some((t) =>
      t.messages.some((m: any) => Boolean(m?.backgroundPending))
    );
    if (!hasPendingBgMessage) return;
    const interval = window.setInterval(async () => {
      try {
        const res = await authFetch('/api/db/background-tasks');
        if (!res.ok) return;
        const data = await res.json();
        const tasks = Array.isArray(data?.tasks) ? data.tasks : [];
        const stillActive = tasks.some(
          (task: any) => task.status === 'pending' || task.status === 'running'
        );
        if (!stillActive) {
          await hydrateFromCloudSql();
        }
      } catch {}
    }, 2500);
    return () => window.clearInterval(interval);
  }, [sqlUid, threads, hydrateFromCloudSql]);

  useEffect(() => {
    if (!sqlUid || !sqlHydratedRef.current || !codeStudioProject) return;
    const t = window.setTimeout(() => {
      void authFetch('/api/db/studio/code_studio', {
        method: 'PUT',
        body: JSON.stringify({ data: codeStudioProject }),
      }).catch(() => {});
    }, 1000);
    return () => window.clearTimeout(t);
  }, [sqlUid, codeStudioProject]);

  useEffect(() => {
    if (!sqlUid || !sqlHydratedRef.current) return;
    const t = window.setTimeout(() => {
      void authFetch('/api/db/logs', {
        method: 'PUT',
        body: JSON.stringify({ logs: repairLogs }),
      }).catch(() => {});
    }, 1200);
    return () => window.clearTimeout(t);
  }, [sqlUid, repairLogs]);

  // Global window error & unhandledrejection self-healing listeners (ignoring benign Vite/ResizeObserver browser events)
  useEffect(() => {
    const isBenignBrowserNoise = (msg: string) => {
      const m = (msg || '').toLowerCase();
      return (
        !m ||
        m.includes('resizeobserver loop') ||
        m.includes('script error') ||
        m.includes('@vite/client') ||
        m.includes('websocket') ||
        m.includes('aborterror')
      );
    };
    const handleWindowError = (event: ErrorEvent) => {
      const msg = event.message || '';
      if (isBenignBrowserNoise(msg)) return;
      appendRepairLog(
        createRepairEntry(
          `Caught runtime error: ${msg.slice(0, 90)}`,
          'Isolated exception and preserved active session state automatically',
          'runtime',
          'fixed'
        )
      );
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason =
        typeof event.reason === 'string'
          ? event.reason
          : event.reason?.message || '';
      if (isBenignBrowserNoise(reason)) return;
      appendRepairLog(
        createRepairEntry(
          `Handled async rejection: ${reason.slice(0, 90)}`,
          'Self-healed background task without interrupting UI',
          'runtime',
          'fixed'
        )
      );
    };
    window.addEventListener('error', handleWindowError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleWindowError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, [appendRepairLog]);

  // Autonomous Background Auto-Update & Self-Healing Routine
  const runAutoUpdateAndSelfHeal = useCallback(async () => {
    if (isAutoUpdating) return;
    setIsAutoUpdating(true);
    try {
      // 1. Validate & heal local data structures
      const { state: healed, repairs } = validateAndHealVault(
        {
          schemaVersion: 3,
          threads,
          scheduleItems,
          contacts,
          memories,
          repairLogs,
          settings: autoSettings,
        },
        [INITIAL_INDIA_NEWS_THREAD]
      );
      if (repairs.length > 0) {
        setThreads(healed.threads);
        setScheduleItems(healed.scheduleItems);
        setContacts(healed.contacts);
        setMemories(healed.memories);
      }

      // 2. Fetch fresh background intelligence update from server
      const res = await fetch('/api/friday/auto-update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memories: memories.slice(0, 5),
          scheduleCount: scheduleItems.length,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.digestContent) {
          addOrMergeMemory({
            key: data.digestKey || 'Auto-Updated Live Briefing',
            content: data.digestContent,
            category: 'Live Digest',
            source: 'auto-update',
          });
        }
      }

      const nowIso = new Date().toISOString();
      setAutoSettings((prev) => ({
        ...prev,
        lastAutoUpdateAt: nowIso,
        lastIntegrityCheckAt: nowIso,
      }));
      appendRepairLog(
        createRepairEntry(
          'Periodic Auto-Update & Integrity Verification',
          `Synced live knowledge briefing and verified ${threads.length} threads & ${memories.length} local memories`,
          'update',
          'updated'
        )
      );
    } catch {
      appendRepairLog(
        createRepairEntry(
          'Offline during scheduled auto-update',
          'Verified local vault integrity offline and queued next update cycle',
          'update',
          'fixed'
        )
      );
    } finally {
      setIsAutoUpdating(false);
    }
  }, [
    addOrMergeMemory,
    appendRepairLog,
    autoSettings,
    contacts,
    isAutoUpdating,
    memories,
    repairLogs,
    scheduleItems,
    threads,
  ]);

  // Run periodic auto-update over time based on user interval
  useEffect(() => {
    if (!autoSettings.autoUpdateEnabled) return;
    const intervalMs = Math.max(1, autoSettings.autoUpdateIntervalMinutes || 15) * 60 * 1000;
    const timer = setInterval(() => {
      runAutoUpdateAndSelfHeal();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [
    autoSettings.autoUpdateEnabled,
    autoSettings.autoUpdateIntervalMinutes,
    runAutoUpdateAndSelfHeal,
  ]);

  const scheduleItemsRef = useRef(scheduleItems);
  scheduleItemsRef.current = scheduleItems;

  const mergeServerAutoJobs = useCallback((serverJobs: ScheduleItem[]) => {
    if (!Array.isArray(serverJobs)) return;
    const nowMs = Date.now();
    const deletedIds = deletedScheduleIdsRef.current;
    const pendingCreateIds = pendingAutoCreateIdsRef.current;
    setScheduleItems((prev) => {
      const seen = new Set<string>();
      const merged: ScheduleItem[] = [];
      for (const job of serverJobs) {
        if (!job?.id || seen.has(job.id) || deletedIds.has(job.id)) continue;
        if (isSentScheduleItemExpired(job, nowMs)) continue;
        seen.add(job.id);
        merged.push(job);
      }
      // Server is the single source of truth for auto-messages; only keep local non-auto reminders or in-flight creates
      for (const item of prev) {
        if (!item?.id || seen.has(item.id) || deletedIds.has(item.id)) continue;
        if (item.isAutoMessage && !pendingCreateIds.has(item.id)) continue;
        if (isSentScheduleItemExpired(item, nowMs)) continue;
        seen.add(item.id);
        merged.push(item);
      }
      return merged;
    });
  }, []);

  const syncScheduledMessagesWithServer = useCallback(
    async (pushLocalItems = false) => {
      try {
        const res = pushLocalItems
          ? await authFetch('/api/friday/scheduled-messages/sync', {
              method: 'POST',
              body: JSON.stringify({
                items: scheduleItemsRef.current.filter((i) => i.isAutoMessage),
              }),
            })
          : await authFetch('/api/friday/scheduled-messages');
        if (!res.ok) return;
        const snapshot = await res.json();
        setAutoSendServerStatus({
          running: Boolean(snapshot.running),
          armedCount: Number(snapshot.armedCount || 0),
          readyCount: Number(snapshot.readyCount || 0),
          sentCount: Number(snapshot.sentCount || 0),
          failedCount: Number(snapshot.failedCount || 0),
          lastTickIso: snapshot.lastTickIso || null,
          carriers: snapshot.carriers || {
            whatsappCloudApi: false,
            twilioWhatsapp: false,
            twilioSms: false,
            resendEmail: false,
            webhookRelay: false,
            hasExternalCarrier: false,
          },
        });
        if (Array.isArray(snapshot.jobs)) {
          // Trigger browser notification if a job transitioned to ready_to_send / sent / failed
          const prevById = new Map(scheduleItemsRef.current.map((j) => [j.id, j.deliveryStatus]));
          for (const job of snapshot.jobs) {
            const prevStatus = prevById.get(job.id);
            if (
              prevStatus === 'scheduled' &&
              (job.deliveryStatus === 'ready_to_send' ||
                job.deliveryStatus === 'sent' ||
                job.deliveryStatus === 'failed') &&
              typeof Notification !== 'undefined' &&
              Notification.permission === 'granted'
            ) {
              try {
                new Notification(
                  job.deliveryStatus === 'sent'
                    ? `Sent: ${job.title}`
                    : job.deliveryStatus === 'failed'
                    ? `Auto-Send Failed: ${job.title}`
                    : `Ready to Send: ${job.title}`,
                  { body: job.deliveryNote || job.generatedMessage || 'Open Friday to review.' }
                );
              } catch {}
            }

            // Automatically open WhatsApp with recipient, message, and card PNG right at the scheduled time (once per job)
            if (
              prevStatus === 'scheduled' &&
              job.isAutoMessage &&
              job.autoSendEnabled !== false &&
              !job.completed &&
              job.channel === 'WHATSAPP' &&
              job.deliveryStatus === 'ready_to_send' &&
              autoOpenWhatsAppRef.current &&
              !autoOpenedWhatsAppIdsRef.current.has(job.id)
            ) {
              autoOpenedWhatsAppIdsRef.current.add(job.id);
              setDismissedDueAlertIds((prev) => prev.filter((x) => x !== job.id));
              void autoOpenWhatsAppWithCard({
                hasMedia: Boolean(job.hasMedia),
                imageUrl: job.mediaUrl || `/api/friday/media/${encodeURIComponent(job.id)}`,
                title: job.mediaTitle || job.title,
                message: job.generatedMessage || job.title,
                recipientTarget: job.recipientTarget,
              }).then((result) => {
                setDueAlertStatus(result.status);
              });
            }

            // Free No-API Email Auto-Send: when Google OAuth is live, automatically send due EMAIL jobs WITH card image to ALL recipients in parallel!
            if (
              job.isAutoMessage &&
              job.autoSendEnabled &&
              !job.completed &&
              job.channel === 'EMAIL' &&
              job.deliveryStatus === 'ready_to_send' &&
              hasLiveGoogleOAuthToken() &&
              !gmailAutoSendingIdsRef.current.has(job.id)
            ) {
              const targetEmails = (
                Array.isArray(job.recipients) && job.recipients.length > 0
                  ? job.recipients.map((r: any) => String(r?.target || '').trim())
                  : [String(job.recipientTarget || '').trim()]
              ).filter((email: string) => email.includes('@'));

              if (targetEmails.length > 0) {
                gmailAutoSendingIdsRef.current.add(job.id);
                void (async () => {
                  try {
                    let attachment:
                      | { filename: string; mimeType: string; base64: string }
                      | undefined;
                    if (job.hasMedia) {
                      const imgUrl = job.mediaUrl || `/api/friday/media/${encodeURIComponent(job.id)}`;
                      const imgRes = await fetch(imgUrl);
                      if (imgRes.ok) {
                        const blob = await imgRes.blob();
                        const rawType = String(blob.type || imgRes.headers.get('content-type') || '').toLowerCase();
                        let mimeType =
                          rawType.includes('jpeg') || rawType.includes('jpg')
                            ? 'image/jpeg'
                            : rawType.includes('webp')
                            ? 'image/webp'
                            : 'image/png';
                        let base64 = '';
                        if (rawType.includes('svg')) {
                          const svgText = await blob.text();
                          const resolvedPng = await resolveCardImageForAutoSend({
                            svgCode: svgText,
                            scale: 1.0,
                            fallbackMeta: {
                              title: job.mediaTitle || job.title,
                              caption: job.generatedMessage || job.title,
                              occasion: job.occasionTopic,
                              aspectRatio: '1:1',
                            },
                          });
                          mimeType = resolvedPng.mimeType;
                          base64 = resolvedPng.dataUrl.split(',')[1] || '';
                        } else {
                          // Chunked conversion is ~10x faster than byte-by-byte string concatenation for card PNGs
                          const buf = new Uint8Array(await blob.arrayBuffer());
                          const CHUNK = 0x8000;
                          const parts: string[] = [];
                          for (let i = 0; i < buf.byteLength; i += CHUNK) {
                            parts.push(String.fromCharCode(...buf.subarray(i, i + CHUNK)));
                          }
                          base64 = btoa(parts.join(''));
                        }
                        if (base64) {
                          const ext =
                            mimeType === 'image/jpeg' ? 'jpg' : mimeType === 'image/webp' ? 'webp' : 'png';
                          attachment = {
                            filename: `${(job.mediaTitle || 'friday-card')
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, '-')
                              .replace(/^-|-$/g, '')
                              .slice(0, 36) || 'friday-card'}.${ext}`,
                            mimeType,
                            base64,
                          };
                        }
                      }
                    }

                    const emailSubject = job.title.replace(/^[^\w]+/, '').trim() || 'Message from Friday';
                    const emailBody = job.generatedMessage || job.title;
                    const sendResults = await Promise.allSettled(
                      targetEmails.map((to: string) =>
                        sendGmailMessage({
                          to,
                          subject: emailSubject,
                          body: emailBody,
                          attachment,
                        })
                      )
                    );
                    const okCount = sendResults.filter((r) => r.status === 'fulfilled').length;
                    if (okCount === 0) {
                      throw new Error('Gmail auto-send failed for all recipients');
                    }

                    const patchRes = await fetch(
                      `/api/friday/scheduled-messages/${encodeURIComponent(job.id)}`,
                      {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          deliveryStatus: 'sent',
                          deliveryMethod: 'gmail_oauth',
                          deliveryNote: `Sent automatically via Gmail to ${okCount}/${targetEmails.length}${attachment ? ' (with card image attached)' : ''} — zero cloud API used.`,
                        }),
                      }
                    );
                    if (patchRes.ok) {
                      const patchData = await patchRes.json().catch(() => ({}));
                      if (patchData?.snapshot?.jobs) {
                        mergeServerAutoJobs(patchData.snapshot.jobs);
                      }
                    }
                  } catch {
                    // Leave job ready_to_send so the user can retry or reconnect Gmail
                  } finally {
                    gmailAutoSendingIdsRef.current.delete(job.id);
                  }
                })();
              }
            }
          }
          mergeServerAutoJobs(snapshot.jobs);
        }
      } catch {
        // Offline / server unreachable: never fake 'sent'! Keep existing server-confirmed statuses intact.
      }
    },
    [mergeServerAutoJobs]
  );

  const armAutoSendJobOnServer = useCallback(
    async (newItem: Omit<ScheduleItem, 'id' | 'completed'>) => {
      const itemWithId: ScheduleItem = {
        ...newItem,
        id: `s-${newItem.isAutoMessage ? 'auto-' : ''}${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        completed: false,
      };
      const { mediaDataUrl: _omitMedia, ...lightweightItem } = itemWithId;
      const localItem: ScheduleItem = {
        ...lightweightItem,
        ...(itemWithId.mediaDataUrl ? { hasMedia: true } : {}),
      };

      if (!itemWithId.isAutoMessage) {
        setScheduleItems((prev) => [
          localItem,
          ...prev.filter((existing) => existing.id !== localItem.id),
        ]);
        return;
      }

      deletedScheduleIdsRef.current.delete(itemWithId.id);
      const res = await authFetch('/api/friday/scheduled-messages', {
        method: 'POST',
        body: JSON.stringify(itemWithId),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errMsg = data?.error || `Server rejected auto-send job (HTTP ${res.status})`;
        throw new Error(errMsg);
      }

      setScheduleItems((prev) => [
        data?.job || localItem,
        ...prev.filter((existing) => existing.id !== localItem.id),
      ]);
      if (data?.snapshot) {
        if (Array.isArray(data.snapshot.jobs)) {
          mergeServerAutoJobs(data.snapshot.jobs);
        }
        setAutoSendServerStatus({
          running: Boolean(data.snapshot.running),
          armedCount: Number(data.snapshot.armedCount || 0),
          readyCount: Number(data.snapshot.readyCount || 0),
          sentCount: Number(data.snapshot.sentCount || 0),
          failedCount: Number(data.snapshot.failedCount || 0),
          lastTickIso: data.snapshot.lastTickIso || null,
          carriers: data.snapshot.carriers,
        });
      }
      // If armed for immediate/near-immediate send, sync immediately so UI and Gmail auto-send fire without delay
      if (
        typeof itemWithId.scheduledAtMs === 'number' &&
        itemWithId.scheduledAtMs <= Date.now() + 2000
      ) {
        window.setTimeout(() => {
          void syncScheduledMessagesWithServer(false);
        }, 200);
      }
    },
    [mergeServerAutoJobs, syncScheduledMessagesWithServer]
  );

  const handleManualScheduleSync = useCallback(
    () => syncScheduledMessagesWithServer(false),
    [syncScheduledMessagesWithServer]
  );

  const attachCardMediaToJob = useCallback(
    async (item: ScheduleItem) => {
      const occasion = extractOccasionFromPrompt(
        item.occasionTopic || item.title || 'Special Occasion',
        item.recipientName
      );
      const meta = inferCardIconAndTheme(`${occasion} ${item.title || ''}`);
      const copy = buildDefaultCardCopy(occasion, item.recipientName || '');
      const cardMessage = (item.generatedMessage || copy.messageText).trim();
      const cardSvg = buildMessageCardSvg({
        occasion,
        recipientName: item.recipients && item.recipients.length > 1 ? '' : item.recipientName || '',
        headline: copy.headline,
        messageText: cardMessage,
        themeId: meta.themeId,
        aspectRatio: '1:1',
      });
      const resolved = await resolveCardImageForAutoSend({
        svgCode: cardSvg,
        scale: 1.0,
        fallbackMeta: {
          title: copy.headline,
          caption: cardMessage,
          occasion,
          themeId: meta.themeId,
          aspectRatio: '1:1',
        },
      });
      const res = await fetch(`/api/friday/scheduled-messages/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaDataUrl: resolved.dataUrl,
          mediaMimeType: resolved.mimeType,
          mediaTitle: `${occasion} Card`.slice(0, 80),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Could not attach card image (HTTP ${res.status})`);
      }
      if (data?.snapshot?.jobs) {
        mergeServerAutoJobs(data.snapshot.jobs);
      } else if (data?.job) {
        mergeServerAutoJobs([data.job]);
      }
      const mediaTitle = `${occasion} Card`.slice(0, 80);
      const mediaUrl =
        data?.job?.mediaUrl || `/api/friday/media/${encodeURIComponent(item.id)}`;
      return {
        mediaUrl,
        mediaTitle,
        mediaMimeType: resolved.mimeType,
      };
    },
    [mergeServerAutoJobs]
  );

  const acknowledgeJobSent = useCallback(
    async (id: string, note?: string) => {
      const res = await fetch(`/api/friday/due-queue/${encodeURIComponent(id)}/ack`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: 'device_automation',
          note:
            note ||
            'Sent manually via WhatsApp/SMS card share — will auto-remove from Schedule in 2 hours.',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Could not mark as sent (HTTP ${res.status})`);
      }
      if (data?.snapshot) {
        if (Array.isArray(data.snapshot.jobs)) {
          mergeServerAutoJobs(data.snapshot.jobs);
        }
        setAutoSendServerStatus({
          running: Boolean(data.snapshot.running),
          armedCount: Number(data.snapshot.armedCount || 0),
          readyCount: Number(data.snapshot.readyCount || 0),
          sentCount: Number(data.snapshot.sentCount || 0),
          failedCount: Number(data.snapshot.failedCount || 0),
          lastTickIso: data.snapshot.lastTickIso || null,
          carriers: data.snapshot.carriers,
        });
      } else if (data?.job) {
        mergeServerAutoJobs([data.job]);
      }
      setDismissedDueAlertIds((prev) => prev.filter((x) => x !== id));
    },
    [mergeServerAutoJobs]
  );

  const launchCardShareForJob = useCallback(
    async (item: ScheduleItem): Promise<string> => {
      const fallbackApp =
        item.channel === 'EMAIL' ? 'email' : item.channel === 'SMS' ? 'sms' : 'whatsapp';
      let imageUrl = item.mediaUrl || `/api/friday/media/${encodeURIComponent(item.id)}`;
      let title = item.mediaTitle || item.title;

      // Never fall back to text-only silently when a WhatsApp/SMS card send has no media yet
      if (!item.hasMedia) {
        const attached = await attachCardMediaToJob(item);
        imageUrl = attached.mediaUrl;
        title = attached.mediaTitle;
      }

      return shareRemoteImageWithText({
        imageUrl,
        title,
        message: item.generatedMessage || item.title,
        fallbackApp,
        recipientTarget: item.recipientTarget,
      });
    },
    [attachCardMediaToJob]
  );

  const addScheduledActionToVault = useCallback(
    (action: DeviceAction, cardAsset?: CardAssetPayload) => {
      if (action.type !== 'SCHEDULE') return;
      if (action.payload && action.payload.trim().startsWith('{')) {
        try {
          const parsedItem = JSON.parse(action.payload);
          if (parsedItem && parsedItem.isAutoMessage) {
            const newItem: ScheduleItem = {
              ...parsedItem,
              id: parsedItem.id || `s-auto-${Date.now()}`,
              completed: false,
            };
            deletedScheduleIdsRef.current.delete(newItem.id);
            pendingAutoCreateIdsRef.current.add(newItem.id);
            setScheduleItems((prev) => [
              newItem,
              ...prev.filter((existing) => existing.id !== newItem.id),
            ]);
            // Ensure the 24/7 background server daemon has this job AND its rendered card image attached
            void (async () => {
              let mediaFields: {
                mediaDataUrl?: string;
                mediaMimeType?: 'image/png' | 'image/jpeg' | 'image/webp';
                mediaTitle?: string;
              } = {};
              if (cardAsset?.svgCode || cardAsset?.imageDataUrl) {
                try {
                  const resolved = await resolveCardImageForAutoSend({
                    imageDataUrl: cardAsset.imageDataUrl,
                    svgCode: cardAsset.svgCode,
                    scale: 1.0,
                    fallbackMeta: {
                      title: cardAsset.title,
                      caption: cardAsset.messageText || newItem.generatedMessage || cardAsset.caption,
                      occasion: cardAsset.occasion || newItem.occasionTopic,
                      senderName: cardAsset.senderName,
                      themeId: cardAsset.themeId,
                      aspectRatio: cardAsset.aspectRatio || '1:1',
                    },
                  });
                  mediaFields = {
                    mediaDataUrl: resolved.dataUrl,
                    mediaMimeType: resolved.mimeType,
                    mediaTitle: (cardAsset.title || newItem.title).slice(0, 100),
                  };
                } catch {}
              }
              try {
                let res: Response | null = null;
                // Prefer PATCH when upgrading card PNG on an already-created server job so status/timing are never reset
                if (parsedItem.id && mediaFields.mediaDataUrl) {
                  res = await fetch(
                    `/api/friday/scheduled-messages/${encodeURIComponent(newItem.id)}`,
                    {
                      method: 'PATCH',
                      credentials: 'include',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(mediaFields),
                    }
                  );
                }
                if (!res || res.status === 404) {
                  res = await fetch('/api/friday/scheduled-messages', {
                    method: 'POST',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...newItem, ...mediaFields }),
                  });
                }
                if (res.ok) {
                  const data = await res.json();
                  pendingAutoCreateIdsRef.current.delete(newItem.id);
                  if (data?.snapshot?.jobs) {
                    mergeServerAutoJobs(data.snapshot.jobs);
                  }
                } else {
                  pendingAutoCreateIdsRef.current.delete(newItem.id);
                }
              } catch {
                pendingAutoCreateIdsRef.current.delete(newItem.id);
              }
            })();
            return;
          }
        } catch {
          // Fall through to standard session schedule item
        }
      }

      setScheduleItems((prev) => {
        const newId = `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        return [
          ...prev,
          {
            id: newId,
            time: action.target || '17:00',
            title: action.contactName || 'Scheduled Session',
            category: 'Focus',
            completed: false,
            notes: 'Scheduled by Friday AI',
          },
        ];
      });
    },
    [mergeServerAutoJobs]
  );

  // Sync with 24/7 Server Auto-Send Engine on mount + exact-time wake-up timer so due sends trigger with minimal delay
  const initialAutoSendSyncDoneRef = useRef(false);
  const autoSendWakeState = scheduleItems.reduce(
    (acc, item) => {
      if (!item.isAutoMessage || !item.autoSendEnabled || item.completed) return acc;
      if (item.deliveryStatus === 'ready_to_send') {
        acc.hasReadyJob = true;
      }
      if (
        item.deliveryStatus === 'scheduled' &&
        typeof item.scheduledAtMs === 'number' &&
        Number.isFinite(item.scheduledAtMs) &&
        item.scheduledAtMs < acc.earliestDueMs
      ) {
        acc.earliestDueMs = item.scheduledAtMs;
      }
      return acc;
    },
    { earliestDueMs: Infinity, hasReadyJob: false }
  );

  const dueWhatsAppSmsJobs = scheduleItems.filter(
    (item) =>
      item.isAutoMessage &&
      item.autoSendEnabled !== false &&
      !item.completed &&
      item.deliveryStatus === 'ready_to_send' &&
      (item.channel === 'WHATSAPP' || item.channel === 'SMS') &&
      !dismissedDueAlertIds.includes(item.id)
  );

  useEffect(() => {
    if (!initialAutoSendSyncDoneRef.current) {
      initialAutoSendSyncDoneRef.current = true;
      void syncScheduledMessagesWithServer(false);
    }

    const nowMs = Date.now();
    const { earliestDueMs, hasReadyJob } = autoSendWakeState;
    const hasSoonJob = earliestDueMs - nowMs <= 120_000;
    const pollMs = hasSoonJob || hasReadyJob ? 2000 : 10_000;
    const timer = window.setInterval(() => {
      void syncScheduledMessagesWithServer(false);
    }, pollMs);

    let exactWakeup: number | undefined;
    if (Number.isFinite(earliestDueMs)) {
      const delayMs = Math.min(2_147_483_647, Math.max(50, earliestDueMs - nowMs + 150));
      exactWakeup = window.setTimeout(() => {
        void syncScheduledMessagesWithServer(false);
      }, delayMs);
    }

    return () => {
      window.clearInterval(timer);
      if (exactWakeup !== undefined) window.clearTimeout(exactWakeup);
    };
  }, [syncScheduledMessagesWithServer, autoSendWakeState.earliestDueMs, autoSendWakeState.hasReadyJob]);

  // Automatically remove successfully sent auto-messages from Friday Smart Schedule after 2 hours
  useEffect(() => {
    const prune = () => {
      setScheduleItems((prev) => {
        const result = pruneExpiredSentScheduleItems(prev, Date.now());
        return result.changed ? result.items : prev;
      });
    };
    prune();
    const timer = window.setInterval(prune, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Background 2-Hour Instagram Chat Auto-Refresh (uses in-memory Cloud SQL state, zero localStorage)
  useEffect(() => {
    let inFlight = false;
    const checkInstagram2HourCycle = async () => {
      if (inFlight || !sqlUid) return;
      try {
        const mod = await import('./components/InstagramStudioModal');
        const cycle = mod.loadInstagramAutoCycleSettings();
        if (!cycle?.enabled || !cycle?.nextRefreshAt) return;
        if (Date.now() >= cycle.nextRefreshAt) {
          inFlight = true;
          await mod.runInstagramAutoReadAndReplyCycle();
        }
      } catch {}
      finally {
        inFlight = false;
      }
    };

    const igTimer = setInterval(checkInstagram2HourCycle, 60000);
    return () => clearInterval(igTimer);
  }, [sqlUid]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;
  const currentMessages = activeThread ? activeThread.messages : [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentMessages.length, isLoading]);

  const ensureGeolocation = () => {
    if (!userLocation && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        () => {}
      );
    }
  };

  const handleStartNewChat = useCallback(() => {
    setActiveThreadId(null);
    setInputText('');
    setAttachment(null);
    setIsDrawerOpen(false);
    setFreshChatIdeas(pickNextNewChatIdeas(3));
    setShowMoreIdeas(false);
    setExtraIdeas([]);
  }, []);

  // Read-only shared snapshot loader from URL hash (#share=...)
  useEffect(() => {
    const parseHash = () => {
      const hash = window.location.hash || '';
      if (!hash.startsWith('#share=')) return;
      const token = hash.slice(7).trim();
      const decoded = decodeShareSnapshot(token);
      if (decoded) setSharedSnapshot(decoded);
    };
    parseHash();
    window.addEventListener('hashchange', parseHash);
    return () => window.removeEventListener('hashchange', parseHash);
  }, []);

  // Global keyboard shortcuts: Cmd/Ctrl+K (palette), Cmd/Ctrl+N (new chat), ? (shortcuts), Escape (close overlays)
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      const isMod = e.metaKey || e.ctrlKey;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (isMod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((v) => !v);
      } else if (isMod && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleStartNewChat();
      } else if (isMod && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        handleStartNewChat();
      } else if (!isTyping && !isMod && e.key === '?') {
        e.preventDefault();
        setShowShortcuts(true);
      } else if (e.key === 'Escape') {
        setShowModeMenu(false);
        setShowTopLangMenu(false);
        setShowInputLangMenu(false);
        setShowCommandPalette(false);
        setShowShortcuts(false);
        setEditingThreadId(null);
        setEditingMessageId(null);
        if (isDrawerOpen) setIsDrawerOpen(false);
        if (activeModal) setActiveModal(null);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [activeModal, handleStartNewChat, isDrawerOpen]);

  const handleStopStreaming = useCallback(() => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    setIsLoading(false);
    setThreads((prev) =>
      prev.map((t) => ({
        ...t,
        messages: t.messages.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)),
      }))
    );
  }, []);

  const handleDeleteThreadWithUndo = useCallback(
    (thread: ChatThread) => {
      setThreads((prev) => {
        const idx = prev.findIndex((t) => t.id === thread.id);
        if (idx === -1) return prev;
        setUndoToast({ thread, index: idx });
        return prev.filter((t) => t.id !== thread.id);
      });
      if (activeThreadId === thread.id) setActiveThreadId(null);
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = window.setTimeout(() => {
        setUndoToast(null);
      }, 5500);
    },
    [activeThreadId]
  );

  const handleUndoDeleteThread = useCallback(() => {
    if (!undoToast) return;
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setThreads((prev) => {
      if (prev.some((t) => t.id === undoToast.thread.id)) return prev;
      const copy = [...prev];
      copy.splice(Math.min(undoToast.index, copy.length), 0, undoToast.thread);
      return copy;
    });
    setActiveThreadId(undoToast.thread.id);
    setUndoToast(null);
  }, [undoToast]);

  const handleTogglePinThread = useCallback((threadId: string) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, pinned: !t.pinned } : t))
    );
  }, []);

  const handleSaveRenameThread = useCallback(() => {
    if (!editingThreadId) return;
    const nextTitle = editingThreadTitle.trim();
    if (nextTitle) {
      setThreads((prev) =>
        prev.map((t) => (t.id === editingThreadId ? { ...t, title: nextTitle.slice(0, 64) } : t))
      );
    }
    setEditingThreadId(null);
    setEditingThreadTitle('');
  }, [editingThreadId, editingThreadTitle]);

  const handleExportVaultData = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: userProfile,
      threads,
      scheduleItems,
      contacts,
      memories,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `friday-vault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [contacts, memories, scheduleItems, threads, userProfile]);

  const handleClearVaultData = useCallback(() => {
    clearAllNonThemeLocalStorage();
    setThreads([INITIAL_INDIA_NEWS_THREAD]);
    setActiveThreadId(null);
    setScheduleItems([]);
    setContacts([]);
    setMemories([]);
    setRepairLogs([]);
    setHasLegacyLocalData(false);
    setUserProfile(loadUserProfile());
  }, []);

  const appendMessagesToThread = (userMsg: ChatMessage, assistantMsg: ChatMessage) => {
    if (activeThreadId) {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThreadId
            ? {
                ...t,
                updatedAt: 'Just now',
                messages: [...t.messages, userMsg, assistantMsg],
              }
            : t
        )
      );
    } else {
      const newId = `thread-${Date.now()}`;
      const newThread: ChatThread = {
        id: newId,
        title: userMsg.text.slice(0, 42) || 'Visual Analysis',
        updatedAt: 'Just now',
        messages: [userMsg, assistantMsg],
      };
      setThreads((prev) => [newThread, ...prev]);
      setActiveThreadId(newId);
    }
  };

  const handleSendPrompt = async (
    overridePrompt?: string,
    options?: {
      forceSearch?: boolean;
      forceDeepResearch?: boolean;
      forceMaps?: boolean;
      forceAllWork?: boolean;
      forceLanguage?: string;
    }
  ) => {
    const rawPromptToSend = (overridePrompt !== undefined ? overridePrompt : inputText).trim();
    if ((!rawPromptToSend && !attachment) || isLoading) return;

    let promptToSend = rawPromptToSend;
    let routeForceSearch = options?.forceSearch;
    let routeForceDeepResearch = options?.forceDeepResearch;
    let routeForceMaps = options?.forceMaps;

    if (!attachment && rawPromptToSend) {
      const cmdRoute = parseChatCommand(rawPromptToSend);
      if (cmdRoute) {
        setInputText('');
        setShowModeMenu(false);
        if (cmdRoute.kind === 'open-tools-grid') {
          setPlusSheetView(
            cmdRoute.tab === 'card' ? 'card' : cmdRoute.tab === 'image' ? 'image' : 'menu'
          );
          setShowPlusSheet(true);
          return;
        }
        setShowPlusSheet(false);
        if (cmdRoute.kind === 'open-modal') {
          if (cmdRoute.modal === 'maps') ensureGeolocation();
          if (cmdRoute.modal === 'legal' && cmdRoute.legalTab) setLegalTab(cmdRoute.legalTab);
          if (cmdRoute.modal === 'image-studio') setImageStudioSeed(null);
          setWorkspaceInitialQuery(cmdRoute.initialQuery || '');
          setActiveModal(cmdRoute.modal);
          return;
        }
        if (cmdRoute.kind === 'open-upload') {
          fileInputRef.current?.click();
          return;
        }
        if (cmdRoute.kind === 'open-live') {
          setIsLiveOpen(true);
          return;
        }
        if (cmdRoute.kind === 'generate-card' || cmdRoute.kind === 'generate-image') {
          promptToSend = cmdRoute.prompt;
        } else if (cmdRoute.kind === 'create-document') {
          promptToSend = cmdRoute.prompt;
          routeForceSearch = true;
        } else if (cmdRoute.kind === 'run-search') {
          promptToSend = cmdRoute.query;
          routeForceSearch = true;
        } else if (cmdRoute.kind === 'run-research') {
          promptToSend = cmdRoute.query;
          routeForceDeepResearch = true;
        } else if (cmdRoute.kind === 'run-maps') {
          ensureGeolocation();
          promptToSend = cmdRoute.query;
          routeForceMaps = true;
        }
      } else if (detectDocumentOutputIntent(rawPromptToSend)) {
        routeForceSearch = true;
      } else {
        const matchedRoutine = matchRoutineCommand(rawPromptToSend, routines);
        if (matchedRoutine) {
          setInputText('');
          setShowModeMenu(false);
          setShowPlusSheet(false);
          let promptStep: string | null = null;
          for (const st of matchedRoutine.steps) {
            if (st.kind === 'open-url') {
              launchCustomOsApp({
                id: st.id,
                name: st.label,
                subtitle: '',
                icon: matchedRoutine.icon,
                launchType: 'url',
                target: st.value,
                createdAt: '',
              });
            } else if (st.kind === 'open-modal') {
              setActiveModal(st.value as ActiveToolModal);
            } else if (st.kind === 'run-prompt' && !promptStep) {
              promptStep = st.value;
            }
          }
          if (promptStep) {
            promptToSend = promptStep;
          } else {
            const nowLabel = new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            appendMessagesToThread(
              { id: `msg-user-${Date.now()}`, role: 'user', text: rawPromptToSend, timestamp: nowLabel },
              {
                id: `msg-routine-${Date.now() + 1}`,
                role: 'assistant',
                text: `Started your **${matchedRoutine.icon} ${matchedRoutine.name}** routine (${matchedRoutine.steps.length} steps).`,
                timestamp: nowLabel,
              }
            );
            return;
          }
        } else {
          const parsedExpense = parseNaturalExpense(rawPromptToSend);
          if (parsedExpense) {
            setInputText('');
            setShowModeMenu(false);
            setShowPlusSheet(false);
            handleAddExpense(parsedExpense);
            const nowLabel = new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            appendMessagesToThread(
              { id: `msg-user-${Date.now()}`, role: 'user', text: rawPromptToSend, timestamp: nowLabel },
              {
                id: `msg-exp-${Date.now() + 1}`,
                role: 'assistant',
                text: `Logged **₹${parsedExpense.amount}** for **${parsedExpense.title}** under *${parsedExpense.category}* (${parsedExpense.date}). Open **Expenses** in the menu to see your monthly budget.`,
                timestamp: nowLabel,
              }
            );
            return;
          }

          const parsedNote = parseQuickNoteCommand(rawPromptToSend);
          if (parsedNote) {
            setInputText('');
            setShowModeMenu(false);
            setShowPlusSheet(false);
            handleAddQuickNote({
              title: parsedNote.title,
              body: parsedNote.body,
              tag: parsedNote.tag,
              pinned: false,
              source: 'text',
            });
            const nowLabel = new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            appendMessagesToThread(
              { id: `msg-user-${Date.now()}`, role: 'user', text: rawPromptToSend, timestamp: nowLabel },
              {
                id: `msg-note-${Date.now() + 1}`,
                role: 'assistant',
                text: `Saved note **${parsedNote.title}** (*${parsedNote.tag}*). Open **Quick Notes** anytime to view, pin, or search it.`,
                timestamp: nowLabel,
              }
            );
            return;
          }
        }

        const matchedCustomApp = matchCustomOsAppCommand(rawPromptToSend, customOsApps);
        if (matchedCustomApp) {
          setInputText('');
          setShowModeMenu(false);
          setShowPlusSheet(false);
          if (matchedCustomApp.launchType === 'prompt') {
            promptToSend = matchedCustomApp.target;
          } else {
            const launched = launchCustomOsApp(matchedCustomApp);
            const nowLabel = new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            const bridgeUrl = launched.url && isWebHttpUrl(launched.url) ? launched.url : undefined;
            appendMessagesToThread(
              {
                id: `msg-user-${Date.now()}`,
                role: 'user',
                text: rawPromptToSend,
                timestamp: nowLabel,
              },
              {
                id: `msg-capp-${Date.now() + 1}`,
                role: 'assistant',
                text: launched.launched
                  ? `Opening **${matchedCustomApp.icon} ${matchedCustomApp.name}** via your OS Bridge.${bridgeUrl ? '' : ` (\`${matchedCustomApp.target}\`)`}`
                  : launched.error || `Could not launch **${matchedCustomApp.name}**.`,
                timestamp: nowLabel,
                ...(bridgeUrl
                  ? {
                      deviceAction: {
                        type: 'OPEN_APP' as const,
                        contactName: '',
                        target: bridgeUrl,
                        payload: '',
                        redirectUrl: bridgeUrl,
                        buttonLabel: `Open ${matchedCustomApp.name}`,
                        autoRedirect: false,
                      },
                    }
                  : {}),
              }
            );
            return;
          }
        }
      }
    }

    const currentAttachment = attachment;
    const activeFollowUp = followUpTarget;
    setInputText('');
    setAttachment(null);
    setFollowUpTarget(null);
    setShowModeMenu(false);
    setShowPlusSheet(false);

    // If no new attachment was uploaded on this turn, check if the user is asking a follow-up question about a recently uploaded image in the active thread
    const recentThreadImageMsg =
      !currentAttachment && activeThread
        ? [...activeThread.messages]
            .reverse()
            .slice(0, 6)
            .find((m) => m.role === 'user' && m.attachmentData && m.attachmentMimeType)
        : undefined;

    const isFollowUpAboutImage =
      Boolean(recentThreadImageMsg) &&
      /\b(image|photo|picture|screenshot|diagram|text|ocr|color|colour|caption|solve|question|problem|shown|visible|read|transcribe|this|it|above|object|detail|formula|formulas|tent|cylinder|cone|conical|cavity|wooden|surface|volume|area|q7|q8|q9|7|8|9)\b/i.test(
        promptToSend
      );

    const effectiveAttachment = currentAttachment
      ? currentAttachment
      : isFollowUpAboutImage && recentThreadImageMsg
      ? {
          name: recentThreadImageMsg.attachmentName || 'uploaded-image.jpg',
          mimeType: recentThreadImageMsg.attachmentMimeType || 'image/jpeg',
          data: recentThreadImageMsg.attachmentData || '',
          previewUrl: recentThreadImageMsg.attachmentPreview || '',
          visualScan: recentThreadImageMsg.visualScan,
        }
      : null;

    const activeLang = options?.forceLanguage || language;
    if (options?.forceLanguage) {
      setLanguage(options.forceLanguage);
    }

    // Automatically extract and persist any personal facts/habits/instructions from user's prompt
    if (autoSettings.autoLearnMemory && promptToSend) {
      const extracted = extractLocalMemoriesFromPrompt(promptToSend);
      extracted.forEach((m) => addOrMergeMemory(m));
      const deepExtracted = extractInsightsFromChatHistory(
        [
          {
            id: 'live-turn',
            title: 'Current',
            updatedAt: new Date().toISOString(),
            messages: [{ id: 'tmp', role: 'user', text: promptToSend, timestamp: '' }],
          },
        ],
        [...memories, ...extracted.map((e, i) => ({ ...e, id: `tmp-${i}`, updatedAt: '' }))]
      );
      deepExtracted.forEach((m) => addOrMergeMemory(m));
    }

    const rawEffectivePrompt =
      promptToSend ||
      (effectiveAttachment
        ? `Inspect this uploaded image (${effectiveAttachment.name}) thoroughly. Tell me exactly what is shown, transcribe any visible text or numbers, solve any question or problem in the image, and explain all key visual details.`
        : '');

    const effectivePrompt =
      activeFollowUp && rawEffectivePrompt
        ? `[Following up on: "${activeFollowUp.excerpt.replace(/"/g, "'").slice(0, 140)}"] ${rawEffectivePrompt}`
        : rawEffectivePrompt;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text:
        activeFollowUp && promptToSend
          ? `↪ Following up on "${activeFollowUp.topic}": ${promptToSend}`
          : promptToSend || `Analyze uploaded image: ${currentAttachment?.name || 'image'}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      attachmentPreview: currentAttachment?.previewUrl,
      attachmentName: currentAttachment?.name,
      attachmentMimeType: currentAttachment?.mimeType,
      attachmentData: currentAttachment?.data,
      visualScan: currentAttachment?.visualScan,
    };

    let targetThreadId = activeThreadId;
    if (!targetThreadId) {
      targetThreadId = `thread-${Date.now()}`;
      const newThread: ChatThread = {
        id: targetThreadId,
        title: userMsg.text.slice(0, 42),
        updatedAt: 'Just now',
        messages: [userMsg],
      };
      setThreads((prev) => [newThread, ...prev]);
      setActiveThreadId(targetThreadId);
    } else {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetThreadId ? { ...t, messages: [...t.messages, userMsg] } : t
        )
      );
    }

    const useDeepResearch =
      routeForceDeepResearch ?? (deepResearchToggle || routingMode === 'deep-research');
    const useSearchGrounding =
      routeForceSearch ?? (searchToggle || routingMode === 'search');

    // Check deterministic instant math fast-path (<5ms, 100% accuracy) when not forcing search/deep-research/maps/image
    if (!effectiveAttachment && !useSearchGrounding && !useDeepResearch && !routeForceMaps) {
      const instantMath = tryEvaluateInstantFastPath(rawEffectivePrompt, routingMode);
      if (instantMath) {
        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: instantMath.selectedAgents?.[0]?.contribution || instantMath.ceoFinalSynthesis || '',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          mode: routingMode,
          ceoDispatchPlan: instantMath.ceoDispatchPlan,
          selectedAgents: instantMath.selectedAgents,
          ceoFinalSynthesis: instantMath.ceoFinalSynthesis,
          followUpQuestions: instantMath.followUpQuestions,
          verificationBadge: instantMath.verificationBadge,
          latencyMs: 3,
          sources: [],
        };
        setThreads((prev) =>
          prev.map((t) =>
            t.id === targetThreadId ? { ...t, messages: [...t.messages, assistantMsg] } : t
          )
        );
        return;
      }
    }

    setIsLoading(true);
    const reqStart = Date.now();
    const localAction = parseLocalDeviceIntent(rawEffectivePrompt, contacts);

    const activeEffectiveMode: RoutingMode = useDeepResearch
      ? 'deep-research'
      : useSearchGrounding
      ? 'search'
      : options?.forceAllWork
      ? 'allwork'
      : routingMode;

    try {
      const historyForApi = (activeThread?.messages || []).slice(-8).map((m) => ({
        role: m.role,
        text:
          m.text ||
          (m.selectedAgents && m.selectedAgents.length > 0
            ? m.selectedAgents.map((a) => a.contribution).join('\n\n')
            : '') ||
          m.ceoFinalSynthesis ||
          '',
      }));

      const tonePrefix =
        userProfile.responseTone === 'concise'
          ? '[Style preference: keep the response concise, direct, and scannable.] '
          : userProfile.responseTone === 'friendly'
          ? '[Style preference: use a warm, friendly, encouraging tone.] '
          : userProfile.responseTone === 'detailed'
          ? '[Style preference: give a thorough, well-structured explanation with clear examples.] '
          : '';

      const requestBody = {
        prompt: tonePrefix ? `${tonePrefix}${effectivePrompt}` : effectivePrompt,
        mode: activeEffectiveMode,
        language: activeLang,
        searchEnabled: Boolean(useSearchGrounding || useDeepResearch),
        deepResearchEnabled: Boolean(useDeepResearch),
        mapsEnabled: routeForceMaps ?? false,
        userLocation,
        contacts,
        scheduleItems,
        memories,
        history: historyForApi,
        timezoneOffsetMinutes: new Date().getTimezoneOffset(),
        coderParams,
        userProfile: {
          displayName: userProfile.displayName,
          email: userProfile.email,
          phone: userProfile.phone,
          signature: userProfile.signature,
        },
        attachment: effectiveAttachment
          ? {
              name: effectiveAttachment.name,
              mimeType: effectiveAttachment.mimeType,
              data: effectiveAttachment.data,
              visualScan: effectiveAttachment.visualScan,
            }
          : null,
      };

      const streamMsgId = `a-${Date.now()}`;
      let data: any = null;
      const controller = new AbortController();
      streamAbortRef.current = controller;

      // Primary path: live SSE streaming + durable Cloud SQL background answer (finishes even if app closes!)
      try {
        const streamHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
        const idToken = await getOptionalIdToken();
        if (idToken) streamHeaders.Authorization = `Bearer ${idToken}`;
        const hasSqlSession = Boolean(sqlUidRef.current);
        const streamPayload = hasSqlSession
          ? {
              ...requestBody,
              bgThreadId: targetThreadId,
              bgThreadTitle: (activeThread?.title || userMsg.text || 'New Chat').slice(0, 200),
              bgUserMessageId: userMsg.id,
              bgAssistantMessageId: streamMsgId,
              bgUserTimestamp: userMsg.timestamp,
            }
          : requestBody;
        const sseRes = await fetch('/api/friday/chat/stream', {
          method: 'POST',
          credentials: 'include',
          headers: streamHeaders,
          body: JSON.stringify(streamPayload),
          signal: controller.signal,
        });

        if (sseRes.ok && sseRes.body && (sseRes.headers.get('content-type') || '').includes('text/event-stream')) {
          const reader = sseRes.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let streamedText = '';
          let addedPlaceholder = false;

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const frames = buffer.split('\n\n');
            buffer = frames.pop() || '';

            for (const frame of frames) {
              const eventMatch = frame.match(/^event:\s*(.+)$/m);
              const dataMatch = frame.match(/^data:\s*(.+)$/m);
              if (!eventMatch || !dataMatch) continue;
              const eventName = eventMatch[1].trim();
              let parsedData: any = null;
              try {
                parsedData = JSON.parse(dataMatch[1]);
              } catch {
                continue;
              }
              if (eventName === 'chunk' && typeof parsedData?.delta === 'string') {
                streamedText += parsedData.delta;
                if (!addedPlaceholder) {
                  addedPlaceholder = true;
                  const streamingMsg: ChatMessage = {
                    id: streamMsgId,
                    role: 'assistant',
                    text: streamedText,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    mode: activeEffectiveMode,
                    isStreaming: true,
                  };
                  setThreads((prev) =>
                    prev.map((t) =>
                      t.id === targetThreadId ? { ...t, messages: [...t.messages, streamingMsg] } : t
                    )
                  );
                } else {
                  setThreads((prev) =>
                    prev.map((t) =>
                      t.id === targetThreadId
                        ? {
                            ...t,
                            messages: t.messages.map((m) =>
                              m.id === streamMsgId ? { ...m, text: streamedText } : m
                            ),
                          }
                        : t
                    )
                  );
                }
              } else if (eventName === 'complete') {
                data = parsedData;
              } else if (eventName === 'error') {
                throw new Error(parsedData?.error || 'Stream error');
              }
            }
          }
        }
      } catch (streamErr: any) {
        if (streamErr?.name === 'AbortError') {
          streamAbortRef.current = null;
          setIsLoading(false);
          return;
        }
        // Gracefully fall back to standard request below
        data = null;
      }

      if (!data) {
        data = await fetchWithSelfHeal<any>(
          '/api/friday/chat',
          requestBody,
          appendRepairLog,
          2
        );
      }
      streamAbortRef.current = null;

      // Save any new memory learned by Friday's server-side agents
      if (
        autoSettings.autoLearnMemory &&
        data.learnedMemory &&
        data.learnedMemory.key &&
        data.learnedMemory.content
      ) {
        addOrMergeMemory({
          key: data.learnedMemory.key,
          content: data.learnedMemory.content,
          category: 'Auto-Learned',
          source: 'auto-learned',
        });
      }

      const serverAction: DeviceAction | undefined = data.deviceAction;
      const finalAction: DeviceAction =
        serverAction && serverAction.type !== 'NONE'
          ? {
              ...(localAction || {}),
              ...serverAction,
              contactName: serverAction.contactName || localAction?.contactName || '',
              target: serverAction.target || localAction?.target || '',
              payload: serverAction.payload || localAction?.payload || '',
              buttonLabel: serverAction.buttonLabel || localAction?.buttonLabel || 'Run Action',
              contactEmail: localAction?.contactEmail,
              contactRelation: localAction?.contactRelation,
              redirectUrl: serverAction.redirectUrl || localAction?.redirectUrl,
              autoRedirect: serverAction.autoRedirect ?? localAction?.autoRedirect,
              autoPlay: serverAction.autoPlay ?? localAction?.autoPlay,
              videoId: serverAction.videoId || localAction?.videoId,
              videoTitle: serverAction.videoTitle || localAction?.videoTitle,
              channelName: serverAction.channelName || localAction?.channelName,
              embedUrl: serverAction.embedUrl || localAction?.embedUrl,
              codeProject: serverAction.codeProject || localAction?.codeProject,
            }
          : data.generatedSvg
          ? {
              type: 'NONE',
              contactName: '',
              target: '',
              payload: '',
              buttonLabel: '',
            }
          : localAction || {
              type: 'NONE',
              contactName: '',
              target: '',
              payload: '',
              buttonLabel: '',
            };

      if (finalAction.type === 'SCHEDULE') {
        addScheduledActionToVault(finalAction, data.generatedSvg);
      } else if (finalAction.type === 'CODE_APP' && finalAction.codeProject) {
        setCodeStudioProject(finalAction.codeProject);
      }

      // Auto-redirect directly to the requested app (YouTube with exact videoId autoplay, Spotify, Instagram, Maps, etc.)
      if (
        finalAction.type !== 'NONE' &&
        (finalAction.autoRedirect ||
          finalAction.type === 'OPEN_APP' ||
          finalAction.type === 'YOUTUBE' ||
          finalAction.type === 'SPOTIFY')
      ) {
        launchAppRedirect(finalAction);
      }

      const primaryProse =
        (Array.isArray(data.selectedAgents) && data.selectedAgents[0]?.contribution) ||
        data.ceoFinalSynthesis ||
        '';

      const assistantMsg: ChatMessage = {
        id: streamMsgId,
        role: 'assistant',
        text: primaryProse,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        mode: activeEffectiveMode,
        ceoDispatchPlan: data.ceoDispatchPlan,
        selectedAgents: data.selectedAgents,
        ceoFinalSynthesis: data.ceoFinalSynthesis,
        sources: data.sources || [],
        webSearchQueries: data.webSearchQueries || [],
        followUpQuestions: data.followUpQuestions || [],
        deepResearchReport: data.deepResearchReport,
        isGoogleGrounded: Boolean(data.isGoogleGrounded),
        verificationBadge: data.verificationBadge,
        modelUsed: typeof data.modelUsed === 'string' ? data.modelUsed : undefined,
        modelBadge: typeof data.modelBadge === 'string' ? data.modelBadge : undefined,
        latencyMs: data.latencyMs || Date.now() - reqStart,
        deviceAction: finalAction,
        generatedSvg: data.generatedSvg || undefined,
        isStreaming: false,
      };

      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== targetThreadId) return t;
          const exists = t.messages.some((m) => m.id === streamMsgId);
          return {
            ...t,
            updatedAt: 'Just now',
            messages: exists
              ? t.messages.map((m) => (m.id === streamMsgId ? assistantMsg : m))
              : [...t.messages, assistantMsg],
          };
        })
      );
    } catch (err: any) {
      appendRepairLog(
        createRepairEntry(
          `Cloud API error (${(err?.message || 'Timeout').slice(0, 60)})`,
          'Self-healed using local multi-agent synthesis engine with zero data loss',
          'network',
          'fixed'
        )
      );

      const fallback = generateFallbackResponse(
        effectivePrompt,
        contacts,
        activeLang,
        currentAttachment?.visualScan
      );
      if (fallback.deviceAction.type === 'SCHEDULE') {
        addScheduledActionToVault(fallback.deviceAction, (fallback as any).generatedSvg);
      } else if (
        fallback.deviceAction.type !== 'NONE' &&
        (fallback.deviceAction.autoRedirect ||
          fallback.deviceAction.type === 'OPEN_APP' ||
          fallback.deviceAction.type === 'YOUTUBE' ||
          fallback.deviceAction.type === 'SPOTIFY')
      ) {
        launchAppRedirect(fallback.deviceAction);
      }

      const fallbackText =
        fallback.selectedAgents?.[0]?.contribution || fallback.ceoFinalSynthesis || '';

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: fallbackText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        mode: routingMode,
        ceoDispatchPlan: fallback.ceoDispatchPlan,
        selectedAgents: fallback.selectedAgents,
        ceoFinalSynthesis: fallback.ceoFinalSynthesis,
        followUpQuestions: fallback.followUpQuestions,
        sources: fallback.sources,
        deviceAction: fallback.deviceAction,
      };

      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetThreadId ? { ...t, messages: [...t.messages, assistantMsg] } : t
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const result = String(reader.result || '');
      const isImage = (file.type || '').startsWith('image/') || result.startsWith('data:image/');

      if (isImage) {
        const rawBase64 = result.split(',')[1] || '';
        setAttachment({
          name: file.name,
          mimeType: file.type || 'image/jpeg',
          data: rawBase64,
          previewUrl: result,
          isScanning: true,
        });

        const scanned = await scanChatImageAttachment(result, file.name);
        setAttachment({
          name: file.name,
          mimeType: 'image/jpeg',
          data: scanned.resizedBase64,
          previewUrl: scanned.resizedBase64
            ? `data:image/jpeg;base64,${scanned.resizedBase64}`
            : result,
          visualScan: scanned.visualScan,
          isScanning: false,
        });
      } else {
        const base64 = result.split(',')[1] || '';
        setAttachment({
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          data: base64,
          previewUrl: result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const openToolsGrid = useCallback((tab: ToolsGridTab = 'tools') => {
    const nextView: PlusSheetView =
      tab === 'card' ? 'card' : tab === 'image' ? 'image' : 'menu';
    setPlusSheetView(nextView);
    setShowPlusSheet(true);
  }, []);

  const handleSelectSlashCommand = useCallback(
    (cmd: SlashCommandItem) => {
      if (cmd.argHint) {
        setInputText(`${cmd.command} `);
        chatInputRef.current?.focus();
        return;
      }
      setInputText('');
      const route = parseChatCommand(cmd.command);
      if (!route) return;
      if (route.kind === 'open-tools-grid') {
        const nextView: PlusSheetView =
          route.tab === 'card' ? 'card' : route.tab === 'image' ? 'image' : 'menu';
        setPlusSheetView(nextView);
        setShowPlusSheet(true);
      } else if (route.kind === 'open-modal') {
        if (route.modal === 'maps') ensureGeolocation();
        if (route.modal === 'legal' && route.legalTab) setLegalTab(route.legalTab);
        if (route.modal === 'image-studio') setImageStudioSeed(null);
        setWorkspaceInitialQuery(route.initialQuery || '');
        setActiveModal(route.modal);
      } else if (route.kind === 'open-upload') {
        fileInputRef.current?.click();
      } else if (route.kind === 'open-live') {
        setIsLiveOpen(true);
      }
    },
    [ensureGeolocation]
  );

  const handleCreateCardInChat = async (payload: InlineCardSubmitPayload) => {
    if (isLoading) return;
    const summaryLabel = `Make a ${payload.occasion} message card${
      payload.recipientName ? ` for ${payload.recipientName}` : ''
    }`;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: summaryLabel,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    let targetThreadId = activeThreadId;
    if (!targetThreadId) {
      targetThreadId = `thread-${Date.now()}`;
      setThreads((prev) => [
        {
          id: targetThreadId as string,
          title: summaryLabel.slice(0, 42),
          updatedAt: 'Just now',
          messages: [userMsg],
        },
        ...prev,
      ]);
      setActiveThreadId(targetThreadId);
    } else {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetThreadId ? { ...t, messages: [...t.messages, userMsg] } : t
        )
      );
    }

    setIsLoading(true);
    const reqStart = Date.now();
    try {
      const matchedContact = payload.recipientName
        ? contacts.find((c) =>
            c.name.toLowerCase().includes(payload.recipientName.toLowerCase())
          )
        : undefined;

      const data = await fetchWithSelfHeal<any>(
        '/api/friday/image-studio',
        {
          mode: 'message-card',
          occasion: payload.occasion,
          recipientName: payload.recipientName,
          messageText: payload.messageText,
          senderName: payload.senderName || userProfile.displayName || '',
          themeId: payload.themeId,
          aspectRatio: payload.aspectRatio,
          prompt: summaryLabel,
        },
        appendRepairLog,
        1
      );

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: `Here is your **${payload.occasion} Card**${
          payload.recipientName ? ` for **${payload.recipientName}**` : ''
        }. Use the bar below to share it to any app, download PNG/SVG, edit it in Studio, or schedule auto-send.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        mode: routingMode,
        latencyMs: Date.now() - reqStart,
        generatedSvg: {
          title: data.title || `${payload.occasion} Card`,
          caption: data.caption || `${payload.occasion} Card · ${payload.aspectRatio}`,
          svgCode: data.svgCode,
          kind: 'message-card',
          messageText: data.messageText || payload.messageText,
          occasion: payload.occasion,
          recipientName: payload.recipientName,
          recipientTarget: matchedContact?.phone || matchedContact?.email || '',
          themeId: payload.themeId,
          aspectRatio: payload.aspectRatio,
          senderName: payload.senderName || userProfile.displayName || '',
        },
      };

      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetThreadId ? { ...t, messages: [...t.messages, assistantMsg] } : t
        )
      );
    } catch {
      const errMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: 'Could not generate the card right now. Please try again or open **Image & Card Studio**.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        mode: routingMode,
      };
      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetThreadId ? { ...t, messages: [...t.messages, errMsg] } : t
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const slashSuggestions = filterSlashCommands(inputText);

  const handleQuickDictation = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setIsLiveOpen(true);
      return;
    }

    if (isDictating) {
      setIsDictating(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = language === 'Hindi' ? 'hi-IN' : language === 'Spanish' ? 'es-ES' : 'en-US';
    rec.interimResults = false;

    setIsDictating(true);
    rec.onresult = (event: any) => {
      const transcript = (event.results?.[0]?.[0]?.transcript || '').trim();
      setIsDictating(false);
      if (transcript) {
        // Hands-free voice execution: immediately run the spoken command (auto-redirects to YouTube/apps & auto-plays songs)
        setInputText('');
        void handleSendPrompt(transcript);
      }
    };
    rec.onerror = () => setIsDictating(false);
    rec.onend = () => setIsDictating(false);
    try {
      rec.start();
    } catch {
      setIsDictating(false);
    }
  };

  const speakMessageAloud = (msg: ChatMessage) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const textToRead = [
      ...(msg.selectedAgents || []).map((a) => `${a.agentName} says: ${a.contribution}`),
      msg.ceoFinalSynthesis || msg.text,
    ]
      .join('. ')
      .replace(/```[\s\S]*?```/g, 'Code snippet included.')
      .replace(/[*#_`~]/g, '');

    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.rate = userProfile.defaultVoiceRate || 1.0;
    if (userProfile.preferredVoiceName) {
      const voices = window.speechSynthesis.getVoices();
      const matched = voices.find((v) => v.name === userProfile.preferredVoiceName);
      if (matched) utterance.voice = matched;
    }
    window.speechSynthesis.speak(utterance);
  };

  const handleAddPersonalTask = useCallback(
    (input: {
      title: string;
      kind: 'reminder' | 'habit';
      dueTime?: string;
      repeatDaily: boolean;
    }) => {
      const next: PersonalTaskItem = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: input.title.trim().slice(0, 140),
        kind: input.kind,
        dueTime: input.dueTime || undefined,
        repeatDaily: input.kind === 'habit' ? true : input.repeatDaily,
        completed: false,
        completedDates: [],
        streak: 0,
        bestStreak: 0,
        createdAt: new Date().toISOString(),
      };
      setPersonalTasks((prev) => [next, ...prev].slice(0, 100));
    },
    []
  );

  const handleTogglePersonalTask = useCallback((id: string) => {
    setPersonalTasks((prev) =>
      prev.map((item) => (item.id === id ? togglePersonalTask(item) : item))
    );
  }, []);

  const handleDeletePersonalTask = useCallback((id: string) => {
    setPersonalTasks((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleEnableTaskNotifications = useCallback(async (): Promise<string> => {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
      return 'Browser alerts are not supported here.';
    }
    if (Notification.permission === 'granted') {
      return 'Task alerts are enabled.';
    }
    try {
      const result = await Notification.requestPermission();
      return result === 'granted'
        ? 'Task alerts enabled!'
        : 'Notifications blocked in browser settings.';
    } catch {
      return 'Could not enable alerts right now.';
    }
  }, []);

  const handleOpenAllWorkAgent = useCallback(() => {
    setRoutingMode('allwork');
    setSearchToggle(false);
    setDeepResearchToggle(false);
    setShowModeMenu(false);
    setIsDrawerOpen(false);
    setTimeout(() => {
      const inputEl = document.querySelector('textarea[placeholder], input[placeholder*="Ask"], textarea') as HTMLElement | null;
      inputEl?.focus();
    }, 120);
  }, []);

  const modeDisplayLabel =
    routingMode === 'auto'
      ? 'Auto'
      : routingMode === 'allwork'
      ? 'All-Work'
      : routingMode === 'fast'
      ? 'Fast'
      : routingMode === 'search'
      ? 'Smart Search'
      : routingMode === 'deep-research'
      ? 'Deep Research'
      : 'Full Council';

  const firstName = !isGenericDisplayName(googleUser?.displayName)
    ? extractFirstDisplayName(googleUser?.displayName, googleUser?.email || userProfile.email, 'there')
    : extractFirstDisplayName(userProfile.displayName, userProfile.email || googleUser?.email, 'there');

  const avatarInitial = (
    firstName !== 'there'
      ? firstName[0]
      : (googleUser?.email || userProfile.email || 'F')[0]
  ).toUpperCase();

  return (
    <div className="h-[100dvh] w-full bg-[#f8fafc] text-slate-900 dark:bg-[#000000] dark:text-[#f1f3f4] flex flex-col relative overflow-hidden transition-colors duration-200">
      {/* Hidden File / Photo / Camera Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf,.txt,.csv,.json"
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* ========================================================= */}
      {/* SLIDE-OUT LEFT NAVIGATION DRAWER                          */}
      {/* ========================================================= */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 dark:bg-black/60 z-40 transition-opacity"
          onClick={() => setIsDrawerOpen(false)}
        />
      )}

      <aside
        className={`fixed top-0 left-0 bottom-0 w-[84vw] max-w-[320px] sm:w-80 bg-white dark:bg-[#1e1f20] border-r border-slate-200 dark:border-white/10 z-50 flex flex-col justify-between pt-safe pb-safe transition-transform duration-200 ease-out shadow-xl ${
          isDrawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex-1 overflow-y-auto">
          {/* Drawer Top Hamburger */}
          <div className="px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-[#e3e3e3] transition"
                aria-label="Close menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <ArcReactorLogo size={22} />
              <span className="text-sm font-medium text-slate-900 dark:text-[#f1f3f4]">Friday</span>
            </div>

            {/* Saved Account / Quick Sign-In Indicator */}
            {!isGoogleAuthed ? (
              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('settings');
                }}
                className="px-3 py-1.5 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-950 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition whitespace-nowrap"
              >
                <span>Sign in</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('settings');
                }}
                className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium truncate max-w-[190px] flex items-center gap-1 hover:underline"
                title={`Signed in as ${userProfile.email || googleUser?.email || userProfile.displayName || googleUser?.displayName || 'Account'} — tap to manage`}
              >
                <Check className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {userProfile.email ||
                    googleUser?.email ||
                    userProfile.displayName ||
                    googleUser?.displayName ||
                    'Signed in'}
                </span>
              </button>
            )}
          </div>

          {sqlUid && hasLegacyLocalData && (
            <div className="mx-3 mb-2 px-3 py-2 rounded-2xl bg-blue-50 dark:bg-blue-950/35 border border-blue-200/70 dark:border-blue-500/30 flex items-center justify-between gap-2">
              <span className="text-[11px] text-blue-800 dark:text-blue-200 leading-tight min-w-0">
                Found previous browser chats.
              </span>
              <button
                type="button"
                disabled={isMigratingLegacyData}
                onClick={() => void handleImportLegacyBrowserData()}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-[11px] font-semibold transition"
              >
                {isMigratingLegacyData ? 'Importing…' : 'Import'}
              </button>
            </div>
          )}
          {legacyImportNotice && (
            <div className="mx-3 mb-2 text-[11px] text-emerald-700 dark:text-emerald-300 px-2">
              {legacyImportNotice}
            </div>
          )}

          {/* + New chat pill button & Dedicated All-Work Agent Sidebar Entry */}
          <div className="px-3 mt-1 space-y-2">
            <button
              type="button"
              onClick={handleStartNewChat}
              className="px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200/80 dark:bg-[#282a2c] dark:hover:bg-[#35373a] text-slate-800 dark:text-[#e3e3e3] text-sm font-medium inline-flex items-center gap-2.5 transition"
            >
              <Plus className="w-4 h-4 text-slate-500 dark:text-[#c4c7c5]" />
              <span>New chat</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAllWorkAgent}
              className={`w-full px-4 py-3 min-h-[44px] rounded-2xl flex items-center justify-between gap-2.5 text-left transition border ${
                routingMode === 'allwork'
                  ? 'bg-cyan-50 dark:bg-cyan-500/15 border-cyan-300 dark:border-cyan-400/40 text-cyan-900 dark:text-cyan-200 shadow-xs'
                  : 'bg-slate-50/90 hover:bg-cyan-50/70 dark:bg-white/[0.04] dark:hover:bg-cyan-500/10 border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-[#e3e3e3]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/15 dark:bg-cyan-400/20 flex items-center justify-center shrink-0">
                  <Zap className="w-4 h-4 text-cyan-600 dark:text-cyan-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">All-Work Agent</div>
                  <div className="text-[11px] text-slate-500 dark:text-[#9aa0a6] truncate">
                    Use in this chat · Any task or field
                  </div>
                </div>
              </div>
              {routingMode === 'allwork' && (
                <Check className="w-4 h-4 text-cyan-600 dark:text-cyan-300 shrink-0" />
              )}
            </button>
          </div>

          {/* Tools Section */}
          <div className="mt-6">
            <div className="px-5 mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-[#8e918f]">
              Tools
            </div>
            <nav className="space-y-0.5 px-2">
              <div className="pb-1">
                <PWAInstallButton variant="drawer" />
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('deep-research');
                }}
                className="w-full px-3.5 py-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#282a2c] flex items-center gap-3.5 text-sm text-slate-700 dark:text-[#e3e3e3] transition whitespace-nowrap"
              >
                <Microscope className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                <span className="truncate">Smart Search & Deep Research</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('code-studio');
                }}
                className="w-full px-3.5 py-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#282a2c] flex items-center gap-3.5 text-sm text-slate-700 dark:text-[#e3e3e3] transition whitespace-nowrap"
              >
                <Code2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">Code Studio & App Runner</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('instagram-studio');
                }}
                className="w-full px-3.5 py-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#282a2c] flex items-center gap-3.5 text-sm text-slate-700 dark:text-[#e3e3e3] transition whitespace-nowrap"
              >
                <Instagram className="w-4 h-4 text-pink-500 dark:text-pink-400 shrink-0" />
                <span className="truncate">Personal Instagram Studio</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('automation-studio');
                }}
                className="w-full px-3.5 py-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#282a2c] flex items-center justify-between text-sm text-slate-700 dark:text-[#e3e3e3] transition"
              >
                <div className="flex items-center gap-3.5">
                  <Wand2 className="w-4 h-4 text-blue-600 dark:text-[#a8c7fa]" />
                  <span>Personal Life Automator</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('schedule');
                }}
                className="w-full px-3.5 py-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#282a2c] flex items-center justify-between text-sm text-slate-700 dark:text-[#e3e3e3] transition"
              >
                <div className="flex items-center gap-3.5">
                  <Calendar className="w-4 h-4 text-slate-500 dark:text-[#c4c7c5]" />
                  <span>Schedule & Auto-Messages</span>
                </div>
                <span className="text-xs text-slate-400 dark:text-[#8e918f] font-mono tabular-nums">
                  {scheduleItems.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  ensureGeolocation();
                  setActiveModal('maps');
                }}
                className="w-full px-3.5 py-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#282a2c] flex items-center justify-between text-sm text-slate-700 dark:text-[#e3e3e3] transition"
              >
                <div className="flex items-center gap-3.5">
                  <MapPin className="w-4 h-4 text-slate-500 dark:text-[#c4c7c5]" />
                  <span>Google Maps</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('image-studio');
                }}
                className="w-full px-3.5 py-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#282a2c] flex items-center justify-between text-sm text-slate-700 dark:text-[#e3e3e3] transition"
              >
                <div className="flex items-center gap-3.5">
                  <ImageIcon className="w-4 h-4 text-slate-500 dark:text-[#c4c7c5]" />
                  <span>Image Studio</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('price-compare');
                }}
                className="w-full px-3.5 py-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#282a2c] flex items-center justify-between text-sm text-slate-700 dark:text-[#e3e3e3] transition"
              >
                <div className="flex items-center gap-3.5">
                  <ShoppingBag className="w-4 h-4 text-slate-500 dark:text-[#c4c7c5]" />
                  <span>Price Compare</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('connected-apps');
                }}
                className="w-full px-3.5 py-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#282a2c] flex items-center justify-between text-sm text-slate-700 dark:text-[#e3e3e3] transition"
              >
                <div className="flex items-center gap-3.5">
                  <LayoutGrid className="w-4 h-4 text-slate-500 dark:text-[#c4c7c5]" />
                  <span>Connected Apps</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('routines');
                }}
                className="w-full px-3.5 py-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#282a2c] flex items-center justify-between text-sm text-slate-700 dark:text-[#e3e3e3] transition"
              >
                <div className="flex items-center gap-3.5">
                  <Zap className="w-4 h-4 text-amber-500 dark:text-amber-300" />
                  <span>Routines & Shortcuts</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('expenses');
                }}
                className="w-full px-3.5 py-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#282a2c] flex items-center justify-between text-sm text-slate-700 dark:text-[#e3e3e3] transition"
              >
                <div className="flex items-center gap-3.5">
                  <Wallet className="w-4 h-4 text-emerald-500 dark:text-emerald-300" />
                  <span>Expenses & Budget</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('quick-notes');
                }}
                className="w-full px-3.5 py-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#282a2c] flex items-center justify-between text-sm text-slate-700 dark:text-[#e3e3e3] transition"
              >
                <div className="flex items-center gap-3.5">
                  <StickyNote className="w-4 h-4 text-sky-500 dark:text-sky-300" />
                  <span>Quick Voice Notes</span>
                </div>
                {quickNotes.length > 0 && (
                  <span className="text-xs text-slate-400 dark:text-[#8e918f] font-mono tabular-nums">
                    {quickNotes.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setActiveModal('local-vault');
                }}
                className="w-full px-3.5 py-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#282a2c] flex items-center justify-between text-sm text-slate-700 dark:text-[#e3e3e3] transition"
              >
                <div className="flex items-center gap-3.5">
                  <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Local Vault & Self-Heal</span>
                </div>
                <span className="text-xs text-slate-400 dark:text-[#8e918f] font-mono tabular-nums">
                  {memories.length}
                </span>
              </button>
            </nav>
          </div>

          {/* Recent Section with Search, Pin, Rename & Undo Delete */}
          <div className="mt-6">
            <div className="px-4 mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-[#8e918f]">
                Recent
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-[#8e918f]">
                {threads.length}
              </span>
            </div>
            <div className="px-3 mb-2">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#23252a] border border-transparent focus-within:border-blue-400 dark:focus-within:border-[#a8c7fa]/50">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={threadSearch}
                  onChange={(e) => setThreadSearch(e.target.value)}
                  placeholder="Search chats..."
                  aria-label="Search past chats"
                  className="flex-1 bg-transparent text-xs text-slate-800 dark:text-white placeholder:text-slate-400 outline-none"
                />
                {threadSearch && (
                  <button
                    type="button"
                    onClick={() => setThreadSearch('')}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    aria-label="Clear search"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
            <div className="space-y-0.5 px-2">
              {filterThreadsByQuery(threads, threadSearch).length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-slate-400 dark:text-[#8e918f]">
                  No matching chats
                </div>
              ) : (
                filterThreadsByQuery(threads, threadSearch).map((thread) => (
                  <div
                    key={thread.id}
                    className={`group w-full px-3 py-2 rounded-2xl flex items-center justify-between gap-1.5 text-sm transition cursor-pointer ${
                      activeThreadId === thread.id
                        ? 'bg-blue-50 text-blue-700 font-medium dark:bg-[#282a2c] dark:text-white'
                        : 'text-slate-700 dark:text-[#e3e3e3] hover:bg-slate-100 dark:hover:bg-[#282a2c]/70'
                    }`}
                    onClick={() => {
                      if (editingThreadId === thread.id) return;
                      setActiveThreadId(thread.id);
                      setIsDrawerOpen(false);
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {thread.pinned ? (
                        <Pin className="w-3.5 h-3.5 text-blue-600 dark:text-[#a8c7fa] shrink-0" />
                      ) : (
                        <MessageSquare className="w-3.5 h-3.5 text-slate-400 dark:text-[#c4c7c5] shrink-0" />
                      )}
                      {editingThreadId === thread.id ? (
                        <input
                          type="text"
                          value={editingThreadTitle}
                          autoFocus
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setEditingThreadTitle(e.target.value)}
                          onBlur={handleSaveRenameThread}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRenameThread();
                            if (e.key === 'Escape') setEditingThreadId(null);
                          }}
                          className="w-full px-2 py-0.5 rounded-lg bg-white dark:bg-[#141519] border border-blue-400 text-xs text-slate-900 dark:text-white outline-none"
                        />
                      ) : (
                        <span className="truncate text-xs sm:text-sm">{thread.title}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTogglePinThread(thread.id);
                        }}
                        className="p-1 text-slate-400 hover:text-blue-600 dark:hover:text-[#a8c7fa]"
                        title={thread.pinned ? 'Unpin chat' : 'Pin chat'}
                        aria-label={thread.pinned ? 'Unpin chat' : 'Pin chat'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingThreadId(thread.id);
                          setEditingThreadTitle(thread.title);
                        }}
                        className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white"
                        title="Rename chat"
                        aria-label="Rename chat"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {threads.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteThreadWithUndo(thread);
                          }}
                          className="p-1 text-slate-400 hover:text-rose-500 dark:hover:text-rose-400"
                          title="Delete chat"
                          aria-label="Delete chat"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Drawer Footer: Theme, Language, Settings, Privacy & Vault */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-white/10 space-y-2 text-xs text-slate-500 dark:text-[#8e918f]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const nextPref: ThemePreference =
                  userProfile.themePreference === 'auto'
                    ? 'light'
                    : userProfile.themePreference === 'light'
                    ? 'dark'
                    : 'auto';
                setUiTheme(
                  resolveEffectiveTheme(
                    nextPref,
                    new Date(),
                    userProfile.autoThemeDayStartHour,
                    userProfile.autoThemeNightStartHour
                  )
                );
                handleUpdateUserProfile({ themePreference: nextPref });
              }}
              className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/10 text-slate-700 dark:text-[#e3e3e3] flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
              title={
                userProfile.themePreference === 'auto'
                  ? `Auto theme (${
                      uiTheme === 'light'
                        ? `Light until ${formatHourLabel(userProfile.autoThemeNightStartHour)}`
                        : `Dark until ${formatHourLabel(userProfile.autoThemeDayStartHour)}`
                    }) — tap to lock Light`
                  : userProfile.themePreference === 'light'
                  ? 'Light theme locked — tap to lock Dark'
                  : 'Dark theme locked — tap for Auto (Day/Night)'
              }
            >
              {uiTheme === 'light' ? (
                <Sun className="w-3.5 h-3.5 text-amber-500" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-300" />
              )}
              <span>
                {userProfile.themePreference === 'auto'
                  ? 'Auto'
                  : userProfile.themePreference === 'light'
                  ? 'Light'
                  : 'Dark'}
              </span>
            </button>

            <div className="relative flex-1 min-w-0">
              <button
                type="button"
                onClick={() => setShowTopLangMenu((v) => !v)}
                className="w-full px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/10 text-slate-700 dark:text-[#e3e3e3] flex items-center justify-between gap-1.5 transition min-w-0"
                aria-label="Select language"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <Languages className="w-3.5 h-3.5 text-blue-600 dark:text-[#a8c7fa] shrink-0" />
                  <span className="truncate">
                    {SUPPORTED_LANGUAGES.find((l) => l.code === language)?.label || language}
                  </span>
                </span>
                <ChevronDown className="w-3 h-3 shrink-0 opacity-70" />
              </button>
              {showTopLangMenu && (
                <div className="absolute bottom-full left-0 right-0 mb-1.5 bg-white dark:bg-[#1e1f20] border border-slate-200 dark:border-white/15 rounded-2xl p-1.5 shadow-xl z-50 max-h-52 overflow-y-auto">
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => {
                        setLanguage(l.code);
                        setShowTopLangMenu(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition ${
                        language === l.code
                          ? 'bg-blue-50 text-blue-700 dark:bg-[#282a2c] dark:text-white font-semibold'
                          : 'text-slate-700 dark:text-[#c4c7c5] hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      <span>{l.label}</span>
                      <span className="text-[11px] text-slate-400 dark:text-[#8e918f]">
                        {l.native}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <PWAInstallButton variant="header" />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setIsDrawerOpen(false);
                setActiveModal('settings');
              }}
              className="flex-1 px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-[#282a2c] text-slate-700 dark:text-[#e3e3e3] flex items-center gap-2 transition whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5 text-slate-500 dark:text-[#c4c7c5]" />
              <span>Settings &amp; Profile</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsDrawerOpen(false);
                setLegalTab('privacy');
                setActiveModal('legal');
              }}
              className="px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-[#282a2c] text-slate-600 dark:text-[#c4c7c5] flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
              title="Privacy Policy, Terms & OAuth Data Usage"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Privacy</span>
            </button>
          </div>
          <div className="px-1 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setIsDrawerOpen(false);
                setActiveModal('local-vault');
              }}
              className="hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 transition text-left"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Cloud SQL + local cache</span>
            </button>
            <button
              type="button"
              onClick={runAutoUpdateAndSelfHeal}
              disabled={isAutoUpdating}
              className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-blue-600 dark:text-[#a8c7fa]"
              title="Run Auto-Update & Self-Heal Now"
              aria-label="Run auto-update and self-heal"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isAutoUpdating ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </aside>

      {/* ========================================================= */}
      {/* TOP HEADER BAR & MODE SELECTOR DROPDOWN                   */}
      {/* ========================================================= */}
      <header className="px-3 sm:px-5 pt-[max(0.6rem,env(safe-area-inset-top))] pb-2 sm:py-3.5 flex items-center justify-between gap-2 shrink-0 z-30 bg-[#f8fafc]/90 dark:bg-[#000000]/90 backdrop-blur-md">
        <div className="flex items-center gap-1.5 relative min-w-0">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-800 dark:text-[#e3e3e3] transition shrink-0"
            aria-label="Open menu"
          >
            {/* Minimal two-line hamburger icon */}
            <svg className="w-[22px] h-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <line x1="4" y1="9" x2="20" y2="9" />
              <line x1="4" y1="15" x2="20" y2="15" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowModeMenu((v) => !v);
              setShowTopLangMenu(false);
            }}
            className="flex items-center gap-2 px-2 py-2 min-h-[40px] rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/5 transition min-w-0"
          >
            <ArcReactorLogo size={22} />
            <span className="text-[18px] sm:text-[19px] font-medium text-slate-900 dark:text-[#f1f3f4] tracking-[-0.015em] whitespace-nowrap shrink-0">
              Friday
            </span>
            <span className="text-[17px] sm:text-[18px] text-slate-400 dark:text-[#8b8e95] font-normal tracking-[-0.015em] whitespace-nowrap">
              {modeDisplayLabel}
            </span>
            <ChevronDown className="w-4 h-4 text-slate-400 dark:text-[#8b8e95] shrink-0 mt-0.5" />
          </button>

          {showModeMenu && (
            <div className="fixed sm:absolute top-[3.6rem] sm:top-12 left-2 sm:left-0 w-[min(calc(100vw-1rem),20rem)] max-h-[calc(100dvh-5rem)] overflow-y-auto bg-white dark:bg-[#1a1b1f] border border-slate-200 dark:border-white/10 rounded-3xl p-2 shadow-2xl z-50 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setRoutingMode('auto');
                  setSearchToggle(false);
                  setDeepResearchToggle(false);
                  setShowModeMenu(false);
                }}
                className={`w-full text-left p-3.5 rounded-2xl flex items-start justify-between gap-3 transition ${
                  routingMode === 'auto'
                    ? 'bg-blue-50 dark:bg-blue-500/15'
                    : 'hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-[#a8c7fa] shrink-0" />
                    <span>Auto</span>
                    <span className="text-[11px] font-medium text-blue-600 dark:text-[#a8c7fa]">Recommended</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-[#9aa0a6] mt-0.5 leading-snug">
                    Automatically shifts between Flash Lite, Helium, and Hydrogen as needed
                  </div>
                </div>
                {routingMode === 'auto' && (
                  <Check className="w-4 h-4 text-blue-600 dark:text-[#a8c7fa] shrink-0 mt-1" />
                )}
              </button>

              <button
                type="button"
                onClick={handleOpenAllWorkAgent}
                className={`w-full text-left p-3.5 rounded-2xl flex items-start justify-between gap-3 transition ${
                  routingMode === 'allwork'
                    ? 'bg-cyan-50 dark:bg-cyan-500/15'
                    : 'hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-300 shrink-0" />
                    <span>All-Work Agent</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-[#9aa0a6] mt-0.5 leading-snug">
                    Independent universal agent · simple to complex tasks in any field
                  </div>
                </div>
                {routingMode === 'allwork' && (
                  <Check className="w-4 h-4 text-cyan-600 dark:text-cyan-300 shrink-0 mt-1" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setRoutingMode('fast');
                  setSearchToggle(false);
                  setDeepResearchToggle(false);
                  setShowModeMenu(false);
                }}
                className={`w-full text-left p-3.5 rounded-2xl flex items-start justify-between gap-3 transition ${
                  routingMode === 'fast'
                    ? 'bg-slate-100 dark:bg-[#282a2c]'
                    : 'hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Friday Fast
                  </div>
                  <div className="text-xs text-slate-500 dark:text-[#9aa0a6] mt-0.5 leading-snug">
                    2–3 targeted agents matched to your question's capacity
                  </div>
                </div>
                {routingMode === 'fast' && (
                  <Check className="w-4 h-4 text-blue-600 dark:text-[#a8c7fa] shrink-0 mt-1" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setRoutingMode('search');
                  setSearchToggle(true);
                  setDeepResearchToggle(false);
                  setShowModeMenu(false);
                }}
                className={`w-full text-left p-3.5 rounded-2xl flex items-start justify-between gap-3 transition ${
                  routingMode === 'search'
                    ? 'bg-slate-100 dark:bg-[#282a2c]'
                    : 'hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Friday Smart Search</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-[#9aa0a6] mt-0.5 leading-snug">
                    Fast Google Search Grounding + URL context & follow-ups
                  </div>
                </div>
                {routingMode === 'search' && (
                  <Check className="w-4 h-4 text-blue-600 dark:text-[#a8c7fa] shrink-0 mt-1" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setRoutingMode('deep-research');
                  setDeepResearchToggle(true);
                  setSearchToggle(false);
                  setShowModeMenu(false);
                }}
                className={`w-full text-left p-3.5 rounded-2xl flex items-start justify-between gap-3 transition ${
                  routingMode === 'deep-research'
                    ? 'bg-slate-100 dark:bg-[#282a2c]'
                    : 'hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Microscope className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Friday Deep Research</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-[#9aa0a6] mt-0.5 leading-snug">
                    Multi-step decomposition, Crossref DOIs, matrix & citations
                  </div>
                </div>
                {routingMode === 'deep-research' && (
                  <Check className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 mt-1" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setRoutingMode('council');
                  setSearchToggle(false);
                  setDeepResearchToggle(false);
                  setShowModeMenu(false);
                }}
                className={`w-full text-left p-3.5 rounded-2xl flex items-start justify-between gap-3 transition ${
                  routingMode === 'council'
                    ? 'bg-slate-100 dark:bg-[#282a2c]'
                    : 'hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Friday Full Council
                  </div>
                  <div className="text-xs text-slate-500 dark:text-[#9aa0a6] mt-0.5 leading-snug">
                    4–5 specialist agents + CEO synthesis by domain capacity
                  </div>
                </div>
                {routingMode === 'council' && (
                  <Check className="w-4 h-4 text-blue-600 dark:text-[#a8c7fa] shrink-0 mt-1" />
                )}
              </button>
            </div>
          )}
        </div>

        {/* Right: Dotted-pencil New Chat + Circular User Avatar */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleStartNewChat}
            aria-label="New chat"
            title="New chat"
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-800 dark:text-[#e3e3e3] transition shrink-0"
          >
            {/* Dotted-circle pencil icon */}
            <svg className="w-[22px] h-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="8.5" strokeDasharray="0.1 3.35" strokeWidth="2.1" />
              <path d="M10.5 13.5L17.8 6.2a1.3 1.3 0 0 1 1.85 1.85l-7.3 7.3-2.55.7.7-2.55Z" fill="currentColor" fillOpacity="0.12" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('settings')}
            aria-label="Account and settings"
            title="Account & Settings"
            className="w-9 h-9 rounded-full overflow-hidden border border-slate-200 dark:border-white/15 bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-sm font-medium flex items-center justify-center shrink-0 hover:opacity-90 active:scale-95 transition"
          >
            {googleUser?.photoURL ? (
              <img
                src={googleUser.photoURL}
                alt={firstName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{avatarInitial}</span>
            )}
          </button>
        </div>
      </header>

      {/* ========================================================= */}
      {/* MAIN CONTENT VIEWPORT                                     */}
      {/* ========================================================= */}
      <main
        className="flex-1 overflow-y-auto mobile-scroll px-3.5 sm:px-6 pb-8 flex flex-col min-w-0"
        onClick={() => {
          if (showModeMenu) setShowModeMenu(false);
          if (showTopLangMenu) setShowTopLangMenu(false);
          if (showInputLangMenu) setShowInputLangMenu(false);
        }}
      >
        {currentMessages.length === 0 ? (
          <div className="flex-1 flex flex-col justify-between max-w-2xl w-full mx-auto relative min-h-0">
            {/* Soft bottom royal-blue ambient glow */}
            <div className="pointer-events-none fixed inset-x-0 bottom-0 h-[55vh] friday-home-glow -z-0" />

            {/* Centered Hero (Chat) OR Tasks & Habits Hub (Task) */}
            {homeTab === 'task' ? (
              <TaskHabitHub
                tasks={personalTasks}
                onAddTask={handleAddPersonalTask}
                onToggleTask={handleTogglePersonalTask}
                onDeleteTask={handleDeletePersonalTask}
                onEnableNotifications={handleEnableTaskNotifications}
                onAskFridayToPlan={(prompt) => {
                  setHomeTab('chat');
                  void handleSendPrompt(prompt);
                }}
              />
            ) : (
              <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-4 pb-6 pt-4 gap-6 overflow-y-auto mobile-scroll">
                <div className="flex flex-col items-center gap-5">
                  <ArcReactorLogo size={76} glow />

                  <h1 className="text-[27px] sm:text-[34px] font-normal tracking-[-0.025em] leading-[1.2] text-slate-900 dark:text-[#f1f3f4] [text-wrap:balance] max-w-md">
                    {`Hi ${firstName}, what’s on your mind?`}
                  </h1>
                </div>

                <div className="w-full max-w-lg">
                  <DailyBriefingCard
                    isNight={uiTheme === 'dark'}
                    userLocation={
                      userLocation
                        ? { lat: userLocation.latitude, lng: userLocation.longitude }
                        : null
                    }
                    tasks={personalTasks}
                    upcomingScheduleCount={scheduleItems.length}
                    onRequestWeatherLocation={() => ensureGeolocation()}
                    onOpenTasksTab={() => setHomeTab('task')}
                    onOpenSchedule={() => setActiveModal('schedule')}
                    onOpenLive={() => setIsLiveOpen(true)}
                    onAskBriefing={() => {
                      const todayIso = getTodayIsoDate();
                      const pending = personalTasks.filter(
                        (t) => !isTaskCompletedToday(t, todayIso)
                      );
                      const pendingList = pending
                        .slice(0, 6)
                        .map((t) => `${t.kind === 'habit' ? 'Habit' : 'Reminder'}: ${t.title}`)
                        .join('; ');
                      const prompt =
                        uiTheme === 'dark'
                          ? `Give me a calm, concise night recap and tomorrow plan. Pending items: ${pendingList || 'none'}. Upcoming scheduled messages: ${scheduleItems.length}.`
                          : `Give me a crisp morning briefing for today with priorities and focus tips. Pending items: ${pendingList || 'none'}. Upcoming scheduled messages: ${scheduleItems.length}.`;
                      void handleSendPrompt(prompt);
                    }}
                    onOpenModal={(modal) => setActiveModal(modal)}
                  />
                </div>

                {/* Minimalist Quick-Launch Row: Pinned Custom Apps, Pinned Routines & Daily Shortcuts */}
                <div className="w-full max-w-lg flex flex-wrap items-center justify-center gap-2">
                  {customOsApps
                    .filter((a) => a.pinned)
                    .slice(0, 5)
                    .map((app) => (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => {
                          if (app.launchType === 'prompt') {
                            void handleSendPrompt(app.target);
                          } else {
                            launchCustomOsApp(app);
                          }
                        }}
                        className="px-3 py-1.5 rounded-full bg-white/80 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/[0.12] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-[#e3e3e3] inline-flex items-center gap-1.5 transition"
                      >
                        {app.iconUrl ? (
                          <img
                            src={app.iconUrl}
                            alt=""
                            className="w-3.5 h-3.5 rounded-sm object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <span>{app.icon}</span>
                        )}
                        <span>{app.name}</span>
                      </button>
                    ))}
                  {routines
                    .filter((r) => r.pinned)
                    .slice(0, 2)
                    .map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          let promptStep: string | null = null;
                          for (const st of r.steps) {
                            if (st.kind === 'open-url') {
                              launchCustomOsApp({
                                id: st.id,
                                name: st.label,
                                subtitle: '',
                                icon: r.icon,
                                launchType: 'url',
                                target: st.value,
                                createdAt: '',
                              });
                            } else if (st.kind === 'open-modal') {
                              setActiveModal(st.value as ActiveToolModal);
                            } else if (st.kind === 'run-prompt' && !promptStep) {
                              promptStep = st.value;
                            }
                          }
                          if (promptStep) void handleSendPrompt(promptStep);
                        }}
                        className="px-3 py-1.5 rounded-full bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/25 text-xs font-medium text-amber-700 dark:text-amber-200 inline-flex items-center gap-1.5 transition"
                      >
                        <span>{r.icon}</span>
                        <span>{r.name}</span>
                      </button>
                    ))}
                  <button
                    type="button"
                    onClick={() => setActiveModal('routines')}
                    className="px-3 py-1.5 rounded-full bg-white/60 dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.1] border border-slate-200/80 dark:border-white/10 text-xs text-slate-600 dark:text-[#c4c7c5] inline-flex items-center gap-1 transition"
                  >
                    <Zap className="w-3 h-3 text-amber-400" />
                    <span>Routines</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModal('expenses')}
                    className="px-3 py-1.5 rounded-full bg-white/60 dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.1] border border-slate-200/80 dark:border-white/10 text-xs text-slate-600 dark:text-[#c4c7c5] inline-flex items-center gap-1 transition"
                  >
                    <Wallet className="w-3 h-3 text-emerald-400" />
                    <span>Expenses</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModal('quick-notes')}
                    className="px-3 py-1.5 rounded-full bg-white/60 dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.1] border border-slate-200/80 dark:border-white/10 text-xs text-slate-600 dark:text-[#c4c7c5] inline-flex items-center gap-1 transition"
                  >
                    <StickyNote className="w-3 h-3 text-sky-400" />
                    <span>Notes</span>
                  </button>
                </div>
              </div>
            )}

            {/* Bottom-anchored Suggestions + Chat/Task Toggle + Floating Composer */}
            <div className="relative z-10 w-full flex flex-col gap-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] px-1 sm:px-2">
              {attachment && (
                <div className="rounded-2xl bg-white/95 dark:bg-[#1c1d21] border border-blue-200 dark:border-white/15 p-3 space-y-2.5 shadow-lg">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {attachment.mimeType.startsWith('image/') ? (
                        <img
                          src={attachment.previewUrl}
                          alt={attachment.name}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-white/10 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-[#2a2b30] border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 text-blue-600 dark:text-[#a8c7fa]" />
                        </div>
                      )}
                      <div className="text-xs min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[230px]">
                          {attachment.name}
                        </div>
                        {attachment.isScanning ? (
                          <div className="text-blue-600 dark:text-[#a8c7fa] flex items-center gap-1 mt-0.5">
                            <Sparkles className="w-3 h-3 animate-spin" />
                            <span>Scanning image...</span>
                          </div>
                        ) : (
                          <div className="text-slate-500 dark:text-[#9aa0a6]">
                            Ready to analyze
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      className="p-1.5 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-500 dark:text-[#8e918f] shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {attachment.mimeType.startsWith('image/') && !attachment.isScanning && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200 dark:border-white/10">
                      {[
                        'Solve question or problem in image',
                        'Read & transcribe all text (OCR)',
                        'Explain all objects & details',
                      ].map((qChip) => (
                        <button
                          key={qChip}
                          type="button"
                          onClick={() => handleSendPrompt(qChip)}
                          className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 dark:bg-white/[0.06] dark:hover:bg-white/10 text-[11px] text-slate-700 dark:text-[#e3e3e3] transition"
                        >
                          {qChip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Left-aligned monochrome suggestion list (zero pills, Chat tab only) */}
              {!attachment && homeTab === 'chat' && (
                <div className="flex flex-col items-start gap-1 mb-1 pl-2 sm:pl-3">
                  {(showMoreIdeas ? [...freshChatIdeas, ...extraIdeas] : freshChatIdeas)
                    .slice(0, showMoreIdeas ? 6 : 3)
                    .map((idea, idx) => {
                      const IdeaIcon =
                        idx % 3 === 0 ? Code2 : idx % 3 === 1 ? SlidersHorizontal : ThumbsUp;
                      const iconColor =
                        idx % 3 === 0
                          ? 'text-sky-500/90 dark:text-sky-400/90'
                          : idx % 3 === 1
                          ? 'text-emerald-500/90 dark:text-emerald-400/90'
                          : 'text-indigo-500/90 dark:text-indigo-400/90';
                      return (
                        <button
                          key={`${idea.prompt}-${idx}`}
                          type="button"
                          onClick={() => handleSendPrompt(idea.prompt)}
                          className="w-full py-2 flex items-center gap-3.5 text-left text-[15px] font-normal text-slate-700 dark:text-[#e2e5ea] hover:text-slate-950 dark:hover:text-white active:opacity-75 transition"
                        >
                          <IdeaIcon className={`w-[17px] h-[17px] shrink-0 ${iconColor}`} strokeWidth={1.7} />
                          <span className="truncate">{idea.prompt}</span>
                        </button>
                      );
                    })}

                  <button
                    type="button"
                    onClick={() => {
                      if (!showMoreIdeas && extraIdeas.length === 0) {
                        setExtraIdeas(pickNextNewChatIdeas(3));
                      }
                      setShowMoreIdeas((v) => !v);
                    }}
                    className="py-2 flex items-center gap-4 text-left text-[15px] font-normal text-slate-500 dark:text-[#8e918f] hover:text-slate-900 dark:hover:text-[#e3e3e3] transition"
                  >
                    {showMoreIdeas ? (
                      <ChevronUp className="w-[18px] h-[18px] shrink-0" strokeWidth={1.6} />
                    ) : (
                      <ChevronDown className="w-[18px] h-[18px] shrink-0" strokeWidth={1.6} />
                    )}
                    <span>{showMoreIdeas ? 'Fewer ideas' : 'More ideas'}</span>
                  </button>
                </div>
              )}

              {/* Centered Chat | Task Segmented Toggle */}
              <div className="flex items-center justify-center">
                <div
                  role="tablist"
                  aria-label="Conversation mode"
                  className="inline-flex items-center gap-1 rounded-full p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={homeTab === 'chat'}
                    onClick={() => setHomeTab('chat')}
                    className={`px-4 py-1.5 rounded-full text-[13.5px] font-medium transition ${
                      homeTab === 'chat'
                        ? 'bg-slate-900 text-white dark:bg-[#23252d] dark:text-[#f1f3f4] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 dark:text-[#a8adb8] dark:hover:text-white'
                    }`}
                  >
                    Chat
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={homeTab === 'task'}
                    onClick={() => setHomeTab('task')}
                    className={`px-4 py-1.5 rounded-full text-[13.5px] font-medium transition ${
                      homeTab === 'task'
                        ? 'bg-slate-900 text-white dark:bg-[#23252d] dark:text-[#f1f3f4] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 dark:text-[#a8adb8] dark:hover:text-white'
                    }`}
                  >
                    Task
                  </button>
                </div>
              </div>

              {/* Active Mode Dismissible Indicator (only when Search or Deep Research is toggled on) */}
              {(searchToggle || deepResearchToggle) && (
                <div className="flex items-center justify-center gap-2">
                  {searchToggle && (
                    <button
                      type="button"
                      onClick={() => setSearchToggle(false)}
                      className="px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-xs text-blue-700 dark:text-[#a8c7fa] inline-flex items-center gap-1.5"
                    >
                      <Globe className="w-3 h-3" />
                      <span>Smart Search</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}
                  {deepResearchToggle && (
                    <button
                      type="button"
                      onClick={() => setDeepResearchToggle(false)}
                      className="px-3 py-1 rounded-full bg-purple-500/15 border border-purple-400/30 text-xs text-purple-700 dark:text-purple-300 inline-flex items-center gap-1.5"
                    >
                      <Microscope className="w-3 h-3" />
                      <span>Deep Research</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              <SlashCommandMenu
                commands={slashSuggestions}
                onSelect={handleSelectSlashCommand}
                placement="home"
              />

              {/* Floating Rounded-Full Composer Capsule */}
              <div className="w-full rounded-[32px] bg-white dark:bg-[#1c1d21] border border-slate-200/90 dark:border-white/[0.06] pl-2.5 pr-2 py-2 flex items-center gap-1.5 shadow-lg dark:shadow-[0_12px_40px_rgba(0,0,0,0.55)]">
                <button
                  type="button"
                  data-tools-grid-trigger="true"
                  onClick={() => {
                    setPlusSheetView('menu');
                    setShowPlusSheet(true);
                  }}
                  aria-label="Open Friday tools and attachments"
                  title="All Friday tools & attachments"
                  className="w-10 h-10 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-[#e8eaed] flex items-center justify-center transition shrink-0"
                >
                  <Plus className="w-[22px] h-[22px]" strokeWidth={1.75} />
                </button>

                <input
                  ref={chatInputRef}
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendPrompt(
                        undefined,
                        homeTab === 'task' ? { forceAllWork: true } : undefined
                      );
                    }
                  }}
                  placeholder={
                    attachment
                      ? 'Ask about your image...'
                      : isDictating
                      ? 'Listening... speak now'
                      : homeTab === 'task'
                      ? 'Describe a task for Friday'
                      : 'Ask Friday'
                  }
                  className="flex-1 min-w-0 bg-transparent text-[16px] text-slate-900 dark:text-[#f1f3f4] placeholder-slate-400 dark:placeholder-[#8e918f] outline-none px-1 py-2"
                />

                <button
                  type="button"
                  onClick={handleQuickDictation}
                  aria-label="Voice dictation"
                  title="Voice dictation"
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition shrink-0 ${
                    isDictating
                      ? 'bg-rose-500/20 text-rose-500 animate-pulse'
                      : 'hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-[#c4c7c5]'
                  }`}
                >
                  <Mic className="w-[19px] h-[19px]" strokeWidth={1.75} />
                </button>

                {inputText.trim() || attachment ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleSendPrompt(
                        undefined,
                        homeTab === 'task' ? { forceAllWork: true } : undefined
                      )
                    }
                    aria-label="Send message"
                    title="Send to Friday"
                    className="w-11 h-11 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition shrink-0 shadow-sm"
                  >
                    <ArrowUp className="w-5 h-5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsLiveOpen(true)}
                    aria-label="Start Friday Live voice"
                    title="Start Friday Live voice"
                    className="w-11 h-11 rounded-full bg-blue-600/12 hover:bg-blue-600/20 text-blue-700 dark:bg-[#1a3372] dark:hover:bg-[#213f8a] dark:text-[#d2e3fc] flex items-center justify-center transition shrink-0"
                  >
                    <AudioLines className="w-[19px] h-[19px]" strokeWidth={1.9} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* ACTIVE CONVERSATION STREAM */
          <div className="max-w-3xl w-full mx-auto py-4 space-y-6 flex-1">
            {currentMessages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex flex-col items-end gap-2">
                  {msg.attachmentPreview && (
                    <div className="flex flex-col items-end gap-1.5">
                      <img
                        src={msg.attachmentPreview}
                        alt="Uploaded attachment"
                        className="max-w-xs rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm"
                      />
                      {msg.attachmentData && (
                        <button
                          type="button"
                          onClick={() =>
                            setAttachment({
                              name: msg.attachmentName || 'uploaded-image.jpg',
                              mimeType: msg.attachmentMimeType || 'image/jpeg',
                              data: msg.attachmentData || '',
                              previewUrl: msg.attachmentPreview || '',
                              visualScan: msg.visualScan,
                              isScanning: false,
                            })
                          }
                          className="px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 dark:bg-[#1e1f24] dark:hover:bg-[#282a30] border border-slate-200 dark:border-white/10 text-[11px] text-blue-600 dark:text-[#a8c7fa] flex items-center gap-1 shadow-2xs transition"
                        >
                          <ImageIcon className="w-3 h-3" />
                          <span>Ask another question about this image</span>
                        </button>
                      )}
                    </div>
                  )}
                  {editingMessageId === msg.id ? (
                    <div className="w-full max-w-[88%] sm:max-w-[75%] rounded-2xl bg-white dark:bg-[#1e1f24] border border-blue-400 p-3 space-y-2 shadow-sm">
                      <textarea
                        rows={2}
                        value={editingMessageText}
                        onChange={(e) => setEditingMessageText(e.target.value)}
                        className="w-full bg-transparent text-sm text-slate-900 dark:text-white outline-none resize-none"
                        autoFocus
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingMessageId(null)}
                          className="px-3 py-1 rounded-xl text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = editingMessageText.trim();
                            if (!updated || !activeThreadId) return;
                            setThreads((prev) =>
                              prev.map((t) => {
                                if (t.id !== activeThreadId) return t;
                                const idx = t.messages.findIndex((m) => m.id === msg.id);
                                return {
                                  ...t,
                                  messages: idx >= 0 ? t.messages.slice(0, idx) : t.messages,
                                };
                              })
                            );
                            setEditingMessageId(null);
                            setEditingMessageText('');
                            window.setTimeout(() => handleSendPrompt(updated), 20);
                          }}
                          className="px-3 py-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                        >
                          Save &amp; resend
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="group flex items-center gap-1.5 justify-end w-full">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMessageId(msg.id);
                          setEditingMessageText(msg.text);
                        }}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition"
                        title="Edit & resend"
                        aria-label="Edit and resend prompt"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <div className="max-w-[85%] sm:max-w-[75%] bg-blue-600 text-white dark:bg-[#282a2c] dark:text-white px-4 py-3 rounded-3xl rounded-tr-md text-sm sm:text-base leading-relaxed shadow-xs">
                        {msg.text}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div key={msg.id} className="space-y-3 animate-assistant-enter">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <ArcReactorLogo size={22} />
                      <span className="text-sm font-medium text-slate-900 dark:text-white">
                        Friday
                      </span>
                      {msg.modelBadge && (
                        <span
                          className="text-[11px] font-medium text-slate-500 dark:text-[#9aa0a6] whitespace-nowrap"
                          title={msg.modelUsed ? `Answered by ${msg.modelUsed}` : undefined}
                        >
                          · {msg.modelBadge}
                        </span>
                      )}
                      {(msg.verificationBadge || msg.isGoogleGrounded) && (
                        <span className="text-[11px] font-medium text-blue-700 dark:text-[#a8c7fa] flex items-center gap-1 whitespace-nowrap">
                          <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400 inline shrink-0" />
                          <span>{msg.verificationBadge || 'Grounded'}</span>
                        </span>
                      )}
                      <span className="text-xs text-slate-400 dark:text-[#8e918f] whitespace-nowrap">
                        {msg.timestamp}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const rawMsgText =
                            (msg.selectedAgents && msg.selectedAgents[0]?.contribution) ||
                            msg.ceoFinalSynthesis ||
                            msg.text ||
                            '';
                          const cleanExcerpt = rawMsgText
                            .replace(/[*#_`~>-]/g, ' ')
                            .replace(/\s+/g, ' ')
                            .trim()
                            .slice(0, 120);
                          const shortTopic =
                            msg.selectedAgents?.[0]?.taskFocus ||
                            cleanExcerpt.split(/[.,!?]/)[0]?.slice(0, 42) ||
                            'Previous response';
                          setFollowUpTarget({
                            messageId: msg.id,
                            excerpt: cleanExcerpt || 'Previous response',
                            topic: shortTopic,
                          });
                          setTimeout(() => chatInputRef.current?.focus(), 50);
                        }}
                        className="px-2 py-1 rounded-lg hover:bg-slate-200/60 dark:hover:bg-white/[0.06] text-[11px] font-medium text-sky-600 dark:text-sky-400 flex items-center gap-1 transition"
                        title="Ask a follow-up question about this response"
                      >
                        <ArrowRight className="w-3 h-3" />
                        <span>Follow up</span>
                      </button>
                      {!msg.isGoogleGrounded && (
                        <button
                          type="button"
                          onClick={() => {
                            const prevUserMsg = [...currentMessages]
                              .reverse()
                              .find((m) => m.role === 'user');
                            const queryToVerify = prevUserMsg?.text || msg.text.slice(0, 120);
                            handleSendPrompt(queryToVerify, { forceSearch: true });
                          }}
                          className="px-2 py-1 rounded-lg hover:bg-slate-200/60 dark:hover:bg-white/[0.06] text-[11px] text-slate-500 hover:text-sky-600 dark:text-[#9aa0a6] dark:hover:text-sky-400 flex items-center gap-1 transition"
                          title="Search live Google sources for this topic"
                        >
                          <Globe className="w-3 h-3" />
                          <span>Verify</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => speakMessageAloud(msg)}
                        className="p-1.5 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-500 dark:text-[#8e918f] hover:text-slate-900 dark:hover:text-white transition"
                        title="Read response aloud"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const prevIdx = currentMessages.findIndex((m) => m.id === msg.id) - 1;
                          const prevUser = prevIdx >= 0 ? currentMessages[prevIdx] : undefined;
                          const promptToRetry =
                            prevUser?.role === 'user'
                              ? prevUser.text
                              : [...currentMessages].reverse().find((m) => m.role === 'user')?.text;
                          if (promptToRetry && !isLoading) {
                            handleSendPrompt(promptToRetry);
                          }
                        }}
                        className="p-1.5 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-500 dark:text-[#8e918f] hover:text-slate-900 dark:hover:text-white transition"
                        title="Regenerate reply"
                        aria-label="Regenerate reply"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {msg.selectedAgents && msg.selectedAgents.length > 0 ? (
                    <div className="rounded-3xl bg-white dark:bg-[#1a1b1f] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-4 shadow-xs">
                      {msg.selectedAgents.length > 1 && (
                        <div className="pb-3.5 border-b border-slate-100 dark:border-white/10 space-y-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#8e918f] mr-1">
                              {msg.mode === 'council' ? 'Full Council' : 'Fast Squad'} ({msg.selectedAgents.length} Agents):
                            </span>
                            {msg.selectedAgents.map((spec, sIdx) => {
                              const meta = AGENTS[spec.agentName] || AGENTS.Researcher;
                              return (
                                <span
                                  key={`${spec.agentName}-${sIdx}`}
                                  title={meta.capacity}
                                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 text-[11px] font-medium text-slate-700 dark:text-[#e3e3e3]"
                                >
                                  <span>{meta.icon}</span>
                                  <span>{meta.name}</span>
                                </span>
                              );
                            })}
                          </div>
                          {msg.ceoDispatchPlan && (
                            <p className="text-xs text-slate-500 dark:text-[#9aa0a6] leading-relaxed">
                              {msg.ceoDispatchPlan}
                            </p>
                          )}
                        </div>
                      )}

                      {msg.selectedAgents.map((spec, idx) => {
                        const agentMeta = AGENTS[spec.agentName] || AGENTS.Researcher;
                        const showAgentSubHeader = msg.selectedAgents && msg.selectedAgents.length > 1;
                        return (
                          <div
                            key={`${spec.agentName}-${idx}`}
                            className={idx > 0 ? 'pt-4 border-t border-slate-100 dark:border-white/10 space-y-2' : 'space-y-2'}
                          >
                            {showAgentSubHeader && (
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-base leading-none">{agentMeta.icon}</span>
                                  <span className={`text-xs sm:text-sm font-semibold ${agentMeta.accentColor}`}>
                                    {agentMeta.name}
                                  </span>
                                  {spec.taskFocus && (
                                    <span className="text-[11px] text-slate-500 dark:text-[#9aa0a6]">
                                      · {spec.taskFocus}
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 text-slate-500 dark:text-[#9aa0a6]">
                                  {agentMeta.capacity}
                                </span>
                              </div>
                            )}
                            <MarkdownRenderer content={spec.contribution} />
                          </div>
                        );
                      })}

                      {msg.ceoFinalSynthesis && (
                        <div className="pt-4 mt-2 border-t border-slate-200/80 dark:border-white/10">
                          <div className="rounded-2xl bg-blue-50/70 dark:bg-[#141a26] border border-blue-200/70 dark:border-blue-500/25 p-3.5 sm:p-4 space-y-1.5">
                            <div className="flex items-center gap-2">
                              <span className="text-sm">{AGENTS.CEO.icon}</span>
                              <span className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-[#a8c7fa]">
                                CEO Unified Synthesis
                              </span>
                            </div>
                            <MarkdownRenderer content={msg.ceoFinalSynthesis} />
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    msg.ceoFinalSynthesis && (
                      <div className="rounded-3xl bg-white dark:bg-[#1a1b1f] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-xs">
                        <MarkdownRenderer content={msg.ceoFinalSynthesis} />
                      </div>
                    )
                  )}

                  {msg.generatedSvg && (
                    <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-slate-900 dark:bg-[#111217] shadow-sm overflow-hidden">
                      {msg.generatedSvg.imageDataUrl ? (
                        <div className="w-full p-2.5 sm:p-4 flex items-center justify-center">
                          <img
                            src={msg.generatedSvg.imageDataUrl}
                            alt={msg.generatedSvg.title}
                            className="max-h-[420px] w-full h-auto rounded-2xl shadow-lg object-contain"
                          />
                        </div>
                      ) : (
                        <div
                          className="w-full p-2.5 sm:p-4 flex items-center justify-center [&>svg]:max-h-[400px] [&>svg]:max-w-full [&>svg]:w-auto [&>svg]:h-auto [&>svg]:rounded-2xl"
                          dangerouslySetInnerHTML={{ __html: sanitizeSvg(msg.generatedSvg.svgCode) }}
                        />
                      )}
                      <div className="px-4 py-2.5 bg-white dark:bg-[#18191e] border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs min-w-0">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {msg.generatedSvg.title}
                        </span>
                        <span className="text-slate-500 dark:text-[#8e918f] truncate">
                          {msg.generatedSvg.caption}
                        </span>
                      </div>
                      <ChatCardShareBar
                        card={msg.generatedSvg}
                        contacts={contacts}
                        compact
                        onEditInStudio={(card) => {
                          setImageStudioSeed(card);
                          setActiveModal('image-studio');
                        }}
                        onOpenAllContactsBlast={(occ) => {
                          setOccasionBlastInitialOccasion(occ || '');
                          setActiveModal('occasion-blast');
                        }}
                        onScheduleAutoSend={armAutoSendJobOnServer}
                      />
                    </div>
                  )}

                  {!(msg as any).backgroundPending && (
                    <ChatWorkspaceActions
                      promptText={(() => {
                        const msgIdx = currentMessages.findIndex((m) => m.id === msg.id);
                        for (let i = msgIdx - 1; i >= 0; i--) {
                          if (currentMessages[i]?.role === 'user') return currentMessages[i].text;
                        }
                        return '';
                      })()}
                      answerText={
                        msg.selectedAgents && msg.selectedAgents.length > 0
                          ? [
                              ...msg.selectedAgents.map((a) => a.contribution),
                              ...(msg.ceoFinalSynthesis ? [`**Key Takeaway**: ${msg.ceoFinalSynthesis}`] : []),
                            ]
                              .filter(Boolean)
                              .join('\n\n')
                          : msg.ceoFinalSynthesis || msg.text || ''
                      }
                      sources={msg.sources}
                      onOpenModal={(modal) => setActiveModal(modal)}
                    />
                  )}

                  {/* Google Search Grounding Executed Search Queries */}
                  {msg.webSearchQueries && msg.webSearchQueries.length > 0 && (
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-500 dark:text-[#8e918f]">
                        Google Grounding Queries:
                      </span>
                      {msg.webSearchQueries.map((qStr, qIdx) => (
                        <button
                          key={qIdx}
                          type="button"
                          onClick={() => handleSendPrompt(qStr, { forceSearch: true })}
                          className="px-2.5 py-1 rounded-xl bg-white hover:bg-slate-100 dark:bg-[#161820] dark:hover:bg-[#20232e] border border-blue-200 dark:border-[#4b90ff]/25 text-xs text-slate-700 dark:text-[#c4c7c5] flex items-center gap-1.5 transition"
                          title="Run this Google Grounding query again"
                        >
                          <Globe className="w-3 h-3 text-blue-600 dark:text-[#60a5fa]" />
                          <span>"{qStr}"</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Google Search Grounding Clickable Citations */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-500 dark:text-[#8e918f]">
                        Verified Citations:
                      </span>
                      {msg.sources.map((src, sIdx) => (
                        <a
                          key={sIdx}
                          href={safeExternalUrl(src.uri) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1 rounded-full bg-white hover:bg-slate-100 dark:bg-[#1e1f24] dark:hover:bg-[#2a2c33] border border-slate-200 dark:border-white/10 text-xs text-blue-700 dark:text-[#a8c7fa] flex items-center gap-1.5 transition shadow-2xs"
                        >
                          <Globe className="w-3 h-3" />
                          <span className="truncate max-w-[180px]">{src.title}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Deep Research Studio Quick Open Button */}
                  {msg.deepResearchReport && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setDeepResearchInitialQuery(msg.deepResearchReport?.topic || '');
                          setActiveModal('deep-research');
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-950/60 border border-purple-200 dark:border-purple-500/30 text-xs font-semibold text-purple-700 dark:text-purple-300 inline-flex items-center gap-1.5 transition"
                      >
                        <Microscope className="w-3.5 h-3.5" />
                        <span>Open Interactive Deep Research Studio</span>
                      </button>
                    </div>
                  )}

                  {/* Interactive Chat Follow-Up Questions & Quick Follow-Up Lenses */}
                  <div className="pt-1.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#8e918f]">
                        Continue & Follow Up
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const rawMsgText =
                            (msg.selectedAgents && msg.selectedAgents[0]?.contribution) ||
                            msg.ceoFinalSynthesis ||
                            msg.text ||
                            '';
                          const cleanExcerpt = rawMsgText
                            .replace(/[*#_`~>-]/g, ' ')
                            .replace(/\s+/g, ' ')
                            .trim()
                            .slice(0, 120);
                          const shortTopic =
                            msg.selectedAgents?.[0]?.taskFocus ||
                            cleanExcerpt.split(/[.,!?]/)[0]?.slice(0, 42) ||
                            'this answer';
                          setFollowUpTarget({
                            messageId: msg.id,
                            excerpt: cleanExcerpt || 'Previous response',
                            topic: shortTopic,
                          });
                          setTimeout(() => chatInputRef.current?.focus(), 50);
                        }}
                        className="text-[11px] font-medium text-blue-600 hover:text-blue-700 dark:text-[#a8c7fa] flex items-center gap-1 transition"
                      >
                        <span>Ask custom follow-up</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        {
                          label: 'Explain Simpler',
                          prompt: 'Explain your last answer above in very simple everyday words so anyone can understand it on the first read, using one relatable analogy.',
                        },
                        {
                          label: 'Step-by-Step',
                          prompt: 'Turn your last answer above into easy numbered 1-2-3 steps with short clear lines.',
                        },
                        {
                          label: 'Real Example',
                          prompt: 'Give me one concrete real-life example that makes your last answer above super easy to picture.',
                        },
                      ].map((lens) => (
                        <button
                          key={lens.label}
                          type="button"
                          onClick={() => handleSendPrompt(lens.prompt)}
                          className="px-2.5 py-1 rounded-xl bg-blue-50/70 hover:bg-blue-100 dark:bg-[#1a2232] dark:hover:bg-[#232f45] border border-blue-200/80 dark:border-blue-500/25 text-[11px] font-medium text-blue-700 dark:text-[#a8c7fa] transition whitespace-nowrap"
                        >
                          {lens.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(msg.followUpQuestions && msg.followUpQuestions.length > 0
                        ? msg.followUpQuestions
                        : [
                            'Explain this in simple everyday terms with an analogy',
                            'Give me a concrete real-world example of this',
                            'Break this down into easy 1-2-3 steps',
                          ]
                      ).map((fq, fqIdx) => (
                        <button
                          key={fqIdx}
                          type="button"
                          onClick={() =>
                            handleSendPrompt(fq, {
                              forceDeepResearch: msg.mode === 'deep-research',
                              forceSearch: msg.mode === 'search',
                            })
                          }
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-blue-50 dark:bg-[#1a1b1f] dark:hover:bg-[#23262e] border border-slate-200 dark:border-white/10 text-xs text-slate-700 dark:text-[#c4c7c5] hover:text-blue-700 dark:hover:text-[#a8c7fa] flex items-center gap-1.5 transition shadow-2xs text-left"
                        >
                          <span>{fq}</span>
                          <ArrowRight className="w-3 h-3 text-blue-600 dark:text-[#a8c7fa] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {msg.deviceAction && msg.deviceAction.type !== 'NONE' && (
                    <InlineActionCard
                      action={msg.deviceAction}
                      contacts={contacts}
                      onOpenSchedule={() => setActiveModal('schedule')}
                      onOpenMaps={(q) => {
                        setMapsInitialQuery(q);
                        setActiveModal('maps');
                      }}
                      onOpenShopping={(q) => {
                        setShoppingInitialQuery(q);
                        setActiveModal('price-compare');
                      }}
                      onOpenAutomation={(goal) => {
                        setAutomationInitialGoal(goal);
                        setActiveModal('automation-studio');
                      }}
                      onOpenInstagram={(topic) => {
                        setInstagramInitialTopic(topic);
                        setActiveModal('instagram-studio');
                      }}
                      onOpenImageStudio={() => setActiveModal('image-studio')}
                      onOpenConnectedApps={() => setActiveModal('connected-apps')}
                      onOpenCodeStudio={(proj) => {
                        if (proj) setCodeStudioProject(proj);
                        setActiveModal('code-studio');
                      }}
                    />
                  )}
                </div>
              )
            )}

            {isLoading && (
              <div className="flex items-center gap-3 text-xs sm:text-sm text-slate-600 dark:text-[#b8bec8] py-1.5 w-fit animate-assistant-enter">
                <div className="flex items-center gap-2.5">
                  <ArcReactorLogo size={22} spinning />
                  <span>
                    {routingMode === 'allwork'
                      ? 'All-Work Agent is solving this independently...'
                      : routingMode === 'deep-research' || deepResearchToggle
                      ? 'Friday Deep Research is checking live sources & synthesizing...'
                      : routingMode === 'search' || searchToggle
                      ? 'Friday Smart Search is gathering live grounded results...'
                      : routingMode === 'council'
                      ? 'Friday Full Council is convening specialists...'
                      : 'Friday is writing your answer...'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-white text-xs font-semibold flex items-center gap-1 transition"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop</span>
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </main>

      {/* Bottom Docked Input Bar when in an active conversation */}
      {currentMessages.length > 0 && (
        <footer className="px-3 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 bg-[#f8fafc]/95 dark:bg-[#000000]/95 backdrop-blur-md border-t border-slate-200/70 dark:border-white/[0.06] shrink-0">
          {attachment && (
            <div className="max-w-3xl mx-auto mb-2.5 rounded-2xl bg-white dark:bg-[#1e1f20] border border-blue-200 dark:border-[#a8c7fa]/30 p-3 space-y-2 shadow-md">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  {attachment.mimeType.startsWith('image/') ? (
                    <img
                      src={attachment.previewUrl}
                      alt={attachment.name}
                      className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-white/10 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-[#282a2c] flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5 text-blue-600 dark:text-[#a8c7fa]" />
                    </div>
                  )}
                  <div className="text-xs min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[230px]">
                      {attachment.name}
                    </div>
                    {attachment.isScanning ? (
                      <div className="text-blue-600 dark:text-[#a8c7fa] flex items-center gap-1 mt-0.5">
                        <Sparkles className="w-3 h-3 animate-spin" />
                        <span>Scanning image & extracting visual details...</span>
                      </div>
                    ) : attachment.visualScan ? (
                      <div className="text-emerald-700 dark:text-emerald-300 mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span>Image Scanned ({attachment.visualScan.dimensions})</span>
                        <span className="text-slate-500 dark:text-[#9aa0a6]">
                          · {attachment.visualScan.sceneCategory}
                        </span>
                      </div>
                    ) : (
                      <div className="text-slate-500 dark:text-[#8e918f]">
                        Ready to analyze & answer questions
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-[#8e918f] hover:text-slate-900 dark:hover:text-white shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {attachment.mimeType.startsWith('image/') && !attachment.isScanning && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-200 dark:border-white/10">
                  <span className="text-[11px] text-slate-500 dark:text-[#9aa0a6] mr-1">
                    Instant Vision Q&A:
                  </span>
                  {[
                    'Solve question or problem in image',
                    'Read & transcribe all text (OCR)',
                    'Explain all objects & details',
                    'Write caption & hashtags',
                  ].map((qChip) => (
                    <button
                      key={qChip}
                      type="button"
                      onClick={() => handleSendPrompt(qChip)}
                      className="px-2.5 py-1 rounded-full bg-slate-50 hover:bg-blue-50 dark:bg-[#141619] dark:hover:bg-[#2a2d33] border border-slate-200 dark:border-white/10 text-[11px] text-slate-700 hover:text-blue-700 dark:text-[#e3e3e3] transition"
                    >
                      {qChip}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {followUpTarget && (
            <div className="max-w-3xl mx-auto mb-2.5 rounded-2xl bg-blue-50/90 dark:bg-[#181b24] border border-blue-200 dark:border-blue-500/30 px-3.5 py-2.5 space-y-2 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-semibold uppercase tracking-wide shrink-0">
                    Follow-Up
                  </span>
                  <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {followUpTarget.topic}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-[#9aa0a6] truncate hidden sm:inline">
                    — "{followUpTarget.excerpt}"
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFollowUpTarget(null)}
                  className="p-1 rounded-full hover:bg-blue-100 dark:hover:bg-white/10 text-slate-500 dark:text-[#9aa0a6] shrink-0"
                  title="Cancel follow-up context"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-[#9aa0a6] mr-1">
                  Quick follow-up:
                </span>
                {[
                  'Explain in simple everyday terms with an analogy',
                  'Give me a concrete real-world example',
                  'Go deeper into the history & humanities angle',
                  'What are the key pros, cons, and trade-offs?',
                ].map((quickPrompt) => (
                  <button
                    key={quickPrompt}
                    type="button"
                    onClick={() => handleSendPrompt(quickPrompt)}
                    className="px-2.5 py-1 rounded-full bg-white hover:bg-blue-600 hover:text-white dark:bg-[#222634] dark:hover:bg-blue-600 border border-blue-200/80 dark:border-white/10 text-[11px] text-blue-700 dark:text-[#a8c7fa] transition"
                  >
                    {quickPrompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          <SlashCommandMenu
            commands={slashSuggestions}
            onSelect={handleSelectSlashCommand}
            placement="docked"
          />

          {(searchToggle || deepResearchToggle) && (
            <div className="max-w-3xl mx-auto mb-2 flex items-center gap-2">
              {searchToggle && (
                <button
                  type="button"
                  onClick={() => setSearchToggle(false)}
                  className="px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-xs text-blue-700 dark:text-[#a8c7fa] inline-flex items-center gap-1.5"
                >
                  <Globe className="w-3 h-3" />
                  <span>Smart Search</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {deepResearchToggle && (
                <button
                  type="button"
                  onClick={() => setDeepResearchToggle(false)}
                  className="px-3 py-1 rounded-full bg-purple-500/15 border border-purple-400/30 text-xs text-purple-700 dark:text-purple-300 inline-flex items-center gap-1.5"
                >
                  <Microscope className="w-3 h-3" />
                  <span>Deep Research</span>
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          <div className="max-w-3xl mx-auto rounded-[32px] bg-white dark:bg-[#1c1d21] border border-slate-200/90 dark:border-white/[0.06] pl-2.5 pr-2 py-2 shadow-lg dark:shadow-[0_12px_40px_rgba(0,0,0,0.55)] flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              data-tools-grid-trigger="true"
              onClick={() => {
                setPlusSheetView('menu');
                setShowPlusSheet(true);
              }}
              aria-label="Open Friday tools and attachments"
              title="All Friday tools & attachments"
              className="w-10 h-10 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-[#e8eaed] flex items-center justify-center transition shrink-0"
            >
              <Plus className="w-[22px] h-[22px]" strokeWidth={1.75} />
            </button>

            <input
              ref={chatInputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSendPrompt();
                }
              }}
              placeholder={
                attachment
                  ? 'Ask about your image...'
                  : followUpTarget
                  ? `Follow up on "${followUpTarget.topic}"...`
                  : 'Ask Friday'
              }
              className="flex-1 min-w-0 w-full bg-transparent text-[15.5px] sm:text-base text-slate-900 dark:text-[#f1f3f4] placeholder-slate-400 dark:placeholder-[#8e918f] outline-none px-1 py-1.5"
            />

            <button
              type="button"
              onClick={handleQuickDictation}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition shrink-0 ${
                isDictating
                  ? 'bg-rose-500/20 text-rose-500 animate-pulse'
                  : 'hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-[#c4c7c5]'
              }`}
              title="Voice Dictation"
              aria-label="Voice Dictation"
            >
              <Mic className="w-[19px] h-[19px]" strokeWidth={1.75} />
            </button>

            {isLoading ? (
              <button
                type="button"
                onClick={handleStopStreaming}
                title="Stop generating"
                aria-label="Stop generating"
                className="w-11 h-11 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shrink-0 transition"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : inputText.trim() || attachment ? (
              <button
                type="button"
                onClick={() => handleSendPrompt()}
                title="Send message"
                aria-label="Send message"
                className="w-11 h-11 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shrink-0 transition shadow-sm"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsLiveOpen(true)}
                className="w-11 h-11 rounded-full bg-blue-600/12 hover:bg-blue-600/20 text-blue-700 dark:bg-[#1a3372] dark:hover:bg-[#213f8a] dark:text-[#d2e3fc] flex items-center justify-center shrink-0 transition"
                title="Launch Friday Live"
                aria-label="Launch Friday Live"
              >
                <AudioLines className="w-[19px] h-[19px]" strokeWidth={1.9} />
              </button>
            )}
          </div>
        </footer>
      )}

      {/* ========================================================= */}
      {/* FRIDAY LIVE FULL-SCREEN VOICE OVERLAY                     */}
      {/* ========================================================= */}
      <Suspense fallback={null}>
      {isLiveOpen && (
      <FridayLiveOverlay
        isOpen={isLiveOpen}
        onClose={() => setIsLiveOpen(false)}
        userName={firstName !== 'there' ? firstName : ''}
        contacts={contacts}
        language={language}
        onLanguageChange={setLanguage}
        customApps={customOsApps}
        routines={routines}
        onRunRoutine={(r) => {
          for (const st of r.steps) {
            if (st.kind === 'open-url') {
              launchCustomOsApp({
                id: st.id,
                name: st.label,
                subtitle: '',
                icon: r.icon,
                launchType: 'url',
                target: st.value,
                createdAt: '',
              });
            } else if (st.kind === 'open-modal') {
              setActiveModal(st.value as ActiveToolModal);
            }
          }
        }}
        onAddExpense={handleAddExpense}
        onAddQuickNote={handleAddQuickNote}
        onLogLiveTurn={(
          userVoiceText,
          spokenReply,
          detailedArtifact,
          consultedAgents,
          deviceAction,
          sources
        ) => {
          if (deviceAction?.type === 'SCHEDULE') {
            addScheduledActionToVault(deviceAction);
          }

          const uMsg: ChatMessage = {
            id: `u-live-${Date.now()}`,
            role: 'user',
            text: `🎙️ ${userVoiceText}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          };
          const aMsg: ChatMessage = {
            id: `a-live-${Date.now()}`,
            role: 'assistant',
            text: spokenReply,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            ceoDispatchPlan: `**Friday Live Voice** · Consulted **${consultedAgents.join(', ')}**`,
            selectedAgents: [
              {
                agentName: consultedAgents.find((a) => a !== 'CEO') || 'Researcher',
                taskFocus: 'Friday Live Voice Synthesis',
                contribution: detailedArtifact || spokenReply,
              },
            ],
            ceoFinalSynthesis: spokenReply,
            deviceAction,
            sources: sources || [],
          };
          appendMessagesToThread(uMsg, aMsg);
        }}
      />
      )}

      {/* ========================================================= */}
      {/* TOOL MODALS & AUTOMATION / LOCAL VAULT MODALS             */}
      {/* ========================================================= */}
      {activeModal === 'schedule' && (
      <ScheduleModal
        isOpen={true}
        onClose={() => setActiveModal(null)}
        items={scheduleItems}
        contacts={contacts}
        serverEngineStatus={autoSendServerStatus}
        onSyncWithServer={handleManualScheduleSync}
        onAddItem={armAutoSendJobOnServer}
        onToggleItem={(id) => {
          setScheduleItems((prev) =>
            prev.map((item) => {
              if (item.id !== id) return item;
              const nextCompleted = !item.completed;
              if (item.isAutoMessage) {
                void authFetch(`/api/friday/scheduled-messages/${encodeURIComponent(id)}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ completed: nextCompleted }),
                }).catch(() => {});
              }
              return { ...item, completed: nextCompleted };
            })
          );
        }}
        onToggleAutoSend={(id, enabled) => {
          setScheduleItems((prev) =>
            prev.map((item) => (item.id === id ? { ...item, autoSendEnabled: enabled } : item))
          );
          void authFetch(`/api/friday/scheduled-messages/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ autoSendEnabled: enabled }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (data?.snapshot?.jobs) mergeServerAutoJobs(data.snapshot.jobs);
            })
            .catch(() => {});
        }}
        onDeleteItem={(id) => {
          deletedScheduleIdsRef.current.add(id);
          pendingAutoCreateIdsRef.current.delete(id);
          setScheduleItems((prev) => prev.filter((item) => item.id !== id));
          void authFetch(`/api/friday/scheduled-messages/${encodeURIComponent(id)}`, {
            method: 'DELETE',
          }).catch(() => {});
        }}
        onMarkAutoMessageSent={async (id) => {
          const res = await authFetch(`/api/friday/scheduled-messages/${encodeURIComponent(id)}/send-now`, {
            method: 'POST',
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data?.error || `Dispatch request failed (HTTP ${res.status})`);
          }
          if (data?.snapshot) {
            if (Array.isArray(data.snapshot.jobs)) {
              mergeServerAutoJobs(data.snapshot.jobs);
            }
            setAutoSendServerStatus({
              running: Boolean(data.snapshot.running),
              armedCount: Number(data.snapshot.armedCount || 0),
              readyCount: Number(data.snapshot.readyCount || 0),
              sentCount: Number(data.snapshot.sentCount || 0),
              failedCount: Number(data.snapshot.failedCount || 0),
              lastTickIso: data.snapshot.lastTickIso || null,
              carriers: data.snapshot.carriers,
            });
          }
          if (data?.job) {
            return {
              deliveryStatus: data.job.deliveryStatus,
              channel: data.job.channel,
              hasMedia: Boolean(data.job.hasMedia),
              mediaUrl: data.job.mediaUrl,
              mediaTitle: data.job.mediaTitle,
            };
          }
        }}
        onAcknowledgeSent={acknowledgeJobSent}
        onLaunchCardShare={launchCardShareForJob}
        onAttachCardMedia={async (item) => {
          await attachCardMediaToJob(item);
        }}
        autoOpenWhatsApp={autoOpenWhatsApp}
        onToggleAutoOpenWhatsApp={handleToggleAutoOpenWhatsApp}
        isGmailLive={isGoogleAuthed && hasLiveGoogleOAuthToken()}
        onConnectGmail={async () => {
          const res = await googleWorkspaceSignIn();
          setIsGoogleAuthed(true);
          if (res?.user?.uid) {
            setGoogleUser(res.user);
            setSqlUid(res.user.uid);
            sqlUidRef.current = res.user.uid;
            void hydrateFromCloudSql();
          }
          void syncScheduledMessagesWithServer(false);
        }}
        onEnableAlerts={async () => {
          if (typeof Notification === 'undefined') {
            return 'Browser notifications are not supported on this device.';
          }
          const perm = await Notification.requestPermission();
          return perm === 'granted'
            ? 'Due alerts enabled! You will get a notification at the exact scheduled time.'
            : 'Notification permission was denied in your browser settings.';
        }}
        onSendAllDue={async () => {
          const dueItems = scheduleItemsRef.current.filter(
            (i) => i.isAutoMessage && i.deliveryStatus === 'ready_to_send' && !i.completed
          );
          for (const item of dueItems) {
            const fallbackApp =
              item.channel === 'EMAIL' ? 'email' : item.channel === 'SMS' ? 'sms' : 'whatsapp';
            if (item.hasMedia) {
              await shareRemoteImageWithText({
                imageUrl: item.mediaUrl || `/api/friday/media/${encodeURIComponent(item.id)}`,
                title: item.mediaTitle || item.title,
                message: item.generatedMessage || item.title,
                fallbackApp,
                recipientTarget: item.recipientTarget,
              });
            } else {
              const href = buildAppShareUrl(fallbackApp, {
                message: item.generatedMessage || item.title,
                title: item.title,
                recipientTarget: item.recipientTarget,
              });
              const a = document.createElement('a');
              a.href = href;
              a.target = '_blank';
              a.rel = 'noopener noreferrer';
              a.click();
            }
          }
        }}
        onAskFridayPlan={(p) => handleSendPrompt(p)}
      />
      )}

      {activeModal === 'maps' && (
      <GoogleMapsModal
        isOpen={true}
        initialQuery={mapsInitialQuery}
        onClose={() => setActiveModal(null)}
        onAskMapsGrounded={(q) => handleSendPrompt(q, { forceMaps: true })}
      />
      )}

      {activeModal === 'image-studio' && (
      <ImageStudioModal
        isOpen={true}
        onClose={() => {
          setActiveModal(null);
          setImageStudioSeed(null);
        }}
        contacts={contacts}
        defaultSenderName={userProfile.displayName}
        initialSeed={imageStudioSeed}
        onScheduleAutoSend={armAutoSendJobOnServer}
        onPostImageToChat={(card, userPrompt) => {
          const uMsg: ChatMessage = {
            id: `u-img-${Date.now()}`,
            role: 'user',
            text: userPrompt,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          };
          const aMsg: ChatMessage = {
            id: `a-img-${Date.now()}`,
            role: 'assistant',
            text: `Created "${card.title}" in Friday Image & Card Studio.`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            ceoDispatchPlan:
              card.kind === 'message-card'
                ? 'Designed message card in **Friday Image & Card Studio**.'
                : card.imageDataUrl
                ? 'Generated custom AI image in **Friday Image & Card Studio**.'
                : 'Rendered custom vector concept art in **Friday Image & Card Studio**.',
            selectedAgents: [
              {
                agentName: 'Designer',
                taskFocus:
                  card.kind === 'message-card'
                    ? `${card.occasion || 'Greeting'} Message Card`
                    : 'Image Studio Artwork',
                contribution:
                  card.kind === 'message-card' && card.messageText
                    ? `**${card.title}**\n\n${card.messageText}`
                    : `Created **${card.title}** (${card.caption}).`,
              },
            ],
            generatedSvg: card,
          };
          appendMessagesToThread(uMsg, aMsg);
        }}
      />
      )}

      {activeModal === 'price-compare' && (
      <PriceCompareModal
        isOpen={true}
        initialQuery={shoppingInitialQuery}
        onClose={() => setActiveModal(null)}
        onPostComparisonToChat={(q) =>
          handleSendPrompt(`Compare prices for ${q} across Google Shopping, Flipkart, and Zepto`)
        }
      />
      )}

      {activeModal === 'connected-apps' && (
      <ConnectedAppsModal
        isOpen={true}
        onClose={() => setActiveModal(null)}
        contacts={contacts}
        onAddContact={(c) =>
          setContacts((prev) => [...prev, { ...c, id: `c-${Date.now()}` }])
        }
        onUpdateContact={(id, updated) =>
          setContacts((prev) =>
            prev.map((c) => (c.id === id ? { ...c, ...updated, id } : c))
          )
        }
        onDeleteContact={(id) =>
          setContacts((prev) => prev.filter((c) => c.id !== id))
        }
        onTriggerAppPrompt={(p) => handleSendPrompt(p)}
        customApps={customOsApps}
        onAddCustomApp={(app) =>
          setCustomOsApps((prev) => [
            {
              ...app,
              id: `capp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              createdAt: new Date().toISOString(),
            },
            ...prev,
          ])
        }
        onUpdateCustomApp={(id, updated) =>
          setCustomOsApps((prev) =>
            prev.map((a) => (a.id === id ? { ...a, ...updated, id } : a))
          )
        }
        onDeleteCustomApp={(id) =>
          setCustomOsApps((prev) => prev.filter((a) => a.id !== id))
        }
        onTogglePinCustomApp={(id) =>
          setCustomOsApps((prev) =>
            prev.map((a) => (a.id === id ? { ...a, pinned: !a.pinned } : a))
          )
        }
        onMoveCustomApp={(id, direction) =>
          setCustomOsApps((prev) => {
            const idx = prev.findIndex((a) => a.id === id);
            if (idx === -1) return prev;
            const swap = direction === 'up' ? idx - 1 : idx + 1;
            if (swap < 0 || swap >= prev.length) return prev;
            const next = [...prev];
            [next[idx], next[swap]] = [next[swap], next[idx]];
            return next;
          })
        }
      />
      )}

      {activeModal === 'routines' && (
      <RoutinesModal
        isOpen={true}
        onClose={() => setActiveModal(null)}
        routines={routines}
        customApps={customOsApps}
        onAddRoutine={(r) =>
          setRoutines((prev) => [
            {
              ...r,
              id: `routine-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              createdAt: new Date().toISOString(),
            },
            ...prev,
          ])
        }
        onUpdateRoutine={(id, updated) =>
          setRoutines((prev) => prev.map((r) => (r.id === id ? { ...r, ...updated, id } : r)))
        }
        onDeleteRoutine={(id) => setRoutines((prev) => prev.filter((r) => r.id !== id))}
        onTogglePin={(id) =>
          setRoutines((prev) =>
            prev.map((r) => (r.id === id ? { ...r, pinned: !r.pinned } : r))
          )
        }
        onRunRoutine={(r) => {
          let promptStep: string | null = null;
          for (const st of r.steps) {
            if (st.kind === 'open-url') {
              launchCustomOsApp({
                id: st.id,
                name: st.label,
                subtitle: '',
                icon: r.icon,
                launchType: 'url',
                target: st.value,
                createdAt: '',
              });
            } else if (st.kind === 'open-modal') {
              setActiveModal(st.value as ActiveToolModal);
            } else if (st.kind === 'run-prompt' && !promptStep) {
              promptStep = st.value;
            }
          }
          if (promptStep) void handleSendPrompt(promptStep);
        }}
      />
      )}

      {activeModal === 'expenses' && (
      <ExpensesModal
        isOpen={true}
        onClose={() => setActiveModal(null)}
        state={expenseBudget}
        onAddExpense={handleAddExpense}
        onDeleteExpense={(id) =>
          setExpenseBudget((prev) => ({
            ...prev,
            entries: prev.entries.filter((e) => e.id !== id),
          }))
        }
        onUpdateBudget={(monthlyBudget) =>
          setExpenseBudget((prev) => ({ ...prev, monthlyBudget }))
        }
      />
      )}

      {activeModal === 'quick-notes' && (
      <QuickNotesModal
        isOpen={true}
        onClose={() => setActiveModal(null)}
        notes={quickNotes}
        onAddNote={handleAddQuickNote}
        onTogglePin={(id) =>
          setQuickNotes((prev) =>
            prev.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n))
          )
        }
        onDeleteNote={(id) => setQuickNotes((prev) => prev.filter((n) => n.id !== id))}
        onOpenGoogleKeep={() => setActiveModal('google-keep')}
      />
      )}

      {activeModal === 'automation-studio' && (
      <AutomationStudioModal
        isOpen={true}
        initialGoal={automationInitialGoal}
        onClose={() => setActiveModal(null)}
        googleUser={googleUser}
        isGoogleAuthed={isGoogleAuthed}
        onGoogleLoginSuccess={(user) => {
          setGoogleUser(user);
          setIsGoogleAuthed(true);
          recordSavedSignInInVault(user);
          if (user.uid) {
            setSqlUid(user.uid);
            sqlUidRef.current = user.uid;
            void hydrateFromCloudSql();
          }
        }}
        onGoogleLogout={() => {
          void googleWorkspaceLogout();
          setGoogleUser(null);
          setIsGoogleAuthed(false);
          setSqlUid(null);
          sqlUidRef.current = null;
          sqlHydratedRef.current = false;
        }}
        contacts={contacts}
        onImportGoogleContacts={(imported) => {
          setContacts((prev) => {
            const existingNames = new Set(prev.map((c) => c.name.toLowerCase()));
            const uniqueNew = imported.filter((c) => !existingNames.has(c.name.toLowerCase()));
            return [...prev, ...uniqueNew];
          });
        }}
        onAddScheduleItem={(newItem) =>
          setScheduleItems((prev) => [
            ...prev,
            {
              ...newItem,
              id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              completed: false,
            },
          ])
        }
        onLogRepair={appendRepairLog}
        onPostSummaryToChat={(summaryMd, svgCode, title) => {
          const uMsg: ChatMessage = {
            id: `u-auto-${Date.now()}`,
            role: 'user',
            text: `Auto-design, caption, email, and schedule: ${title}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          };
          const aMsg: ChatMessage = {
            id: `a-auto-${Date.now()}`,
            role: 'assistant',
            text: `Prepared your personal life plan for "${title}".`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            ceoDispatchPlan:
              'Executed **Designer**, **Writer**, and **Problem Solver** in **Personal Life Automation Studio**.',
            selectedAgents: [
              {
                agentName: 'Writer',
                taskFocus: 'Personal Card, Wishes & Reminder Plan',
                contribution: summaryMd,
              },
            ],
            generatedSvg: {
              title,
              caption: 'Personal Card & Reminder Asset',
              svgCode,
            },
          };
          appendMessagesToThread(uMsg, aMsg);
        }}
      />
      )}

      {activeModal === 'local-vault' && (
      <LocalVaultModal
        isOpen={true}
        onClose={() => setActiveModal(null)}
        memories={memories}
        onAddMemory={addOrMergeMemory}
        onUpdateMemory={(id, updated) =>
          setMemories((prev) =>
            prev.map((m) =>
              m.id === id
                ? {
                    ...m,
                    key: updated.key,
                    content: updated.content,
                    category: updated.category,
                    source: 'user',
                    updatedAt: new Date().toISOString(),
                  }
                : m
            )
          )
        }
        onDeleteMemory={(id) =>
          setMemories((prev) => prev.filter((m) => m.id !== id))
        }
        repairLogs={repairLogs}
        settings={autoSettings}
        onUpdateSettings={(partial) =>
          setAutoSettings((prev) => ({ ...prev, ...partial }))
        }
        onRunAutoUpdateAndHealNow={runAutoUpdateAndSelfHeal}
        isAutoUpdating={isAutoUpdating}
        threads={threads}
        scheduleItems={scheduleItems}
        contacts={contacts}
        userProfile={userProfile}
        onAddScheduleItems={(newItems) => {
          const stamped: ScheduleItem[] = newItems.map((it, i) => ({
            ...it,
            id: `s-routine-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
            completed: false,
          }));
          setScheduleItems((prev) => [...stamped, ...prev]);
        }}
      />
      )}

      {activeModal === 'occasion-blast' && (
      <OccasionCardBlastModal
        isOpen={true}
        onClose={() => setActiveModal(null)}
        contacts={contacts}
        onImportContacts={(imported) => {
          setContacts((prev) => {
            const seen = new Set(prev.map((c) => `${c.name.toLowerCase()}::${(c.phone || c.email).toLowerCase()}`));
            const added = imported.filter((c) => {
              const key = `${c.name.toLowerCase()}::${(c.phone || c.email).toLowerCase()}`;
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            });
            return [...prev, ...added];
          });
        }}
        memories={memories}
        threads={threads}
        scheduleItems={scheduleItems}
        userProfile={userProfile}
        initialOccasion={occasionBlastInitialOccasion}
        onScheduleAutoSend={armAutoSendJobOnServer}
      />
      )}

      {activeModal === 'instagram-studio' && (
      <InstagramStudioModal
        isOpen={true}
        initialTopic={instagramInitialTopic}
        onClose={() => setActiveModal(null)}
        isGoogleAuthed={isGoogleAuthed}
        onPostToChat={(summaryMd, svgCode, title) => {
          const uMsg: ChatMessage = {
            id: `u-ig-${Date.now()}`,
            role: 'user',
            text: `Create Instagram package: ${title}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          };
          const aMsg: ChatMessage = {
            id: `a-ig-${Date.now()}`,
            role: 'assistant',
            text: `Created Instagram Feed Post, 4-Slide Carousel & 15s Reel Script for "${title}".`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            ceoDispatchPlan:
              'Executed **Designer** & **Writer** in **Friday Instagram Creator Studio & Graph API**.',
            selectedAgents: [
              {
                agentName: 'Writer',
                taskFocus: 'Instagram Caption, Carousel & Reel Script',
                contribution: summaryMd,
              },
            ],
            generatedSvg: {
              title,
              caption: '1080×1080 Instagram Feed Visual',
              svgCode,
            },
          };
          appendMessagesToThread(uMsg, aMsg);
        }}
      />
      )}

      {activeModal === 'deep-research' && (
      <DeepResearchModal
        isOpen={true}
        initialQuery={deepResearchInitialQuery}
        onClose={() => setActiveModal(null)}
        onSaveToVault={(key, content) =>
          addOrMergeMemory({
            key,
            content,
            category: 'Fact',
            source: 'user',
          })
        }
        onPostReportToChat={(report: DeepResearchReport) => {
          const markdownText = [
            `### Executive Thesis\n${report.executiveSummary}`,
            `### Key Verified Findings\n${report.keyFindings
              .map((f) => `- **${f.title}** *(${f.category} · ${f.confidence})*: ${f.detail}`)
              .join('\n')}`,
            report.comparativeMatrix
              ? `### Comparative Matrix\n${report.comparativeMatrix}`
              : '',
            report.risksAndCounterpoints.length > 0
              ? `### Risks & Counterpoints\n${report.risksAndCounterpoints.map((r) => `- ${r}`).join('\n')}`
              : '',
          ]
            .filter(Boolean)
            .join('\n\n');

          const uMsg: ChatMessage = {
            id: `u-dr-${Date.now()}`,
            role: 'user',
            text: `${report.mode === 'deep-research' ? 'Deep Research Analysis' : 'Smart Search'}: ${report.topic}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          };
          const aMsg: ChatMessage = {
            id: `a-dr-${Date.now()}`,
            role: 'assistant',
            text: report.executiveSummary,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            mode: report.mode === 'deep-research' ? 'deep-research' : 'search',
            ceoDispatchPlan:
              report.mode === 'deep-research'
                ? `Routed via **Friday Deep Research Analysis** (${report.webSearchQueries.length} sub-queries · ${report.sources.length} verified citations)`
                : `Routed via **Friday Smart Search** (${report.sources.length} verified citations)`,
            selectedAgents: [
              {
                agentName: 'Researcher',
                taskFocus:
                  report.mode === 'deep-research'
                    ? 'Deep Research Decomposition, Crossref DOIs & Multi-Source Synthesis'
                    : 'Smart Search Grounding & Fact Verification',
                contribution: markdownText,
              },
            ],
            ceoFinalSynthesis: report.executiveSummary,
            sources: report.sources,
            webSearchQueries: report.webSearchQueries,
            followUpQuestions: report.followUpQuestions,
            deepResearchReport: report,
            isGoogleGrounded: true,
            verificationBadge:
              report.mode === 'deep-research'
                ? `Deep Research · ${report.sources.length} Verified Sources`
                : `Smart Search · ${report.sources.length} Sources`,
          };
          appendMessagesToThread(uMsg, aMsg);
        }}
      />
      )}

      {activeModal === 'code-studio' && (
      <CodeStudioModal
        isOpen={true}
        onClose={() => setActiveModal(null)}
        params={coderParams}
        onUpdateParams={setCoderParams}
        project={codeStudioProject}
        onSaveProject={setCodeStudioProject}
        onPostProjectToChat={(proj) => {
          const primaryFile = proj.files[0];
          const uMsg: ChatMessage = {
            id: `u-code-${Date.now()}`,
            role: 'user',
            text: `Build runnable app: ${proj.prompt || proj.title}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          };
          const aMsg: ChatMessage = {
            id: `a-code-${Date.now()}`,
            role: 'assistant',
            text: proj.architectureSummary,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            ceoDispatchPlan: `**Friday Code Studio** · Built **${proj.title}** (${proj.stack} · ${proj.files.length} files · ${proj.thinkingLevelUsed.toUpperCase()})`,
            selectedAgents: [
              {
                agentName: 'Coder',
                taskFocus: `${proj.title} · Runnable App`,
                contribution: `Built **${proj.title}** in Code Studio:\n\n- **Architecture**: ${proj.architectureSummary}\n- **Files**: ${proj.files.map((f) => `\`${f.path}\``).join(', ')}\n- **Features**:\n${proj.featuresImplemented.map((f) => `  - ${f}`).join('\n')}\n\n\`\`\`${primaryFile?.language || 'html'}\n${(primaryFile?.content || proj.entryHtml).slice(0, 6500)}\n\`\`\``,
              },
            ],
            ceoFinalSynthesis: `**${proj.title}** is posted and ready to run live directly inside chat or reopen in Code Studio.`,
            verificationBadge: `Code Studio · ${proj.files.length} Files`,
            deviceAction: {
              type: 'CODE_APP',
              contactName: proj.title,
              target: proj.stack,
              payload: proj.architectureSummary,
              buttonLabel: 'Run App Live',
              codeProject: proj,
            },
          };
          appendMessagesToThread(uMsg, aMsg);
        }}
      />
      )}

      {activeModal === 'settings' && (
      <SettingsProfileModal
        isOpen={true}
        onClose={() => setActiveModal(null)}
        profile={userProfile}
        onSaveProfile={handleUpdateUserProfile}
        serverStatus={autoSendServerStatus}
        onExportData={handleExportVaultData}
        onClearAllData={handleClearVaultData}
        isSignedIn={isGoogleAuthed || Boolean(sqlUid)}
        signedInEmail={userProfile.email || googleUser?.email || ''}
        signedInName={userProfile.displayName || googleUser?.displayName || ''}
        onSignOut={() => {
          void googleWorkspaceLogout();
          setGoogleUser(null);
          setIsGoogleAuthed(false);
          setSqlUid(null);
          sqlUidRef.current = null;
          sqlHydratedRef.current = false;
        }}
        onOpenLegal={(tab) => {
          setLegalTab(tab);
          setActiveModal('legal');
        }}
      />
      )}

      {activeModal === 'google-docs' && (
      <GoogleDocsModal
        isOpen={true}
        initialQuery={workspaceInitialQuery}
        onClose={() => {
          setWorkspaceInitialQuery('');
          setActiveModal(null);
        }}
        onSendDocToChat={(prompt) => {
          setWorkspaceInitialQuery('');
          setActiveModal(null);
          void handleSendPrompt(prompt);
        }}
      />
      )}

      {activeModal === 'google-slides' && (
      <GoogleSlidesModal
        isOpen={true}
        initialQuery={workspaceInitialQuery}
        onClose={() => {
          setWorkspaceInitialQuery('');
          setActiveModal(null);
        }}
        onSendToChat={(prompt) => {
          setWorkspaceInitialQuery('');
          setActiveModal(null);
          void handleSendPrompt(prompt);
        }}
      />
      )}

      {activeModal === 'google-sheets' && (
      <GoogleSheetsModal
        isOpen={true}
        initialQuery={workspaceInitialQuery}
        onClose={() => {
          setWorkspaceInitialQuery('');
          setActiveModal(null);
        }}
        onSendToChat={(prompt) => {
          setWorkspaceInitialQuery('');
          setActiveModal(null);
          void handleSendPrompt(prompt);
        }}
      />
      )}

      {activeModal === 'google-meet' && (
      <GoogleMeetModal
        isOpen={true}
        initialQuery={workspaceInitialQuery}
        onClose={() => {
          setWorkspaceInitialQuery('');
          setActiveModal(null);
        }}
        onSendToChat={(prompt) => {
          setWorkspaceInitialQuery('');
          setActiveModal(null);
          void handleSendPrompt(prompt);
        }}
      />
      )}

      {activeModal === 'google-classroom' && (
      <GoogleClassroomModal
        isOpen={true}
        onClose={() => setActiveModal(null)}
        onSendToChat={(prompt) => {
          setActiveModal(null);
          void handleSendPrompt(prompt);
        }}
      />
      )}

      {activeModal === 'google-keep' && (
      <GoogleKeepModal
        isOpen={true}
        onClose={() => setActiveModal(null)}
      />
      )}

      <FridayPlusSheet
        isOpen={showPlusSheet}
        initialView={plusSheetView}
        onClose={() => setShowPlusSheet(false)}
        contacts={contacts}
        defaultSenderName={userProfile.displayName || ''}
        onOpenModal={(modal, nextLegalTab) => {
          if (modal === 'legal' && nextLegalTab) setLegalTab(nextLegalTab);
          if (modal === 'image-studio') setImageStudioSeed(null);
          setWorkspaceInitialQuery('');
          setActiveModal(modal);
        }}
        onRunSmartSearch={() =>
          handleSendPrompt(
            'Search live news in India and globally today with top technology and economic updates',
            { forceSearch: true }
          )
        }
        onTriggerPhotos={() => photoInputRef.current?.click()}
        onTriggerCamera={() => cameraInputRef.current?.click()}
        onTriggerFiles={() => fileInputRef.current?.click()}
        onOpenLive={() => setIsLiveOpen(true)}
        onOpenMaps={() => {
          ensureGeolocation();
          setActiveModal('maps');
        }}
        onCreateCardInChat={handleCreateCardInChat}
        onGenerateImageInChat={(prompt) => handleSendPrompt(prompt)}
        pinnedToolIds={userProfile.pinnedToolIds}
        onUpdatePinnedToolIds={(nextIds) => handleUpdateUserProfile({ pinnedToolIds: nextIds })}
      />

      {activeModal === 'legal' && (
      <LegalPrivacyModal
        isOpen={true}
        initialTab={legalTab}
        onClose={() => setActiveModal(null)}
      />
      )}

      {showCommandPalette && (
      <CommandPaletteModal
        isOpen={true}
        onClose={() => setShowCommandPalette(false)}
        threads={threads}
        isDark={uiTheme === 'dark'}
        onNewChat={handleStartNewChat}
        onSelectThread={(threadId) => setActiveThreadId(threadId)}
        onToggleTheme={() => {
          const nextTheme = uiTheme === 'light' ? 'dark' : 'light';
          setUiTheme(nextTheme);
          handleUpdateUserProfile({ themePreference: nextTheme });
        }}
        onOpenModal={(modal) => {
          if (modal === 'maps') ensureGeolocation();
          if (modal === 'image-studio') setImageStudioSeed(null);
          setActiveModal(modal);
        }}
        onOpenCardCreator={() => openToolsGrid('card')}
        onOpenImageCreator={() => openToolsGrid('image')}
        onRunSmartSearch={() =>
          handleSendPrompt(
            'Search live news in India and globally today with top technology and economic updates',
            { forceSearch: true }
          )
        }
        onOpenShortcuts={() => setShowShortcuts(true)}
      />
      )}

      {showShortcuts && (
      <KeyboardShortcutsModal
        isOpen={true}
        onClose={() => setShowShortcuts(false)}
      />
      )}

      {sharedSnapshot && (
      <ShareSnapshotModal
        snapshot={sharedSnapshot}
        onClose={() => {
          setSharedSnapshot(null);
          if (window.location.hash.startsWith('#share=')) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }}
        onContinueInChat={(snap) => {
          const newId = `thread-share-${Date.now()}`;
          const imported: ChatThread = {
            id: newId,
            title: snap.title,
            updatedAt: 'Imported',
            messages: snap.messages.map((m, idx) => ({
              id: `sh-${Date.now()}-${idx}`,
              role: m.role,
              text: m.text,
              timestamp: m.timestamp || 'Shared',
              verificationBadge: m.badge,
              sources: m.sources,
            })),
          };
          setThreads((prev) => [imported, ...prev]);
          setActiveThreadId(newId);
          setSharedSnapshot(null);
          if (window.location.hash.startsWith('#share=')) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }}
      />
      )}
      </Suspense>

      {undoToast && (
        <UndoToast
          message={`Deleted "${undoToast.thread.title}"`}
          onUndo={handleUndoDeleteThread}
          onDismiss={() => {
            if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
            setUndoToast(null);
          }}
        />
      )}

      {dueWhatsAppSmsJobs.length > 0 && activeModal !== 'schedule' && (
        <div className="fixed bottom-[5.5rem] sm:bottom-24 left-3 right-3 sm:left-auto sm:right-4 z-40 sm:w-[360px] max-h-[35dvh] overflow-y-auto rounded-2xl bg-[#1a2220] border border-amber-400/45 shadow-2xl p-3.5 text-white space-y-2.5">
          {(() => {
            const topJob = dueWhatsAppSmsJobs[0];
            const channelLabel = topJob.channel === 'SMS' ? 'SMS' : 'WhatsApp';
            const isBusy = dueAlertBusyId === topJob.id;
            return (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {topJob.hasMedia ? (
                      <img
                        src={topJob.mediaUrl || `/api/friday/media/${encodeURIComponent(topJob.id)}`}
                        alt={topJob.mediaTitle || topJob.title}
                        className="w-11 h-11 rounded-lg object-cover border border-white/15 shrink-0 bg-black/40"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-amber-400/20 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0">
                        <ImageIcon className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                        {channelLabel} Due Now
                        {dueWhatsAppSmsJobs.length > 1 ? ` · 1 of ${dueWhatsAppSmsJobs.length}` : ''}
                      </div>
                      <div className="text-xs font-semibold text-white truncate">
                        {topJob.recipientName || topJob.recipientTarget || 'Recipient'}
                      </div>
                      <div className="text-[11px] text-[#9aa0a6] truncate">
                        {autoOpenWhatsApp && topJob.channel === 'WHATSAPP'
                          ? 'Opened WhatsApp (if blocked, tap below)'
                          : `No ${channelLabel} API set — tap to open & send`}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDismissedDueAlertIds((prev) => [...prev, topJob.id])}
                    className="p-1 rounded-lg text-[#9aa0a6] hover:text-white hover:bg-white/10 transition shrink-0"
                    title="Dismiss alert"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-[11px] text-[#e3e3e3] bg-black/25 border border-white/10 rounded-xl px-2.5 py-1.5 line-clamp-2">
                  {topJob.generatedMessage || topJob.title}
                </div>

                {dueAlertStatus && (
                  <div className="text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 rounded-lg px-2.5 py-1">
                    {dueAlertStatus}
                  </div>
                )}

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      setDueAlertBusyId(topJob.id);
                      setDueAlertStatus(null);
                      try {
                        const status = await launchCardShareForJob(topJob);
                        setDueAlertStatus(status);
                      } catch (err: any) {
                        setDueAlertStatus(err?.message || `Could not open ${channelLabel} card share.`);
                      } finally {
                        setDueAlertBusyId(null);
                      }
                    }}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isBusy ? 'Preparing Card...' : `Open ${channelLabel} & Card`}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      setDueAlertBusyId(topJob.id);
                      try {
                        await acknowledgeJobSent(
                          topJob.id,
                          `Sent manually via ${channelLabel} card share — will auto-remove from Schedule in 2 hours.`
                        );
                        setDueAlertStatus(null);
                      } catch (err: any) {
                        setDueAlertStatus(err?.message || 'Could not mark sent.');
                      } finally {
                        setDueAlertBusyId(null);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-white flex items-center gap-1 transition disabled:opacity-60"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Mark Sent</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModal('schedule')}
                    className="px-2 py-1.5 rounded-xl text-[11px] text-[#a8c7fa] hover:bg-white/5 transition"
                  >
                    Schedule
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
