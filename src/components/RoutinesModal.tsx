import React, { useState } from 'react';
import {
  Check,
  Pencil,
  Play,
  Plus,
  Star,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  ROUTINE_ICON_PRESETS,
  type FridayRoutine,
  type RoutineStep,
  type RoutineStepKind,
} from '../lib/routinesStore';
import { validateCustomAppTargetUrl, type CustomOsApp } from '../lib/customOsApps';

interface RoutinesModalProps {
  isOpen: boolean;
  onClose: () => void;
  routines: FridayRoutine[];
  customApps: CustomOsApp[];
  onAddRoutine: (routine: Omit<FridayRoutine, 'id' | 'createdAt'>) => void;
  onUpdateRoutine: (id: string, routine: Omit<FridayRoutine, 'id' | 'createdAt'>) => void;
  onDeleteRoutine: (id: string) => void;
  onTogglePin: (id: string) => void;
  onRunRoutine: (routine: FridayRoutine) => void;
}

const MODAL_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'expenses', label: 'Expense Tracker' },
  { value: 'quick-notes', label: 'Quick Voice Notes' },
  { value: 'connected-apps', label: 'Connected Apps' },
  { value: 'schedule', label: 'Schedule & Reminders' },
  { value: 'google-docs', label: 'Google Docs' },
  { value: 'google-slides', label: 'Google Slides' },
  { value: 'google-sheets', label: 'Google Sheets' },
  { value: 'google-meet', label: 'Google Meet' },
  { value: 'google-keep', label: 'Google Keep' },
  { value: 'deep-research', label: 'Deep Research' },
  { value: 'maps', label: 'Maps & Places' },
];

export const RoutinesModal: React.FC<RoutinesModalProps> = ({
  isOpen,
  onClose,
  routines,
  customApps,
  onAddRoutine,
  onUpdateRoutine,
  onDeleteRoutine,
  onTogglePin,
  onRunRoutine,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('⚡');
  const [triggerPhrase, setTriggerPhrase] = useState('');
  const [pinned, setPinned] = useState(true);
  const [steps, setSteps] = useState<RoutineStep[]>([
    { id: `st-${Date.now()}`, kind: 'run-prompt', label: '', value: '' },
  ]);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setName('');
    setIcon('⚡');
    setTriggerPhrase('');
    setPinned(true);
    setSteps([{ id: `st-${Date.now()}`, kind: 'run-prompt', label: '', value: '' }]);
    setError('');
  };

  const openEdit = (r: FridayRoutine) => {
    setEditingId(r.id);
    setName(r.name);
    setIcon(r.icon);
    setTriggerPhrase(r.triggerPhrase);
    setPinned(Boolean(r.pinned));
    setSteps(r.steps.map((s) => ({ ...s })));
    setError('');
    setShowForm(true);
  };

  const updateStep = (id: string, patch: Partial<RoutineStep>) => {
    setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    if (error) setError('');
  };

  const addStep = (kind: RoutineStepKind = 'run-prompt') => {
    setSteps((prev) => [
      ...prev,
      {
        id: `st-${Date.now()}-${prev.length}`,
        kind,
        label: '',
        value: kind === 'open-modal' ? 'quick-notes' : '',
      },
    ]);
  };

  const addCustomAppAsStep = (app: CustomOsApp) => {
    setSteps((prev) => [
      ...prev.filter((s) => s.value.trim() !== ''),
      {
        id: `st-${Date.now()}-${prev.length}`,
        kind: app.launchType === 'url' ? 'open-url' : 'run-prompt',
        label: `Open ${app.name}`,
        value: app.target,
      },
    ]);
    if (error) setError('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Enter a routine name.');
      return;
    }

    const validSteps: RoutineStep[] = [];
    for (const s of steps) {
      const val = s.value.trim();
      if (!val) continue;
      if (s.kind === 'open-url') {
        const safe = validateCustomAppTargetUrl(val);
        if (!safe) {
          setError(`Invalid link in step "${s.label || val}". Use https:// or a safe app scheme.`);
          return;
        }
        validSteps.push({
          ...s,
          label: s.label.trim() || val.slice(0, 32),
          value: safe,
        });
      } else {
        validSteps.push({
          ...s,
          label: s.label.trim() || val.slice(0, 32),
          value: val,
        });
      }
    }

    if (validSteps.length === 0) {
      setError('Add at least one action step.');
      return;
    }

    const payload: Omit<FridayRoutine, 'id' | 'createdAt'> = {
      name: cleanName.slice(0, 48),
      icon: icon.trim().slice(0, 8) || '⚡',
      triggerPhrase: (triggerPhrase.trim() || cleanName).toLowerCase().slice(0, 60),
      ...(pinned ? { pinned: true } : {}),
      steps: validSteps,
    };

    if (editingId) {
      onUpdateRoutine(editingId, payload);
    } else {
      onAddRoutine(payload);
    }
    resetForm();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1e1f20] overflow-hidden">
      <div className="bg-[#1e1f20] w-full h-[100dvh] flex flex-col overflow-hidden pt-safe pb-safe">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#282a2c] flex items-center justify-center">
              <Zap className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Routines & Shortcuts</h3>
              <p className="text-xs text-[#8e918f]">
                Run multiple apps, tools, and Friday prompts with one tap or voice phrase
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (showForm ? resetForm() : setShowForm(true))}
              className="px-3 py-1.5 rounded-full bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs inline-flex items-center gap-1 transition"
            >
              {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showForm ? 'Close' : 'New Routine'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#282a2c] hover:bg-[#37393b] text-[#c4c7c5] flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain mobile-scroll space-y-4 flex-1 min-h-0">
          {showForm && (
            <form
              onSubmit={handleSave}
              className="p-4 rounded-2xl bg-[#141518] border border-[#a8c7fa]/40 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Routine Name (e.g. Start Work)"
                  className="bg-[#1e1f20] border border-white/10 focus:border-[#a8c7fa] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={triggerPhrase}
                  onChange={(e) => setTriggerPhrase(e.target.value)}
                  placeholder='Voice/Chat Phrase (e.g. "start work")'
                  className="bg-[#1e1f20] border border-white/10 focus:border-[#a8c7fa] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {ROUTINE_ICON_PRESETS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setIcon(em)}
                      className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center border transition ${
                        icon === em
                          ? 'bg-[#a8c7fa]/20 border-[#a8c7fa]'
                          : 'bg-[#1e1f20] border-white/10 hover:bg-[#2a2c30]'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs text-[#c4c7c5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pinned}
                    onChange={(e) => setPinned(e.target.checked)}
                    className="accent-[#a8c7fa]"
                  />
                  <span>Pin to home screen</span>
                </label>
              </div>

              {customApps.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#8e918f]">Quick add custom app:</span>
                  {customApps.slice(0, 8).map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => addCustomAppAsStep(app)}
                      className="px-2 py-1 rounded-lg bg-[#1e1f20] hover:bg-[#2a2c30] border border-white/10 text-[11px] text-[#e3e3e3] inline-flex items-center gap-1"
                    >
                      <span>{app.icon}</span>
                      <span>{app.name}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#8e918f]">Action Steps</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => addStep('open-url')}
                      className="px-2 py-1 rounded-lg bg-[#282a2c] hover:bg-[#35373a] text-[11px] text-[#c4c7c5]"
                    >
                      + App/URL
                    </button>
                    <button
                      type="button"
                      onClick={() => addStep('open-modal')}
                      className="px-2 py-1 rounded-lg bg-[#282a2c] hover:bg-[#35373a] text-[11px] text-[#c4c7c5]"
                    >
                      + Tool
                    </button>
                    <button
                      type="button"
                      onClick={() => addStep('run-prompt')}
                      className="px-2 py-1 rounded-lg bg-[#282a2c] hover:bg-[#35373a] text-[11px] text-[#c4c7c5]"
                    >
                      + Prompt
                    </button>
                  </div>
                </div>

                {steps.map((st, idx) => (
                  <div
                    key={st.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[#1e1f20] p-2 rounded-xl border border-white/10"
                  >
                    <select
                      value={st.kind}
                      onChange={(e) => {
                        const kind = e.target.value as RoutineStepKind;
                        updateStep(st.id, {
                          kind,
                          value: kind === 'open-modal' ? 'quick-notes' : '',
                        });
                      }}
                      className="sm:col-span-3 bg-[#141518] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white outline-none"
                    >
                      <option value="open-url">Open App / URL</option>
                      <option value="open-modal">Open Friday Tool</option>
                      <option value="run-prompt">Run Prompt</option>
                    </select>
                    <input
                      type="text"
                      value={st.label}
                      onChange={(e) => updateStep(st.id, { label: e.target.value })}
                      placeholder={`Step ${idx + 1} label`}
                      className="sm:col-span-3 bg-[#141518] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                    />
                    {st.kind === 'open-modal' ? (
                      <select
                        value={st.value}
                        onChange={(e) => updateStep(st.id, { value: e.target.value })}
                        className="sm:col-span-5 bg-[#141518] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white outline-none"
                      >
                        {MODAL_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={st.value}
                        onChange={(e) => updateStep(st.id, { value: e.target.value })}
                        placeholder={
                          st.kind === 'open-url'
                            ? 'https://app.slack.com or slack://'
                            : 'Prompt to run in Friday...'
                        }
                        className="sm:col-span-5 bg-[#141518] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setSteps((prev) => prev.filter((item) => item.id !== st.id))}
                      className="sm:col-span-1 p-1.5 text-[#8e918f] hover:text-rose-400 flex justify-center"
                      aria-label="Remove step"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {error && <p className="text-xs text-rose-300 font-medium">{error}</p>}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-1.5 rounded-xl bg-[#282a2c] hover:bg-[#35373a] text-xs text-[#e3e3e3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-xl bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs inline-flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{editingId ? 'Save Routine' : 'Create Routine'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {routines.map((r) => (
              <div
                key={r.id}
                className="p-4 rounded-2xl bg-[#141518] border border-white/10 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-2xl shrink-0">{r.icon}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{r.name}</div>
                      <div className="text-[11px] text-[#8e918f] truncate">
                        Say &ldquo;{r.triggerPhrase}&rdquo; · {r.steps.length}{' '}
                        {r.steps.length === 1 ? 'step' : 'steps'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onTogglePin(r.id)}
                      aria-label={r.pinned ? 'Unpin routine' : 'Pin routine'}
                      title={r.pinned ? 'Pinned to home' : 'Pin to home'}
                      className={`p-1.5 rounded-lg transition ${
                        r.pinned ? 'text-amber-300' : 'text-[#8e918f] hover:text-amber-300'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${r.pinned ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      aria-label={`Edit ${r.name}`}
                      className="p-1.5 rounded-lg text-[#8e918f] hover:text-[#a8c7fa]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRoutine(r.id)}
                      aria-label={`Delete ${r.name}`}
                      className="p-1.5 rounded-lg text-[#8e918f] hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {r.steps.map((s) => (
                    <span
                      key={s.id}
                      className="px-2 py-0.5 rounded-md bg-[#1e1f20] border border-white/5 text-[11px] text-[#c4c7c5]"
                    >
                      {s.kind === 'open-url' ? '↗ ' : s.kind === 'open-modal' ? '◫ ' : '✦ '}
                      {s.label}
                    </span>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRunRoutine(r);
                  }}
                  className="w-full py-2 rounded-xl bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Run {r.name}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
