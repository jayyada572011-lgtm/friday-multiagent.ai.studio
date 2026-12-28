import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  ExternalLink,
  FolderUp,
  ListTodo,
  LogOut,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { sanitizeSvg } from '../lib/sanitizeSvg';
import {
  createGoogleCalendarEvent,
  createGoogleTask,
  fetchGoogleCalendarAndBirthdays,
  fetchGoogleContacts,
  googleWorkspaceLogout,
  googleWorkspaceSignIn,
  saveFileToGoogleDrive,
  sendGmailMessage,
  type GoogleCalendarEventItem,
} from '../lib/googleWorkspace';
import {
  AutoSystemSettings,
  createRepairEntry,
  RepairLogEntry,
  SavedMemory,
} from '../lib/selfHealingStore';
import { ChatThread, ScheduleItem, SmartContact } from '../data/fridayData';
import {
  buildPersonalProfileDigest,
  extractInsightsFromChatHistory,
  type RoutineBlock,
} from '../lib/personalMemoryEngine';
import type { UserProfilePreferences } from '../lib/userProfile';

export interface AutomationPackage {
  designTitle: string;
  designCaption: string;
  posterSvg: string;
  captions: {
    twitter: string;
    linkedin: string;
    instagram: string;
    whatsapp: string;
  };
  emailDraft: {
    to: string;
    subject: string;
    body: string;
  };
  calendarEvent: {
    title: string;
    description: string;
    startTime: string;
    taskTitle: string;
  };
}

const PERSONAL_AUTOMATION_PRESETS = [
  {
    label: '🎂 Birthday Wish',
    goal: 'Create a warm birthday card, heartfelt WhatsApp & Instagram wish, email note, and reminder for Mom',
    eventTime: '09:00',
  },
  {
    label: '👨‍👩‍👧 Family Dinner',
    goal: 'Plan Sunday family dinner at home: design a cozy invite card, write WhatsApp group message, and schedule reminder',
    eventTime: '19:30',
  },
  {
    label: '💊 Daily Habit',
    goal: 'Set up my daily morning walk and medicine reminder with a motivating card, checklist task, and calendar block',
    eventTime: '07:00',
  },
  {
    label: '🎉 Festival Greeting',
    goal: 'Create a festive greeting card and personal wishes to share with family and close friends on WhatsApp',
    eventTime: '10:00',
  },
  {
    label: '🙏 Thank-You Note',
    goal: 'Design a heartfelt thank-you card, warm personal message, and Gmail note for a close friend who helped me',
    eventTime: '18:00',
  },
  {
    label: '✈️ Weekend Trip',
    goal: 'Organize a relaxing weekend family trip: packing checklist task, itinerary note, and calendar reminder',
    eventTime: '08:00',
  },
];

const DEFAULT_AUTOMATION_PACKAGE: AutomationPackage = {
  designTitle: 'Weekend Family Gathering & Birthday Surprise',
  designCaption: 'Personal Card · Ready to share on WhatsApp, Instagram, Gmail & Calendar',
  posterSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
    <defs>
      <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1a1225"/>
        <stop offset="52%" stop-color="#2e1a47"/>
        <stop offset="100%" stop-color="#4a1d3d"/>
      </linearGradient>
      <linearGradient id="accentGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#fbbf24"/>
        <stop offset="50%" stop-color="#f472b6"/>
        <stop offset="100%" stop-color="#a8c7fa"/>
      </linearGradient>
    </defs>
    <rect width="800" height="450" fill="url(#bgGrad)"/>
    <circle cx="670" cy="110" r="150" fill="#fbbf24" opacity="0.14"/>
    <circle cx="140" cy="370" r="180" fill="#f472b6" opacity="0.14"/>
    <rect x="56" y="54" width="688" height="342" rx="28" fill="#14101d" fill-opacity="0.72" stroke="#fbbf24" stroke-opacity="0.4" stroke-width="2"/>
    <rect x="92" y="92" width="210" height="32" rx="16" fill="url(#accentGrad)"/>
    <text x="197" y="113" text-anchor="middle" fill="#1a1225" font-family="sans-serif" font-size="13" font-weight="bold">PERSONAL AUTOMATION</text>
    <text x="92" y="182" fill="#ffffff" font-family="sans-serif" font-size="34" font-weight="bold">Celebrate, Remind &amp; Care</text>
    <text x="92" y="226" fill="#fde68a" font-family="sans-serif" font-size="30" font-weight="bold">for Your Favorite People</text>
    <text x="92" y="276" fill="#e2e8f0" font-family="sans-serif" font-size="16">Personal Cards • Family Wishes • Habits • Google Calendar &amp; Tasks</text>
    <rect x="92" y="314" width="616" height="4" rx="2" fill="url(#accentGrad)"/>
  </svg>`,
  captions: {
    twitter:
      'Grateful for quiet moments, warm wishes, and time with the people who matter most. ✨ #PersonalMoments #FamilyTime #Gratitude',
    linkedin:
      'Taking time out today to celebrate life’s meaningful personal milestones and stay connected with family and friends. Wishing everyone warmth, health, and happiness!',
    instagram:
      '✨ Little moments with the people I love mean everything. Here is to good health, laughter, and making memories together. 💛 #Family #Grateful #PersonalMoments',
    whatsapp:
      'Hi everyone! 💛 Just sending a warm note — hope you are all doing well! Let us catch up this weekend and spend some happy time together. ✨',
  },
  emailDraft: {
    to: 'mom@family.org',
    subject: 'Warm Wishes & Weekend Catch-Up Plan 💛',
    body: `Hi,\n\nJust wanted to send a warm personal note and check in on how you are doing!\n\nA quick plan for us:\n1. Let us catch up this weekend over tea or dinner.\n2. I added a gentle reminder to my Google Calendar so I do not forget.\n3. Let me know what time works best for everyone.\n\nLots of love and warm wishes!`,
  },
  calendarEvent: {
    title: 'Family Catch-Up & Personal Time',
    description: 'Personal reminder with card, message draft, and checklist saved in Friday.',
    startTime: '19:00',
    taskTitle: 'Send card & confirm time with family',
  },
};

interface PendingConfirmation {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

// ============================================================================
// 1. SOCIAL MEDIA & GOOGLE WORKSPACE AUTOMATION STUDIO MODAL
// ============================================================================
export const AutomationStudioModal: React.FC<{
  isOpen: boolean;
  initialGoal?: string;
  onClose: () => void;
  googleUser: User | null;
  isGoogleAuthed: boolean;
  onGoogleLoginSuccess: (user: User, token: string) => void;
  onGoogleLogout: () => void;
  contacts: SmartContact[];
  onImportGoogleContacts: (newContacts: SmartContact[]) => void;
  onAddScheduleItem: (item: Omit<ScheduleItem, 'id' | 'completed'>) => void;
  onLogRepair: (entry: RepairLogEntry) => void;
  onPostSummaryToChat: (summaryMarkdown: string, svgCode: string, title: string) => void;
}> = ({
  isOpen,
  initialGoal = '',
  onClose,
  googleUser,
  isGoogleAuthed,
  onGoogleLoginSuccess,
  onGoogleLogout,
  contacts,
  onImportGoogleContacts,
  onAddScheduleItem,
  onLogRepair,
  onPostSummaryToChat,
}) => {
  const [goalInput, setGoalInput] = useState(
    initialGoal ||
      'Plan a warm family weekend dinner: design an invite card, write a WhatsApp message, and schedule a 19:00 reminder'
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [pkg, setPkg] = useState<AutomationPackage>(DEFAULT_AUTOMATION_PACKAGE);
  const [activeSocialTab, setActiveSocialTab] = useState<
    'twitter' | 'linkedin' | 'instagram' | 'whatsapp'
  >('whatsapp');
  const [copiedPlatform, setCopiedPlatform] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isExecutingApi, setIsExecutingApi] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);

  useEffect(() => {
    if (isOpen && initialGoal && initialGoal.trim()) {
      setGoalInput(initialGoal.trim());
    }
  }, [isOpen, initialGoal]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    try {
      const res = await googleWorkspaceSignIn();
      if (res) {
        onGoogleLoginSuccess(res.user, res.accessToken);
        setStatusMessage(`Connected Google Workspace as ${res.user.email || res.user.displayName}`);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Google sign-in was cancelled or failed.');
    }
  };

  const handleGenerateAll = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!goalInput.trim() || isGenerating) return;

    setIsGenerating(true);
    setErrorMessage(null);
    setStatusMessage('CEO, Designer, Writer & Problem Solver are automating your assets...');

    try {
      const res = await fetch('/api/friday/automate-work', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal: goalInput,
          recipientEmail: pkg.emailDraft.to || contacts[0]?.email || '',
          eventTime: pkg.calendarEvent.startTime || '19:00',
          contacts,
        }),
      });

      if (!res.ok) throw new Error('Automation endpoint fallback');
      const data = await res.json();
      if (data && data.captions && data.emailDraft) {
        setPkg({
          designTitle: data.designTitle || goalInput.slice(0, 48),
          designCaption: data.designCaption || 'Personal Card & Message Package',
          posterSvg:
            data.posterSvg && data.posterSvg.includes('<svg')
              ? data.posterSvg
              : DEFAULT_AUTOMATION_PACKAGE.posterSvg,
          captions: data.captions,
          emailDraft: data.emailDraft,
          calendarEvent: data.calendarEvent,
        });
        setStatusMessage('Created your personal card, messages, email note, and reminder!');
      }
    } catch {
      onLogRepair(
        createRepairEntry(
          'Automation API fallback triggered',
          'Created personal card, wishes, email note, and reminder locally',
          'network',
          'fixed'
        )
      );
      const cleanGoal = goalInput.trim();
      setPkg({
        ...DEFAULT_AUTOMATION_PACKAGE,
        designTitle: cleanGoal.slice(0, 48),
        emailDraft: {
          ...DEFAULT_AUTOMATION_PACKAGE.emailDraft,
          subject: cleanGoal.slice(0, 56),
        },
        calendarEvent: {
          ...DEFAULT_AUTOMATION_PACKAGE.calendarEvent,
          title: cleanGoal.slice(0, 48),
        },
      });
      setStatusMessage('Personal automation ready to review and send.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyCaption = (platform: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedPlatform(platform);
    setTimeout(() => setCopiedPlatform(null), 1800);
  };

  // Explicit confirmation wrapper for all mutating Google Workspace API calls
  const requestWorkspaceConfirmation = (confirmConfig: PendingConfirmation) => {
    setErrorMessage(null);
    if (!isGoogleAuthed) {
      setErrorMessage('Please sign in with Google above first to authorize Google Workspace actions.');
      return;
    }
    setPendingConfirm(confirmConfig);
  };

  // 1. Send Gmail with user confirmation
  const triggerSendGmail = () => {
    requestWorkspaceConfirmation({
      title: 'Confirm Sending Email via Gmail',
      description: `Send email "${pkg.emailDraft.subject}" to ${pkg.emailDraft.to} on your behalf?`,
      confirmLabel: 'Confirm & Send Email',
      onConfirm: async () => {
        await sendGmailMessage(pkg.emailDraft);
        setStatusMessage(`Email sent to ${pkg.emailDraft.to} via Gmail!`);
      },
    });
  };

  // 2. Create Google Calendar Event with user confirmation
  const triggerCreateCalendarEvent = () => {
    const [hours, minutes] = (pkg.calendarEvent.startTime || '17:00')
      .split(':')
      .map((n) => parseInt(n, 10) || 0);
    const start = new Date();
    start.setHours(hours, minutes, 0, 0);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    requestWorkspaceConfirmation({
      title: 'Confirm Creating Google Calendar Event',
      description: `Create calendar event "${pkg.calendarEvent.title}" at ${pkg.calendarEvent.startTime} on your primary Google Calendar?`,
      confirmLabel: 'Confirm & Create Event',
      onConfirm: async () => {
        await createGoogleCalendarEvent({
          summary: pkg.calendarEvent.title,
          description: pkg.calendarEvent.description,
          startIso: start.toISOString(),
          endIso: end.toISOString(),
          attendeeEmail: pkg.emailDraft.to,
        });
        onAddScheduleItem({
          time: pkg.calendarEvent.startTime || '17:00',
          title: pkg.calendarEvent.title,
          category: 'Meeting',
          notes: 'Synced with Google Calendar',
        });
        setStatusMessage(`Created "${pkg.calendarEvent.title}" in Google Calendar & Friday Schedule!`);
      },
    });
  };

  // 3. Create Google Task with user confirmation
  const triggerCreateGoogleTask = () => {
    requestWorkspaceConfirmation({
      title: 'Confirm Adding Task to Google Tasks',
      description: `Add task "${pkg.calendarEvent.taskTitle}" to your default Google Tasks list?`,
      confirmLabel: 'Confirm & Add Task',
      onConfirm: async () => {
        await createGoogleTask({
          title: pkg.calendarEvent.taskTitle,
          notes: pkg.calendarEvent.description,
        });
        setStatusMessage(`Added "${pkg.calendarEvent.taskTitle}" to Google Tasks!`);
      },
    });
  };

  // 4. Save Auto-Designed Poster SVG to Google Drive with user confirmation
  const triggerSavePosterToDrive = () => {
    const fileName = `friday-poster-${Date.now()}.svg`;
    requestWorkspaceConfirmation({
      title: 'Confirm Saving Design to Google Drive',
      description: `Upload and create "${fileName}" (${pkg.designTitle}) in your Google Drive?`,
      confirmLabel: 'Confirm & Save to Drive',
      onConfirm: async () => {
        const uploaded = await saveFileToGoogleDrive({
          name: fileName,
          content: pkg.posterSvg,
          mimeType: 'image/svg+xml',
        });
        setStatusMessage(`Saved "${uploaded.name}" directly to your Google Drive!`);
      },
    });
  };

  // 5. Sync Google Contacts (Read-only operation)
  const handleSyncContacts = async () => {
    setErrorMessage(null);
    if (!isGoogleAuthed) {
      setErrorMessage('Please sign in with Google first to import your Google Contacts.');
      return;
    }
    setIsExecutingApi(true);
    try {
      const list = await fetchGoogleContacts();
      if (list.length > 0) {
        onImportGoogleContacts(list);
        setStatusMessage(`Imported ${list.length} contacts from Google Contacts into Friday!`);
      } else {
        setStatusMessage('Connected to Google Contacts (no additional contact entries found).');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to read Google Contacts.');
    } finally {
      setIsExecutingApi(false);
    }
  };

  const currentCaption = pkg.captions[activeSocialTab] || '';

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1e1f20] overflow-hidden">
      <div className="bg-[#1e1f20] w-full h-[100dvh] flex flex-col overflow-hidden relative pt-safe pb-safe">
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#282a2c] flex items-center justify-center">
              <Wand2 className="w-5 h-5 text-[#a8c7fa]" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">
                Personal Life Automation Studio
              </h3>
              <p className="text-xs text-[#8e918f]">
                Personal cards · Wishes for loved ones · Habits · Family reminders · Gmail, Calendar &amp; Tasks
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Official Sign in with Google button or Connected User Badge */}
            {!isGoogleAuthed ? (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="px-3.5 py-2 rounded-full bg-white hover:bg-gray-100 text-slate-900 font-medium text-xs flex items-center gap-2 shadow transition whitespace-nowrap"
              >
                <svg className="w-4 h-4" viewBox="0 0 48 48">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>Sign in with Google</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 bg-[#14161a] border border-emerald-500/30 rounded-full px-3 py-1.5 text-xs">
                <span className="text-emerald-400 font-medium truncate max-w-[160px]">
                  {googleUser?.email || googleUser?.displayName || 'Google Connected'}
                </span>
                <button
                  type="button"
                  onClick={handleSyncContacts}
                  disabled={isExecutingApi}
                  className="text-[#a8c7fa] hover:underline flex items-center gap-1 ml-1"
                  title="Import Google Contacts"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Sync Contacts</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    googleWorkspaceLogout();
                    onGoogleLogout();
                  }}
                  className="text-[#8e918f] hover:text-rose-400 ml-1"
                  title="Sign out of Google Workspace"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#282a2c] hover:bg-[#37393b] text-[#c4c7c5] flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Confirmation Dialog Overlay for Mutating Google Workspace Operations */}
        {pendingConfirm && (
          <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-[#1e1f24] border border-white/15 rounded-3xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-semibold text-white">
                    {pendingConfirm.title}
                  </h4>
                  <p className="text-xs text-[#8e918f]">Google Workspace Action Confirmation</p>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-[#e3e3e3] leading-relaxed">
                {pendingConfirm.description}
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isExecutingApi}
                  onClick={() => setPendingConfirm(null)}
                  className="px-4 py-2 rounded-full bg-[#282a2c] hover:bg-[#35373a] text-xs font-medium text-[#e3e3e3] transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isExecutingApi}
                  onClick={async () => {
                    setIsExecutingApi(true);
                    setErrorMessage(null);
                    try {
                      await pendingConfirm.onConfirm();
                      setPendingConfirm(null);
                    } catch (err: any) {
                      setErrorMessage(err?.message || 'Google Workspace action failed.');
                      setPendingConfirm(null);
                    } finally {
                      setIsExecutingApi(false);
                    }
                  }}
                  className="px-4 py-2 rounded-full bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs transition"
                >
                  {isExecutingApi ? 'Executing...' : pendingConfirm.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain mobile-scroll space-y-5 flex-1 min-h-0 min-w-0">
          {/* Status / Error Banners */}
          {statusMessage && (
            <div className="px-4 py-2.5 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-300 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                className="text-emerald-400 hover:text-white"
              >
                ✕
              </button>
            </div>
          )}

          {errorMessage && (
            <div className="px-4 py-2.5 rounded-2xl bg-rose-950/40 border border-rose-500/30 text-xs text-rose-300 flex items-center justify-between gap-2">
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-rose-400 hover:text-white"
              >
                ✕
              </button>
            </div>
          )}

          {/* 1-Click Personal Automation Prompt Bar & Presets */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {PERSONAL_AUTOMATION_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setGoalInput(preset.goal);
                    setPkg((prev) => ({
                      ...prev,
                      calendarEvent: { ...prev.calendarEvent, startTime: preset.eventTime },
                    }));
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#1a1b1f] hover:bg-[#2a2c33] border border-white/10 text-[11px] text-[#e3e3e3] transition"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <form
              onSubmit={handleGenerateAll}
              className="p-3.5 rounded-2xl bg-[#131314] border border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <input
                type="text"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                placeholder="Describe a personal wish, family event, habit, trip, or daily reminder..."
                className="flex-1 bg-[#1e1f20] border border-white/10 focus:border-[#a8c7fa] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-[#8e918f] outline-none"
              />
              <button
                type="submit"
                disabled={isGenerating}
                className="px-4 py-2.5 rounded-xl bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isGenerating ? 'Preparing...' : 'Create Personal Plan'}</span>
              </button>
            </form>
          </div>

          {/* 2-Column Grid: Left = Auto-Designed Poster + Social Media Publisher | Right = Gmail + Google Calendar & Tasks */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* LEFT COLUMN: Auto-Designed Visual Poster + Social Media Captions & Direct Post */}
            <div className="space-y-4">
              {/* Auto-Designed Poster Card */}
              <div className="rounded-2xl bg-[#141518] border border-white/10 overflow-hidden">
                <div
                  className="w-full aspect-video bg-[#090c14] flex items-center justify-center overflow-hidden"
                  dangerouslySetInnerHTML={{ __html: sanitizeSvg(pkg.posterSvg) }}
                />
                <div className="p-3.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {pkg.designTitle}
                    </div>
                    <div className="text-[11px] text-[#8e918f] truncate">{pkg.designCaption}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const blob = new Blob([pkg.posterSvg], {
                          type: 'image/svg+xml;charset=utf-8',
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `friday-social-poster-${Date.now()}.svg`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#282a2c] hover:bg-[#35373a] text-xs text-[#e3e3e3] flex items-center gap-1 transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>SVG</span>
                    </button>
                    <button
                      type="button"
                      onClick={triggerSavePosterToDrive}
                      className="px-3 py-1.5 rounded-lg bg-[#222a3a] hover:bg-[#2c374d] text-[#a8c7fa] border border-[#4b90ff]/30 text-xs font-medium flex items-center gap-1.5 transition"
                    >
                      <FolderUp className="w-3.5 h-3.5" />
                      <span>Save to Google Drive</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Social Media Captions & Direct Post Hub */}
              <div className="rounded-2xl bg-[#141518] border border-white/10 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    Personal Wishes &amp; Shareable Messages
                  </span>
                  <div className="flex items-center gap-1 bg-[#1e1f20] p-1 rounded-xl border border-white/10">
                    {(
                      [
                        { id: 'whatsapp', label: 'WhatsApp' },
                        { id: 'instagram', label: 'Instagram' },
                        { id: 'twitter', label: 'Status / X' },
                        { id: 'linkedin', label: 'Long Note' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveSocialTab(tab.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                          activeSocialTab === tab.id
                            ? 'bg-[#a8c7fa] text-slate-950 font-semibold'
                            : 'text-[#9aa0a6] hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={4}
                  value={currentCaption}
                  onChange={(e) =>
                    setPkg((prev) => ({
                      ...prev,
                      captions: {
                        ...prev.captions,
                        [activeSocialTab]: e.target.value,
                      },
                    }))
                  }
                  className="w-full bg-[#1e1f20] border border-white/10 rounded-xl p-3 text-xs sm:text-sm text-[#e3e3e3] outline-none resize-none leading-relaxed"
                />

                {/* Direct Social Media Launch & Share Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleCopyCaption(activeSocialTab, currentCaption)}
                    className="px-3 py-1.5 rounded-full bg-[#282a2c] hover:bg-[#35373a] text-xs text-[#e3e3e3] flex items-center gap-1.5 transition"
                  >
                    {copiedPlatform === activeSocialTab ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Caption</span>
                      </>
                    )}
                  </button>

                  <a
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                      pkg.captions.twitter
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-full bg-[#1e2430] hover:bg-[#2a3242] text-xs text-[#a8c7fa] border border-white/10 flex items-center gap-1 transition"
                  >
                    <span>Post on X</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <a
                    href={`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(
                      pkg.captions.linkedin
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-full bg-[#1e2430] hover:bg-[#2a3242] text-xs text-sky-300 border border-white/10 flex items-center gap-1 transition"
                  >
                    <span>Post on LinkedIn</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(pkg.captions.whatsapp)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-full bg-[#1e2430] hover:bg-[#2a3242] text-xs text-emerald-300 border border-white/10 flex items-center gap-1 transition"
                  >
                    <span>Share on WhatsApp</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <a
                    href="https://www.instagram.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleCopyCaption('instagram', pkg.captions.instagram)}
                    className="px-3 py-1.5 rounded-full bg-[#1e2430] hover:bg-[#2a3242] text-xs text-pink-300 border border-white/10 flex items-center gap-1 transition"
                  >
                    <span>Copy & Open Instagram</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Auto-Drafted Gmail + Google Calendar & Google Tasks */}
            <div className="space-y-4">
              {/* Auto-Drafted Gmail Card */}
              <div className="rounded-2xl bg-[#141518] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#a8c7fa]" />
                    <span className="text-xs font-semibold text-white">
                      Auto-Drafted Gmail Dispatch
                    </span>
                  </div>
                  <span className="text-[11px] text-[#8e918f]">Gmail API + Mail Composer</span>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#8e918f] w-14">To:</span>
                    <input
                      type="email"
                      value={pkg.emailDraft.to}
                      onChange={(e) =>
                        setPkg((prev) => ({
                          ...prev,
                          emailDraft: { ...prev.emailDraft, to: e.target.value },
                        }))
                      }
                      className="flex-1 bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#8e918f] w-14">Subject:</span>
                    <input
                      type="text"
                      value={pkg.emailDraft.subject}
                      onChange={(e) =>
                        setPkg((prev) => ({
                          ...prev,
                          emailDraft: { ...prev.emailDraft, subject: e.target.value },
                        }))
                      }
                      className="flex-1 bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                    />
                  </div>
                  <textarea
                    rows={4}
                    value={pkg.emailDraft.body}
                    onChange={(e) =>
                      setPkg((prev) => ({
                        ...prev,
                        emailDraft: { ...prev.emailDraft, body: e.target.value },
                      }))
                    }
                    className="w-full bg-[#1e1f20] border border-white/10 rounded-xl p-3 text-xs text-[#e3e3e3] outline-none resize-none leading-relaxed"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={triggerSendGmail}
                    className="px-4 py-2 rounded-full bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Directly via Gmail API</span>
                  </button>

                  <a
                    href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
                      pkg.emailDraft.to
                    )}&su=${encodeURIComponent(pkg.emailDraft.subject)}&body=${encodeURIComponent(
                      pkg.emailDraft.body
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-full bg-[#282a2c] hover:bg-[#35373a] text-xs text-[#e3e3e3] flex items-center gap-1.5 transition"
                  >
                    <span>Open Gmail Web</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Auto-Scheduled Google Calendar & Google Tasks Card */}
              <div className="rounded-2xl bg-[#141518] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#f28b82]" />
                    <span className="text-xs font-semibold text-white">
                      Google Calendar Event & Google Tasks Sync
                    </span>
                  </div>
                  <span className="text-[11px] text-[#8e918f]">Calendar + Tasks API</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-[#8e918f] mb-1">Event Title</label>
                    <input
                      type="text"
                      value={pkg.calendarEvent.title}
                      onChange={(e) =>
                        setPkg((prev) => ({
                          ...prev,
                          calendarEvent: { ...prev.calendarEvent, title: e.target.value },
                        }))
                      }
                      className="w-full bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8e918f] mb-1">Start Time</label>
                    <input
                      type="time"
                      value={pkg.calendarEvent.startTime}
                      onChange={(e) =>
                        setPkg((prev) => ({
                          ...prev,
                          calendarEvent: { ...prev.calendarEvent, startTime: e.target.value },
                        }))
                      }
                      className="w-full bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-[#8e918f] mb-1">
                    Linked Google Task Checklist Item
                  </label>
                  <input
                    type="text"
                    value={pkg.calendarEvent.taskTitle}
                    onChange={(e) =>
                      setPkg((prev) => ({
                        ...prev,
                        calendarEvent: { ...prev.calendarEvent, taskTitle: e.target.value },
                      }))
                    }
                    className="w-full bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={triggerCreateCalendarEvent}
                    className="px-3.5 py-2 rounded-full bg-[#f28b82] hover:bg-[#ee675c] text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Schedule in Google Calendar</span>
                  </button>

                  <button
                    type="button"
                    onClick={triggerCreateGoogleTask}
                    className="px-3.5 py-2 rounded-full bg-[#282a2c] hover:bg-[#35373a] text-[#a8c7fa] border border-white/10 font-medium text-xs flex items-center gap-1.5 transition"
                  >
                    <ListTodo className="w-3.5 h-3.5" />
                    <span>Add to Google Tasks</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer: Post Complete Automation Package to Main Chat */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-[#16171a] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#8e918f]">
            All generated designs, captions, and drafts are saved in your local browser vault
          </span>
          <button
            type="button"
            onClick={() => {
              const summaryMd = `### Personal Life Plan: ${pkg.designTitle}\n- **WhatsApp Message**: ${pkg.captions.whatsapp}\n- **Instagram Caption**: ${pkg.captions.instagram}\n- **Personal Email (${pkg.emailDraft.to})**: **${pkg.emailDraft.subject}**\n- **Calendar Reminder & Task (${pkg.calendarEvent.startTime})**: ${pkg.calendarEvent.title}`;
              onPostSummaryToChat(summaryMd, pkg.posterSvg, pkg.designTitle);
              onClose();
            }}
            className="px-4 py-2 rounded-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Save Personal Plan to Chat</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. LOCAL KNOWLEDGE VAULT, AUTO-UPDATER & SELF-HEALING MODAL
// ============================================================================
export const LocalVaultModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  memories: SavedMemory[];
  onAddMemory: (m: Omit<SavedMemory, 'id' | 'updatedAt'>) => void;
  onUpdateMemory?: (
    id: string,
    updated: { key: string; content: string; category: SavedMemory['category'] }
  ) => void;
  onDeleteMemory: (id: string) => void;
  repairLogs: RepairLogEntry[];
  settings: AutoSystemSettings;
  onUpdateSettings: (partial: Partial<AutoSystemSettings>) => void;
  onRunAutoUpdateAndHealNow: () => Promise<void>;
  isAutoUpdating: boolean;
  threads?: ChatThread[];
  scheduleItems?: ScheduleItem[];
  contacts?: SmartContact[];
  userProfile?: UserProfilePreferences;
  onAddScheduleItems?: (items: Omit<ScheduleItem, 'id' | 'completed'>[]) => void;
}> = ({
  isOpen,
  onClose,
  memories,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  repairLogs,
  settings,
  onUpdateSettings,
  onRunAutoUpdateAndHealNow,
  isAutoUpdating,
  threads = [],
  scheduleItems = [],
  contacts = [],
  userProfile,
  onAddScheduleItems,
}) => {
  const [newKey, setNewKey] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState<SavedMemory['category']>('Fact');
  const [editingMemId, setEditingMemId] = useState<string | null>(null);
  const [editMemKey, setEditMemKey] = useState('');
  const [editMemContent, setEditMemContent] = useState('');
  const [editMemCategory, setEditMemCategory] = useState<SavedMemory['category']>('Fact');
  const [activeTab, setActiveTab] = useState<'memories' | 'routine' | 'self-heal'>('memories');
  const [isTraining, setIsTraining] = useState(false);
  const [trainSummary, setTrainSummary] = useState('');
  const [routineGoal, setRoutineGoal] = useState('');
  const [routineDate, setRoutineDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [calendarEvents, setCalendarEvents] = useState<GoogleCalendarEventItem[]>([]);
  const [calendarStatus, setCalendarStatus] = useState('');
  const [needsGoogleConnect, setNeedsGoogleConnect] = useState(false);
  const [isBuildingRoutine, setIsBuildingRoutine] = useState(false);
  const [routineSummary, setRoutineSummary] = useState('');
  const [routineBlocks, setRoutineBlocks] = useState<RoutineBlock[]>([]);
  const [confirmGcalOpen, setConfirmGcalOpen] = useState(false);

  if (!isOpen) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    onAddMemory({
      key: newKey.trim() || 'Saved Knowledge',
      content: newContent.trim(),
      category: newCategory,
      source: 'user',
    });
    setNewKey('');
    setNewContent('');
  };

  const handleTrainFromChats = async () => {
    setIsTraining(true);
    setTrainSummary('');
    try {
      const localInsights = extractInsightsFromChatHistory(threads, memories);
      for (const insight of localInsights) {
        onAddMemory(insight);
      }

      const chatDigest = threads
        .slice(0, 12)
        .flatMap((t) =>
          (t.messages || [])
            .filter((m) => m.role === 'user' && m.text)
            .slice(-6)
            .map((m) => `[${t.title}] ${m.text.slice(0, 260)}`)
        )
        .join('\n')
        .slice(0, 9500);

      let aiCount = 0;
      let summary = '';
      if (chatDigest.trim()) {
        const res = await fetch('/api/friday/learn-profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chatDigest,
            existingMemories: [...memories, ...localInsights].map((m) => ({
              key: m.key,
              content: m.content,
              category: m.category,
            })),
            userProfile: userProfile
              ? { displayName: userProfile.displayName, email: userProfile.email }
              : undefined,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          summary = String(data?.summary || '').trim();
          const aiLearned = Array.isArray(data?.learned) ? data.learned : [];
          for (const entry of aiLearned) {
            onAddMemory({
              key: entry.key,
              content: entry.content,
              category: entry.category || 'Auto-Learned',
              source: 'auto-learned',
            });
            aiCount += 1;
          }
        }
      }

      const total = localInsights.length + aiCount;
      setTrainSummary(
        summary
          ? `${summary} (Learned ${total} new item(s) from your chat history.)`
          : total > 0
          ? `Learned ${total} new fact(s) and preference(s) from your chat history.`
          : 'Your profile is already up to date with everything in your current chat history.'
      );
    } catch {
      setTrainSummary('Completed local chat-history scan.');
    } finally {
      setIsTraining(false);
    }
  };

  const handleSyncCalendarForRoutine = async () => {
    setCalendarStatus('Checking Google Calendar...');
    const res = await fetchGoogleCalendarAndBirthdays(14);
    if (res.requiresGoogleSignIn) {
      setNeedsGoogleConnect(true);
      setCalendarStatus(res.notice || 'Connect Google to load real calendar events.');
      return;
    }
    setNeedsGoogleConnect(false);
    setCalendarEvents(res.events);
    setCalendarStatus(
      res.events.length > 0
        ? `Loaded ${res.events.length} upcoming Google Calendar event(s) for conflict-free planning.`
        : 'Connected! No upcoming Google Calendar events in the next 14 days.'
    );
  };

  const handleBuildRoutine = async () => {
    setIsBuildingRoutine(true);
    setRoutineSummary('');
    try {
      const profileDigest = buildPersonalProfileDigest({
        memories,
        userProfile,
        threads,
        scheduleItems,
        contacts,
      });
      const res = await fetch('/api/friday/build-routine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetDate: routineDate,
          userGoal: routineGoal.trim(),
          profileDigest,
          calendarEvents: calendarEvents.map((ev) => ({
            summary: ev.summary,
            startDate: ev.startDate,
            startTime: ev.startTime,
            endTime: ev.endTime,
            isAllDay: ev.isAllDay,
          })),
          existingSchedule: scheduleItems
            .filter((s) => !s.completed && (!s.date || s.date === routineDate))
            .map((s) => ({ time: s.time, title: s.title })),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setRoutineSummary(String(data?.summary || ''));
        setRoutineBlocks(Array.isArray(data?.blocks) ? data.blocks : []);
      }
    } finally {
      setIsBuildingRoutine(false);
    }
  };

  const selectedRoutineBlocks = routineBlocks.filter((b) => b.selected !== false);

  const handleAddRoutineToFriday = () => {
    if (!onAddScheduleItems || selectedRoutineBlocks.length === 0) return;
    const dateLabel = new Date(`${routineDate}T12:00:00`).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    });
    onAddScheduleItems(
      selectedRoutineBlocks.map((b) => ({
        date: routineDate,
        dateLabel,
        time: b.time,
        title: b.title,
        category: b.category,
        notes: [b.notes, b.reason].filter(Boolean).join(' · '),
      }))
    );
    setRoutineSummary(`Added ${selectedRoutineBlocks.length} routine block(s) to Friday's schedule for ${dateLabel}!`);
  };

  const handleAddRoutineToGoogleCalendar = async () => {
    setConfirmGcalOpen(false);
    let created = 0;
    for (const b of selectedRoutineBlocks) {
      try {
        const startIso = new Date(`${routineDate}T${b.time}:00`).toISOString();
        const endIso = b.endTime
          ? new Date(`${routineDate}T${b.endTime}:00`).toISOString()
          : new Date(`${routineDate}T${b.time}:00`).toISOString();
        await createGoogleCalendarEvent({
          summary: b.title,
          description: [b.notes, b.reason].filter(Boolean).join(' — '),
          startIso,
          endIso: endIso > startIso ? endIso : new Date(new Date(startIso).getTime() + 45 * 60 * 1000).toISOString(),
        });
        created += 1;
      } catch {}
    }
    setRoutineSummary(
      created > 0
        ? `Added ${created} block(s) to your primary Google Calendar.`
        : 'Connect Google Calendar first to create calendar events.'
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1e1f20] overflow-hidden">
      <div className="bg-[#1e1f20] w-full h-[100dvh] flex flex-col overflow-hidden pt-safe pb-safe">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#282a2c] flex items-center justify-center">
              <Database className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">
                Cloud SQL Memory Vault &amp; Self-Healing Engine
              </h3>
              <p className="text-xs text-[#8e918f]">
                PostgreSQL Persistence · Writes &amp; Answers Even When App Is Closed
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#282a2c] hover:bg-[#37393b] text-[#c4c7c5] flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Top Control Bar: Auto-Update Toggle & Instant Self-Heal Trigger */}
        <div className="px-4 sm:px-6 py-3 bg-[#151619] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('memories')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                activeTab === 'memories'
                  ? 'bg-[#a8c7fa] text-slate-950 font-semibold'
                  : 'bg-[#282a2c] text-[#c4c7c5]'
              }`}
            >
              About Me ({memories.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('routine')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                activeTab === 'routine'
                  ? 'bg-[#a8c7fa] text-slate-950 font-semibold'
                  : 'bg-[#282a2c] text-[#c4c7c5]'
              }`}
            >
              My Routine
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('self-heal')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                activeTab === 'self-heal'
                  ? 'bg-[#a8c7fa] text-slate-950 font-semibold'
                  : 'bg-[#282a2c] text-[#c4c7c5]'
              }`}
            >
              Self-Heal ({repairLogs.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={settings.autoUpdateIntervalMinutes}
              onChange={(e) =>
                onUpdateSettings({
                  autoUpdateIntervalMinutes: Number(e.target.value),
                  autoUpdateEnabled: true,
                })
              }
              className="bg-[#1e1f20] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-[#e3e3e3] outline-none"
              title="Auto-update frequency"
            >
              <option value={5}>Auto-Update: Every 5 min</option>
              <option value={15}>Auto-Update: Every 15 min</option>
              <option value={30}>Auto-Update: Every 30 min</option>
            </select>

            <button
              type="button"
              onClick={onRunAutoUpdateAndHealNow}
              disabled={isAutoUpdating}
              className="px-3.5 py-1.5 rounded-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isAutoUpdating ? 'animate-spin' : ''}`} />
              <span>{isAutoUpdating ? 'Updating & Healing...' : 'Auto-Update & Heal Now'}</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain mobile-scroll space-y-4 flex-1 min-h-0 min-w-0">
          {activeTab === 'memories' ? (
            <>
              {/* Train Friday From Full Chat History */}
              <div className="p-3.5 rounded-2xl bg-[#141518] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 text-xs">
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Train Friday From Your Chat History</span>
                  </div>
                  <div className="text-[#9aa0a6]">
                    Scans all {threads.length} chat(s) to learn your name, goals, preferences, wake/sleep times &amp; people.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleTrainFromChats}
                  disabled={isTraining}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isTraining ? 'animate-spin' : ''}`} />
                  <span>{isTraining ? 'Learning...' : 'Learn From All Chats'}</span>
                </button>
              </div>

              {trainSummary && (
                <div className="text-xs text-emerald-300 flex items-start gap-2 px-1">
                  <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{trainSummary}</span>
                </div>
              )}

              {/* Add New Local Memory Form */}
              <form
                onSubmit={handleAdd}
                className="p-3.5 rounded-2xl bg-[#131314] border border-white/10 grid grid-cols-1 sm:grid-cols-5 gap-2"
              >
                <input
                  type="text"
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  placeholder="Topic (e.g. Wake Time, Favorite Food)"
                  className="bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Information to store locally & remember in every chat..."
                  className="sm:col-span-2 bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as SavedMemory['category'])}
                  className="bg-[#1e1f20] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-[#e3e3e3] outline-none"
                >
                  <option value="Fact">Fact</option>
                  <option value="Preference">Preference</option>
                  <option value="Project">Project</option>
                </select>
                <button
                  type="submit"
                  className="bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold rounded-xl px-3 py-2 text-xs flex items-center justify-center gap-1 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save Locally</span>
                </button>
              </form>

              {/* Saved Memories List */}
              <div className="space-y-2">
                {memories.map((mem) => {
                  const isEditing = editingMemId === mem.id;
                  if (isEditing) {
                    return (
                      <form
                        key={mem.id}
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!editMemContent.trim()) return;
                          onUpdateMemory?.(mem.id, {
                            key: editMemKey.trim() || mem.key || 'Saved Knowledge',
                            content: editMemContent.trim(),
                            category: editMemCategory,
                          });
                          setEditingMemId(null);
                        }}
                        className="p-3.5 rounded-2xl bg-[#181c26] border border-[#a8c7fa]/50 space-y-2.5"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={editMemKey}
                            onChange={(e) => setEditMemKey(e.target.value)}
                            placeholder="Topic"
                            aria-label="Edit topic"
                            className="sm:col-span-2 bg-[#111318] border border-white/15 focus:border-[#a8c7fa] rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                          />
                          <select
                            value={editMemCategory}
                            onChange={(e) =>
                              setEditMemCategory(e.target.value as SavedMemory['category'])
                            }
                            aria-label="Edit category"
                            className="bg-[#111318] border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-[#e3e3e3] outline-none"
                          >
                            <option value="Fact">Fact</option>
                            <option value="Preference">Preference</option>
                            <option value="Project">Project</option>
                            <option value="Auto-Learned">Auto-Learned</option>
                          </select>
                        </div>
                        <textarea
                          rows={2}
                          required
                          value={editMemContent}
                          onChange={(e) => setEditMemContent(e.target.value)}
                          placeholder="Information content..."
                          aria-label="Edit information content"
                          className="w-full bg-[#111318] border border-white/15 focus:border-[#a8c7fa] rounded-xl px-3 py-2 text-xs sm:text-sm text-white outline-none resize-y"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingMemId(null)}
                            className="px-3 py-1.5 rounded-xl bg-[#282a2c] hover:bg-[#35373a] text-xs text-[#e3e3e3] transition"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-3.5 py-1.5 rounded-xl bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs inline-flex items-center gap-1 transition"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Save Changes</span>
                          </button>
                        </div>
                      </form>
                    );
                  }
                  return (
                    <div
                      key={mem.id}
                      className="p-3.5 rounded-2xl bg-[#141518] border border-white/10 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-white">{mem.key}</span>
                          <span className="text-[#8e918f]">·</span>
                          <span className="text-[#a8c7fa]">{mem.category}</span>
                          <span className="text-[#8e918f]">·</span>
                          <span className="text-[11px] text-[#8e918f]">
                            {mem.source === 'auto-update'
                              ? 'Auto-Updated'
                              : mem.source === 'auto-learned'
                              ? 'Auto-Learned'
                              : 'User Saved'}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#c4c7c5] leading-relaxed">
                          {mem.content}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMemId(mem.id);
                            setEditMemKey(mem.key);
                            setEditMemContent(mem.content);
                            setEditMemCategory(mem.category);
                          }}
                          aria-label={`Edit ${mem.key}`}
                          title="Edit saved information"
                          className="p-1.5 rounded-lg text-[#8e918f] hover:text-[#a8c7fa] transition"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMemory(mem.id)}
                          aria-label={`Delete ${mem.key}`}
                          title="Delete saved information"
                          className="p-1.5 rounded-lg text-[#8e918f] hover:text-rose-400 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : activeTab === 'routine' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#141518] border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Personalized Daily Routine &amp; Schedule Builder
                    </div>
                    <div className="text-xs text-[#9aa0a6]">
                      Uses what Friday learned about you + your Google Calendar events to avoid conflicts.
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {needsGoogleConnect && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await googleWorkspaceSignIn();
                            setNeedsGoogleConnect(false);
                            await handleSyncCalendarForRoutine();
                          } catch {}
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white text-slate-900 text-xs font-semibold"
                      >
                        Connect Google
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSyncCalendarForRoutine}
                      className="px-3 py-1.5 rounded-xl bg-[#282a2c] hover:bg-[#35373b] text-[#e3e3e3] text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#a8c7fa]" />
                      <span>Sync Calendar</span>
                    </button>
                  </div>
                </div>

                {calendarStatus && (
                  <p className="text-xs text-[#c4c7c5]">{calendarStatus}</p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="date"
                    value={routineDate}
                    onChange={(e) => setRoutineDate(e.target.value)}
                    className="bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={routineGoal}
                    onChange={(e) => setRoutineGoal(e.target.value)}
                    placeholder="Focus today (e.g. morning walk, family dinner, reading, errands)..."
                    className="sm:col-span-2 bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleBuildRoutine}
                    disabled={isBuildingRoutine}
                    className="bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold rounded-xl px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${isBuildingRoutine ? 'animate-spin' : ''}`} />
                    <span>{isBuildingRoutine ? 'Building...' : 'Build My Routine'}</span>
                  </button>
                </div>

                {routineSummary && (
                  <div className="text-xs text-emerald-300 flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{routineSummary}</span>
                  </div>
                )}
              </div>

              {routineBlocks.length > 0 && (
                <div className="space-y-2.5">
                  {routineBlocks.map((block, idx) => (
                    <label
                      key={block.id}
                      className="p-3 rounded-2xl bg-[#141518] border border-white/10 flex items-start gap-3 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={block.selected !== false}
                        onChange={() =>
                          setRoutineBlocks((prev) =>
                            prev.map((b, i) =>
                              i === idx ? { ...b, selected: b.selected === false } : b
                            )
                          )
                        }
                        className="mt-1 accent-emerald-400"
                      />
                      <div className="flex-1 min-w-0 space-y-0.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-semibold text-emerald-300">
                            {block.time}
                            {block.endTime ? `–${block.endTime}` : ''}
                          </span>
                          <span className="font-semibold text-white">{block.title}</span>
                          <span className="text-[10px] text-[#a8c7fa]">{block.category}</span>
                        </div>
                        <div className="text-[#c4c7c5]">{block.notes}</div>
                        {block.reason && (
                          <div className="text-[11px] text-[#8e918f]">{block.reason}</div>
                        )}
                      </div>
                    </label>
                  ))}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {onAddScheduleItems && (
                      <button
                        type="button"
                        onClick={handleAddRoutineToFriday}
                        disabled={selectedRoutineBlocks.length === 0}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add {selectedRoutineBlocks.length} to Friday Schedule</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmGcalOpen(true)}
                      disabled={selectedRoutineBlocks.length === 0}
                      className="px-4 py-2 rounded-xl bg-[#282a2c] hover:bg-[#35373b] text-[#e3e3e3] font-medium text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#a8c7fa]" />
                      <span>Add to Google Calendar</span>
                    </button>
                  </div>
                </div>
              )}

              {confirmGcalOpen && (
                <div className="p-4 rounded-2xl bg-[#1a1c22] border border-amber-400/40 space-y-2.5 text-xs">
                  <div className="font-semibold text-white">
                    Create {selectedRoutineBlocks.length} event(s) in your primary Google Calendar for {routineDate}?
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAddRoutineToGoogleCalendar}
                      className="px-3.5 py-1.5 rounded-xl bg-[#a8c7fa] text-slate-950 font-semibold"
                    >
                      Confirm &amp; Add Events
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmGcalOpen(false)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#282a2c] text-[#e3e3e3]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Self-Heal & Auto-Update Activity Log */
            <div className="space-y-2.5">
              <div className="p-3.5 rounded-2xl bg-emerald-950/25 border border-emerald-500/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div className="text-xs">
                    <div className="font-semibold text-white">
                      Autonomous Self-Healing & Dual Backup Active
                    </div>
                    <div className="text-[#9aa0a6]">
                      Validates schema on boot, automatically recovers corrupted JSON from rolling
                      snapshots, and retries transient API errors.
                    </div>
                  </div>
                </div>
              </div>

              {repairLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-2xl bg-[#141518] border border-white/10 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-emerald-400 uppercase font-mono">
                        [{log.status}]
                      </span>
                      <span className="text-white font-medium">{log.issue}</span>
                    </div>
                    <div className="text-[#9aa0a6]">{log.actionTaken}</div>
                  </div>
                  <span className="text-[11px] font-mono text-[#8e918f] whitespace-nowrap shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
