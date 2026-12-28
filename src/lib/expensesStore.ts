export type ExpenseCategory =
  | 'Food'
  | 'Travel'
  | 'Shopping'
  | 'Bills'
  | 'Health'
  | 'Work'
  | 'Fun'
  | 'Other';

export interface ExpenseEntry {
  id: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD
  note?: string;
  createdAt: string;
}

export interface ExpenseBudgetState {
  monthlyBudget: number;
  entries: ExpenseEntry[];
}

export const EXPENSES_STORAGE_KEY = 'friday_expenses_budget_v1';
const MAX_EXPENSE_ENTRIES = 500;

export const EXPENSE_CATEGORIES: Array<{
  id: ExpenseCategory;
  icon: string;
  color: string;
}> = [
  { id: 'Food', icon: '🍽️', color: '#f59e0b' },
  { id: 'Travel', icon: '🚗', color: '#38bdf8' },
  { id: 'Shopping', icon: '🛍️', color: '#a78bfa' },
  { id: 'Bills', icon: '💡', color: '#fb7185' },
  { id: 'Health', icon: '💊', color: '#34d399' },
  { id: 'Work', icon: '💼', color: '#60a5fa' },
  { id: 'Fun', icon: '🎬', color: '#f472b6' },
  { id: 'Other', icon: '📦', color: '#94a3b8' },
];

export const DEFAULT_EXPENSE_BUDGET_STATE: ExpenseBudgetState = {
  monthlyBudget: 25000,
  entries: [],
};

export function inferExpenseCategory(text: string): ExpenseCategory {
  const lower = text.toLowerCase();
  if (/(lunch|dinner|breakfast|food|coffee|tea|chai|snack|zomato|swiggy|restaurant|cafe|grocer|milk|veg|fruit|pizza|burger|meal)/.test(lower)) {
    return 'Food';
  }
  if (/(uber|ola|rapido|auto|cab|taxi|bus|train|metro|flight|fuel|petrol|diesel|toll|parking|travel|ticket)/.test(lower)) {
    return 'Travel';
  }
  if (/(amazon|flipkart|myntra|meesho|shop|clothes|shoe|gift|gadget|phone|laptop|buy|bought|order)/.test(lower)) {
    return 'Shopping';
  }
  if (/(rent|electricity|power|wifi|internet|broadband|recharge|mobile|bill|water|gas|emi|subscription|netflix|spotify)/.test(lower)) {
    return 'Bills';
  }
  if (/(doctor|hospital|medicine|pharmacy|health|gym|fitness|dental|clinic|test|lab)/.test(lower)) {
    return 'Health';
  }
  if (/(office|work|client|software|course|book|domain|hosting|printer|stationery)/.test(lower)) {
    return 'Work';
  }
  if (/(movie|cinema|concert|party|game|trip|outing|fun|club)/.test(lower)) {
    return 'Fun';
  }
  return 'Other';
}

export function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function sanitizeExpenseBudgetState(raw: unknown): ExpenseBudgetState {
  if (!raw || typeof raw !== 'object') return DEFAULT_EXPENSE_BUDGET_STATE;
  const obj = raw as Partial<ExpenseBudgetState>;
  const monthlyBudget =
    typeof obj.monthlyBudget === 'number' && Number.isFinite(obj.monthlyBudget) && obj.monthlyBudget >= 0
      ? Math.round(obj.monthlyBudget)
      : 25000;

  const validCats = new Set<ExpenseCategory>(EXPENSE_CATEGORIES.map((c) => c.id));
  const entries: ExpenseEntry[] = [];
  if (Array.isArray(obj.entries)) {
    const seen = new Set<string>();
    for (const item of obj.entries) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Partial<ExpenseEntry>;
      const amount = typeof e.amount === 'number' ? e.amount : Number(e.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) continue;
      const title = typeof e.title === 'string' ? e.title.trim().slice(0, 80) : '';
      if (!title) continue;
      const id =
        typeof e.id === 'string' && e.id.trim()
          ? e.id.trim().slice(0, 64)
          : `exp-${Date.now()}-${entries.length}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const category: ExpenseCategory =
        typeof e.category === 'string' && validCats.has(e.category as ExpenseCategory)
          ? (e.category as ExpenseCategory)
          : inferExpenseCategory(title);
      const date =
        typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)
          ? e.date
          : getTodayIso();
      entries.push({
        id,
        title,
        amount: Math.round(amount * 100) / 100,
        category,
        date,
        ...(typeof e.note === 'string' && e.note.trim() ? { note: e.note.trim().slice(0, 160) } : {}),
        createdAt:
          typeof e.createdAt === 'string' && e.createdAt.trim()
            ? e.createdAt
            : new Date().toISOString(),
      });
      if (entries.length >= MAX_EXPENSE_ENTRIES) break;
    }
  }

  return { monthlyBudget, entries };
}

export function loadExpenseBudgetLocal(): ExpenseBudgetState {
  if (typeof window === 'undefined') return DEFAULT_EXPENSE_BUDGET_STATE;
  try {
    const raw = window.localStorage.getItem(EXPENSES_STORAGE_KEY);
    if (!raw) return DEFAULT_EXPENSE_BUDGET_STATE;
    return sanitizeExpenseBudgetState(JSON.parse(raw));
  } catch {
    return DEFAULT_EXPENSE_BUDGET_STATE;
  }
}

export function saveExpenseBudgetLocal(state: ExpenseBudgetState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

/**
 * Parses natural-language expense logging commands such as:
 * - "Spent ₹450 on lunch"
 * - "Paid 1200 for uber"
 * - "Bought coffee for 180"
 * - "Log expense 300 groceries"
 */
export function parseNaturalExpense(
  input: string
): Omit<ExpenseEntry, 'id' | 'createdAt'> | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (trimmed.length > 140) return null;

  // Pattern 1: "spent/paid/log expense/expense [₹|rs|inr] 450 on/for <title>"
  let m =
    /^(?:i\s+)?(?:spent|paid|expense|log\s+expense|add\s+expense|logged)\s+(?:₹|rs\.?|inr)?\s*(\d+(?:,\d+)*(?:\.\d{1,2})?)\s*(?:₹|rs\.?|inr|rupees)?\s+(?:on|for|at|to)?\s*(.+?)[.!]*$/i.exec(
      trimmed
    );
  if (m) {
    const amount = Number(m[1].replace(/,/g, ''));
    const title = m[2].trim().slice(0, 80);
    if (Number.isFinite(amount) && amount > 0 && title) {
      return {
        title: title.charAt(0).toUpperCase() + title.slice(1),
        amount: Math.round(amount * 100) / 100,
        category: inferExpenseCategory(title),
        date: getTodayIso(),
      };
    }
  }

  // Pattern 2: "bought <title> for [₹|rs|inr] 180"
  m =
    /^(?:i\s+)?(?:bought|ordered|paid\s+for)\s+(.+?)\s+(?:for|at|cost|costing)\s+(?:₹|rs\.?|inr)?\s*(\d+(?:,\d+)*(?:\.\d{1,2})?)\s*(?:₹|rs\.?|inr|rupees)?[.!]*$/i.exec(
      trimmed
    );
  if (m) {
    const title = m[1].trim().slice(0, 80);
    const amount = Number(m[2].replace(/,/g, ''));
    if (Number.isFinite(amount) && amount > 0 && title) {
      return {
        title: title.charAt(0).toUpperCase() + title.slice(1),
        amount: Math.round(amount * 100) / 100,
        category: inferExpenseCategory(title),
        date: getTodayIso(),
      };
    }
  }

  return null;
}

export function buildExpensesCsv(entries: ExpenseEntry[]): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = ['Date,Title,Category,Amount (INR),Note'];
  for (const e of entries) {
    lines.push(
      [esc(e.date), esc(e.title), esc(e.category), String(e.amount), esc(e.note || '')].join(',')
    );
  }
  return lines.join('\n');
}

export function downloadExpensesCsv(entries: ExpenseEntry[]): void {
  const csv = buildExpensesCsv(entries);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `friday-expenses-${getTodayIso()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
