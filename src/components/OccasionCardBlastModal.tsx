import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  Check,
  Download,
  RefreshCw,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { ChatThread, ScheduleItem, SmartContact } from '../data/fridayData';
import { computeScheduledAtUtc } from '../data/fridayData';
import type { SavedMemory } from '../lib/selfHealingStore';
import type { UserProfilePreferences } from '../lib/userProfile';
import {
  fetchGoogleCalendarAndBirthdays,
  fetchGoogleContacts,
  googleWorkspaceSignIn,
  type GoogleCalendarEventItem,
} from '../lib/googleWorkspace';
import {
  buildPersonalProfileDigest,
  buildUniqueFallbackWishes,
  loadWishHistory,
  recordWishHistory,
  type GeneratedContactWish,
} from '../lib/personalMemoryEngine';
import { buildMessageCardSvg } from '../server/messageCardEngine';
import { sanitizeSvg } from '../lib/sanitizeSvg';
import { downloadCardPng, resolveCardImageForAutoSend, sendCardToSpecificApp } from '../lib/cardExport';

interface OccasionCardBlastModalProps {
  isOpen: boolean;
  onClose: () => void;
  contacts: SmartContact[];
  onImportContacts: (newContacts: SmartContact[]) => void;
  memories: SavedMemory[];
  threads: ChatThread[];
  scheduleItems: ScheduleItem[];
  userProfile: UserProfilePreferences;
  initialOccasion?: string;
  onScheduleAutoSend: (item: Omit<ScheduleItem, 'id' | 'completed'>) => Promise<void> | void;
}

const TONE_OPTIONS = [
  'Warm & heartfelt',
  'Joyful & festive',
  'Short & sweet',
  'Respectful & formal',
  'Fun & friendly',
];

export const OccasionCardBlastModal: React.FC<OccasionCardBlastModalProps> = ({
  isOpen,
  onClose,
  contacts,
  onImportContacts,
  memories,
  threads,
  scheduleItems,
  userProfile,
  initialOccasion = '',
  onScheduleAutoSend,
}) => {
  const [occasion, setOccasion] = useState(initialOccasion || '');
  const [occasionDetails, setOccasionDetails] = useState('');
  const [tone, setTone] = useState('Warm & heartfelt');
  const [channel, setChannel] = useState<'WHATSAPP' | 'SMS' | 'EMAIL'>('WHATSAPP');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState(() => {
    const d = new Date(Date.now() + 10 * 60 * 1000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [selectedIds, setSelectedIds] = useState<string[]>(() => contacts.map((c) => c.id));
  const [calendarOccasions, setCalendarOccasions] = useState<GoogleCalendarEventItem[]>([]);
  const [calendarNotice, setCalendarNotice] = useState('');
  const [needsGoogleConnect, setNeedsGoogleConnect] = useState(false);
  const [isSyncingCalendar, setIsSyncingCalendar] = useState(false);
  const [isSyncingContacts, setIsSyncingContacts] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isArmingAll, setIsArmingAll] = useState(false);
  const [wishes, setWishes] = useState<GeneratedContactWish[]>([]);
  const [statusNote, setStatusNote] = useState('');
  const [statusIsError, setStatusIsError] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (initialOccasion) setOccasion(initialOccasion);
      setSelectedIds(contacts.map((c) => c.id));
      void handleSyncCalendar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialOccasion]);

  const selectedContacts = useMemo(
    () => contacts.filter((c) => selectedIds.includes(c.id)),
    [contacts, selectedIds]
  );

  const profileDigest = useMemo(
    () =>
      buildPersonalProfileDigest({
        memories,
        userProfile,
        threads,
        scheduleItems,
        contacts,
      }),
    [memories, userProfile, threads, scheduleItems, contacts]
  );

  if (!isOpen) return null;

  const flash = (msg: string, isError = false) => {
    setStatusIsError(isError);
    setStatusNote(msg);
  };

  const handleSyncCalendar = async () => {
    setIsSyncingCalendar(true);
    setCalendarNotice('');
    try {
      const result = await fetchGoogleCalendarAndBirthdays(60);
      if (result.requiresGoogleSignIn) {
        setNeedsGoogleConnect(true);
        setCalendarNotice(
          result.notice || 'Connect your Google account to read real Calendar events & birthdays.'
        );
        return;
      }
      setNeedsGoogleConnect(false);
      setCalendarOccasions(result.occasions);
      setCalendarNotice(
        result.occasions.length > 0
          ? `Found ${result.occasions.length} upcoming occasion(s) from Google Calendar & Contacts.`
          : `Checked ${result.events.length} upcoming event(s) — no birthdays or festivals detected in the next 60 days.`
      );
    } catch (err: any) {
      setCalendarNotice(err?.message || 'Could not load Google Calendar events.');
    } finally {
      setIsSyncingCalendar(false);
    }
  };

  const handleConnectGoogle = async () => {
    try {
      await googleWorkspaceSignIn();
      setNeedsGoogleConnect(false);
      await handleSyncCalendar();
    } catch (err: any) {
      setCalendarNotice(err?.message || 'Google sign-in was cancelled.');
    }
  };

  const handleSyncContacts = async () => {
    setIsSyncingContacts(true);
    try {
      const imported = await fetchGoogleContacts();
      if (imported.length > 0) {
        onImportContacts(imported);
        flash(`Synced ${imported.length} contact(s) from Google Contacts.`);
      } else {
        flash('No additional Google Contacts found.');
      }
    } catch {
      flash('Connect Google first to import Google Contacts.');
    } finally {
      setIsSyncingContacts(false);
    }
  };

  const handleSelectOccasionEvent = (ev: GoogleCalendarEventItem) => {
    const label = ev.occasionType || ev.summary;
    setOccasion(label);
    setOccasionDetails(ev.summary);
    setDate(ev.startDate);
    if (ev.startTime) setTime(ev.startTime);
    if (ev.personName) {
      const matched = contacts.find((c) =>
        c.name.toLowerCase().includes(ev.personName!.toLowerCase())
      );
      if (matched) {
        setSelectedIds([matched.id]);
        flash(`Selected "${ev.summary}" and matched contact ${matched.name}.`);
        return;
      }
    }
    setSelectedIds(contacts.map((c) => c.id));
    flash(`Loaded "${ev.summary}" on ${ev.startDate} for ${contacts.length} contact(s).`);
  };

  const handleAutoScheduleOccasionEvent = async (ev: GoogleCalendarEventItem) => {
    const label = ev.occasionType || ev.summary;
    const targetDate = ev.startDate;
    const targetTime = ev.startTime || '09:00';
    setOccasion(label);
    setOccasionDetails(ev.summary);
    setDate(targetDate);
    setTime(targetTime);

    const targets = contacts;
    if (targets.length === 0) {
      flash('Add or sync Google Contacts first to auto-send occasion cards.');
      return;
    }

    setSelectedIds(targets.map((c) => c.id));
    setIsGenerating(true);
    setIsArmingAll(true);
    setStatusNote('');

    try {
      const historyTexts = loadWishHistory()
        .filter((h) => h.occasion.toLowerCase() === label.trim().toLowerCase())
        .map((h) => h.text);
      const dateLabel = new Date(`${targetDate}T12:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      });

      let generated: GeneratedContactWish[] = [];
      try {
        const res = await fetch('/api/friday/generate-unique-wishes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            occasion: label,
            occasionDetails: ev.summary,
            dateLabel,
            channel,
            tone,
            senderName: userProfile.displayName || '',
            profileDigest,
            usedWishes: historyTexts.slice(0, 50),
            contacts: targets.map((c) => ({
              id: c.id,
              name: c.name,
              phone: c.phone || '',
              email: c.email || '',
              relation: c.relation || '',
            })),
          }),
        });
        if (res.ok) {
          const data = await res.json();
          generated = Array.isArray(data?.wishes) ? data.wishes : [];
        }
      } catch {}

      if (generated.length === 0) {
        generated = buildUniqueFallbackWishes({
          occasion: label,
          contacts: targets,
          channel,
          senderName: userProfile.displayName || '',
          usedWishes: historyTexts,
          seed: Date.now(),
        });
      }

      setWishes(generated);
      recordWishHistory(
        generated.map((w) => ({
          occasion: label,
          contactName: w.name,
          text: w.messageText,
        }))
      );

      const tzOffset = new Date().getTimezoneOffset();
      const timing = computeScheduledAtUtc(targetDate, targetTime, tzOffset);
      let armedCount = 0;
      for (const w of generated) {
        const svgCode = buildMessageCardSvg({
          occasion: label,
          recipientName: w.name,
          headline: w.headline,
          messageText: w.messageText,
          senderName: userProfile.displayName || '',
          themeId: w.themeId,
          aspectRatio: '1:1',
        });
        const mediaAsset = await resolveCardImageForAutoSend({
          svgCode,
          scale: 0.9,
          fallbackMeta: {
            title: w.headline,
            caption: w.messageText,
            occasion: label,
            senderName: userProfile.displayName || '',
            themeId: w.themeId,
            aspectRatio: '1:1',
          },
        });
        await onScheduleAutoSend({
          date: targetDate,
          dateLabel,
          time: timing.normalizedTime,
          scheduledAtIso: timing.scheduledAtIso,
          scheduledAtMs: timing.scheduledAtMs,
          timezoneOffsetMinutes: tzOffset,
          title: `${label} Card → ${w.name}`,
          category: 'Auto-Message',
          notes: `Auto-generated from Google Calendar "${ev.summary}" (unique wish + card image)`,
          isAutoMessage: true,
          recipientName: w.name,
          recipientTarget: w.target,
          recipients: w.target ? [{ name: w.name, target: w.target }] : undefined,
          channel,
          occasionTopic: label,
          generatedMessage: w.messageText,
          autoSendEnabled: true,
          deliveryStatus: 'scheduled',
          mediaDataUrl: mediaAsset.dataUrl,
          mediaMimeType: mediaAsset.mimeType,
          mediaTitle: `${label} Card for ${w.name}`,
        });
        armedCount += 1;
      }

      flash(
        `Generated & saved ${armedCount} unique "${label}" card image(s) for all contacts on ${dateLabel} at ${timing.normalizedTime}.`
      );
    } catch (err: any) {
      flash(err?.message || 'Could not schedule auto-send cards on the server.', true);
    } finally {
      setIsGenerating(false);
      setIsArmingAll(false);
    }
  };

  const handleGenerateWishes = async (avoidCurrentBatch = false) => {
    if (selectedContacts.length === 0) {
      flash('Select at least one contact first.');
      return;
    }
    setIsGenerating(true);
    setStatusNote('');
    try {
      const historyTexts = loadWishHistory()
        .filter((h) => h.occasion.toLowerCase() === occasion.trim().toLowerCase())
        .map((h) => h.text);
      const currentTexts = avoidCurrentBatch ? wishes.map((w) => w.messageText) : [];
      const usedWishes = [...currentTexts, ...historyTexts].slice(0, 50);
      const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      });

      const res = await fetch('/api/friday/generate-unique-wishes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          occasion: occasion.trim() || 'Special Occasion',
          occasionDetails: occasionDetails.trim(),
          dateLabel,
          channel,
          tone,
          senderName: userProfile.displayName || '',
          profileDigest,
          usedWishes,
          contacts: selectedContacts.map((c) => ({
            id: c.id,
            name: c.name,
            phone: c.phone || '',
            email: c.email || '',
            relation: c.relation || '',
          })),
        }),
      });

      let generated: GeneratedContactWish[] = [];
      if (res.ok) {
        const data = await res.json();
        generated = Array.isArray(data?.wishes) ? data.wishes : [];
      }
      if (generated.length === 0) {
        generated = buildUniqueFallbackWishes({
          occasion: occasion.trim() || 'Special Occasion',
          contacts: selectedContacts,
          channel,
          senderName: userProfile.displayName || '',
          usedWishes,
          seed: Date.now(),
        });
      }

      setWishes(generated);
      recordWishHistory(
        generated.map((w) => ({
          occasion: occasion.trim() || 'Special Occasion',
          contactName: w.name,
          text: w.messageText,
        }))
      );
      flash(
        `Generated ${generated.length} unique ${occasion} card(s) — every person has a different wish.`
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const renderedCards = useMemo(() => {
    return wishes.map((w) => {
      const svgCode = buildMessageCardSvg({
        occasion: occasion.trim() || 'Special Occasion',
        recipientName: w.name,
        headline: w.headline,
        messageText: w.messageText,
        senderName: userProfile.displayName || '',
        themeId: w.themeId,
        aspectRatio: '1:1',
      });
      return { ...w, svgCode };
    });
  }, [wishes, occasion, userProfile.displayName]);

  const handleArmAllAutoSend = async () => {
    if (renderedCards.length === 0) {
      flash('Generate wishes & cards first.');
      return;
    }
    setIsArmingAll(true);
    try {
      const tzOffset = new Date().getTimezoneOffset();
      const timing = computeScheduledAtUtc(date, time, tzOffset);
      const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      });

      let armedCount = 0;
      for (const card of renderedCards) {
        const mediaAsset = await resolveCardImageForAutoSend({
          svgCode: card.svgCode,
          scale: 0.9,
          fallbackMeta: {
            title: card.headline,
            caption: card.messageText,
            occasion,
            senderName: userProfile.displayName || '',
            themeId: card.themeId,
            aspectRatio: '1:1',
          },
        });
        await onScheduleAutoSend({
          date,
          dateLabel,
          time: timing.normalizedTime,
          scheduledAtIso: timing.scheduledAtIso,
          scheduledAtMs: timing.scheduledAtMs,
          timezoneOffsetMinutes: tzOffset,
          title: `${occasion} Card → ${card.name}`,
          category: 'Auto-Message',
          notes: `Unique ${occasion} wish + card image via ${channel}`,
          isAutoMessage: true,
          recipientName: card.name,
          recipientTarget: card.target,
          recipients: card.target ? [{ name: card.name, target: card.target }] : undefined,
          channel,
          occasionTopic: occasion,
          generatedMessage: card.messageText,
          autoSendEnabled: true,
          deliveryStatus: 'scheduled',
          mediaDataUrl: mediaAsset.dataUrl,
          mediaMimeType: mediaAsset.mimeType,
          mediaTitle: `${occasion} Card for ${card.name}`,
        });
        armedCount += 1;
      }

      flash(
        `Saved ${armedCount} unique ${occasion} card(s) with images for ${dateLabel} at ${timing.normalizedTime} (${channel}).`
      );
    } catch (err: any) {
      flash(err?.message || 'Could not schedule all cards on the server.', true);
    } finally {
      setIsArmingAll(false);
    }
  };

  const handleDownloadAll = async () => {
    for (const card of renderedCards) {
      await downloadCardPng(card.svgCode, `${occasion}-${card.name}`, {
        title: card.headline,
        caption: card.messageText,
        occasion,
        senderName: userProfile.displayName || '',
        themeId: card.themeId,
      });
    }
    flash(`Downloaded ${renderedCards.length} personalized PNG card(s).`);
  };

  const allSelected = contacts.length > 0 && selectedIds.length === contacts.length;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1e1f20] overflow-hidden">
      <div className="bg-[#1e1f20] w-full h-[100dvh] flex flex-col overflow-hidden pt-safe pb-safe">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#282a2c] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">
                Occasion Cards & All-Contacts Auto-Send
              </h3>
              <p className="text-xs text-[#8e918f]">
                Reads Google Calendar & Contact birthdays · Writes a different wish for every person
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#282a2c] hover:bg-[#37393b] text-[#c4c7c5] flex items-center justify-center transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain mobile-scroll space-y-5 flex-1 min-h-0 min-w-0">
          {/* Step 1: Google Calendar & Birthdays */}
          <div className="p-4 rounded-2xl bg-[#141518] border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Calendar className="w-4 h-4 text-[#a8c7fa]" />
                <span>1. Upcoming Google Calendar Occasions & Birthdays</span>
              </div>
              <div className="flex items-center gap-2">
                {needsGoogleConnect && (
                  <button
                    type="button"
                    onClick={handleConnectGoogle}
                    className="px-3 py-1.5 rounded-xl bg-white text-slate-900 font-semibold text-xs transition hover:bg-slate-100"
                  >
                    Connect Google
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSyncCalendar}
                  disabled={isSyncingCalendar}
                  className="px-3 py-1.5 rounded-xl bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCalendar ? 'animate-spin' : ''}`} />
                  <span>{isSyncingCalendar ? 'Syncing...' : 'Sync Google Calendar'}</span>
                </button>
              </div>
            </div>

            {calendarNotice && (
              <p className="text-xs text-[#c4c7c5]">{calendarNotice}</p>
            )}

            {calendarOccasions.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {calendarOccasions.slice(0, 9).map((ev) => (
                  <div
                    key={ev.id}
                    className="p-2.5 rounded-xl bg-[#1e1f20] border border-white/10 text-left space-y-2"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectOccasionEvent(ev)}
                      className="w-full text-left space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-amber-300 font-medium">
                        <span>{ev.occasionType || 'Occasion'}</span>
                        <span>{ev.startDate}</span>
                      </div>
                      <div className="text-xs text-white font-semibold truncate">{ev.summary}</div>
                      <div className="text-[10px] text-[#8e918f]">
                        {ev.source === 'google-contacts-birthday' ? 'Google Contacts' : 'Google Calendar'}
                      </div>
                    </button>
                    <button
                      type="button"
                      disabled={isGenerating || isArmingAll || contacts.length === 0}
                      onClick={() => void handleAutoScheduleOccasionEvent(ev)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-200 text-[11px] font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-50 transition"
                    >
                      <CalendarClock className="w-3 h-3" />
                      <span>Auto-Create &amp; Schedule All ({contacts.length})</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Step 2: Occasion, Contacts & Schedule */}
          <div className="p-4 rounded-2xl bg-[#141518] border border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Users className="w-4 h-4 text-emerald-400" />
                <span>2. Occasion Details & Recipients ({selectedContacts.length}/{contacts.length})</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSyncContacts}
                  disabled={isSyncingContacts}
                  className="px-2.5 py-1 rounded-xl bg-[#282a2c] hover:bg-[#35373b] text-[#e3e3e3] text-[11px] font-medium inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isSyncingContacts ? 'animate-spin' : ''}`} />
                  <span>Sync Contacts</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(allSelected ? [] : contacts.map((c) => c.id))}
                  className="px-2.5 py-1 rounded-xl bg-[#282a2c] hover:bg-[#35373b] text-[#e3e3e3] text-[11px] font-medium"
                >
                  {allSelected ? 'Deselect All' : 'Select All'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <input
                type="text"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                placeholder="Any card occasion (e.g. New Year, Housewarming...)"
                className="bg-[#1e1f20] border border-white/10 focus:border-amber-400 rounded-xl px-3 py-2 text-xs text-white placeholder-[#8e918f] outline-none"
              />
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="bg-[#1e1f20] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-[#e3e3e3] outline-none"
              >
                {TONE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as 'WHATSAPP' | 'SMS' | 'EMAIL')}
                className="bg-[#1e1f20] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-[#e3e3e3] outline-none"
              >
                <option value="WHATSAPP">WhatsApp</option>
                <option value="SMS">SMS (MMS)</option>
                <option value="EMAIL">Email</option>
              </select>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="bg-[#1e1f20] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none"
              />
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="bg-[#1e1f20] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none"
              />
            </div>

            <input
              type="text"
              value={occasionDetails}
              onChange={(e) => setOccasionDetails(e.target.value)}
              placeholder="Optional note or event details (helps Friday personalize every wish even more)..."
              className="w-full bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-[#8e918f] outline-none"
            />

            {/* Contact Checklist */}
            {contacts.length === 0 ? (
              <p className="text-xs text-[#8e918f]">
                No saved contacts yet. Sync from Google Contacts or add people in Smart Contacts.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {contacts.map((c) => {
                  const checked = selectedIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setSelectedIds((prev) =>
                          prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                        )
                      }
                      className={`px-2.5 py-1 rounded-full text-xs border transition inline-flex items-center gap-1 ${
                        checked
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                          : 'bg-[#1e1f20] border-white/10 text-[#9aa0a6]'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleGenerateWishes(wishes.length > 0)}
                disabled={isGenerating || selectedContacts.length === 0}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-50 transition"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
                <span>
                  {isGenerating
                    ? 'Writing unique wishes...'
                    : wishes.length > 0
                    ? 'Regenerate Different Wishes'
                    : `Generate ${selectedContacts.length} Unique Cards`}
                </span>
              </button>

              {renderedCards.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleArmAllAutoSend}
                    disabled={isArmingAll}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-50 transition"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>
                      {isArmingAll
                        ? 'Scheduling all...'
                        : `Auto-Send All ${renderedCards.length} Cards`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadAll}
                    className="px-3 py-2 rounded-xl bg-[#282a2c] hover:bg-[#35373b] text-[#e3e3e3] text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download All PNGs</span>
                  </button>
                </>
              )}
            </div>

            {statusNote && (
              <div
                className={`text-xs flex items-center gap-1.5 ${
                  statusIsError ? 'text-rose-300' : 'text-emerald-300'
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
          </div>

          {/* Step 3: Unique Generated Cards Preview Grid */}
          {renderedCards.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {renderedCards.map((card, idx) => (
                <div
                  key={card.contactId}
                  className="rounded-2xl bg-[#141518] border border-white/10 overflow-hidden flex flex-col"
                >
                  <div
                    className="w-full aspect-square bg-[#0e0f11]"
                    dangerouslySetInnerHTML={{ __html: sanitizeSvg(card.svgCode) }}
                  />
                  <div className="p-3 space-y-2 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-white truncate">{card.name}</span>
                      <span className="text-[10px] text-[#8e918f] truncate">
                        {card.target || card.relation}
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      value={card.messageText}
                      onChange={(e) =>
                        setWishes((prev) =>
                          prev.map((w, i) =>
                            i === idx ? { ...w, messageText: e.target.value } : w
                          )
                        )
                      }
                      className="w-full bg-[#1e1f20] border border-white/10 rounded-xl px-2.5 py-1.5 text-[11px] text-[#e3e3e3] outline-none resize-none flex-1"
                    />
                    <div className="flex items-center justify-between gap-1.5 pt-1 flex-wrap">
                      <button
                        type="button"
                        onClick={() =>
                          downloadCardPng(card.svgCode, `${occasion}-${card.name}`, {
                            title: card.headline,
                            caption: card.messageText,
                            occasion,
                            senderName: userProfile.displayName || '',
                            themeId: card.themeId,
                          })
                        }
                        className="px-2 py-1 rounded-lg bg-[#282a2c] hover:bg-[#35373b] text-[11px] text-[#e3e3e3] inline-flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        <span>PNG</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const targetApp =
                            channel === 'EMAIL' ? 'email' : channel === 'SMS' ? 'sms' : 'whatsapp';
                          const status = await sendCardToSpecificApp(targetApp, {
                            title: card.headline,
                            message: card.messageText,
                            svgCode: card.svgCode,
                            recipientTarget: card.target,
                            occasion,
                            senderName: userProfile.displayName || '',
                            themeId: card.themeId,
                          });
                          flash(status);
                        }}
                        className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/30 text-[11px] font-medium inline-flex items-center gap-1"
                        title="Send actual PNG image + wish directly"
                      >
                        <Send className="w-3 h-3" />
                        <span>Send Img</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const tzOffset = new Date().getTimezoneOffset();
                          const timing = computeScheduledAtUtc(date, time, tzOffset);
                          const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                          });
                          try {
                            const mediaAsset = await resolveCardImageForAutoSend({
                              svgCode: card.svgCode,
                              scale: 0.9,
                              fallbackMeta: {
                                title: card.headline,
                                caption: card.messageText,
                                occasion,
                                senderName: userProfile.displayName || '',
                                themeId: card.themeId,
                                aspectRatio: '1:1',
                              },
                            });
                            await onScheduleAutoSend({
                              date,
                              dateLabel,
                              time: timing.normalizedTime,
                              scheduledAtIso: timing.scheduledAtIso,
                              scheduledAtMs: timing.scheduledAtMs,
                              timezoneOffsetMinutes: tzOffset,
                              title: `${occasion} Card → ${card.name}`,
                              category: 'Auto-Message',
                              notes: `Unique ${occasion} card image via ${channel}`,
                              isAutoMessage: true,
                              recipientName: card.name,
                              recipientTarget: card.target,
                              recipients: card.target
                                ? [{ name: card.name, target: card.target }]
                                : undefined,
                              channel,
                              occasionTopic: occasion,
                              generatedMessage: card.messageText,
                              autoSendEnabled: true,
                              deliveryStatus: 'scheduled',
                              mediaDataUrl: mediaAsset.dataUrl,
                              mediaMimeType: mediaAsset.mimeType,
                              mediaTitle: `${occasion} Card for ${card.name}`,
                            });
                            flash(`Scheduled ${card.name}'s card image + message for ${dateLabel} at ${timing.normalizedTime}.`);
                          } catch (err: any) {
                            flash(err?.message || `Could not schedule ${card.name}'s card.`, true);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium inline-flex items-center gap-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>Schedule</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
