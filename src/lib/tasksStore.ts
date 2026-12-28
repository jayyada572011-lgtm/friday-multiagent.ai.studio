export interface PersonalTaskItem {
  id: string;
  title: string;
  kind: 'reminder' | 'habit';
  dueTime?: string; // HH:MM (24h)
  dueDate?: string; // YYYY-MM-DD
  repeatDaily: boolean;
  completed: boolean;
  completedDates: string[]; // YYYY-MM-DD dates for habits/daily streaks
  streak: number;
  bestStreak: number;
  createdAt: string;
  lastNotifiedDate?: string;
}

export function getTodayIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getTodayIsoDate(dt);
}

export function computeHabitStreak(completedDates: string[], todayIso = getTodayIsoDate()): number {
  const set = new Set(completedDates.filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)));
  if (set.size === 0) return 0;
  let cursor = set.has(todayIso) ? todayIso : addDaysIso(todayIso, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDaysIso(cursor, -1);
  }
  return streak;
}

export function isTaskCompletedToday(item: PersonalTaskItem, todayIso = getTodayIsoDate()): boolean {
  if (item.kind === 'habit' || item.repeatDaily) {
    return item.completedDates.includes(todayIso);
  }
  return item.completed;
}

export function togglePersonalTask(
  item: PersonalTaskItem,
  todayIso = getTodayIsoDate()
): PersonalTaskItem {
  if (item.kind === 'habit' || item.repeatDaily) {
    const exists = item.completedDates.includes(todayIso);
    const nextDates = exists
      ? item.completedDates.filter((d) => d !== todayIso)
      : Array.from(new Set([...item.completedDates, todayIso])).sort();
    const nextStreak = computeHabitStreak(nextDates, todayIso);
    return {
      ...item,
      completed: !exists,
      completedDates: nextDates.slice(-365),
      streak: nextStreak,
      bestStreak: Math.max(item.bestStreak || 0, nextStreak),
    };
  }
  return {
    ...item,
    completed: !item.completed,
    completedDates: !item.completed
      ? Array.from(new Set([...item.completedDates, todayIso])).slice(-30)
      : item.completedDates.filter((d) => d !== todayIso),
  };
}

export function sanitizeTaskList(raw: unknown): PersonalTaskItem[] {
  if (!Array.isArray(raw)) return [];
  const todayIso = getTodayIsoDate();
  const out: PersonalTaskItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<PersonalTaskItem>;
    const title = typeof item.title === 'string' ? item.title.trim().slice(0, 140) : '';
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 80) : '';
    if (!title || !id) continue;
    const kind = item.kind === 'habit' ? 'habit' : 'reminder';
    const repeatDaily = kind === 'habit' ? true : Boolean(item.repeatDaily);
    const completedDates = Array.isArray(item.completedDates)
      ? item.completedDates
          .filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
          .slice(-365)
      : [];
    const streak = repeatDaily ? computeHabitStreak(completedDates, todayIso) : 0;
    out.push({
      id,
      title,
      kind,
      dueTime:
        typeof item.dueTime === 'string' && /^\d{2}:\d{2}$/.test(item.dueTime)
          ? item.dueTime
          : undefined,
      dueDate:
        typeof item.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate)
          ? item.dueDate
          : undefined,
      repeatDaily,
      completed: repeatDaily ? completedDates.includes(todayIso) : Boolean(item.completed),
      completedDates,
      streak,
      bestStreak: Math.max(typeof item.bestStreak === 'number' ? item.bestStreak : 0, streak),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      lastNotifiedDate:
        typeof item.lastNotifiedDate === 'string' ? item.lastNotifiedDate : undefined,
    });
    if (out.length >= 200) break;
  }
  return out;
}

export function formatDueTime12h(hhmm?: string): string {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
}
