import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  Check,
  Download,
  Instagram,
  Mail,
  MessageCircle,
  MessageSquare,
  Plus,
  Send,
  Share2,
  Sparkles,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import type { ScheduleItem, SmartContact } from '../data/fridayData';
import { computeScheduledAtUtc } from '../data/fridayData';
import {
  downloadCardPng,
  downloadCardSvg,
  resolveCardImageForAutoSend,
  sendCardToSpecificApp,
  shareCardToAllApps,
  type ShareTargetApp,
} from '../lib/cardExport';
import {
  buildUniqueFallbackWishes,
  loadWishHistory,
  recordWishHistory,
} from '../lib/personalMemoryEngine';
import { buildMessageCardSvg, type CardThemeId } from '../server/messageCardEngine';

export interface CardAssetPayload {
  title: string;
  caption: string;
  svgCode: string;
  imageDataUrl?: string;
  kind?: 'image' | 'message-card';
  messageText?: string;
  occasion?: string;
  recipientName?: string;
  recipientTarget?: string;
  themeId?: string;
  aspectRatio?: '1:1' | '9:16' | '16:9';
  style?: string;
  senderName?: string;
}

interface ChatCardShareBarProps {
  card: CardAssetPayload;
  contacts: SmartContact[];
  customPrompt?: string;
  onEditInStudio?: (card: CardAssetPayload) => void;
  onScheduleAutoSend?: (item: Omit<ScheduleItem, 'id' | 'completed'>) => Promise<void> | void;
  onOpenAllContactsBlast?: (occasion?: string) => void;
  compact?: boolean;
  darkSurface?: boolean;
}

export const ChatCardShareBar: React.FC<ChatCardShareBarProps> = ({
  card,
  contacts,
  customPrompt = '',
  onEditInStudio,
  onScheduleAutoSend,
  onOpenAllContactsBlast,
  compact = false,
  darkSurface = false,
}) => {
  const [statusNote, setStatusNote] = useState<string>('');
  const [statusIsError, setStatusIsError] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [sendMode, setSendMode] = useState<'single' | 'multiple'>('single');
  const [recipientName, setRecipientName] = useState(card.recipientName || '');
  const [recipientTarget, setRecipientTarget] = useState(card.recipientTarget || '');
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>(() =>
    contacts.map((c) => c.id)
  );
  const [extraRecipients, setExtraRecipients] = useState<SmartContact[]>([]);
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonTarget, setNewPersonTarget] = useState('');
  const [uniquePerPerson, setUniquePerPerson] = useState<boolean>(card.kind !== 'image');
  const [channel, setChannel] = useState<'WHATSAPP' | 'SMS' | 'EMAIL'>('WHATSAPP');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState(() => {
    const d = new Date(Date.now() + 5 * 60 * 1000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [messageText, setMessageText] = useState(
    card.messageText || `${card.title} — ${card.caption}`
  );
  const [isArming, setIsArming] = useState(false);
  const [armProgress, setArmProgress] = useState('');

  useEffect(() => {
    const nextMsg = (card.messageText || `${card.title} — ${card.caption}`).trim();
    if (nextMsg) setMessageText(nextMsg);
  }, [card.messageText, card.title, card.caption]);

  useEffect(() => {
    setUniquePerPerson(card.kind !== 'image');
  }, [card.kind]);

  useEffect(() => {
    if (contacts.length > 0 && selectedContactIds.length === 0) {
      setSelectedContactIds(contacts.map((c) => c.id));
    }
  }, [contacts.length]);

  const allAvailableContacts: SmartContact[] = [...contacts, ...extraRecipients];
  const selectedMultiRecipients = allAvailableContacts.filter((c) =>
    selectedContactIds.includes(c.id)
  );

  const shareText = (card.messageText || messageText || card.title).trim();

  const flashStatus = (msg: string, isError = false) => {
    setStatusIsError(isError);
    setStatusNote(msg);
    setTimeout(() => {
      setStatusNote((prev) => (prev === msg ? '' : prev));
    }, isError ? 7000 : 4500);
  };

  const toggleMultiContact = (id: string) => {
    setSelectedContactIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddExtraPerson = () => {
    const cleanName = newPersonName.trim();
    const cleanTarget = newPersonTarget.trim();
    if (!cleanName) return;
    const isEmail = cleanTarget.includes('@');
    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const person: SmartContact = {
      id,
      name: cleanName,
      phone: isEmail ? '' : cleanTarget,
      email: isEmail ? cleanTarget : '',
      relation: 'Friend / Family',
    };
    setExtraRecipients((prev) => [...prev, person]);
    setSelectedContactIds((prev) => [...prev, id]);
    setNewPersonName('');
    setNewPersonTarget('');
  };

  const handleShareAll = async () => {
    const res = await shareCardToAllApps({
      title: card.title,
      message: shareText,
      svgCode: card.svgCode,
      imageDataUrl: card.imageDataUrl,
      occasion: card.occasion,
      senderName: card.senderName,
      themeId: card.themeId,
    });
    flashStatus(res.status);
  };

  const handleSendApp = async (app: ShareTargetApp) => {
    const note = await sendCardToSpecificApp(app, {
      title: card.title,
      message: shareText,
      svgCode: card.svgCode,
      imageDataUrl: card.imageDataUrl,
      recipientTarget: recipientTarget || card.recipientTarget,
      occasion: card.occasion,
      senderName: card.senderName,
      themeId: card.themeId,
    });
    flashStatus(note);
  };

  const handleArmAutoSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onScheduleAutoSend) return;

    const tzOffset = new Date().getTimezoneOffset();
    const timing = computeScheduledAtUtc(date, time, tzOffset);
    const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    });

    if (sendMode === 'multiple') {
      if (selectedMultiRecipients.length === 0) {
        flashStatus('Select or add at least 1 person to auto-send.');
        return;
      }
      setIsArming(true);
      setArmProgress(`Preparing ${selectedMultiRecipients.length} card(s)...`);
      try {
        const occasionLabel = (card.occasion || card.title || 'Special Occasion').trim();
        const usedWishes = loadWishHistory().map((h) => h.text);
        let batchWishes: Array<{
          contactId: string;
          name: string;
          target: string;
          headline: string;
          messageText: string;
          themeId: CardThemeId;
        }> = [];

        if (uniquePerPerson && card.kind !== 'image') {
          try {
            const res = await fetch('/api/friday/generate-unique-wishes', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                occasion: occasionLabel,
                occasionDetails: customPrompt.trim(),
                dateLabel,
                channel,
                tone: customPrompt.trim() ? 'Follow custom prompt warmly' : 'Warm & heartfelt',
                senderName: card.senderName || '',
                usedWishes,
                contacts: selectedMultiRecipients.map((c) => ({
                  id: c.id,
                  name: c.name,
                  phone: c.phone || '',
                  email: c.email || '',
                  relation: c.relation || 'Friend / Family',
                })),
              }),
            });
            if (res.ok) {
              const data = await res.json();
              if (Array.isArray(data?.wishes) && data.wishes.length > 0) {
                batchWishes = data.wishes;
              }
            }
          } catch {
            // Fall through to deterministic unique fallback
          }

          if (batchWishes.length === 0) {
            batchWishes = buildUniqueFallbackWishes({
              occasion: occasionLabel,
              contacts: selectedMultiRecipients,
              channel,
              senderName: card.senderName,
              usedWishes,
              seed: Date.now(),
            });
          }
        }

        let sharedMedia: { dataUrl: string; mimeType: 'image/png' | 'image/jpeg' | 'image/webp' } | null = null;
        if (!uniquePerPerson || card.kind === 'image' || card.imageDataUrl) {
          sharedMedia = await resolveCardImageForAutoSend({
            imageDataUrl: card.imageDataUrl,
            svgCode: card.svgCode,
            scale: 1.0,
            fallbackMeta: {
              title: card.title,
              caption: messageText.trim(),
              occasion: occasionLabel,
              senderName: card.senderName,
              themeId: card.themeId,
              aspectRatio: card.aspectRatio || '1:1',
            },
          });
        }

        const historyEntries: Array<{
          occasion: string;
          contactName: string;
          text: string;
        }> = [];
        let armedCount = 0;

        for (let idx = 0; idx < selectedMultiRecipients.length; idx++) {
          const person = selectedMultiRecipients[idx];
          const target =
            channel === 'EMAIL'
              ? person.email || person.phone || ''
              : person.phone || person.email || '';
          const wish = batchWishes.find((w) => w.contactId === person.id) || batchWishes[idx];
          const useUnique = Boolean(uniquePerPerson && card.kind !== 'image' && wish);

          const finalHeadline = useUnique ? wish.headline : card.title;
          const finalMessage = (useUnique ? wish.messageText : messageText.trim() || shareText).trim();
          const finalTheme = useUnique ? wish.themeId : card.themeId;

          setArmProgress(
            `Arming ${idx + 1}/${selectedMultiRecipients.length}: ${person.name}...`
          );

          let mediaAsset = sharedMedia;
          if (useUnique) {
            const personSvg = buildMessageCardSvg({
              occasion: occasionLabel,
              recipientName: person.name,
              headline: finalHeadline,
              messageText: finalMessage,
              senderName: card.senderName,
              themeId: finalTheme,
              aspectRatio: card.aspectRatio || '1:1',
            });
            mediaAsset = await resolveCardImageForAutoSend({
              svgCode: personSvg,
              scale: 1.0,
              fallbackMeta: {
                title: finalHeadline,
                caption: finalMessage,
                occasion: occasionLabel,
                senderName: card.senderName,
                themeId: finalTheme,
                aspectRatio: card.aspectRatio || '1:1',
              },
            });
            historyEntries.push({
              occasion: occasionLabel,
              contactName: person.name,
              text: finalMessage,
            });
          }

          if (!mediaAsset) {
            mediaAsset = await resolveCardImageForAutoSend({
              imageDataUrl: card.imageDataUrl,
              svgCode: card.svgCode,
              scale: 1.0,
              fallbackMeta: {
                title: finalHeadline,
                caption: finalMessage,
                occasion: occasionLabel,
                senderName: card.senderName,
                themeId: finalTheme,
                aspectRatio: card.aspectRatio || '1:1',
              },
            });
          }

          await onScheduleAutoSend({
            date,
            dateLabel,
            time: timing.normalizedTime,
            scheduledAtIso: timing.scheduledAtIso,
            scheduledAtMs: timing.scheduledAtMs,
            timezoneOffsetMinutes: tzOffset,
            title: `${occasionLabel} Card → ${person.name}`,
            category: 'Auto-Message',
            notes: `${useUnique ? 'Unique card & wish' : 'Card'} (image attached) scheduled via ${channel}`,
            isAutoMessage: true,
            recipientName: person.name,
            recipientTarget: target,
            recipients: target ? [{ name: person.name, target }] : undefined,
            channel,
            occasionTopic: occasionLabel,
            generatedMessage: finalMessage,
            autoSendEnabled: true,
            deliveryStatus: 'scheduled',
            mediaDataUrl: mediaAsset.dataUrl,
            mediaMimeType: mediaAsset.mimeType,
            mediaTitle: `${finalHeadline} (${person.name})`,
          });
          armedCount += 1;
        }

        if (historyEntries.length > 0) {
          recordWishHistory(historyEntries);
        }

        setShowSchedule(false);
        flashStatus(
          `Scheduled ${armedCount} ${
            uniquePerPerson && card.kind !== 'image' ? 'unique ' : ''
          }card(s) with PNG image for ${dateLabel} at ${timing.normalizedTime} (${channel})!`
        );
      } catch (err: any) {
        flashStatus(
          err?.message || 'Could not schedule auto-send on the server. Please try again.',
          true
        );
      } finally {
        setIsArming(false);
        setArmProgress('');
      }
      return;
    }

    if (!messageText.trim()) return;
    setIsArming(true);
    setArmProgress('Arming card...');
    try {
      const finalName = recipientName.trim() || 'Recipient';
      const finalTarget = recipientTarget.trim();

      const mediaAsset = await resolveCardImageForAutoSend({
        imageDataUrl: card.imageDataUrl,
        svgCode: card.svgCode,
        scale: 1.0,
        fallbackMeta: {
          title: card.title,
          caption: messageText.trim(),
          occasion: card.occasion,
          senderName: card.senderName,
          themeId: card.themeId,
          aspectRatio: card.aspectRatio || '1:1',
        },
      });

      await onScheduleAutoSend({
        date,
        dateLabel,
        time: timing.normalizedTime,
        scheduledAtIso: timing.scheduledAtIso,
        scheduledAtMs: timing.scheduledAtMs,
        timezoneOffsetMinutes: tzOffset,
        title: `Auto-Send Card: ${card.title} (${finalName})`,
        category: 'Auto-Message',
        notes: `${card.occasion || 'Message Card'} (image attached) scheduled via ${channel}`,
        isAutoMessage: true,
        recipientName: finalName,
        recipientTarget: finalTarget,
        recipients: finalTarget ? [{ name: finalName, target: finalTarget }] : undefined,
        channel,
        occasionTopic: card.occasion || card.title,
        generatedMessage: messageText.trim(),
        autoSendEnabled: true,
        deliveryStatus: 'scheduled',
        mediaDataUrl: mediaAsset.dataUrl,
        mediaMimeType: mediaAsset.mimeType,
        mediaTitle: card.title,
      });
      setShowSchedule(false);
      flashStatus(
        `Saved card image + message on Background Server for ${dateLabel} at ${timing.normalizedTime} (${channel}).`
      );
    } catch (err: any) {
      flashStatus(
        err?.message || 'Could not schedule auto-send on the server. Please try again.',
        true
      );
    } finally {
      setIsArming(false);
      setArmProgress('');
    }
  };

  const btnBase = darkSurface
    ? 'bg-[#282a2c] hover:bg-[#35373b] text-[#e3e3e3] border border-white/10'
    : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200/80 dark:bg-[#282a2c] dark:hover:bg-[#35373b] dark:text-[#e3e3e3] dark:border-white/10';

  const containerCls = darkSurface
    ? 'bg-[#141518] border-t border-white/10 px-3.5 py-2.5 space-y-2.5'
    : 'bg-slate-50/90 dark:bg-[#141518] border-t border-slate-200 dark:border-white/10 px-3.5 py-2.5 space-y-2.5';

  const inputCls = darkSurface
    ? 'bg-[#131314] border-white/10 text-white placeholder-[#8e918f]'
    : 'bg-slate-50 dark:bg-[#131314] border-slate-200 dark:border-white/10 text-slate-900 dark:text-white';

  return (
    <div className={containerCls}>
      {/* Primary Action Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={handleShareAll}
          className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-[#a8c7fa] dark:hover:bg-[#8ab4f8] text-white dark:text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
          title="Open device share sheet for WhatsApp, Instagram, Telegram, Gmail & all installed apps"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>Share All Apps</span>
        </button>

        <button
          type="button"
          onClick={() => handleSendApp('whatsapp')}
          className="px-2.5 py-1.5 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-medium inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
          title="Download PNG card & open WhatsApp"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>WhatsApp</span>
        </button>

        <button
          type="button"
          onClick={() => handleSendApp('telegram')}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${btnBase}`}
          title="Download PNG card & open Telegram"
        >
          <Send className="w-3.5 h-3.5 text-sky-500" />
          <span className={compact ? 'hidden sm:inline' : ''}>Telegram</span>
        </button>

        <button
          type="button"
          onClick={() => handleSendApp('email')}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${btnBase}`}
          title="Open Gmail compose with message"
        >
          <Mail className="w-3.5 h-3.5 text-rose-500" />
          <span className={compact ? 'hidden sm:inline' : ''}>Email</span>
        </button>

        <button
          type="button"
          onClick={() => handleSendApp('sms')}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${btnBase}`}
          title="Open SMS app with message"
        >
          <MessageSquare className="w-3.5 h-3.5 text-amber-500" />
          <span className={compact ? 'hidden sm:inline' : ''}>SMS</span>
        </button>

        <button
          type="button"
          onClick={() => handleSendApp('instagram')}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${btnBase}`}
          title="Download PNG & copy caption for Instagram"
        >
          <Instagram className="w-3.5 h-3.5 text-pink-500" />
          <span className={compact ? 'hidden sm:inline' : ''}>Instagram</span>
        </button>

        <button
          type="button"
          onClick={async () => {
            const ok = await downloadCardPng(
              card.svgCode,
              card.title,
              {
                title: card.title,
                caption: shareText,
                occasion: card.occasion,
                senderName: card.senderName,
                themeId: card.themeId,
              },
              card.imageDataUrl
            );
            flashStatus(ok ? 'Downloaded crisp PNG image.' : 'Downloaded SVG image.');
          }}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${btnBase}`}
          title="Download high-resolution PNG"
        >
          <Download className="w-3.5 h-3.5" />
          <span>PNG</span>
        </button>

        {!compact && !card.imageDataUrl && (
          <button
            type="button"
            onClick={() => {
              downloadCardSvg(card.svgCode, card.title);
              flashStatus('Downloaded SVG vector file.');
            }}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1 transition whitespace-nowrap shrink-0 ${btnBase}`}
            title="Download editable SVG"
          >
            <span>SVG</span>
          </button>
        )}

        {onEditInStudio && (
          <button
            type="button"
            onClick={() => onEditInStudio(card)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${btnBase}`}
            title="Customize colors, text, layout & occasion in Image Studio"
          >
            <Wand2 className="w-3.5 h-3.5 text-purple-500 dark:text-purple-400" />
            <span>Edit in Studio</span>
          </button>
        )}

        {onScheduleAutoSend && (
          <>
            <button
              type="button"
              onClick={() => {
                setSendMode('single');
                setShowSchedule((v) => (sendMode === 'single' ? !v : true));
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                showSchedule && sendMode === 'single'
                  ? 'bg-emerald-600 text-white border border-emerald-500'
                  : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
              }`}
              title="Schedule 24/7 background auto-send"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              <span>Auto-Send</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSendMode('multiple');
                setShowSchedule((v) => (sendMode === 'multiple' ? !v : true));
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                showSchedule && sendMode === 'multiple'
                  ? 'bg-amber-500 text-slate-950 border border-amber-400 font-semibold'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30'
              }`}
              title="Auto-send cards to multiple people at the same time (unique wish per person)"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Send Multiple</span>
            </button>
          </>
        )}

        {onOpenAllContactsBlast && (
          <button
            type="button"
            onClick={() => onOpenAllContactsBlast(card.occasion || card.title)}
            className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-medium inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            title="Generate unique wishes & cards for all your contacts and auto-send on schedule"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>All Contacts</span>
          </button>
        )}
      </div>

      {/* Inline Status Notice */}
      {statusNote && (
        <div
          aria-live="polite"
          className={`text-[11px] font-medium flex items-center gap-1.5 ${
            statusIsError
              ? darkSurface
                ? 'text-rose-300'
                : 'text-rose-600 dark:text-rose-300'
              : darkSurface
              ? 'text-emerald-300'
              : 'text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {statusIsError ? (
            <X className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Check className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{statusNote}</span>
        </div>
      )}

      {/* Expandable 24/7 Auto-Send Scheduler (Single OR Multiple People) */}
      {showSchedule && onScheduleAutoSend && (
        <form
          onSubmit={handleArmAutoSend}
          className={`p-3 rounded-2xl border space-y-2.5 ${
            darkSurface
              ? 'bg-[#1e1f20] border-white/10'
              : 'bg-white dark:bg-[#1e1f20] border-slate-200 dark:border-white/10'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`text-xs font-semibold ${darkSurface ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
              {sendMode === 'multiple'
                ? `Auto-Send to Multiple People (${selectedMultiRecipients.length} selected)`
                : 'Schedule 24/7 Auto-Send for This Card'}
            </span>

            <div className="flex items-center gap-1 p-0.5 rounded-xl bg-black/20 border border-white/10">
              <button
                type="button"
                onClick={() => setSendMode('single')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                  sendMode === 'single'
                    ? 'bg-emerald-600 text-white'
                    : darkSurface
                    ? 'text-[#9aa0a6] hover:text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:text-[#9aa0a6]'
                }`}
              >
                Single
              </button>
              <button
                type="button"
                onClick={() => setSendMode('multiple')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition inline-flex items-center gap-1 ${
                  sendMode === 'multiple'
                    ? 'bg-amber-500 text-slate-950'
                    : darkSurface
                    ? 'text-[#9aa0a6] hover:text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:text-[#9aa0a6]'
                }`}
              >
                <Users className="w-3 h-3" />
                <span>Multiple People</span>
              </button>
            </div>
          </div>

          {sendMode === 'multiple' ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSelectedContactIds(allAvailableContacts.map((c) => c.id))}
                    className="text-emerald-400 hover:underline font-medium"
                  >
                    Select All ({allAvailableContacts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedContactIds([])}
                    className="text-[#8e918f] hover:text-white"
                  >
                    Clear
                  </button>
                </div>

                {card.kind !== 'image' && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-amber-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={uniquePerPerson}
                      onChange={(e) => setUniquePerPerson(e.target.checked)}
                      className="rounded accent-amber-400"
                    />
                    <span>Write a unique wish &amp; card per person</span>
                  </label>
                )}
              </div>

              {allAvailableContacts.length > 0 && (
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {allAvailableContacts.map((c) => {
                    const isPicked = selectedContactIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleMultiContact(c.id)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition inline-flex items-center gap-1 ${
                          isPicked
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                            : darkSurface
                            ? 'bg-[#131314] border-white/10 text-[#9aa0a6] hover:text-white'
                            : 'bg-slate-100 border-slate-200 text-slate-600'
                        }`}
                      >
                        {isPicked && <Check className="w-3 h-3" />}
                        <span>{c.name}</span>
                        {c.id.startsWith('custom-') && (
                          <span
                            role="button"
                            tabIndex={0}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setExtraRecipients((prev) => prev.filter((p) => p.id !== c.id));
                              setSelectedContactIds((prev) => prev.filter((id) => id !== c.id));
                            }}
                            onKeyDown={(ev) => {
                              if (ev.key === 'Enter' || ev.key === ' ') {
                                ev.stopPropagation();
                                setExtraRecipients((prev) => prev.filter((p) => p.id !== c.id));
                                setSelectedContactIds((prev) => prev.filter((id) => id !== c.id));
                              }
                            }}
                            className="ml-0.5 opacity-70 hover:opacity-100"
                          >
                            <X className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Quick inline add person */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-1.5">
                <input
                  type="text"
                  value={newPersonName}
                  onChange={(e) => setNewPersonName(e.target.value)}
                  placeholder="Add person name..."
                  className={`px-2.5 py-1.5 rounded-xl border text-xs outline-none ${inputCls}`}
                />
                <input
                  type="text"
                  value={newPersonTarget}
                  onChange={(e) => setNewPersonTarget(e.target.value)}
                  placeholder={channel === 'EMAIL' ? 'Email address' : 'Phone (+91...)'}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs outline-none ${inputCls}`}
                />
                <button
                  type="button"
                  onClick={handleAddExtraPerson}
                  className="px-2.5 py-1.5 rounded-xl bg-[#282a2c] hover:bg-[#37393b] border border-white/10 text-xs text-white font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {contacts.length > 0 && (
                <div className="flex items-center gap-1 overflow-x-auto">
                  <span className="text-[10px] text-[#8e918f] shrink-0">Contacts:</span>
                  {contacts.slice(0, 6).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setRecipientName(c.name);
                        setRecipientTarget(channel === 'EMAIL' ? c.email || c.phone : c.phone || c.email);
                      }}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium whitespace-nowrap transition ${
                        darkSurface
                          ? 'bg-[#282a2c] text-[#c4c7c5] hover:text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#282a2c] dark:text-[#c4c7c5]'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Recipient name"
                  className={`px-2.5 py-1.5 rounded-xl border text-xs outline-none ${inputCls}`}
                />
                <input
                  type="text"
                  value={recipientTarget}
                  onChange={(e) => setRecipientTarget(e.target.value)}
                  placeholder={channel === 'EMAIL' ? 'Email address' : 'Phone (e.g. +91...)'}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs outline-none ${inputCls}`}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`px-2.5 py-1.5 rounded-xl border text-xs outline-none ${inputCls}`}
            />
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={`px-2.5 py-1.5 rounded-xl border text-xs outline-none ${inputCls}`}
            />
          </div>

          {(!uniquePerPerson || sendMode === 'single' || card.kind === 'image') && (
            <textarea
              rows={2}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Message sent with your card..."
              className={`w-full px-2.5 py-1.5 rounded-xl border text-xs outline-none resize-none ${inputCls}`}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {(['WHATSAPP', 'SMS', 'EMAIL'] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannel(ch)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                    channel === ch
                      ? 'bg-emerald-600 text-white'
                      : darkSurface
                      ? 'bg-[#282a2c] text-[#9aa0a6]'
                      : 'bg-slate-100 text-slate-600 dark:bg-[#282a2c] dark:text-[#9aa0a6]'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={isArming || (sendMode === 'multiple' && selectedMultiRecipients.length === 0)}
              className={`px-3.5 py-1.5 rounded-xl font-semibold text-xs inline-flex items-center gap-1.5 transition disabled:opacity-50 whitespace-nowrap ${
                sendMode === 'multiple'
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {sendMode === 'multiple' ? (
                <Users className="w-3.5 h-3.5" />
              ) : (
                <CalendarClock className="w-3.5 h-3.5" />
              )}
              <span>
                {isArming
                  ? armProgress || 'Arming...'
                  : sendMode === 'multiple'
                  ? `Auto-Send to ${selectedMultiRecipients.length} People`
                  : 'Arm 24/7 Auto-Send'}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
