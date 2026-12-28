import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  Clock,
  Flame,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react';
import {
  formatDueTime12h,
  getTodayIsoDate,
  isTaskCompletedToday,
  type PersonalTaskItem,
} from '../lib/tasksStore';

interface TaskHabitHubProps {
  tasks: PersonalTaskItem[];
  onAddTask: (input: {
    title: string;
    kind: 'reminder' | 'habit';
    dueTime?: string;
    repeatDaily: boolean;
  }) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onEnableNotifications: () => Promise<string>;
  onAskFridayToPlan: (prompt: string) => void;
}

export const TaskHabitHub: React.FC<TaskHabitHubProps> = ({
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onEnableNotifications,
  onAskFridayToPlan,
}) => {
  const [filter, setFilter] = useState<'all' | 'habit' | 'reminder'>('all');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<'reminder' | 'habit'>('habit');
  const [dueTime, setDueTime] = useState('');
  const [repeatDaily, setRepeatDaily] = useState(true);
  const [alertNotice, setAlertNotice] = useState<string | null>(null);

  const todayIso = getTodayIsoDate();

  const stats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => isTaskCompletedToday(t, todayIso)).length;
    const topStreak = tasks.reduce((max, t) => Math.max(max, t.streak || 0), 0);
    return { total, done, topStreak };
  }, [tasks, todayIso]);

  const filtered = useMemo(() => {
    return tasks.filter((t) => (filter === 'all' ? true : t.kind === filter));
  }, [tasks, filter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) return;
    onAddTask({
      title: cleaned,
      kind,
      dueTime: dueTime || undefined,
      repeatDaily: kind === 'habit' ? true : repeatDaily,
    });
    setTitle('');
    setDueTime('');
  };

  const handleAlerts = async () => {
    const msg = await onEnableNotifications();
    setAlertNotice(msg);
    window.setTimeout(() => setAlertNotice(null), 3500);
  };

  const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;

  return (
    <div className="relative z-10 w-full max-w-lg mx-auto flex-1 min-h-0 flex flex-col gap-5 px-2 pt-4 pb-4 overflow-y-auto mobile-scroll">
      {/* Minimal open header */}
      <div className="space-y-2.5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-medium tracking-[-0.02em] text-slate-900 dark:text-[#f1f3f4]">
              Today
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#9aa0a6] mt-0.5 tabular-nums">
              <span>
                {stats.total === 0
                  ? 'No routines added yet'
                  : `${stats.done} of ${stats.total} done`}
              </span>
              {stats.topStreak > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300 font-medium">
                    <Flame className="w-3 h-3" />
                    {stats.topStreak}d streak
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleAlerts()}
            title="Enable reminder notifications"
            className="px-2.5 py-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-white/[0.06] text-slate-500 hover:text-slate-900 dark:text-[#9aa0a6] dark:hover:text-white text-xs inline-flex items-center gap-1.5 transition shrink-0"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Alerts</span>
          </button>
        </div>

        {stats.total > 0 && (
          <div className="w-full h-1 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 via-blue-500 to-emerald-400 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}

        {alertNotice && (
          <p className="text-xs text-sky-600 dark:text-sky-400" role="status">
            {alertNotice}
          </p>
        )}
      </div>

      {/* Minimal borderless quick add */}
      <form onSubmit={handleSubmit} className="space-y-2.5 pb-4 border-b border-slate-200/70 dark:border-white/[0.07]">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              kind === 'habit' ? 'New daily habit…' : 'New reminder…'
            }
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-slate-100/90 dark:bg-white/[0.05] text-sm text-slate-900 dark:text-[#f1f3f4] placeholder-slate-400 dark:placeholder-[#8e918f] outline-none focus:ring-1 focus:ring-sky-400/50 transition"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            aria-label="Add item"
            className="w-10 h-10 rounded-xl bg-sky-500 hover:bg-sky-600 text-white disabled:opacity-35 flex items-center justify-center transition shrink-0"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-[#9aa0a6]">
          <div className="inline-flex items-center gap-3">
            {(['habit', 'reminder'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setKind(opt);
                  setRepeatDaily(opt === 'habit');
                }}
                className={`capitalize transition ${
                  kind === opt
                    ? 'text-slate-900 dark:text-white font-medium underline underline-offset-4 decoration-sky-400'
                    : 'hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <span aria-hidden="true" className="text-slate-300 dark:text-white/15">·</span>

          <label className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-800 dark:hover:text-white transition">
            <Clock className="w-3.5 h-3.5" />
            <input
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              aria-label="Due time"
              className="bg-transparent outline-none text-xs text-slate-700 dark:text-[#d1d5db]"
            />
          </label>

          {kind === 'reminder' && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-white/15">·</span>
              <button
                type="button"
                onClick={() => setRepeatDaily((v) => !v)}
                className={`inline-flex items-center gap-1 transition ${
                  repeatDaily ? 'text-sky-600 dark:text-sky-400 font-medium' : ''
                }`}
              >
                <Repeat className="w-3 h-3" />
                <span>Daily</span>
              </button>
            </>
          )}
        </div>
      </form>

      {/* Filter links */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3.5">
          {([
            { id: 'all', label: 'All' },
            { id: 'habit', label: 'Habits' },
            { id: 'reminder', label: 'Reminders' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`transition ${
                filter === tab.id
                  ? 'text-slate-900 dark:text-white font-medium'
                  : 'text-slate-400 hover:text-slate-800 dark:text-[#8e918f] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            onAskFridayToPlan(
              'Help me build a simple daily morning and night routine with 4 light habits and reminders.'
            )
          }
          className="text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
        >
          Suggest routine
        </button>
      </div>

      {/* Hairline-separated flat list */}
      {filtered.length === 0 ? (
        <div className="py-10 text-center space-y-1">
          <p className="text-sm text-slate-500 dark:text-[#9aa0a6]">
            {filter === 'all' ? 'Your day is clear.' : `No ${filter}s yet.`}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
          {filtered.map((item) => {
            const done = isTaskCompletedToday(item, todayIso);
            return (
              <div key={item.id} className="py-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onToggleTask(item.id)}
                  aria-label={done ? `Mark ${item.title} incomplete` : `Complete ${item.title}`}
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                    done
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'border-slate-300 dark:border-white/25 hover:border-sky-400'
                  }`}
                >
                  {done && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                </button>

                <div className="flex-1 min-w-0">
                  <div
                    className={`text-sm truncate transition ${
                      done
                        ? 'line-through text-slate-400 dark:text-[#7c8088]'
                        : 'text-slate-900 dark:text-[#f1f3f4]'
                    }`}
                  >
                    {item.title}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 dark:text-[#8e918f] mt-0.5 tabular-nums">
                    <span className="capitalize">{item.kind}</span>
                    {item.dueTime && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatDueTime12h(item.dueTime)}</span>
                      </>
                    )}
                    {item.repeatDaily && item.streak > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-600 dark:text-amber-300">
                          {item.streak}d
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteTask(item.id)}
                  aria-label={`Delete ${item.title}`}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-rose-500 dark:text-white/25 dark:hover:text-rose-400 transition shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
