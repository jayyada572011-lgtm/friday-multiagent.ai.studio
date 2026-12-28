import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  MapPin,
  MessageSquareHeart,
  Navigation,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Server,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  buildShoppingComparisonData,
  computeScheduledAtUtc,
  craftBeautifulScheduledMessage,
  formatINR,
  ScheduleItem,
  ScheduleRecipient,
  SmartContact,
} from '../data/fridayData';
import { sanitizeSvg } from '../lib/sanitizeSvg';
import {
  buildDefaultCardCopy,
  buildMessageCardSvg,
  buildScenicArtworkSvg,
  CARD_THEMES,
  extractOccasionFromPrompt,
  getCardDimensions,
  IMAGE_STUDIO_STYLES,
  inferCardIconAndTheme,
  type CardAspectRatio,
  type CardThemeId,
} from '../server/messageCardEngine';
import { ChatCardShareBar, type CardAssetPayload } from './ChatCardShareBar';
import {
  compressImageFileToDataUrl,
  resolveCardImageForAutoSend,
  shareRemoteImageWithText,
} from '../lib/cardExport';
import {
  buildUniqueFallbackWishes,
  loadWishHistory,
  recordWishHistory,
} from '../lib/personalMemoryEngine';
import {
  CUSTOM_APP_ICON_PRESETS,
  CUSTOM_APP_TEMPLATES,
  launchCustomOsApp,
  loadCustomOsAppsLocal,
  saveCustomOsAppsLocal,
  validateCustomAppTargetUrl,
  validateCustomIconUrl,
  type CustomOsApp,
  type CustomOsAppLaunchType,
} from '../lib/customOsApps';

export type ActiveToolModal =
  | null
  | 'deep-research'
  | 'schedule'
  | 'maps'
  | 'image-studio'
  | 'code-studio'
  | 'price-compare'
  | 'connected-apps'
  | 'automation-studio'
  | 'instagram-studio'
  | 'occasion-blast'
  | 'local-vault'
  | 'google-docs'
  | 'google-slides'
  | 'google-sheets'
  | 'google-meet'
  | 'google-classroom'
  | 'google-keep'
  | 'routines'
  | 'expenses'
  | 'quick-notes'
  | 'settings'
  | 'legal';

export interface AutoSendServerStatus {
  running: boolean;
  armedCount: number;
  readyCount?: number;
  sentCount: number;
  failedCount?: number;
  lastTickIso: string | null;
  carriers: {
    whatsappCloudApi: boolean;
    twilioWhatsapp: boolean;
    twilioSms: boolean;
    resendEmail: boolean;
    webhookRelay: boolean;
    hasExternalCarrier: boolean;
  };
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatIsoDateLabel(isoDate: string): string {
  const parts = (isoDate || '').split('-');
  if (parts.length === 3) {
    const m = parseInt(parts[1], 10);
    const d = parseInt(parts[2], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${d} ${MONTHS_SHORT[m - 1]}`;
    }
  }
  return isoDate || 'Today';
}

function getLocalDateAndTimeOffset(minutesFromNow = 2): { date: string; time: string } {
  const target = new Date(Date.now() + minutesFromNow * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}`,
    time: `${pad(target.getHours())}:${pad(target.getMinutes())}`,
  };
}

function formatScheduleCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return 'Sending on server now...';
  const totalSec = Math.ceil(msRemaining / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(mins)}m`;
  if (hours > 0) return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  return `${pad(mins)}m ${pad(secs)}s`;
}

// 1. SCHEDULE MODAL (WITH 24/7 BACKGROUND AUTO-SEND ENGINE)
export const ScheduleModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  items: ScheduleItem[];
  contacts?: SmartContact[];
  serverEngineStatus?: AutoSendServerStatus | null;
  onSyncWithServer?: () => Promise<void> | void;
  onAddItem: (item: Omit<ScheduleItem, 'id' | 'completed'>) => Promise<void> | void;
  onToggleItem: (id: string) => void;
  onToggleAutoSend?: (id: string, enabled: boolean) => void;
  onDeleteItem: (id: string) => void;
  onMarkAutoMessageSent?: (id: string) => Promise<{
    deliveryStatus?: string;
    channel?: string;
    hasMedia?: boolean;
    mediaUrl?: string;
    mediaTitle?: string;
  } | void> | void;
  onAcknowledgeSent?: (id: string, note?: string) => Promise<void> | void;
  onLaunchCardShare?: (item: ScheduleItem) => Promise<string> | string;
  onAttachCardMedia?: (item: ScheduleItem) => Promise<void> | void;
  autoOpenWhatsApp?: boolean;
  onToggleAutoOpenWhatsApp?: (enabled: boolean) => void;
  isGmailLive?: boolean;
  onConnectGmail?: () => Promise<void> | void;
  onSendAllDue?: () => Promise<void> | void;
  onEnableAlerts?: () => Promise<string> | string;
  onAskFridayPlan: (prompt: string) => void;
}> = ({
  isOpen,
  onClose,
  items,
  contacts = [],
  serverEngineStatus = null,
  onSyncWithServer,
  onAddItem,
  onToggleItem,
  onToggleAutoSend,
  onDeleteItem,
  onMarkAutoMessageSent,
  onAcknowledgeSent,
  onLaunchCardShare,
  onAttachCardMedia,
  autoOpenWhatsApp = true,
  onToggleAutoOpenWhatsApp,
  isGmailLive = false,
  onConnectGmail,
  onSendAllDue,
  onEnableAlerts,
  onAskFridayPlan,
}) => {
  const [activeTab, setActiveTab] = useState<'auto-message' | 'session'>('auto-message');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isSyncingServer, setIsSyncingServer] = useState(false);
  const [scheduleFeedback, setScheduleFeedback] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  // Standard session form state
  const [time, setTime] = useState('17:00');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ScheduleItem['category']>('Personal');

  // Auto-Message on Selected Date & Time form state (default: today + 2 minutes)
  const initialDateTime = getLocalDateAndTimeOffset(2);
  const [msgDate, setMsgDate] = useState(initialDateTime.date);
  const [msgTime, setMsgTime] = useState(initialDateTime.time);
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>(
    contacts[0]?.id ? [contacts[0].id] : []
  );
  const [useCustomRecipient, setUseCustomRecipient] = useState(contacts.length === 0);
  const [customRecipientName, setCustomRecipientName] = useState('Mom');
  const [customRecipientTarget, setCustomRecipientTarget] = useState(contacts[0]?.phone || '+919876543210');
  const [msgChannel, setMsgChannel] = useState<'WHATSAPP' | 'SMS' | 'EMAIL'>('WHATSAPP');
  const [occasionTopic, setOccasionTopic] = useState(
    'Warm wishes and heartfelt check-in message'
  );
  const [generatedMessage, setGeneratedMessage] = useState(() =>
    craftBeautifulScheduledMessage({
      recipientName: contacts[0]?.name || 'Mom',
      topic: 'Warm wishes and heartfelt check-in',
      dateLabel: formatIsoDateLabel(initialDateTime.date),
    }).messageText
  );
  const [attachedMedia, setAttachedMedia] = useState<{
    dataUrl: string;
    mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
    title: string;
  } | null>(null);
  const [isAttachingMedia, setIsAttachingMedia] = useState(false);
  const [autoAttachCard, setAutoAttachCard] = useState(true);
  const [showWhatsAppSetup, setShowWhatsAppSetup] = useState(false);
  const [phoneGuideTab, setPhoneGuideTab] = useState<'macrodroid' | 'tasker' | 'shortcuts'>('macrodroid');
  const [isCreatingFeedTest, setIsCreatingFeedTest] = useState(false);
  const [attachingJobId, setAttachingJobId] = useState<string | null>(null);
  const [markingSentId, setMarkingSentId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isWritingMsg, setIsWritingMsg] = useState(false);
  const [isArming, setIsArming] = useState(false);

  const onSyncRef = useRef(onSyncWithServer);
  onSyncRef.current = onSyncWithServer;

  // Update 1-second countdown clock & sync once when modal opens (ref avoids re-render loops)
  useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    if (onSyncRef.current) {
      void onSyncRef.current();
    }
    return () => clearInterval(tick);
  }, [isOpen]);

  if (!isOpen) return null;

  const selectedContacts = contacts.filter((c) => selectedContactIds.includes(c.id));
  const resolvedRecipients: ScheduleRecipient[] = [
    ...selectedContacts.map((c) => ({
      name: c.name,
      target: msgChannel === 'EMAIL' ? c.email || c.phone : c.phone,
    })),
    ...(useCustomRecipient && customRecipientTarget.trim()
      ? [
          {
            name: customRecipientName.trim() || 'Recipient',
            target: customRecipientTarget.trim(),
          },
        ]
      : []),
  ];

  const primaryRecipient = resolvedRecipients[0] || {
    name: customRecipientName.trim() || 'My Friend',
    target: customRecipientTarget.trim() || '+919876543210',
  };
  const resolvedRecipientSummary =
    resolvedRecipients.length > 1
      ? `${primaryRecipient.name} + ${resolvedRecipients.length - 1} more`
      : primaryRecipient.name;

  const toggleContactSelection = (id: string) => {
    setSelectedContactIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleWriteBeautifulMessage = async (topicOverride?: string, dateOverride?: string) => {
    const topicToUse = (topicOverride ?? occasionTopic).trim() || 'Special wishes';
    const dateToUse = dateOverride ?? msgDate;
    const dateLbl = formatIsoDateLabel(dateToUse);
    setIsWritingMsg(true);
    try {
      const response = await fetch('/api/friday/generate-scheduled-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientName: resolvedRecipients.length > 1 ? 'everyone' : primaryRecipient.name,
          occasionTopic: topicToUse,
          dateLabel: dateLbl,
          channel: msgChannel,
        }),
      });
      if (response.ok) {
        const data = await response.json();
        if (data.message) {
          setGeneratedMessage(data.message);
          setIsWritingMsg(false);
          return;
        }
      }
    } catch {
      // Fall back to deterministic writer
    }
    setGeneratedMessage(
      craftBeautifulScheduledMessage({
        recipientName: resolvedRecipients.length > 1 ? 'everyone' : primaryRecipient.name,
        topic: topicToUse,
        dateLabel: dateLbl,
      }).messageText
    );
    setIsWritingMsg(false);
  };

  const handleAttachPhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setScheduleError('Please select a PNG, JPEG, or WebP image file.');
      return;
    }
    setIsAttachingMedia(true);
    setScheduleError(null);
    try {
      const compressed = await compressImageFileToDataUrl(file, 1280, 1_800_000);
      setAttachedMedia({
        dataUrl: compressed.dataUrl,
        mimeType: compressed.mimeType,
        title: file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Scheduled Image',
      });
    } catch {
      setScheduleError('Could not process that image file. Try another PNG or JPEG image.');
    } finally {
      setIsAttachingMedia(false);
    }
  };

  const handleGenerateAndAttachCard = async () => {
    const topicText = occasionTopic.trim() || 'Special Occasion';
    const resolvedOccasion = extractOccasionFromPrompt(topicText, primaryRecipient.name);
    const meta = inferCardIconAndTheme(topicText);
    const copy = buildDefaultCardCopy(resolvedOccasion, primaryRecipient.name);
    const finalMsg = generatedMessage.trim() || copy.messageText;
    setIsAttachingMedia(true);
    setScheduleError(null);
    try {
      const cardSvg = buildMessageCardSvg({
        occasion: resolvedOccasion,
        recipientName: resolvedRecipients.length > 1 ? '' : primaryRecipient.name,
        headline: copy.headline,
        messageText: finalMsg,
        themeId: meta.themeId,
        aspectRatio: '1:1',
      });
      const resolvedMedia = await resolveCardImageForAutoSend({
        svgCode: cardSvg,
        scale: 1.0,
        fallbackMeta: {
          title: copy.headline,
          caption: finalMsg,
          occasion: resolvedOccasion,
          themeId: meta.themeId,
          aspectRatio: '1:1',
        },
      });
      setAttachedMedia({
        dataUrl: resolvedMedia.dataUrl,
        mimeType: resolvedMedia.mimeType,
        title: `${resolvedOccasion} Card`.slice(0, 80),
      });
    } catch {
      setScheduleError('Could not render card image. Please try again.');
    } finally {
      setIsAttachingMedia(false);
    }
  };

  const handleScheduleAutoMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsArming(true);
    setScheduleError(null);
    setScheduleFeedback(null);
    const dateLbl = formatIsoDateLabel(msgDate);
    const tzOffset = new Date().getTimezoneOffset();
    const tzName = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local Time';
    const { scheduledAtMs, scheduledAtIso, normalizedTime } = computeScheduledAtUtc(
      msgDate,
      msgTime || '09:00',
      tzOffset
    );

    const finalMessage =
      generatedMessage.trim() ||
      craftBeautifulScheduledMessage({
        recipientName: resolvedRecipients.length > 1 ? 'everyone' : primaryRecipient.name,
        topic: occasionTopic.trim() || 'Special occasion',
        dateLabel: dateLbl,
      }).messageText;

    const occasionTitle = extractOccasionFromPrompt(occasionTopic, primaryRecipient.name);
    const finalRecipients =
      resolvedRecipients.length > 0 ? resolvedRecipients : [primaryRecipient];
    const hasCarrierForChannel = Boolean(
      serverEngineStatus?.carriers?.webhookRelay ||
        (msgChannel === 'WHATSAPP' &&
          (serverEngineStatus?.carriers?.whatsappCloudApi ||
            serverEngineStatus?.carriers?.twilioWhatsapp)) ||
        (msgChannel === 'SMS' && serverEngineStatus?.carriers?.twilioSms) ||
        (msgChannel === 'EMAIL' && serverEngineStatus?.carriers?.resendEmail)
    );

    try {
      let mediaToSend = attachedMedia;
      if (!mediaToSend && autoAttachCard && msgChannel === 'WHATSAPP') {
        const meta = inferCardIconAndTheme(`${occasionTitle} ${occasionTopic}`);
        const copy = buildDefaultCardCopy(occasionTitle, primaryRecipient.name);
        const cardSvg = buildMessageCardSvg({
          occasion: occasionTitle,
          recipientName: finalRecipients.length > 1 ? '' : primaryRecipient.name,
          headline: copy.headline,
          messageText: finalMessage,
          themeId: meta.themeId,
          aspectRatio: '1:1',
        });
        const resolvedMedia = await resolveCardImageForAutoSend({
          svgCode: cardSvg,
          scale: 1.0,
          fallbackMeta: {
            title: copy.headline,
            caption: finalMessage,
            occasion: occasionTitle,
            themeId: meta.themeId,
            aspectRatio: '1:1',
          },
        });
        mediaToSend = {
          dataUrl: resolvedMedia.dataUrl,
          mimeType: resolvedMedia.mimeType,
          title: `${occasionTitle} Card`.slice(0, 80),
        };
      }

      await onAddItem({
        time: normalizedTime,
        date: msgDate,
        dateLabel: dateLbl,
        scheduledAtMs,
        scheduledAtIso,
        timezoneOffsetMinutes: tzOffset,
        timezoneLabel: tzName,
        title: `Auto-Send ${occasionTitle}${mediaToSend ? ' + Card' : ''} → ${resolvedRecipientSummary} (${dateLbl})`,
        category: 'Auto-Message',
        notes: `${mediaToSend ? 'Image/card attached · ' : ''}Scheduled via ${msgChannel} for ${dateLbl} at ${normalizedTime}`,
        isAutoMessage: true,
        recipientName: resolvedRecipientSummary,
        recipientTarget: primaryRecipient.target,
        recipients: finalRecipients,
        channel: msgChannel,
        occasionTopic: occasionTopic.trim() || 'Special occasion',
        generatedMessage: finalMessage,
        autoSendEnabled: true,
        deliveryStatus: 'scheduled',
        ...(mediaToSend
          ? {
              mediaDataUrl: mediaToSend.dataUrl,
              mediaMimeType: mediaToSend.mimeType,
              mediaTitle: mediaToSend.title,
            }
          : {}),
      });
      const hadMedia = Boolean(mediaToSend);
      setAttachedMedia(null);
      setScheduleFeedback(
        hasCarrierForChannel
          ? `Armed on Background Server for ${dateLbl} at ${normalizedTime} (${tzName})${hadMedia ? ' with card PNG attached' : ''} — will send live via ${msgChannel} even when the app is closed.`
          : `Saved on Background Server for ${dateLbl} at ${normalizedTime} (${tzName})${hadMedia ? ' with card PNG attached' : ''}. No ${msgChannel} cloud API is configured on the server, so a Due Now card alert will pop up on time (or poll Phone Feed URL for silent phone auto-send).`
      );
      setTimeout(() => setScheduleFeedback(null), 9000);
    } catch (err: any) {
      setScheduleError(err?.message || 'Could not save auto-send schedule on server.');
    } finally {
      setIsArming(false);
    }
  };

  const handleAddSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddItem({
      time: time || '17:00',
      title: title.trim(),
      category,
      notes: 'Added via Friday Schedule',
    });
    setTitle('');
  };

  const buildDirectSendHref = (item: ScheduleItem): string => {
    const msg = item.generatedMessage || item.notes || '';
    const rawTarget = item.recipientTarget || '+919876543210';
    const cleanDigits = rawTarget.replace(/[^0-9]/g, '');
    if (item.channel === 'EMAIL') {
      const emailTargets =
        item.recipients && item.recipients.length > 0
          ? item.recipients.map((r) => r.target).join(',')
          : rawTarget;
      return `mailto:${emailTargets}?subject=${encodeURIComponent(item.title)}&body=${encodeURIComponent(msg)}`;
    }
    if (item.channel === 'SMS') {
      return `sms:${rawTarget}?body=${encodeURIComponent(msg)}`;
    }
    return `https://wa.me/${cleanDigits || '919876543210'}?text=${encodeURIComponent(msg)}`;
  };

  const handleManualSync = async () => {
    if (!onSyncWithServer || isSyncingServer) return;
    setIsSyncingServer(true);
    try {
      await onSyncWithServer();
    } finally {
      setIsSyncingServer(false);
    }
  };

  const armedAutoCount = items.filter(
    (i) => i.isAutoMessage && i.autoSendEnabled && i.deliveryStatus === 'scheduled' && !i.completed
  ).length;
  const readyAutoCount = items.filter(
    (i) => i.isAutoMessage && i.deliveryStatus === 'ready_to_send' && !i.completed
  ).length;
  const sentAutoCount = items.filter((i) => i.isAutoMessage && i.deliveryStatus === 'sent').length;
  const hasAnyCarrier = Boolean(serverEngineStatus?.carriers?.hasExternalCarrier);
  const activeCarrierNames = [
    serverEngineStatus?.carriers?.whatsappCloudApi ? 'WhatsApp Cloud' : null,
    serverEngineStatus?.carriers?.twilioWhatsapp ? 'Twilio WhatsApp' : null,
    serverEngineStatus?.carriers?.twilioSms ? 'Twilio SMS/MMS' : null,
    serverEngineStatus?.carriers?.resendEmail ? 'Resend Email' : null,
    serverEngineStatus?.carriers?.webhookRelay ? 'Webhook Relay' : null,
  ].filter(Boolean) as string[];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1e1f20] overflow-hidden">
      <div className="bg-[#1e1f20] w-full h-[100dvh] flex flex-col overflow-hidden pt-safe pb-safe">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#282a2c] flex items-center justify-center">
              <Calendar className="w-5 h-5 text-[#f28b82]" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">
                Friday Smart Schedule &amp; Auto-Send Engine
              </h3>
              <p className="text-xs text-[#8e918f]">
                Schedule messages, photos, and greeting cards · Server-backed UTC scheduler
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

        {/* No-API & Live Carrier Readiness Banner */}
        <div className="px-3.5 sm:px-5 pt-3 pb-1 shrink-0 max-h-[42dvh] overflow-y-auto overscroll-contain min-w-0">
          <div
            className={`p-3 rounded-2xl border space-y-2.5 ${
              hasAnyCarrier || isGmailLive
                ? 'bg-[#131716] border-emerald-500/25'
                : 'bg-[#151a1d] border-[#a8c7fa]/30'
            }`}
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-start gap-2.5 flex-1 min-w-0">
                <div
                  className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                    hasAnyCarrier || isGmailLive
                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                      : 'bg-[#a8c7fa]/15 border-[#a8c7fa]/30 text-[#a8c7fa]'
                  }`}
                >
                  <Server className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div
                    className={`text-xs font-semibold ${
                      hasAnyCarrier || isGmailLive ? 'text-emerald-300' : 'text-[#a8c7fa]'
                    }`}
                  >
                    {hasAnyCarrier
                      ? `Live Closed-App Auto-Send Connected (${activeCarrierNames.join(', ')})`
                      : isGmailLive
                      ? 'No-API Auto-Send Active · Gmail Connected (+ Card Images)'
                      : 'No-API Auto-Send Active · Zero Paid Cloud APIs Required'}
                  </div>
                  <div className="text-[11px] text-[#9aa0a6]">
                    {armedAutoCount} armed · {readyAutoCount} ready · {sentAutoCount} sent
                    {!hasAnyCarrier
                      ? ' · Email sends free via Gmail Sign-In; WhatsApp/SMS send via Due Now card alerts, Send Image, or your Phone Feed.'
                      : ' · Exact-time timer (1s guard)'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleManualSync}
                disabled={isSyncingServer}
                className="px-3 py-1.5 rounded-xl bg-[#1e2624] hover:bg-[#273330] border border-white/15 text-[11px] font-semibold text-white flex items-center gap-1.5 transition shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingServer ? 'animate-spin' : ''}`} />
                <span>{isSyncingServer ? 'Syncing...' : 'Sync Server'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {readyAutoCount > 0 && onSendAllDue && (
                <button
                  type="button"
                  onClick={() => void onSendAllDue()}
                  className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-semibold transition"
                >
                  Send All Due ({readyAutoCount})
                </button>
              )}
              {!isGmailLive && onConnectGmail && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await onConnectGmail();
                      setScheduleFeedback('Google/Gmail connected — scheduled emails with card images will send automatically while signed in (no cloud API needed).');
                    } catch (err: any) {
                      setScheduleError(err?.message || 'Google sign-in was cancelled.');
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white border border-white/15 text-[11px] font-medium transition"
                >
                  Connect Gmail (Free Email Auto-Send)
                </button>
              )}
              {onEnableAlerts && typeof Notification !== 'undefined' && Notification.permission !== 'granted' && (
                <button
                  type="button"
                  onClick={async () => {
                    const result = await onEnableAlerts();
                    setScheduleFeedback(result);
                    setTimeout(() => setScheduleFeedback(null), 5000);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#a8c7fa]/15 hover:bg-[#a8c7fa]/25 text-[#a8c7fa] border border-[#a8c7fa]/30 text-[11px] font-medium transition"
                >
                  Enable Due Alerts
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  const feedUrl = `${window.location.origin}/api/friday/due-queue/next?channel=WHATSAPP`;
                  try {
                    await navigator.clipboard?.writeText(feedUrl);
                    setScheduleFeedback(`Copied Phone Automation URL: ${feedUrl} — returns flat JSON for Android MacroDroid/Tasker or iOS Shortcuts.`);
                  } catch {
                    setScheduleFeedback(`Phone Automation URL: ${feedUrl}`);
                  }
                  setTimeout(() => setScheduleFeedback(null), 8000);
                }}
                className="px-2.5 py-1 rounded-lg bg-[#282a2c] hover:bg-[#35373b] text-[#e3e3e3] border border-white/10 text-[11px] font-medium transition"
                title="Copy flat next-due JSON URL for MacroDroid, Tasker, or iOS Shortcuts"
              >
                Copy Phone Feed URL
              </button>
              <button
                type="button"
                onClick={() => setShowWhatsAppSetup((v) => !v)}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-400/30 text-[11px] font-medium transition"
              >
                {showWhatsAppSetup ? 'Hide Phone Setup' : 'Phone Auto-Send Setup'}
              </button>
            </div>
            {showWhatsAppSetup && (() => {
              const origin = typeof window !== 'undefined' ? window.location.origin : '';
              const nextUrl = `${origin}/api/friday/due-queue/next?channel=WHATSAPP`;
              const fullQueueUrl = `${origin}/api/friday/due-queue?channel=WHATSAPP`;
              const waReadyCount = items.filter(
                (i) => i.isAutoMessage && i.channel === 'WHATSAPP' && i.deliveryStatus === 'ready_to_send' && !i.completed
              ).length;

              const copyText = async (text: string, label: string) => {
                try {
                  await navigator.clipboard?.writeText(text);
                  setScheduleFeedback(`Copied ${label}: ${text}`);
                } catch {
                  setScheduleFeedback(`${label}: ${text}`);
                }
                setTimeout(() => setScheduleFeedback(null), 7000);
              };

              const handlePushFeedTest = async () => {
                setIsCreatingFeedTest(true);
                setScheduleError(null);
                try {
                  const nowDt = new Date(Date.now() - 2000);
                  const pad = (n: number) => String(n).padStart(2, '0');
                  const testDate = `${nowDt.getFullYear()}-${pad(nowDt.getMonth() + 1)}-${pad(nowDt.getDate())}`;
                  const testTime = `${pad(nowDt.getHours())}:${pad(nowDt.getMinutes())}`;
                  const occasionTitle = 'Phone Automation Test';
                  const testMsg = 'Hi! This is a test WhatsApp card from Friday Phone Automation.';
                  const meta = inferCardIconAndTheme('Warm Greeting Card');
                  const cardSvg = buildMessageCardSvg({
                    occasion: occasionTitle,
                    recipientName: primaryRecipient.name,
                    headline: 'Friday Test Card',
                    messageText: testMsg,
                    themeId: meta.themeId,
                    aspectRatio: '1:1',
                  });
                  const resolvedMedia = await resolveCardImageForAutoSend({
                    svgCode: cardSvg,
                    scale: 1.0,
                    fallbackMeta: {
                      title: 'Friday Test Card',
                      caption: testMsg,
                      occasion: occasionTitle,
                      themeId: meta.themeId,
                      aspectRatio: '1:1',
                    },
                  });
                  await onAddItem({
                    time: testTime,
                    date: testDate,
                    dateLabel: formatIsoDateLabel(testDate),
                    scheduledAtMs: Date.now() - 1000,
                    scheduledAtIso: new Date(Date.now() - 1000).toISOString(),
                    timezoneOffsetMinutes: new Date().getTimezoneOffset(),
                    timezoneLabel: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local Time',
                    title: `Auto-Send ${occasionTitle} + Card → ${primaryRecipient.name}`,
                    category: 'Auto-Message',
                    notes: 'Test item ready immediately in /api/friday/due-queue/next?channel=WHATSAPP',
                    isAutoMessage: true,
                    recipientName: primaryRecipient.name,
                    recipientTarget: primaryRecipient.target,
                    recipients: [primaryRecipient],
                    channel: 'WHATSAPP',
                    occasionTopic: occasionTitle,
                    generatedMessage: testMsg,
                    autoSendEnabled: true,
                    deliveryStatus: 'scheduled',
                    mediaDataUrl: resolvedMedia.dataUrl,
                    mediaMimeType: resolvedMedia.mimeType,
                    mediaTitle: 'Friday Test Card',
                  });
                  setScheduleFeedback(
                    'Test WhatsApp card pushed to Phone Feed! Open your Next-Due URL or run your MacroDroid/Tasker/Shortcut flow now.'
                  );
                  setTimeout(() => setScheduleFeedback(null), 9000);
                } catch (err: any) {
                  setScheduleError(err?.message || 'Could not push test card to phone feed.');
                } finally {
                  setIsCreatingFeedTest(false);
                }
              };

              return (
                <div className="mt-2 p-3.5 rounded-xl bg-[#101413] border border-emerald-500/30 text-[11px] text-[#c4c7c5] space-y-3 leading-relaxed">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="font-semibold text-emerald-300">
                      Free WhatsApp Phone Automation Setup (No Cloud API)
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-white/10 text-white">
                      {waReadyCount} WhatsApp card{waReadyCount === 1 ? '' : 's'} waiting in feed
                    </span>
                  </div>

                  {/* Quick Copy Endpoints */}
                  <div className="space-y-1.5 bg-black/25 border border-white/10 rounded-lg p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 truncate">
                        <span className="text-[#8e918f]">Next Due (best for phones): </span>
                        <code className="text-emerald-200">{nextUrl}</code>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyText(nextUrl, 'Next-Due URL')}
                        className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 shrink-0"
                      >
                        Copy
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 truncate">
                        <span className="text-[#8e918f]">Full Queue: </span>
                        <code className="text-[#a8c7fa]">{fullQueueUrl}</code>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyText(fullQueueUrl, 'Full Queue URL')}
                        className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/15 text-white shrink-0"
                      >
                        Copy
                      </button>
                    </div>
                  </div>

                  {/* Platform Tabs */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(
                      [
                        { id: 'macrodroid', label: 'Android · MacroDroid' },
                        { id: 'tasker', label: 'Android · Tasker' },
                        { id: 'shortcuts', label: 'iPhone · Shortcuts' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPhoneGuideTab(tab.id)}
                        className={`px-2.5 py-1 rounded-lg border transition font-medium ${
                          phoneGuideTab === tab.id
                            ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                            : 'bg-[#1a1d1c] text-[#9aa0a6] border-white/10 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {phoneGuideTab === 'macrodroid' && (
                    <ol className="list-decimal list-inside space-y-1 text-[#d2d5d3]">
                      <li>Create a Macro with trigger <strong className="text-white">Regular Interval</strong> (every 1 minute).</li>
                      <li>Add action <strong className="text-white">HTTP Request (GET)</strong> to the <strong className="text-emerald-200">Next Due</strong> URL above and parse JSON into a dictionary.</li>
                      <li>Add an <strong className="text-white">If</strong> block checking <code className="text-emerald-200">hasDue == true</code>.</li>
                      <li>Inside the If block: <strong className="text-white">HTTP GET (save file)</strong> from <code className="text-emerald-200">mediaUrl</code> → <code className="text-emerald-200">friday-card.png</code> (if <code className="text-emerald-200">hasMedia == true</code>), then <strong className="text-white">Share File + Text</strong> to WhatsApp (or open <code className="text-emerald-200">whatsappUrl</code> for text-only).</li>
                      <li>Use MacroDroid <strong className="text-white">UI Interaction (Click &quot;Send&quot;)</strong> to tap WhatsApp&apos;s send button automatically (Accessibility permission required).</li>
                      <li>Finally, add <strong className="text-white">HTTP Request (POST)</strong> to <code className="text-emerald-200">ackUrl</code> with JSON body <code className="text-emerald-200">{`{"method":"device_automation"}`}</code> so Friday marks it Sent and removes it in 2 hours.</li>
                    </ol>
                  )}

                  {phoneGuideTab === 'tasker' && (
                    <ol className="list-decimal list-inside space-y-1 text-[#d2d5d3]">
                      <li>Create a Profile triggered every <strong className="text-white">1–2 minutes</strong> (Time event).</li>
                      <li>Run <strong className="text-white">HTTP Request (GET)</strong> on the <strong className="text-emerald-200">Next Due</strong> URL above.</li>
                      <li>Stop the task if <code className="text-emerald-200">%http_data[hasDue]</code> is not <code className="text-emerald-200">true</code>.</li>
                      <li>Download <code className="text-emerald-200">%http_data[mediaUrl]</code> to a temp PNG when <code className="text-emerald-200">hasMedia</code> is <code className="text-emerald-200">true</code>.</li>
                      <li>Share the PNG + <code className="text-emerald-200">%http_data[message]</code> to WhatsApp targeting <code className="text-emerald-200">%http_data[recipientDigits]</code> (use AutoInput to press Send).</li>
                      <li>Send <strong className="text-white">HTTP Request (POST)</strong> to <code className="text-emerald-200">%http_data[ackUrl]</code> with <code className="text-emerald-200">{`{"method":"device_automation"}`}</code>.</li>
                    </ol>
                  )}

                  {phoneGuideTab === 'shortcuts' && (
                    <ol className="list-decimal list-inside space-y-1 text-[#d2d5d3]">
                      <li>Open <strong className="text-white">Shortcuts → Automation</strong> and schedule a repeating check (e.g. Time of Day triggers).</li>
                      <li>Add <strong className="text-white">Get Contents of URL</strong> (GET) using the <strong className="text-emerald-200">Next Due</strong> URL above, then <strong className="text-white">Get Dictionary from Input</strong>.</li>
                      <li>Check <strong className="text-white">If</strong> <code className="text-emerald-200">hasDue</code> is <code className="text-emerald-200">true</code>.</li>
                      <li>Fetch <code className="text-emerald-200">mediaUrl</code> with <strong className="text-white">Get Contents of URL</strong> (if <code className="text-emerald-200">hasMedia</code> is true) and pass the image + <code className="text-emerald-200">message</code> to <strong className="text-white">Send Message via WhatsApp</strong> (or open <code className="text-emerald-200">whatsappUrl</code>).</li>
                      <li>Call <strong className="text-white">Get Contents of URL (POST)</strong> on <code className="text-emerald-200">ackUrl</code> with JSON <code className="text-emerald-200">{`{"method":"device_automation"}`}</code> to confirm delivery.</li>
                    </ol>
                  )}

                  <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-white/10">
                    <button
                      type="button"
                      disabled={isCreatingFeedTest}
                      onClick={() => void handlePushFeedTest()}
                      className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-[11px] transition disabled:opacity-60"
                    >
                      {isCreatingFeedTest ? 'Creating Test Card...' : 'Push Test Card to Phone Feed'}
                    </button>
                    <span className="text-[10px] text-amber-200">
                      Tip: Keep phone awake/unlocked with WhatsApp accessible for hands-free sending.
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="px-4 sm:px-6 pt-3 flex items-center gap-2 shrink-0 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('auto-message')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition border ${
              activeTab === 'auto-message'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-[#141517] text-[#8e918f] border-white/5 hover:text-white'
            }`}
          >
            <MessageSquareHeart className="w-3.5 h-3.5" />
            <span>Auto-Message on Exact Date &amp; Time</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('session')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition border ${
              activeTab === 'session'
                ? 'bg-[#a8c7fa]/15 text-[#a8c7fa] border-[#a8c7fa]/30'
                : 'bg-[#141517] text-[#8e918f] border-white/5 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Add Daily Session</span>
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain mobile-scroll space-y-4 flex-1 min-h-0 min-w-0">
          {scheduleFeedback && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{scheduleFeedback}</span>
            </div>
          )}
          {scheduleError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 flex items-center gap-2">
              <X className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{scheduleError}</span>
            </div>
          )}

          {activeTab === 'auto-message' ? (
            <form
              onSubmit={handleScheduleAutoMessage}
              className="p-4 rounded-2xl bg-[#131314] border border-emerald-500/25 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Schedule 24/7 Auto-Send Message</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    {
                      label: '⚡ +1 Min (Quick Test)',
                      apply: () => {
                        const dt = getLocalDateAndTimeOffset(1);
                        setMsgDate(dt.date);
                        setMsgTime(dt.time);
                      },
                    },
                    {
                      label: '⏰ +1 Hour',
                      apply: () => {
                        const dt = getLocalDateAndTimeOffset(60);
                        setMsgDate(dt.date);
                        setMsgTime(dt.time);
                      },
                    },
                    {
                      label: '🌅 Tomorrow 9 AM',
                      apply: () => {
                        const tmr = new Date(Date.now() + 24 * 60 * 60 * 1000);
                        const pad = (n: number) => String(n).padStart(2, '0');
                        setMsgDate(`${tmr.getFullYear()}-${pad(tmr.getMonth() + 1)}-${pad(tmr.getDate())}`);
                        setMsgTime('09:00');
                      },
                    },
                    {
                      label: '🎂 Birthday Wish',
                      apply: () => {
                        const topic = 'Heartfelt birthday wishes with joy, health, and happiness';
                        setOccasionTopic(topic);
                        void handleWriteBeautifulMessage(topic, msgDate);
                      },
                    },
                    {
                      label: '🌅 Good Morning',
                      apply: () => {
                        const topic = 'Warm good morning message wishing peace, smiles, and a lovely day ahead';
                        setOccasionTopic(topic);
                        void handleWriteBeautifulMessage(topic, msgDate);
                      },
                    },
                    {
                      label: '👨‍👩‍👧 Family Check-In',
                      apply: () => {
                        const topic = 'Sweet family check-in message asking how everyone is doing and sending love';
                        setOccasionTopic(topic);
                        void handleWriteBeautifulMessage(topic, msgDate);
                      },
                    },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={preset.apply}
                      className="px-2.5 py-1 rounded-lg bg-[#1e1f20] hover:bg-[#2a2c30] text-[11px] text-[#c4c7c5] border border-white/10 transition"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Row 1: Date, Time, Channel */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-[#8e918f] mb-1">
                    Send Date
                  </label>
                  <input
                    type="date"
                    required
                    value={msgDate}
                    onChange={(e) => setMsgDate(e.target.value)}
                    className="w-full bg-[#1e1f20] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-[#8e918f] mb-1">
                    Exact Send Time
                  </label>
                  <input
                    type="time"
                    required
                    value={msgTime}
                    onChange={(e) => setMsgTime(e.target.value)}
                    className="w-full bg-[#1e1f20] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-[#8e918f] mb-1">
                    Auto-Send Channel
                  </label>
                  <select
                    value={msgChannel}
                    onChange={(e) => setMsgChannel(e.target.value as 'WHATSAPP' | 'SMS' | 'EMAIL')}
                    className="w-full bg-[#1e1f20] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none focus:border-emerald-400"
                  >
                    <option value="WHATSAPP">WhatsApp Auto-Send</option>
                    <option value="SMS">SMS Text Message</option>
                    <option value="EMAIL">Gmail / Email</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Single or Multiple Recipient Picker */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[10px] uppercase tracking-wider text-[#8e918f] flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    <span>Recipients (Select One or Multiple Contacts)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setUseCustomRecipient((v) => !v)}
                    className="text-[11px] text-[#a8c7fa] hover:underline"
                  >
                    {useCustomRecipient ? 'Hide Custom Contact' : '+ Add Custom Contact'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {contacts.map((c) => {
                    const checked = selectedContactIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleContactSelection(c.id)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition flex items-center gap-1.5 ${
                          checked
                            ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                            : 'bg-[#1e1f20] text-[#c4c7c5] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <span>{checked ? '✓' : '+'}</span>
                        <span>{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {useCustomRecipient && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={customRecipientName}
                    onChange={(e) => setCustomRecipientName(e.target.value)}
                    placeholder="Recipient Name (e.g., Rahul, Mom)"
                    className="bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
                  />
                  <input
                    type="text"
                    value={customRecipientTarget}
                    onChange={(e) => setCustomRecipientTarget(e.target.value)}
                    placeholder="Phone (+91...) or Email"
                    className="bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
                  />
                </div>
              )}

              {/* Row 3: Describe Topic / Occasion + AI Writer Button */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] uppercase tracking-wider text-[#8e918f]">
                    Occasion / Message Topic
                  </label>
                  <button
                    type="button"
                    disabled={isWritingMsg}
                    onClick={() => handleWriteBeautifulMessage()}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center gap-1 transition"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{isWritingMsg ? 'Writing Message...' : 'AI Write Beautiful Message'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={occasionTopic}
                  onChange={(e) => setOccasionTopic(e.target.value)}
                  placeholder="Ex: Birthday wishes, morning greeting, medicine reminder, family dinner..."
                  className="w-full bg-[#1e1f20] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-[#8e918f] outline-none focus:border-emerald-400"
                />
              </div>

              {/* Row 4: Beautiful Message Preview (Editable) */}
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-[#8e918f] mb-1">
                  Message to Auto-Send on {formatIsoDateLabel(msgDate)} at {msgTime}
                </label>
                <textarea
                  rows={3}
                  value={generatedMessage}
                  onChange={(e) => setGeneratedMessage(e.target.value)}
                  className="w-full bg-[#1e1f20] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-[#e3e3e3] outline-none focus:border-emerald-400 leading-relaxed"
                />
              </div>

              {/* Row 5: Optional Image / Greeting Card Attachment */}
              <div className="p-3 rounded-xl bg-[#191b1d] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10px] uppercase tracking-wider text-[#9aa0a6] font-semibold flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Attach Image or Greeting Card (Optional)</span>
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleAttachPhotoFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isAttachingMedia}
                      onClick={() => fileInputRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg bg-[#282a2c] hover:bg-[#35373b] text-[11px] text-[#e3e3e3] border border-white/10 transition disabled:opacity-50"
                    >
                      Upload Image
                    </button>
                    <button
                      type="button"
                      disabled={isAttachingMedia}
                      onClick={handleGenerateAndAttachCard}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-[11px] text-emerald-200 border border-emerald-400/30 inline-flex items-center gap-1 transition disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isAttachingMedia ? 'Preparing...' : 'Generate Card'}</span>
                    </button>
                  </div>
                </div>
                {attachedMedia && (
                  <div className="flex items-center justify-between gap-3 p-2 rounded-xl bg-[#121415] border border-emerald-500/30">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={attachedMedia.dataUrl}
                        alt={attachedMedia.title}
                        className="w-14 h-14 rounded-lg object-cover border border-white/10 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-emerald-300 truncate">
                          {attachedMedia.title}
                        </div>
                        <div className="text-[10px] text-[#8e918f]">
                          Saved to server with this scheduled send
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachedMedia(null)}
                      className="px-2 py-1 rounded-lg text-[10px] text-rose-300 hover:bg-rose-500/15 transition shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                )}
                {!attachedMedia && msgChannel === 'WHATSAPP' && (
                  <label className="flex items-center gap-2 text-[11px] text-[#c4c7c5] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoAttachCard}
                      onChange={(e) => setAutoAttachCard(e.target.checked)}
                      className="rounded border-white/20 bg-[#121415] accent-emerald-400"
                    />
                    <span>Auto-attach greeting card PNG on WhatsApp (so card + message send together)</span>
                  </label>
                )}
                {msgChannel === 'WHATSAPP' && onToggleAutoOpenWhatsApp && (
                  <label className="flex items-center gap-2 text-[11px] text-emerald-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoOpenWhatsApp}
                      onChange={(e) => onToggleAutoOpenWhatsApp(e.target.checked)}
                      className="rounded border-white/20 bg-[#121415] accent-emerald-400"
                    />
                    <span>
                      Auto-open WhatsApp at scheduled time with card &amp; message ready (you only tap Send)
                    </span>
                  </label>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                <span className="text-[11px] text-[#8e918f]">
                  Target: <strong className="text-white">{resolvedRecipientSummary}</strong> on{' '}
                  <strong className="text-emerald-300">
                    {formatIsoDateLabel(msgDate)} at {msgTime}
                  </strong>
                </span>
                <button
                  type="submit"
                  disabled={isArming}
                  className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {isArming
                      ? 'Arming on Server...'
                      : `Arm 24/7 Auto-Send (${formatIsoDateLabel(msgDate)} · ${msgTime})`}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            /* Add Standard Session Form */
            <form
              onSubmit={handleAddSession}
              className="p-3.5 rounded-2xl bg-[#131314] border border-white/10 flex flex-wrap sm:flex-nowrap items-center gap-2.5"
            >
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#a8c7fa]"
              />
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Add personal reminder, habit, errand, or family plan..."
                className="flex-1 bg-[#1e1f20] border border-white/10 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white placeholder-[#8e918f] outline-none focus:border-[#a8c7fa]"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ScheduleItem['category'])}
                className="bg-[#1e1f20] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-[#e3e3e3] outline-none"
              >
                <option value="Personal">Personal</option>
                <option value="Health">Health</option>
                <option value="Focus">Focus</option>
                <option value="Meeting">Event</option>
                <option value="Work">Other</option>
              </select>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </form>
          )}

          {/* Schedule Timeline */}
          <div className="space-y-2.5">
            {Array.from(new Map(items.map((entry) => [entry.id, entry])).values()).map((item) => {
              const targetUtcMs = item.isAutoMessage
                ? item.scheduledAtMs ??
                  (item.date
                    ? computeScheduledAtUtc(item.date, item.time, item.timezoneOffsetMinutes).scheduledAtMs
                    : undefined)
                : undefined;
              const msRemaining = typeof targetUtcMs === 'number' ? targetUtcMs - nowMs : null;

              return (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-2xl border transition ${
                    item.completed
                      ? 'bg-[#141517] border-white/5 opacity-65'
                      : item.isAutoMessage && item.deliveryStatus === 'sent'
                      ? 'bg-[#15241f] border-emerald-400/35'
                      : item.isAutoMessage
                      ? 'bg-[#1a2220] border-emerald-500/25'
                      : 'bg-[#252729] border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onToggleItem(item.id)}
                        className="text-[#a8c7fa] hover:text-white shrink-0 mt-0.5"
                      >
                        {item.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <Circle className="w-5 h-5 text-[#8e918f]" />
                        )}
                      </button>

                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {item.dateLabel && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-mono text-[11px] font-semibold">
                              {item.dateLabel}
                            </span>
                          )}
                          <span className="font-mono text-xs font-semibold text-[#a8c7fa] tabular-nums">
                            {item.time}
                          </span>
                          {item.isAutoMessage && (
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                                item.deliveryStatus === 'sent'
                                  ? 'bg-emerald-500/25 text-emerald-200'
                                  : item.deliveryStatus === 'failed'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : item.deliveryStatus === 'ready_to_send'
                                  ? 'bg-amber-400/25 text-amber-200'
                                  : item.deliveryStatus === 'sending'
                                  ? 'bg-sky-500/20 text-sky-200'
                                  : item.autoSendEnabled === false
                                  ? 'bg-slate-600/30 text-slate-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {item.deliveryStatus === 'sent'
                                ? `${
                                    item.deliveryMethod === 'gmail_oauth'
                                      ? 'Sent via Gmail'
                                      : item.deliveryMethod === 'device_automation'
                                      ? 'Sent via Phone'
                                      : 'Sent Live'
                                  } (${item.channel || 'WHATSAPP'}${item.sentAt ? ` · ${item.sentAt}` : ''})`
                                : item.deliveryStatus === 'failed'
                                ? 'Delivery Failed'
                                : item.deliveryStatus === 'ready_to_send'
                                ? `Due & Ready · ${item.channel || 'WHATSAPP'}`
                                : item.deliveryStatus === 'sending'
                                ? 'Sending...'
                                : item.autoSendEnabled === false
                                ? 'Paused'
                                : `Armed · ${item.channel || 'WHATSAPP'}`}
                            </span>
                          )}
                          {item.isAutoMessage &&
                            item.deliveryStatus === 'scheduled' &&
                            item.autoSendEnabled !== false &&
                            msRemaining !== null && (
                              <span className="font-mono text-[11px] text-emerald-300 tabular-nums">
                                {formatScheduleCountdown(msRemaining)}
                              </span>
                            )}
                          {item.isAutoMessage &&
                            item.deliveryStatus === 'sent' &&
                            item.sentAtIso &&
                            Number.isFinite(Date.parse(item.sentAtIso)) && (
                              <span className="font-mono text-[10px] text-emerald-200/80 tabular-nums">
                                Removes in {formatScheduleCountdown(Math.max(0, Date.parse(item.sentAtIso) + 2 * 60 * 60 * 1000 - nowMs))}
                              </span>
                            )}
                        </div>

                        <div
                          className={`text-sm font-medium ${
                            item.completed ? 'line-through text-[#8e918f]' : 'text-white'
                          }`}
                        >
                          {item.title}
                        </div>

                        <div
                          className={`text-xs ${
                            item.deliveryStatus === 'failed'
                              ? 'text-rose-300'
                              : item.deliveryStatus === 'ready_to_send'
                              ? 'text-amber-200'
                              : 'text-[#9aa0a6]'
                          }`}
                        >
                          {item.deliveryNote || `${item.category}${item.notes ? ` · ${item.notes}` : ''}`}
                        </div>

                        {item.isAutoMessage && item.recipients && item.recipients.length > 1 && (
                          <div className="text-[11px] text-[#a8c7fa]">
                            Recipients ({item.recipients.length}):{' '}
                            {item.recipients.map((r) => r.name).join(', ')}
                          </div>
                        )}

                        {item.isAutoMessage && item.hasMedia && (
                          <div className="mt-2 flex items-center gap-3 p-2 rounded-xl bg-[#121415] border border-emerald-500/25">
                            <img
                              src={item.mediaUrl || `/api/friday/media/${encodeURIComponent(item.id)}`}
                              alt={item.mediaTitle || item.title}
                              className="w-16 h-16 rounded-lg object-cover border border-white/10 shrink-0 bg-black/40"
                              loading="lazy"
                            />
                            <div className="min-w-0 space-y-0.5 text-[11px]">
                              <div className="font-semibold text-emerald-300 flex items-center gap-1">
                                <ImageIcon className="w-3 h-3" />
                                <span>
                                  {item.mediaMimeType === 'image/jpeg'
                                    ? 'JPEG Image Attached'
                                    : item.mediaMimeType === 'image/webp'
                                    ? 'WebP Image Attached'
                                    : item.mediaMimeType === 'image/svg+xml'
                                    ? 'Vector Card Attached'
                                    : 'Card Image Attached'}
                                </span>
                              </div>
                              <div className="text-[#c4c7c5] truncate">
                                {item.mediaTitle || 'Ready to send as image + text'}
                              </div>
                            </div>
                          </div>
                        )}

                        {item.isAutoMessage && item.generatedMessage && (
                          <div className="mt-2 p-2.5 rounded-xl bg-[#121415] border border-white/10 text-xs text-[#e3e3e3] leading-relaxed">
                            <div className="text-[10px] uppercase tracking-wider text-emerald-300 font-semibold mb-1">
                              Scheduled Message for {item.recipientName || 'Recipient'}:
                            </div>
                            {item.generatedMessage}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                      {item.isAutoMessage && item.deliveryStatus !== 'sent' && onToggleAutoSend && (
                        <button
                          type="button"
                          onClick={() => onToggleAutoSend(item.id, item.autoSendEnabled === false)}
                          className="p-1.5 rounded-lg bg-[#1e1f20] hover:bg-[#323438] text-[#c4c7c5] border border-white/10 transition"
                          title={item.autoSendEnabled === false ? 'Resume 24/7 Auto-Send' : 'Pause Auto-Send'}
                        >
                          {item.autoSendEnabled === false ? (
                            <Play className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Pause className="w-3.5 h-3.5 text-amber-300" />
                          )}
                        </button>
                      )}
                      {item.isAutoMessage && item.deliveryStatus !== 'sent' && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!onMarkAutoMessageSent) return;
                            setScheduleError(null);
                            try {
                              const result = await onMarkAutoMessageSent(item.id);
                              if (
                                result &&
                                result.deliveryStatus === 'ready_to_send' &&
                                (item.channel === 'WHATSAPP' || item.channel === 'SMS')
                              ) {
                                const mergedItem: ScheduleItem = {
                                  ...item,
                                  hasMedia: Boolean(result.hasMedia ?? item.hasMedia),
                                  mediaUrl: result.mediaUrl || item.mediaUrl,
                                  mediaTitle: result.mediaTitle || item.mediaTitle,
                                };
                                const feedbackMsg = onLaunchCardShare
                                  ? `${await onLaunchCardShare(mergedItem)} (No ${item.channel} cloud API configured — tap Mark Sent after sending.)`
                                  : `No ${item.channel} cloud API configured — tap Send Image or use your Phone Feed URL.`;
                                setScheduleFeedback(feedbackMsg);
                                setTimeout(
                                  () => setScheduleFeedback((prev) => (prev === feedbackMsg ? null : prev)),
                                  10_000
                                );
                              }
                            } catch (err: any) {
                              setScheduleError(err?.message || 'Could not dispatch right now.');
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs flex items-center gap-1 transition"
                          title="Attempt live carrier dispatch on server, or open WhatsApp/SMS card share if no API is set"
                        >
                          <Send className="w-3 h-3" />
                          <span>
                            {item.deliveryStatus === 'failed' ? 'Retry' : 'Send Now'}
                          </span>
                        </button>
                      )}
                      {item.isAutoMessage &&
                        item.deliveryStatus === 'ready_to_send' &&
                        (item.channel === 'WHATSAPP' || item.channel === 'SMS') &&
                        onAcknowledgeSent && (
                          <button
                            type="button"
                            disabled={markingSentId === item.id}
                            onClick={async () => {
                              setMarkingSentId(item.id);
                              setScheduleError(null);
                              try {
                                await onAcknowledgeSent(
                                  item.id,
                                  `Sent via ${item.channel} card share — will auto-remove from Schedule in 2 hours.`
                                );
                                setScheduleFeedback(
                                  `Marked Sent! Will auto-remove from Smart Schedule & Auto-Send in 2 hours.`
                                );
                                setTimeout(() => setScheduleFeedback(null), 6000);
                              } catch (err: any) {
                                setScheduleError(err?.message || 'Could not mark job as sent.');
                              } finally {
                                setMarkingSentId(null);
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-white border border-white/15 flex items-center gap-1 font-medium transition disabled:opacity-50"
                            title="Confirm you sent this message so it starts the 2-hour auto-removal timer"
                          >
                            <Check className="w-3 h-3 text-emerald-300" />
                            <span>{markingSentId === item.id ? 'Saving...' : 'Mark Sent'}</span>
                          </button>
                        )}
                      {item.isAutoMessage && item.hasMedia ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const fallbackApp =
                              item.channel === 'EMAIL'
                                ? 'email'
                                : item.channel === 'SMS'
                                ? 'sms'
                                : 'whatsapp';
                            const status = await shareRemoteImageWithText({
                              imageUrl: item.mediaUrl || `/api/friday/media/${encodeURIComponent(item.id)}`,
                              title: item.mediaTitle || item.title,
                              message: item.generatedMessage || item.title,
                              fallbackApp,
                              recipientTarget: item.recipientTarget,
                            });
                            setScheduleFeedback(status);
                            setTimeout(() => setScheduleFeedback((prev) => (prev === status ? null : prev)), 7000);
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-xs text-amber-200 border border-amber-400/35 flex items-center gap-1 font-medium transition"
                          title="Send actual card image + message directly"
                        >
                          <ImageIcon className="w-3 h-3" />
                          <span>Send Image</span>
                        </button>
                      ) : item.isAutoMessage ? (
                        <>
                          {onAttachCardMedia && (
                            <button
                              type="button"
                              disabled={attachingJobId === item.id}
                              onClick={async () => {
                                setAttachingJobId(item.id);
                                setScheduleError(null);
                                try {
                                  await onAttachCardMedia(item);
                                  setScheduleFeedback(`Card image attached to "${item.title}".`);
                                  setTimeout(() => setScheduleFeedback(null), 6000);
                                } catch (err: any) {
                                  setScheduleError(err?.message || 'Could not attach card image.');
                                } finally {
                                  setAttachingJobId(null);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 text-xs text-amber-200 border border-amber-400/30 flex items-center gap-1 font-medium transition disabled:opacity-50"
                              title="Generate & attach a greeting card image to this scheduled send"
                            >
                              <ImageIcon className="w-3 h-3" />
                              <span>{attachingJobId === item.id ? 'Attaching...' : 'Attach Card'}</span>
                            </button>
                          )}
                          <a
                            href={buildDirectSendHref(item)}
                            target={item.channel === 'WHATSAPP' ? '_blank' : undefined}
                            rel={item.channel === 'WHATSAPP' ? 'noopener noreferrer' : undefined}
                            className="px-2.5 py-1.5 rounded-xl bg-[#1e1f20] hover:bg-[#323438] text-xs text-[#c4c7c5] border border-white/10 flex items-center gap-1 transition"
                            title={`Open in ${item.channel || 'WhatsApp'}`}
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Open</span>
                          </a>
                        </>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        className="p-1.5 rounded-lg hover:bg-rose-500/20 text-[#8e918f] hover:text-rose-400 transition"
                        title="Delete item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-white/10 bg-[#161718] flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs text-[#8e918f]">
            Ask Friday in chat: &ldquo;Send birthday wish to Mom tomorrow at 9:00 AM&rdquo;
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onAskFridayPlan(
                'Schedule a warm greeting message to Mom in 2 minutes and arm 24/7 auto-send.'
              );
            }}
            className="px-4 py-2 rounded-full bg-[#282a2c] hover:bg-[#37393b] text-[#a8c7fa] text-xs font-medium flex items-center gap-1.5 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Test 2-Min Background Auto-Send</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// 2. GOOGLE MAPS EXPLORER MODAL
export const GoogleMapsModal: React.FC<{
  isOpen: boolean;
  initialQuery?: string;
  onClose: () => void;
  onAskMapsGrounded: (query: string) => void;
}> = ({ isOpen, initialQuery = 'Specialty Coffee & Tech Hubs in Bengaluru', onClose, onAskMapsGrounded }) => {
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [activePlace, setActivePlace] = useState(initialQuery);

  useEffect(() => {
    if (isOpen && initialQuery && initialQuery.trim()) {
      setSearchQuery(initialQuery.trim());
      setActivePlace(initialQuery.trim());
    }
  }, [isOpen, initialQuery]);

  if (!isOpen) return null;

  const PRESETS = [
    'Specialty Coffee & Co-working in Bengaluru',
    'Mumbai International Airport Terminal 2',
    'Connaught Place New Delhi Restaurants',
    'Hyderabad HITEC City Innovation Campus',
    'EV Fast Charging Stations near me',
  ];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setActivePlace(searchQuery.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1e1f20] overflow-hidden">
      <div className="bg-[#1e1f20] w-full h-[100dvh] flex flex-col overflow-hidden pt-safe pb-safe">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#282a2c] flex items-center justify-center">
              <MapPin className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Friday Google Maps Explorer</h3>
              <p className="text-xs text-[#8e918f]">
                Live geospatial preview & Gemini Maps Grounding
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

        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain mobile-scroll space-y-4 flex-1 min-h-0 min-w-0">
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <div className="flex-1 flex items-center bg-[#131314] border border-white/10 rounded-2xl px-3.5 py-2.5 gap-2">
              <Search className="w-4 h-4 text-[#8e918f]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any city, landmark, restaurant, or route..."
                className="flex-1 bg-transparent text-xs sm:text-sm text-white placeholder-[#8e918f] outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs sm:text-sm whitespace-nowrap shrink-0 transition"
            >
              Locate
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onAskMapsGrounded(`Explore Maps and recommend top spots for: ${activePlace}`);
              }}
              className="px-3.5 py-2.5 rounded-2xl bg-[#282a2c] hover:bg-[#37393b] text-[#a8c7fa] border border-white/10 font-medium text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Guide</span>
            </button>
          </form>

          {/* Preset Location Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setSearchQuery(p);
                  setActivePlace(p);
                }}
                className="px-3 py-1.5 rounded-full bg-[#282a2c] hover:bg-[#37393b] text-xs text-[#c4c7c5] whitespace-nowrap shrink-0 transition"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Interactive Map Embed */}
          <div className="rounded-2xl overflow-hidden border border-white/10 bg-[#131314] h-72 sm:h-80 relative">
            <iframe
              title="Friday Google Maps View"
              className="w-full h-full border-0"
              loading="lazy"
              src={`https://maps.google.com/maps?q=${encodeURIComponent(
                activePlace
              )}&t=&z=13&ie=UTF8&iwloc=&output=embed`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-xs text-[#8e918f]">
              Showing live map for: <strong className="text-white">{activePlace}</strong>
            </span>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                activePlace
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-full bg-[#282a2c] hover:bg-[#37393b] text-[#a8c7fa] text-xs font-medium flex items-center gap-1.5 transition"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Launch Turn-by-Turn in Google Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

// 3. IMAGE & MESSAGE CARD STUDIO MODAL
export const ImageStudioModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  contacts?: SmartContact[];
  defaultSenderName?: string;
  initialSeed?: CardAssetPayload | null;
  onScheduleAutoSend?: (item: Omit<ScheduleItem, 'id' | 'completed'>) => Promise<void> | void;
  onPostImageToChat: (card: CardAssetPayload, userPrompt: string) => void;
}> = ({
  isOpen,
  onClose,
  contacts = [],
  defaultSenderName = '',
  initialSeed = null,
  onScheduleAutoSend,
  onPostImageToChat,
}) => {
  const [studioTab, setStudioTab] = useState<'image' | 'card'>('card');
  const [prompt, setPrompt] = useState(
    'Futuristic autonomous AI research citadel floating above Neo-Mumbai at sunset'
  );
  const [style, setStyle] = useState('Auto (Best Match)');
  const [aspectRatio, setAspectRatio] = useState<CardAspectRatio>('1:1');
  const [occasion, setOccasion] = useState<string>('Special Occasion');
  const [themeId, setThemeId] = useState<CardThemeId>('festive-gold');
  const [recipientName, setRecipientName] = useState<string>('');
  const [recipientTarget, setRecipientTarget] = useState<string>('');
  const [headline, setHeadline] = useState<string>('Create Any Card');
  const [messageText, setMessageText] = useState<string>(
    'Describe any occasion or idea above—like New Year, housewarming, or graduation—and Friday will design a unique card for you.'
  );
  const [senderName, setSenderName] = useState<string>(defaultSenderName);
  const [customCardPrompt, setCustomCardPrompt] = useState<string>('');
  const [variationCounter, setVariationCounter] = useState<number>(1);
  const [uniqueNotice, setUniqueNotice] = useState<string>('');
  const [sessionUsedWishes, setSessionUsedWishes] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isWritingCopy, setIsWritingCopy] = useState(false);
  const [artwork, setArtwork] = useState<{
    title: string;
    caption: string;
    svgCode: string;
    imageDataUrl?: string;
  }>(() => ({
    title: 'Neo-Mumbai AI Citadel',
    caption: 'Ready to generate any image from your prompt',
    svgCode: buildScenicArtworkSvg('Neo-Mumbai AI Citadel neon skyline', 'Cyberpunk Neon', 960, 540),
  }));

  useEffect(() => {
    if (!isOpen) return;
    if (initialSeed) {
      if (initialSeed.kind === 'image') {
        setStudioTab('image');
        setPrompt(initialSeed.title || prompt);
        if (initialSeed.style) setStyle(initialSeed.style);
        if (initialSeed.aspectRatio) setAspectRatio(initialSeed.aspectRatio);
        setArtwork({
          title: initialSeed.title,
          caption: initialSeed.caption,
          svgCode: initialSeed.svgCode,
          imageDataUrl: initialSeed.imageDataUrl,
        });
      } else {
        setStudioTab('card');
        if (initialSeed.occasion) setOccasion(initialSeed.occasion);
        if (initialSeed.themeId) setThemeId(initialSeed.themeId as CardThemeId);
        if (initialSeed.aspectRatio) setAspectRatio(initialSeed.aspectRatio);
        if (initialSeed.recipientName !== undefined) setRecipientName(initialSeed.recipientName);
        if (initialSeed.recipientTarget !== undefined) setRecipientTarget(initialSeed.recipientTarget);
        if (initialSeed.title) setHeadline(initialSeed.title);
        if (initialSeed.messageText) setMessageText(initialSeed.messageText);
        setSenderName(initialSeed.senderName || defaultSenderName);
      }
    } else if (defaultSenderName && !senderName) {
      setSenderName(defaultSenderName);
    }
  }, [isOpen, initialSeed, defaultSenderName]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const STYLES = IMAGE_STUDIO_STYLES;
  const IMAGE_PROMPT_IDEAS = [
    { label: 'Golden Puppy', prompt: 'Cute golden retriever puppy playing in a sunny flower park', style: 'Photorealistic' },
    { label: 'Red Sports Car', prompt: 'Sleek red sports car driving on a misty mountain highway at dusk', style: 'Photorealistic' },
    { label: 'Cozy Chai', prompt: 'Steaming cup of masala chai on a rainy balcony overlooking green trees', style: 'Photorealistic' },
    { label: '3D Robot', prompt: 'Adorable tiny 3D robot making morning coffee in a warm sunny kitchen', style: '3D Render' },
    { label: 'Anime Sakura', prompt: 'Peaceful Japanese street under glowing pink cherry blossom trees at sunset', style: 'Anime & Manga' },
    { label: 'Minimal Logo', prompt: 'Minimalist modern geometric mountain sun logo icon on clean dark background', style: 'Minimalist Logo' },
    { label: 'Crystal Castle', prompt: 'Floating crystal fantasy castle above glowing clouds during golden hour', style: 'Fantasy Concept' },
    { label: 'Astronaut Mars', prompt: 'Astronaut standing on Mars looking at Earth rising in starry sky', style: 'Digital Art' },
  ];

  const liveCardSvg = buildMessageCardSvg({
    occasion,
    recipientName,
    headline,
    messageText,
    senderName,
    themeId,
    aspectRatio,
  });

  const activeAsset: CardAssetPayload =
    studioTab === 'card'
      ? {
          kind: 'message-card',
          title: headline.trim() || `${occasion} Card`,
          caption: `${occasion} Card · ${CARD_THEMES.find((t) => t.id === themeId)?.label || 'Styled'} · ${aspectRatio}`,
          svgCode: liveCardSvg,
          messageText: messageText.trim(),
          occasion,
          recipientName: recipientName.trim(),
          recipientTarget: recipientTarget.trim(),
          themeId,
          aspectRatio,
          senderName: senderName.trim(),
        }
      : {
          kind: 'image',
          title: artwork.title,
          caption: artwork.caption,
          svgCode: artwork.svgCode,
          ...(artwork.imageDataUrl ? { imageDataUrl: artwork.imageDataUrl } : {}),
          messageText: `${artwork.title} — ${artwork.caption}`,
          style,
          aspectRatio,
        };

  const runImageGeneration = async (targetPrompt: string, targetStyle: string) => {
    const cleanPrompt = targetPrompt.trim();
    if (!cleanPrompt || isGenerating) return;
    setIsGenerating(true);

    try {
      const res = await fetch('/api/friday/image-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'image',
          prompt: cleanPrompt,
          style: targetStyle,
          aspectRatio,
        }),
      });

      if (!res.ok) throw new Error('Studio fallback');
      const data = await res.json();
      if (data.imageDataUrl || (data.svgCode && data.svgCode.includes('<svg'))) {
        setArtwork({
          title: data.title || cleanPrompt.slice(0, 42),
          caption: data.caption || `${targetStyle} · ${aspectRatio}`,
          svgCode: data.svgCode || buildScenicArtworkSvg(cleanPrompt, targetStyle, 960, 540),
          imageDataUrl: data.imageDataUrl || undefined,
        });
      }
    } catch {
      const dims = getCardDimensions(aspectRatio);
      setArtwork({
        title: cleanPrompt.slice(0, 42),
        caption: `${targetStyle} · ${aspectRatio} Studio Render`,
        svgCode: buildScenicArtworkSvg(cleanPrompt, targetStyle, dims.w, dims.h),
        imageDataUrl: undefined,
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    await runImageGeneration(prompt, style);
  };

  const handleAutoWriteCard = async () => {
    if (isWritingCopy) return;
    const rawCardPrompt = customCardPrompt.trim();
    const resolvedOccasion = rawCardPrompt
      ? extractOccasionFromPrompt(rawCardPrompt, recipientName)
      : occasion.trim() || 'Special Occasion';
    const matchedMeta = inferCardIconAndTheme(rawCardPrompt || resolvedOccasion);

    setIsWritingCopy(true);
    setUniqueNotice('');
    if (rawCardPrompt) {
      setOccasion(resolvedOccasion);
      setThemeId(matchedMeta.themeId);
    }
    const nextCounter = variationCounter + 1;
    setVariationCounter(nextCounter);

    const savedHistory = loadWishHistory().map((h) => h.text);
    const usedWishes = Array.from(
      new Set([
        ...(messageText.trim() ? [messageText.trim()] : []),
        ...sessionUsedWishes,
        ...savedHistory,
      ])
    ).slice(0, 30);

    try {
      const res = await fetch('/api/friday/image-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'message-card',
          occasion: resolvedOccasion,
          recipientName,
          senderName,
          themeId: rawCardPrompt ? matchedMeta.themeId : themeId,
          aspectRatio,
          customPrompt: rawCardPrompt,
          prompt:
            rawCardPrompt ||
            `Write a heartfelt, completely unique ${resolvedOccasion} card${recipientName ? ` for ${recipientName}` : ''}`,
          usedWishes,
          variationSeed: Date.now() + nextCounter * 97,
          forceUnique: true,
        }),
      });
      if (!res.ok) throw new Error('fallback');
      const data = await res.json();
      const finalOccasion = String(data.occasion || resolvedOccasion).trim() || resolvedOccasion;
      const newTitle = String(data.title || '').trim();
      const newMsg = String(data.messageText || '').trim();
      setOccasion(finalOccasion);
      if (newTitle) setHeadline(newTitle);
      if (newMsg) {
        setMessageText(newMsg);
        setSessionUsedWishes((prev) => [newMsg, ...prev].slice(0, 25));
        recordWishHistory([
          {
            occasion: finalOccasion,
            contactName: recipientName.trim() || 'Card Studio',
            text: newMsg,
          },
        ]);
      }
      if (data.themeId && CARD_THEMES.some((t) => t.id === data.themeId)) {
        setThemeId(data.themeId as CardThemeId);
      }
      setUniqueNotice(
        rawCardPrompt
          ? `Fresh unique "${finalOccasion}" card created from your prompt (#${nextCounter}).`
          : `Fresh unique card created (#${nextCounter}) — different from your previous cards.`
      );
    } catch {
      const fallback = buildUniqueFallbackWishes({
        occasion: resolvedOccasion,
        contacts: [
          {
            id: 'card-studio-local',
            name: recipientName.trim() || 'Friend',
            phone: '',
            email: '',
            relation: 'Loved One',
          },
        ],
        channel: 'WHATSAPP',
        senderName,
        usedWishes,
        seed: Date.now() + nextCounter * 131,
      })[0];
      const defaultCopy = buildDefaultCardCopy(resolvedOccasion, recipientName);
      const finalMsg = fallback?.messageText || defaultCopy.messageText;
      setHeadline(fallback?.headline || defaultCopy.headline);
      setMessageText(finalMsg.slice(0, 320));
      setThemeId(rawCardPrompt ? matchedMeta.themeId : fallback?.themeId || themeId);
      setSessionUsedWishes((prev) => [finalMsg, ...prev].slice(0, 25));
      recordWishHistory([
        {
          occasion: resolvedOccasion,
          contactName: recipientName.trim() || 'Card Studio',
          text: finalMsg.slice(0, 320),
        },
      ]);
      setUniqueNotice(`Generated unique "${resolvedOccasion}" card (#${nextCounter}).`);
    } finally {
      setIsWritingCopy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#1e1f20] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-studio-title"
      onClick={onClose}
    >
      <div
        className="bg-[#1e1f20] w-full h-[100dvh] flex flex-col overflow-hidden pt-safe pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#282a2c] flex items-center justify-center">
              <ImageIcon className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 id="image-studio-title" className="text-base font-semibold text-white">
                Friday Image &amp; Card Studio
              </h3>
              <p className="text-xs text-[#8e918f]">
                Create AI artwork &amp; greeting cards · Share or auto-send to any app
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#131314] border border-white/10 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setStudioTab('card')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  studioTab === 'card'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-[#8e918f] hover:text-white'
                }`}
              >
                Message Card
              </button>
              <button
                type="button"
                onClick={() => setStudioTab('image')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  studioTab === 'image'
                    ? 'bg-[#a8c7fa]/20 text-[#a8c7fa]'
                    : 'text-[#8e918f] hover:text-white'
                }`}
              >
                AI Image
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Image Studio"
              className="w-8 h-8 rounded-full bg-[#282a2c] hover:bg-[#37393b] text-[#c4c7c5] flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain mobile-scroll space-y-4 flex-1 min-h-0 min-w-0">
          {studioTab === 'card' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Left: Card Designer Controls */}
              <div className="space-y-3">
                {/* Prompt-first Any Card Generator */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleAutoWriteCard();
                  }}
                  className="p-3 rounded-2xl bg-[#131314] border border-emerald-500/30 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Describe any card you want</span>
                    </label>
                    <span className="text-[10px] text-[#8e918f]">
                      {sessionUsedWishes.length > 0
                        ? `${sessionUsedWishes.length} unique made`
                        : 'Unique every time'}
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={customCardPrompt}
                      onChange={(e) => setCustomCardPrompt(e.target.value)}
                      placeholder="e.g. Make a card for New Year, housewarming, or graduation..."
                      className="flex-1 bg-[#1e1f20] border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2.5 text-xs text-white placeholder-[#7c8085] outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isWritingCopy}
                      className="px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isWritingCopy ? 'animate-spin' : ''}`} />
                      <span>{isWritingCopy ? 'Creating...' : 'Create Card'}</span>
                    </button>
                  </div>
                  {uniqueNotice && (
                    <div className="text-[10px] text-emerald-300 font-medium">{uniqueNotice}</div>
                  )}
                </form>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-[#9aa0a6] mb-1">To (Recipient)</label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="e.g. Mom"
                      className="w-full bg-[#131314] border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#9aa0a6] mb-1">From (Sender)</label>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Your name"
                      className="w-full bg-[#131314] border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                  </div>
                </div>

                {contacts.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    <span className="text-[10px] text-[#8e918f] shrink-0">Contacts:</span>
                    {contacts.slice(0, 6).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setRecipientName(c.name);
                          setRecipientTarget(c.phone || c.email || '');
                        }}
                        className="px-2 py-0.5 rounded-full bg-[#282a2c] hover:bg-[#37393b] text-[10px] text-[#c4c7c5] whitespace-nowrap shrink-0"
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] text-[#9aa0a6] mb-1">Card Headline</label>
                  <input
                    type="text"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Card headline..."
                    className="w-full bg-[#131314] border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] text-[#9aa0a6]">Message</label>
                    <button
                      type="button"
                      onClick={handleAutoWriteCard}
                      disabled={isWritingCopy}
                      className="text-[11px] text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1 font-medium disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isWritingCopy ? 'Writing...' : 'Write Different'}</span>
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Write your heartfelt message..."
                    className="w-full bg-[#131314] border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2 text-xs text-white outline-none resize-none leading-relaxed"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] text-[#9aa0a6]">
                      Theme: <span className="text-white font-medium">{CARD_THEMES.find((t) => t.id === themeId)?.label || 'Styled'}</span>
                    </div>
                    <div className="flex items-center gap-1 bg-[#131314] p-0.5 rounded-xl border border-white/10">
                      {(['1:1', '9:16', '16:9'] as const).map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => setAspectRatio(ratio)}
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-mono transition ${
                            aspectRatio === ratio
                              ? 'bg-[#282a2c] text-white font-semibold'
                              : 'text-[#8e918f] hover:text-white'
                          }`}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {CARD_THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setThemeId(t.id)}
                        title={t.label}
                        aria-label={t.label}
                        style={{ background: t.swatch }}
                        className={`w-7 h-7 rounded-full border-2 transition shadow-md ${
                          themeId === t.id
                            ? 'border-white scale-110 ring-2 ring-emerald-400/50'
                            : 'border-white/20 opacity-85 hover:opacity-100 hover:scale-105'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Live Card Preview */}
              <div className="rounded-2xl overflow-hidden border border-white/10 bg-[#090a0f] flex flex-col justify-between shadow-xl">
                <div
                  className="w-full p-3.5 flex items-center justify-center overflow-hidden min-h-[280px] max-h-[410px] bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.08),transparent_55%)] [&>svg]:max-h-[376px] [&>svg]:w-auto [&>svg]:h-auto [&>svg]:rounded-2xl [&>svg]:shadow-2xl"
                  dangerouslySetInnerHTML={{ __html: sanitizeSvg(liveCardSvg) }}
                />
                <div className="px-3.5 py-2.5 bg-[#15161a] border-t border-white/10 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{activeAsset.title}</div>
                    <div className="text-[11px] text-[#8e918f] truncate">{activeAsset.caption}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onPostImageToChat(
                        activeAsset,
                        `Make a ${occasion} message card${recipientName ? ` for ${recipientName}` : ''}: ${headline}`
                      );
                      onClose();
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 transition"
                  >
                    Post to Chat
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <form onSubmit={handleGenerateImage} className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe the artwork, poster, or visual scene to create..."
                    className="flex-1 bg-[#131314] border border-white/10 focus:border-[#a8c7fa] rounded-2xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-[#8e918f] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isGenerating}
                    className="px-5 py-2.5 rounded-2xl bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{isGenerating ? 'Generating...' : 'Create Image'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] text-[#8e918f] mr-0.5">Try any prompt:</span>
                  {IMAGE_PROMPT_IDEAS.map((idea) => (
                    <button
                      key={idea.label}
                      type="button"
                      disabled={isGenerating}
                      onClick={() => {
                        setPrompt(idea.prompt);
                        setStyle(idea.style);
                        void runImageGeneration(idea.prompt, idea.style);
                      }}
                      className="px-2.5 py-0.5 rounded-full bg-[#131314] border border-white/10 hover:border-[#a8c7fa]/60 text-[10px] text-[#c4c7c5] hover:text-white transition whitespace-nowrap disabled:opacity-50"
                    >
                      {idea.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {STYLES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setStyle(s)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition whitespace-nowrap ${
                          style === s
                            ? 'bg-[#a8c7fa] text-slate-950 font-semibold'
                            : 'bg-[#282a2c] text-[#c4c7c5] hover:bg-[#37393b]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 bg-[#131314] p-1 rounded-xl border border-white/10">
                    {(['16:9', '1:1', '9:16'] as const).map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() => setAspectRatio(ratio)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono transition ${
                          aspectRatio === ratio
                            ? 'bg-[#282a2c] text-white font-semibold'
                            : 'text-[#8e918f] hover:text-white'
                        }`}
                      >
                        {ratio}
                      </button>
                    ))}
                  </div>
                </div>
              </form>

              <div className="rounded-2xl overflow-hidden border border-white/10 bg-[#090a0f] shadow-xl">
                {isGenerating ? (
                  <div className="w-full h-[300px] sm:h-[340px] flex flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_center,rgba(168,199,250,0.12),transparent_65%)]">
                    <RefreshCw className="w-7 h-7 text-[#a8c7fa] animate-spin" />
                    <div className="text-xs font-medium text-[#c4c7c5]">
                      Creating your {style === 'Auto (Best Match)' ? 'AI' : style} image...
                    </div>
                  </div>
                ) : artwork.imageDataUrl ? (
                  <div className="w-full p-2.5 max-h-[380px] flex items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,rgba(168,199,250,0.08),transparent_60%)]">
                    <img
                      src={artwork.imageDataUrl}
                      alt={artwork.title}
                      className="max-h-[355px] w-auto h-auto rounded-xl shadow-2xl object-contain"
                    />
                  </div>
                ) : (
                  <div
                    className="w-full p-2.5 max-h-[360px] flex items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,rgba(168,199,250,0.08),transparent_60%)] [&>svg]:max-h-[340px] [&>svg]:w-auto [&>svg]:h-auto [&>svg]:rounded-xl [&>svg]:shadow-2xl"
                    dangerouslySetInnerHTML={{ __html: sanitizeSvg(artwork.svgCode) }}
                  />
                )}
                <div className="px-4 py-3 bg-[#15161a] border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-white">{artwork.title}</div>
                    <div className="text-xs text-[#8e918f]">{artwork.caption}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onPostImageToChat(activeAsset, `Create image: ${prompt}`);
                      onClose();
                    }}
                    className="px-4 py-1.5 rounded-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs transition whitespace-nowrap"
                  >
                    Post to Chat
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Unified Share / All-App Send / Download / Auto-Send (Single or Multiple) Bar */}
          <div className="rounded-2xl overflow-hidden border border-white/10">
            <ChatCardShareBar
              card={activeAsset}
              contacts={contacts}
              customPrompt={customCardPrompt}
              onScheduleAutoSend={onScheduleAutoSend}
              darkSurface
            />
          </div>
        </div>
      </div>
    </div>
  );
};

// 4. PRICE COMPARE MODAL
export const PriceCompareModal: React.FC<{
  isOpen: boolean;
  initialQuery?: string;
  onClose: () => void;
  onPostComparisonToChat: (query: string) => void;
}> = ({ isOpen, initialQuery = 'iPhone 16 128GB', onClose, onPostComparisonToChat }) => {
  const [query, setQuery] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);

  useEffect(() => {
    if (isOpen && initialQuery && initialQuery.trim()) {
      setQuery(initialQuery.trim());
      setActiveQuery(initialQuery.trim());
    }
  }, [isOpen, initialQuery]);

  if (!isOpen) return null;

  const comp = buildShoppingComparisonData(activeQuery);

  const TRENDING = [
    'iPhone 16 128GB',
    'Samsung Galaxy S25 5G',
    'Apple AirPods Pro 2',
    'Sony WH-1000XM5 Headphones',
    'Amul Taaza Milk & Groceries',
    'ASUS TUF Gaming Laptop RTX 4060',
    'Nothing Phone 3a 5G',
  ];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1e1f20] overflow-hidden">
      <div className="bg-[#1e1f20] w-full h-[100dvh] flex flex-col overflow-hidden pt-safe pb-safe">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#282a2c] flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">
                Friday Multi-Store Price Compare
              </h3>
              <p className="text-xs text-[#8e918f]">
                Google Shopping · Flipkart Assured · Zepto 10-Min (₹ INR)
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

        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain mobile-scroll space-y-4 flex-1 min-h-0 min-w-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim()) setActiveQuery(query.trim());
            }}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2"
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any smartphone, gadget, or daily grocery item..."
              className="flex-1 bg-[#131314] border border-white/10 focus:border-[#a8c7fa] rounded-2xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-[#8e918f] outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-2xl bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs sm:text-sm whitespace-nowrap shrink-0 transition"
            >
              Compare Prices
            </button>
            <button
              type="button"
              onClick={() => {
                onPostComparisonToChat(activeQuery);
                onClose();
              }}
              className="px-3.5 py-2.5 rounded-2xl bg-[#282a2c] hover:bg-[#37393b] text-[#e3e3e3] text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition"
            >
              Post to Chat
            </button>
          </form>

          {/* Trending Product Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {TRENDING.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setQuery(item);
                  setActiveQuery(item);
                }}
                className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 transition ${
                  activeQuery === item
                    ? 'bg-[#a8c7fa] text-slate-950 font-semibold'
                    : 'bg-[#282a2c] hover:bg-[#37393b] text-[#c4c7c5]'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          {/* Product Summary Banner */}
          <div className="p-4 rounded-2xl bg-[#131314] border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[#8e918f]">
                {comp.category} · MRP {formatINR(comp.mrp)}
              </div>
              <h4 className="text-base sm:text-lg font-bold text-white mt-0.5">{comp.title}</h4>
            </div>
            <div className="text-right">
              <div className="text-xs text-emerald-400 font-medium">
                Best Price on {comp.bestStore.name}
              </div>
              <div className="text-xl font-bold text-white tabular-nums">
                {formatINR(comp.minPrice)}
              </div>
            </div>
          </div>

          {/* 3 Store Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {comp.stores.map((st) => (
              <div
                key={st.id}
                className={`rounded-2xl p-4 border flex flex-col justify-between gap-4 ${
                  st.isLowest
                    ? 'border-emerald-500/40 bg-emerald-950/15'
                    : 'border-white/10 bg-[#16171a]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">
                      {st.icon} {st.name}
                    </span>
                    <span className="text-[10px] font-mono uppercase text-[#a8c7fa]">
                      {st.badge}
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">
                    {formatINR(st.price)}
                  </div>
                  <div className="text-xs text-[#c4c7c5]">{st.delivery}</div>
                  <div className="text-xs text-[#8e918f]">{st.subtitle}</div>
                </div>

                <a
                  href={st.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full py-2.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition ${st.btnClass}`}
                >
                  <span>Open {st.shortName}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// 5. CONNECTED APPS & SMART CONTACTS MODAL
export const ConnectedAppsModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  contacts: SmartContact[];
  onAddContact: (c: Omit<SmartContact, 'id'>) => void;
  onUpdateContact?: (id: string, updated: Omit<SmartContact, 'id'>) => void;
  onDeleteContact: (id: string) => void;
  onTriggerAppPrompt: (prompt: string) => void;
  customApps?: CustomOsApp[];
  onAddCustomApp?: (app: Omit<CustomOsApp, 'id' | 'createdAt'>) => void;
  onUpdateCustomApp?: (id: string, app: Omit<CustomOsApp, 'id' | 'createdAt'>) => void;
  onDeleteCustomApp?: (id: string) => void;
  onTogglePinCustomApp?: (id: string) => void;
  onMoveCustomApp?: (id: string, direction: 'up' | 'down') => void;
}> = ({
  isOpen,
  onClose,
  contacts,
  onAddContact,
  onUpdateContact,
  onDeleteContact,
  onTriggerAppPrompt,
  customApps,
  onAddCustomApp,
  onUpdateCustomApp,
  onDeleteCustomApp,
  onTogglePinCustomApp,
  onMoveCustomApp,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [relation, setRelation] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRelation, setEditRelation] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [sentMap, setSentMap] = useState<Record<string, boolean>>({});

  // Custom OS Bridge apps state (supports controlled props or standalone fallback)
  const [localCustomApps, setLocalCustomApps] = useState<CustomOsApp[]>(() =>
    loadCustomOsAppsLocal()
  );
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [editingCustomAppId, setEditingCustomAppId] = useState<string | null>(null);
  const [customAppName, setCustomAppName] = useState('');
  const [customAppSub, setCustomAppSub] = useState('');
  const [customAppIcon, setCustomAppIcon] = useState('🔗');
  const [customAppIconUrl, setCustomAppIconUrl] = useState('');
  const [customAppPinned, setCustomAppPinned] = useState(false);
  const [customAppLaunchType, setCustomAppLaunchType] =
    useState<CustomOsAppLaunchType>('url');
  const [customAppTarget, setCustomAppTarget] = useState('');
  const [customAppError, setCustomAppError] = useState('');
  const [bridgeNotice, setBridgeNotice] = useState<{
    text: string;
    tone: 'ok' | 'err';
  } | null>(null);

  if (!isOpen) return null;

  const activeCustomApps = customApps ?? localCustomApps;

  const showNotice = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setBridgeNotice({ text, tone });
    window.setTimeout(() => {
      setBridgeNotice((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  };

  const resetCustomAppForm = () => {
    setShowCustomForm(false);
    setEditingCustomAppId(null);
    setCustomAppName('');
    setCustomAppSub('');
    setCustomAppIcon('🔗');
    setCustomAppIconUrl('');
    setCustomAppPinned(false);
    setCustomAppLaunchType('url');
    setCustomAppTarget('');
    setCustomAppError('');
  };

  const openAddCustomApp = () => {
    resetCustomAppForm();
    setShowCustomForm(true);
  };

  const openEditCustomApp = (app: CustomOsApp) => {
    setEditingCustomAppId(app.id);
    setCustomAppName(app.name);
    setCustomAppSub(app.subtitle || '');
    setCustomAppIcon(app.icon || '🔗');
    setCustomAppIconUrl(app.iconUrl || '');
    setCustomAppPinned(Boolean(app.pinned));
    setCustomAppLaunchType(app.launchType);
    setCustomAppTarget(app.target);
    setCustomAppError('');
    setShowCustomForm(true);
  };

  const applyCustomTemplate = (tpl: (typeof CUSTOM_APP_TEMPLATES)[number]) => {
    setCustomAppName(tpl.name);
    setCustomAppSub(tpl.subtitle);
    setCustomAppIcon(tpl.icon);
    setCustomAppLaunchType(tpl.launchType);
    setCustomAppTarget(tpl.target);
    setCustomAppError('');
  };

  const handleSaveCustomApp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = customAppName.trim();
    const rawTarget = customAppTarget.trim();
    if (!cleanName) {
      setCustomAppError('Please enter an app name.');
      return;
    }
    if (!rawTarget) {
      setCustomAppError(
        customAppLaunchType === 'url'
          ? 'Please enter a website URL or app link (e.g. https://app.slack.com or slack://).'
          : 'Please enter the prompt Friday should run.'
      );
      return;
    }

    let finalTarget = rawTarget;
    if (customAppLaunchType === 'url') {
      const validated = validateCustomAppTargetUrl(rawTarget);
      if (!validated) {
        setCustomAppError(
          'Enter a valid web link (https://...) or safe app link (e.g. slack://, notion://, tg://, tel:).'
        );
        return;
      }
      finalTarget = validated;
    }

    let safeIconUrl: string | undefined;
    if (customAppIconUrl.trim()) {
      const checkedIcon = validateCustomIconUrl(customAppIconUrl);
      if (!checkedIcon) {
        setCustomAppError('Custom icon URL must start with https://');
        return;
      }
      safeIconUrl = checkedIcon;
    }

    const payload: Omit<CustomOsApp, 'id' | 'createdAt'> = {
      name: cleanName.slice(0, 48),
      subtitle:
        customAppSub.trim().slice(0, 60) ||
        (customAppLaunchType === 'url' ? 'Custom OS Bridge' : 'Custom Friday Prompt'),
      icon: customAppIcon.trim().slice(0, 8) || (customAppLaunchType === 'prompt' ? '⚡' : '🔗'),
      ...(safeIconUrl ? { iconUrl: safeIconUrl } : {}),
      ...(customAppPinned ? { pinned: true } : {}),
      launchType: customAppLaunchType,
      target: finalTarget,
    };

    if (editingCustomAppId) {
      if (onUpdateCustomApp) {
        onUpdateCustomApp(editingCustomAppId, payload);
      } else {
        setLocalCustomApps((prev) => {
          const next = prev.map((a) =>
            a.id === editingCustomAppId ? { ...a, ...payload } : a
          );
          saveCustomOsAppsLocal(next);
          return next;
        });
      }
      showNotice(`Updated ${payload.name} in OS Bridge.`);
    } else {
      if (onAddCustomApp) {
        onAddCustomApp(payload);
      } else {
        const created: CustomOsApp = {
          ...payload,
          id: `capp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          createdAt: new Date().toISOString(),
        };
        setLocalCustomApps((prev) => {
          const next = [created, ...prev];
          saveCustomOsAppsLocal(next);
          return next;
        });
      }
      showNotice(`Added ${payload.name} to OS Bridge.`);
    }

    resetCustomAppForm();
  };

  const handleRemoveCustomApp = (app: CustomOsApp) => {
    if (onDeleteCustomApp) {
      onDeleteCustomApp(app.id);
    } else {
      setLocalCustomApps((prev) => {
        const next = prev.filter((a) => a.id !== app.id);
        saveCustomOsAppsLocal(next);
        return next;
      });
    }
    if (editingCustomAppId === app.id) {
      resetCustomAppForm();
    }
    showNotice(`Removed ${app.name}.`);
  };

  const handleLaunchCustomApp = (app: CustomOsApp) => {
    if (app.launchType === 'prompt') {
      onClose();
      onTriggerAppPrompt(app.target);
      return;
    }
    const result = launchCustomOsApp(app);
    if (result.launched) {
      showNotice(`Opening ${app.name}...`);
    } else {
      showNotice(result.error || `Could not open ${app.name}.`, 'err');
    }
  };

  const handleTogglePin = (app: CustomOsApp) => {
    if (onTogglePinCustomApp) {
      onTogglePinCustomApp(app.id);
    } else {
      setLocalCustomApps((prev) => {
        const next = prev.map((a) => (a.id === app.id ? { ...a, pinned: !a.pinned } : a));
        saveCustomOsAppsLocal(next);
        return next;
      });
    }
  };

  const handleMoveApp = (app: CustomOsApp, direction: 'up' | 'down') => {
    if (onMoveCustomApp) {
      onMoveCustomApp(app.id, direction);
    } else {
      setLocalCustomApps((prev) => {
        const idx = prev.findIndex((a) => a.id === app.id);
        if (idx === -1) return prev;
        const swap = direction === 'up' ? idx - 1 : idx + 1;
        if (swap < 0 || swap >= prev.length) return prev;
        const next = [...prev];
        [next[idx], next[swap]] = [next[swap], next[idx]];
        saveCustomOsAppsLocal(next);
        return next;
      });
    }
  };

  const startEditContact = (c: SmartContact) => {
    setEditingId(c.id);
    setEditName(c.name || '');
    setEditPhone(c.phone || '');
    setEditEmail(c.email || '');
    setEditRelation(c.relation || '');
  };

  const cancelEditContact = () => {
    setEditingId(null);
    setEditName('');
    setEditPhone('');
    setEditEmail('');
    setEditRelation('');
  };

  const handleSaveEditContact = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editName.trim() || !editPhone.trim()) return;
    onUpdateContact?.(id, {
      name: editName.trim(),
      phone: editPhone.trim(),
      email: editEmail.trim(),
      relation: editRelation.trim() || 'Contact',
    });
    cancelEditContact();
  };

  const selectedContacts = contacts.filter((c) => selectedIds.includes(c.id));
  const allChecked = contacts.length > 0 && selectedContacts.length === contacts.length;

  const toggleContact = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (allChecked) {
      setSelectedIds([]);
    } else {
      setSelectedIds(contacts.map((c) => c.id));
    }
  };

  const APPS = [
    {
      name: 'Multi-Send',
      sub: 'Same Message to All',
      icon: '📢',
      prompt: 'Write a warm heartfelt message and send the same message to all my contacts',
    },
    {
      name: 'Instagram',
      sub: 'Personal Photos & Chat Reply',
      icon: '📸',
      prompt: 'Create a warm Instagram post, photo caption, and Reel idea for a weekend family memory',
    },
    {
      name: 'WhatsApp',
      sub: 'Direct Chat Bridge',
      icon: '💬',
      prompt: 'Send a WhatsApp message to Mom saying Hope you are having a lovely day! Let us talk tonight.',
    },
    {
      name: 'Phone Dialer',
      sub: 'Native Voice Call',
      icon: '📞',
      prompt: 'Call Mom right now',
    },
    {
      name: 'YouTube',
      sub: 'Inline Media Player',
      icon: '▶️',
      prompt: 'Play relaxing acoustic evening music on YouTube',
    },
    {
      name: 'Google Maps',
      sub: 'Navigation & Grounding',
      icon: '🗺️',
      prompt: 'Navigate to Bengaluru International Airport on Google Maps',
    },
    {
      name: 'Spotify',
      sub: 'Music & Podcasts',
      icon: '🎵',
      prompt: 'Play calm morning instrumental playlist on Spotify',
    },
    {
      name: 'Gmail / Mail',
      sub: 'Draft & Compose',
      icon: '📧',
      prompt: 'Draft a warm personal email to Mom wishing her a wonderful week ahead',
    },
  ];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    onAddContact({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      relation: relation.trim() || 'Contact',
    });
    setName('');
    setPhone('');
    setEmail('');
    setRelation('');
  };

  const broadcastPhones = selectedContacts
    .map((c) => (c.phone || '').replace(/[^\d+]/g, ''))
    .filter(Boolean);
  const broadcastEmails = selectedContacts
    .map((c) => (c.email || '').trim())
    .filter(Boolean);
  const effectiveMsg =
    broadcastMessage.trim() || 'Hi everyone! Hope you are having a wonderful day. Sending warm wishes your way! ✨';
  const groupSmsHref = `sms:${broadcastPhones.join(',')}?body=${encodeURIComponent(effectiveMsg)}`;
  const groupMailtoHref = `mailto:${broadcastEmails.join(',')}?subject=${encodeURIComponent(
    'Message from Friday AI'
  )}&body=${encodeURIComponent(effectiveMsg)}`;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1e1f20] overflow-hidden">
      <div className="bg-[#1e1f20] w-full h-[100dvh] flex flex-col overflow-hidden pt-safe pb-safe">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#282a2c] flex items-center justify-center">
              <LayoutGrid className="w-5 h-5 text-[#a8c7fa]" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Connected Apps & Smart Contacts</h3>
              <p className="text-xs text-[#8e918f]">
                Hands-free OS App Bridges, voice contact resolution & multi-contact broadcast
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

        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain mobile-scroll space-y-5 flex-1 min-h-0 min-w-0">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-medium text-[#8e918f]">
                Click any Connected App to launch via Friday
              </h4>
              <button
                type="button"
                onClick={showCustomForm ? resetCustomAppForm : openAddCustomApp}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition ${
                  showCustomForm
                    ? 'bg-[#282a2c] text-[#e3e3e3] border-white/15 hover:bg-[#35373a]'
                    : 'bg-[#a8c7fa] text-slate-950 border-[#a8c7fa] hover:bg-[#8ab4f8]'
                }`}
              >
                {showCustomForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{showCustomForm ? 'Close Form' : 'Add Custom App'}</span>
              </button>
            </div>

            {bridgeNotice && (
              <div
                className={`px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-2 ${
                  bridgeNotice.tone === 'err'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                }`}
              >
                {bridgeNotice.tone === 'ok' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                <span>{bridgeNotice.text}</span>
              </div>
            )}

            {showCustomForm && (
              <form
                onSubmit={handleSaveCustomApp}
                className="p-4 rounded-2xl bg-[#141518] border border-[#a8c7fa]/40 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Link2 className="w-3.5 h-3.5 text-[#a8c7fa]" />
                    <span>
                      {editingCustomAppId ? 'Edit Custom OS Bridge App' : 'Add Custom OS Bridge App'}
                    </span>
                  </div>
                  <div className="inline-flex rounded-full bg-[#1e1f20] p-0.5 border border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomAppLaunchType('url');
                        setCustomAppError('');
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
                        customAppLaunchType === 'url'
                          ? 'bg-[#a8c7fa] text-slate-950'
                          : 'text-[#c4c7c5] hover:text-white'
                      }`}
                    >
                      Open App / URL
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomAppLaunchType('prompt');
                        setCustomAppError('');
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
                        customAppLaunchType === 'prompt'
                          ? 'bg-[#a8c7fa] text-slate-950'
                          : 'text-[#c4c7c5] hover:text-white'
                      }`}
                    >
                      Friday Prompt
                    </button>
                  </div>
                </div>

                {!editingCustomAppId && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#8e918f] mr-1">Quick add:</span>
                    {CUSTOM_APP_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.name}
                        type="button"
                        onClick={() => applyCustomTemplate(tpl)}
                        className="px-2 py-1 rounded-lg bg-[#1e1f20] hover:bg-[#2a2c30] border border-white/10 text-[11px] text-[#e3e3e3] inline-flex items-center gap-1 transition"
                      >
                        <span>{tpl.icon}</span>
                        <span>{tpl.name}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={customAppName}
                    onChange={(e) => {
                      setCustomAppName(e.target.value);
                      if (customAppError) setCustomAppError('');
                    }}
                    placeholder="App Name (e.g. Notion, Slack, Swiggy)"
                    aria-label="Custom app name"
                    className="bg-[#1e1f20] border border-white/10 focus:border-[#a8c7fa] rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={customAppSub}
                    onChange={(e) => setCustomAppSub(e.target.value)}
                    placeholder="Short Label (e.g. Work Chat, Notes)"
                    aria-label="Custom app label"
                    className="bg-[#1e1f20] border border-white/10 focus:border-[#a8c7fa] rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                </div>

                {customAppLaunchType === 'url' ? (
                  <div className="space-y-1">
                    <div className="relative">
                      <Globe className="w-3.5 h-3.5 text-[#8e918f] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={customAppTarget}
                        onChange={(e) => {
                          setCustomAppTarget(e.target.value);
                          if (customAppError) setCustomAppError('');
                        }}
                        placeholder="https://app.slack.com  or  slack://  or  notion://"
                        aria-label="Custom app URL or deep link"
                        className="w-full bg-[#1e1f20] border border-white/10 focus:border-[#a8c7fa] rounded-xl pl-8 pr-3 py-2 text-xs text-white outline-none font-mono"
                      />
                    </div>
                    <p className="text-[11px] text-[#8e918f]">
                      Supports web links (<span className="text-[#c4c7c5]">https://...</span>) and native OS app links (<span className="text-[#c4c7c5]">slack://</span>, <span className="text-[#c4c7c5]">notion://</span>, <span className="text-[#c4c7c5]">tg://</span>, <span className="text-[#c4c7c5]">tel:</span>, <span className="text-[#c4c7c5]">mailto:</span>). You can also say <span className="text-[#c4c7c5]">"open {customAppName.trim() || 'App'}"</span> in chat.
                    </p>
                  </div>
                ) : (
                  <textarea
                    rows={2}
                    value={customAppTarget}
                    onChange={(e) => {
                      setCustomAppTarget(e.target.value);
                      if (customAppError) setCustomAppError('');
                    }}
                    placeholder="Command to send to Friday (e.g. Summarize my top tech headlines today)"
                    aria-label="Custom app Friday prompt"
                    className="w-full bg-[#1e1f20] border border-white/10 focus:border-[#a8c7fa] rounded-xl px-3 py-2 text-xs text-white outline-none resize-y"
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[11px] text-[#8e918f] mr-1">Icon:</span>
                    {CUSTOM_APP_ICON_PRESETS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setCustomAppIcon(emoji)}
                        className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center border transition ${
                          customAppIcon === emoji
                            ? 'bg-[#a8c7fa]/20 border-[#a8c7fa]'
                            : 'bg-[#1e1f20] border-white/10 hover:bg-[#2a2c30]'
                        }`}
                        aria-label={`Choose icon ${emoji}`}
                      >
                        {emoji}
                      </button>
                    ))}
                    <input
                      type="text"
                      value={customAppIcon}
                      onChange={(e) => setCustomAppIcon(e.target.value.slice(0, 4))}
                      aria-label="Custom icon emoji"
                      title="Type any emoji"
                      className="w-9 h-7 text-center bg-[#1e1f20] border border-white/10 focus:border-[#a8c7fa] rounded-lg text-xs text-white outline-none"
                    />
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-xs text-[#c4c7c5] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customAppPinned}
                      onChange={(e) => setCustomAppPinned(e.target.checked)}
                      className="accent-amber-400"
                    />
                    <span>Pin to Home</span>
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={resetCustomAppForm}
                      className="px-3 py-1.5 rounded-xl bg-[#282a2c] hover:bg-[#35373a] text-xs text-[#e3e3e3] transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-xl bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs inline-flex items-center gap-1 transition"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{editingCustomAppId ? 'Save App' : 'Add to Bridge'}</span>
                    </button>
                  </div>
                </div>

                <input
                  type="url"
                  value={customAppIconUrl}
                  onChange={(e) => {
                    setCustomAppIconUrl(e.target.value);
                    if (customAppError) setCustomAppError('');
                  }}
                  placeholder="Optional custom brand icon URL (https://...png/svg)"
                  aria-label="Custom icon image URL"
                  className="w-full bg-[#1e1f20] border border-white/10 focus:border-[#a8c7fa] rounded-xl px-3 py-1.5 text-[11px] text-white outline-none font-mono"
                />

                {customAppError && (
                  <p className="text-xs text-rose-300 font-medium">{customAppError}</p>
                )}
              </form>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {APPS.map((app) => (
                <button
                  key={app.name}
                  type="button"
                  onClick={() => {
                    onClose();
                    onTriggerAppPrompt(app.prompt);
                  }}
                  className="p-3.5 rounded-2xl bg-[#141518] hover:bg-[#25272c] border border-white/10 text-left flex items-center gap-3 transition"
                >
                  <span className="text-xl">{app.icon}</span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-white truncate">
                      {app.name}
                    </div>
                    <div className="text-[11px] text-[#8e918f] truncate">{app.sub}</div>
                  </div>
                </button>
              ))}

              {activeCustomApps.map((app, idx) => (
                <div
                  key={app.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleLaunchCustomApp(app)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleLaunchCustomApp(app);
                    }
                  }}
                  className={`group p-3.5 rounded-2xl bg-[#141518] hover:bg-[#20242c] border text-left flex flex-col justify-between gap-2 cursor-pointer transition ${
                    app.pinned
                      ? 'border-amber-300/45 hover:border-amber-300/70'
                      : 'border-[#a8c7fa]/25 hover:border-[#a8c7fa]/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {app.iconUrl ? (
                      <img
                        src={app.iconUrl}
                        alt={app.name}
                        className="w-7 h-7 rounded-lg object-cover shrink-0 bg-[#1e1f20]"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <span className="text-xl shrink-0">{app.icon}</span>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-white truncate flex items-center gap-1">
                        <span className="truncate">{app.name}</span>
                        {app.launchType === 'url' && (
                          <ExternalLink className="w-3 h-3 text-[#a8c7fa] shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-[#8e918f] truncate">
                        {app.subtitle ||
                          (app.launchType === 'url' ? 'Custom OS Bridge' : 'Custom Prompt')}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-0.5 pt-1 border-t border-white/5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePin(app);
                      }}
                      aria-label={app.pinned ? `Unpin ${app.name}` : `Pin ${app.name}`}
                      title={app.pinned ? 'Unpin from Home' : 'Pin to Home'}
                      className={`p-1 rounded-lg transition ${
                        app.pinned ? 'text-amber-300' : 'text-[#8e918f] hover:text-amber-300'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${app.pinned ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveApp(app, 'up');
                      }}
                      aria-label={`Move ${app.name} up`}
                      title="Move earlier"
                      className="p-1 rounded-lg text-[#8e918f] hover:text-white disabled:opacity-25 transition"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeCustomApps.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveApp(app, 'down');
                      }}
                      aria-label={`Move ${app.name} down`}
                      title="Move later"
                      className="p-1 rounded-lg text-[#8e918f] hover:text-white disabled:opacity-25 transition"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditCustomApp(app);
                      }}
                      aria-label={`Edit ${app.name}`}
                      title="Edit custom app"
                      className="p-1 rounded-lg text-[#8e918f] hover:text-[#a8c7fa] hover:bg-white/5 transition"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveCustomApp(app);
                      }}
                      aria-label={`Delete ${app.name}`}
                      title="Remove custom app"
                      className="p-1 rounded-lg text-[#8e918f] hover:text-rose-400 hover:bg-white/5 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Smart Contact Book + Multi-Send Broadcast */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-medium text-[#8e918f]">
                Smart Contacts — Select multiple contacts to send the exact same message at once
              </h4>
              <button
                type="button"
                onClick={toggleSelectAll}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                  allChecked
                    ? 'bg-[#a8c7fa] text-slate-950 border-[#a8c7fa]'
                    : 'bg-[#282a2c] text-[#a8c7fa] border-white/10 hover:bg-[#343639]'
                }`}
              >
                {allChecked ? `Deselect All (${contacts.length})` : `Select All (${contacts.length})`}
              </button>
            </div>

            <div className="space-y-2">
              {contacts.map((c) => {
                const isChecked = selectedIds.includes(c.id);
                const isEditing = editingId === c.id;
                if (isEditing) {
                  return (
                    <form
                      key={c.id}
                      onSubmit={(e) => handleSaveEditContact(e, c.id)}
                      onClick={(e) => e.stopPropagation()}
                      className="p-3 rounded-2xl bg-[#181c26] border border-[#a8c7fa]/50 space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Name"
                          aria-label="Edit contact name"
                          className="bg-[#111318] border border-white/15 focus:border-[#a8c7fa] rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                        />
                        <input
                          type="text"
                          required
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          placeholder="Phone (+91...)"
                          aria-label="Edit contact phone"
                          className="bg-[#111318] border border-white/15 focus:border-[#a8c7fa] rounded-xl px-3 py-1.5 text-xs text-white outline-none font-mono"
                        />
                        <input
                          type="email"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          placeholder="Email (optional)"
                          aria-label="Edit contact email"
                          className="bg-[#111318] border border-white/15 focus:border-[#a8c7fa] rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                        />
                        <input
                          type="text"
                          value={editRelation}
                          onChange={(e) => setEditRelation(e.target.value)}
                          placeholder="Relation (e.g. Family, Friend)"
                          aria-label="Edit contact relation"
                          className="bg-[#111318] border border-white/15 focus:border-[#a8c7fa] rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={cancelEditContact}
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
                    key={c.id}
                    onClick={() => toggleContact(c.id)}
                    className={`px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer transition ${
                      isChecked
                        ? 'bg-[#1c2333] border-[#a8c7fa]/50'
                        : 'bg-[#141518] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleContact(c.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-4 h-4 rounded accent-[#a8c7fa] shrink-0"
                      />
                      <div className="min-w-0 truncate">
                        <span className="text-sm font-semibold text-white">{c.name}</span>
                        {c.relation && (
                          <span className="text-[11px] text-[#a8c7fa] ml-2">{c.relation}</span>
                        )}
                        <span className="text-xs text-[#8e918f] ml-2 font-mono">{c.phone}</span>
                        {c.email && <span className="text-xs text-[#8e918f] ml-2">· {c.email}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startEditContact(c);
                        }}
                        aria-label={`Edit ${c.name}`}
                        title="Edit contact information"
                        className="p-1.5 rounded-lg text-[#8e918f] hover:text-[#a8c7fa] transition"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteContact(c.id);
                        }}
                        aria-label={`Delete ${c.name}`}
                        title="Delete contact"
                        className="p-1.5 rounded-lg text-[#8e918f] hover:text-rose-400 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Inline Multi-Recipient Same-Message Broadcast Composer */}
            {selectedContacts.length > 0 && (
              <div className="p-4 rounded-2xl bg-[#141821] border border-[#a8c7fa]/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#a8c7fa] flex items-center gap-1.5">
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      Send Same Message to {selectedContacts.length}{' '}
                      {selectedContacts.length === 1 ? 'Contact' : 'Contacts'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const names = selectedContacts.map((c) => c.name).join(', ');
                      onClose();
                      onTriggerAppPrompt(
                        broadcastMessage.trim()
                          ? `Send the same message to ${names} saying: ${broadcastMessage.trim()}`
                          : `Write a beautiful heartfelt message and send the same message to ${names}`
                      );
                    }}
                    className="px-2.5 py-1 rounded-full bg-[#252a38] hover:bg-[#31384a] text-[11px] font-medium text-[#a8c7fa] flex items-center gap-1 transition"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Craft with Friday Writer</span>
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder={`Type one message to send to ${selectedContacts.map((c) => c.name).join(', ')}...`}
                  className="w-full bg-[#0f1116] border border-white/10 focus:border-[#a8c7fa] rounded-xl px-3 py-2 text-xs sm:text-sm text-white outline-none resize-y"
                />

                <div className="flex flex-wrap items-center gap-2">
                  {broadcastPhones.length > 0 && (
                    <a
                      href={groupSmsHref}
                      className="px-3.5 py-2 rounded-full bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Same SMS to All ({broadcastPhones.length})</span>
                    </a>
                  )}
                  {broadcastEmails.length > 0 && (
                    <a
                      href={groupMailtoHref}
                      className="px-3.5 py-2 rounded-full bg-rose-500 hover:bg-rose-400 text-white font-semibold text-xs flex items-center gap-1.5 transition"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Same Email to All ({broadcastEmails.length})</span>
                    </a>
                  )}
                </div>

                {/* Per-Contact 1-Tap WhatsApp Queue */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                  <span className="text-[11px] text-[#8e918f] mr-1">WhatsApp 1-tap:</span>
                  {selectedContacts.map((c) => {
                    const waNum = (c.phone || '').replace(/[^\d]/g, '');
                    if (!waNum) return null;
                    const done = Boolean(sentMap[c.id]);
                    return (
                      <a
                        key={c.id}
                        href={`https://wa.me/${waNum}?text=${encodeURIComponent(effectiveMsg)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setSentMap((prev) => ({ ...prev, [c.id]: true }))}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                          done
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                        }`}
                      >
                        {done && <CheckCircle2 className="w-3 h-3" />}
                        <span>{done ? `${c.name} ✓` : c.name}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            <form
              onSubmit={handleAdd}
              className="p-3 rounded-2xl bg-[#141518] border border-white/10 grid grid-cols-1 sm:grid-cols-5 gap-2"
            >
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name (e.g. Priya)"
                className="bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone (+91...)"
                className="bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (optional)"
                className="bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
              <input
                type="text"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                placeholder="Relation (Family)"
                className="bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
              <button
                type="submit"
                className="bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold rounded-xl px-3 py-2 text-xs flex items-center justify-center gap-1.5 transition"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Contact</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
