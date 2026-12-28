import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Mic,
  MicOff,
  NotebookPen,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { NOTE_TAGS, type QuickNote } from '../lib/quickNotesStore';

interface QuickNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  notes: QuickNote[];
  onAddNote: (note: Omit<QuickNote, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onTogglePin: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onOpenGoogleKeep?: () => void;
}

export const QuickNotesModal: React.FC<QuickNotesModalProps> = ({
  isOpen,
  onClose,
  notes,
  onAddNote,
  onTogglePin,
  onDeleteNote,
  onOpenGoogleKeep,
}) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tag, setTag] = useState('Personal');
  const [query, setQuery] = useState('');
  const [filterTag, setFilterTag] = useState('All');
  const [isRecording, setIsRecording] = useState(false);
  const [voiceNoteMsg, setVoiceNoteMsg] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const recRef = useRef<any>(null);

  const visibleNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...notes]
      .filter((n) => (filterTag === 'All' ? true : n.tag === filterTag))
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.body.toLowerCase().includes(q) ||
          n.tag.toLowerCase().includes(q)
      )
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [notes, query, filterTag]);

  if (!isOpen) return null;

  const stopRecording = () => {
    try {
      recRef.current?.stop();
    } catch {}
    setIsRecording(false);
  };

  const toggleVoiceDictation = () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNoteMsg('Voice dictation is not supported in this browser — type your note below.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = 'en-IN';
      rec.onresult = (event: any) => {
        const last = event.results[event.results.length - 1];
        if (last && last[0]?.transcript) {
          const spoken = String(last[0].transcript).trim();
          setBody((prev) => (prev ? `${prev} ${spoken}` : spoken));
          setTag('Voice');
        }
      };
      rec.onerror = () => {
        setIsRecording(false);
        setVoiceNoteMsg('Could not access microphone — check mic permission.');
      };
      rec.onend = () => setIsRecording(false);
      recRef.current = rec;
      rec.start();
      setIsRecording(true);
      setVoiceNoteMsg('Listening... tap mic again to stop.');
    } catch {
      setIsRecording(false);
      setVoiceNoteMsg('Could not start voice dictation.');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBody = body.trim();
    const cleanTitle = title.trim();
    if (!cleanBody && !cleanTitle) return;
    onAddNote({
      title: cleanTitle || cleanBody.split(/[.!?\n]/)[0].trim().slice(0, 48),
      body: cleanBody || cleanTitle,
      tag,
      pinned: false,
      source: isRecording || tag === 'Voice' ? 'voice' : 'text',
    });
    stopRecording();
    setTitle('');
    setBody('');
    setVoiceNoteMsg('');
  };

  const handleCopy = async (n: QuickNote) => {
    try {
      await navigator.clipboard.writeText(`${n.title}\n${n.body}`);
      setCopiedId(n.id);
      window.setTimeout(() => setCopiedId((c) => (c === n.id ? null : c)), 1800);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1e1f20] overflow-hidden">
      <div className="bg-[#1e1f20] w-full h-[100dvh] flex flex-col overflow-hidden pt-safe pb-safe">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#282a2c] flex items-center justify-center">
              <NotebookPen className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Quick Voice Notes & Memos</h3>
              <p className="text-xs text-[#8e918f]">
                Dictate fast memos or say &ldquo;note: call dentist&rdquo; in chat or Live mode
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onOpenGoogleKeep && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGoogleKeep();
                }}
                className="px-3 py-1.5 rounded-full bg-[#282a2c] hover:bg-[#35373a] text-[#e3e3e3] text-xs font-medium"
              >
                Google Keep
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                stopRecording();
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-[#282a2c] hover:bg-[#37393b] text-[#c4c7c5] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain mobile-scroll space-y-4 flex-1 min-h-0">
          {/* Composer */}
          <form
            onSubmit={handleSave}
            className="p-4 rounded-2xl bg-[#141518] border border-white/10 space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note title (optional)"
                className="flex-1 bg-[#1e1f20] border border-white/10 focus:border-[#a8c7fa] rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
              <button
                type="button"
                onClick={toggleVoiceDictation}
                aria-label={isRecording ? 'Stop voice note' : 'Dictate voice note'}
                className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition ${
                  isRecording
                    ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                    : 'bg-[#282a2c] text-[#a8c7fa] border-white/10 hover:bg-[#35373a]'
                }`}
              >
                {isRecording ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                <span>{isRecording ? 'Stop' : 'Speak'}</span>
              </button>
            </div>
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write or dictate a quick note..."
              className="w-full bg-[#1e1f20] border border-white/10 focus:border-[#a8c7fa] rounded-xl px-3 py-2 text-xs sm:text-sm text-white outline-none resize-y"
            />
            {voiceNoteMsg && <p className="text-[11px] text-[#a8c7fa]">{voiceNoteMsg}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {NOTE_TAGS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTag(t)}
                    className={`px-2.5 py-1 rounded-full text-[11px] border transition ${
                      tag === t
                        ? 'bg-[#a8c7fa]/20 border-[#a8c7fa] text-[#a8c7fa]'
                        : 'bg-[#1e1f20] border-white/10 text-[#8e918f]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Save Note</span>
              </button>
            </div>
          </form>

          {/* Search & Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[#8e918f] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search notes..."
                className="w-full bg-[#141518] border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white outline-none"
              />
            </div>
            {['All', ...NOTE_TAGS].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterTag(t)}
                className={`px-2.5 py-1 rounded-full text-xs border transition ${
                  filterTag === t
                    ? 'bg-[#a8c7fa] text-slate-950 border-[#a8c7fa] font-semibold'
                    : 'bg-[#141518] text-[#c4c7c5] border-white/10'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Notes Grid */}
          {visibleNotes.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-[#141518] border border-white/10 text-xs text-[#8e918f]">
              No notes yet. Tap Speak or write a quick memo above.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {visibleNotes.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 rounded-2xl bg-[#141518] border space-y-2 ${
                    n.pinned ? 'border-amber-300/40' : 'border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{n.title}</div>
                      <div className="text-[11px] text-[#8e918f]">
                        {n.tag}
                        {n.source === 'voice' || n.source === 'live' ? ' · 🎙️ Voice' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onTogglePin(n.id)}
                        aria-label={n.pinned ? 'Unpin note' : 'Pin note'}
                        className={`p-1.5 rounded-lg ${
                          n.pinned ? 'text-amber-300' : 'text-[#8e918f] hover:text-amber-300'
                        }`}
                      >
                        <Pin className={`w-3.5 h-3.5 ${n.pinned ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(n)}
                        aria-label="Copy note"
                        className="p-1.5 rounded-lg text-[#8e918f] hover:text-[#a8c7fa]"
                      >
                        {copiedId === n.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-300" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteNote(n.id)}
                        aria-label="Delete note"
                        className="p-1.5 rounded-lg text-[#8e918f] hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#e3e3e3] whitespace-pre-wrap leading-relaxed">
                    {n.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
