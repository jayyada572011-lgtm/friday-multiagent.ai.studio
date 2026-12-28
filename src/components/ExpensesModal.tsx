import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2, Wallet, X } from 'lucide-react';
import { formatINR } from '../data/fridayData';
import {
  downloadExpensesCsv,
  EXPENSE_CATEGORIES,
  getTodayIso,
  inferExpenseCategory,
  type ExpenseBudgetState,
  type ExpenseCategory,
  type ExpenseEntry,
} from '../lib/expensesStore';

interface ExpensesModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: ExpenseBudgetState;
  onAddExpense: (entry: Omit<ExpenseEntry, 'id' | 'createdAt'>) => void;
  onDeleteExpense: (id: string) => void;
  onUpdateBudget: (budget: number) => void;
  onExportPrompt?: (prompt: string) => void;
}

export const ExpensesModal: React.FC<ExpensesModalProps> = ({
  isOpen,
  onClose,
  state,
  onAddExpense,
  onDeleteExpense,
  onUpdateBudget,
}) => {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food');
  const [date, setDate] = useState(getTodayIso());
  const [filterCat, setFilterCat] = useState<ExpenseCategory | 'All'>('All');
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(String(state.monthlyBudget || 25000));
  const [error, setError] = useState('');

  const currentMonth = getTodayIso().slice(0, 7);

  const { monthTotal, categoryTotals, filteredEntries } = useMemo(() => {
    const totals: Record<string, number> = {};
    let total = 0;
    for (const e of state.entries) {
      if (e.date.startsWith(currentMonth)) {
        total += e.amount;
        totals[e.category] = (totals[e.category] || 0) + e.amount;
      }
    }
    const filtered = state.entries.filter(
      (e) => filterCat === 'All' || e.category === filterCat
    );
    return { monthTotal: total, categoryTotals: totals, filteredEntries: filtered };
  }, [state.entries, currentMonth, filterCat]);

  if (!isOpen) return null;

  const pct =
    state.monthlyBudget > 0 ? Math.min(100, Math.round((monthTotal / state.monthlyBudget) * 100)) : 0;
  const remaining = state.monthlyBudget - monthTotal;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    const cleanTitle = title.trim();
    if (!cleanTitle || !Number.isFinite(num) || num <= 0) {
      setError('Enter a description and valid amount.');
      return;
    }
    onAddExpense({
      title: cleanTitle,
      amount: Math.round(num * 100) / 100,
      category,
      date: date || getTodayIso(),
    });
    setTitle('');
    setAmount('');
    setError('');
  };

  const saveBudget = () => {
    const num = Number(budgetDraft);
    if (Number.isFinite(num) && num >= 0) {
      onUpdateBudget(Math.round(num));
    }
    setEditingBudget(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1e1f20] overflow-hidden">
      <div className="bg-[#1e1f20] w-full h-[100dvh] flex flex-col overflow-hidden pt-safe pb-safe">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#282a2c] flex items-center justify-center">
              <Wallet className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Expenses & Monthly Budget</h3>
              <p className="text-xs text-[#8e918f]">
                Type or say &ldquo;Spent ₹450 on lunch&rdquo; anytime in chat or Live mode
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {state.entries.length > 0 && (
              <button
                type="button"
                onClick={() => downloadExpensesCsv(state.entries)}
                className="px-3 py-1.5 rounded-full bg-[#282a2c] hover:bg-[#35373a] text-[#e3e3e3] text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#282a2c] hover:bg-[#37393b] text-[#c4c7c5] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain mobile-scroll space-y-5 flex-1 min-h-0">
          {/* Monthly Budget Summary Card */}
          <div className="p-4 rounded-2xl bg-[#141518] border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs text-[#8e918f]">Spent this month</div>
                <div className="text-2xl font-semibold text-white">{formatINR(monthTotal)}</div>
              </div>
              <div className="text-right">
                {editingBudget ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      value={budgetDraft}
                      onChange={(e) => setBudgetDraft(e.target.value)}
                      className="w-28 bg-[#1e1f20] border border-[#a8c7fa] rounded-lg px-2 py-1 text-xs text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={saveBudget}
                      className="px-2.5 py-1 rounded-lg bg-[#a8c7fa] text-slate-950 font-semibold text-xs"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setBudgetDraft(String(state.monthlyBudget));
                      setEditingBudget(true);
                    }}
                    className="text-xs text-[#a8c7fa] hover:underline"
                  >
                    Budget: {formatINR(state.monthlyBudget)} (Edit)
                  </button>
                )}
                <div
                  className={`text-xs font-medium mt-0.5 ${
                    remaining >= 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {remaining >= 0
                    ? `${formatINR(remaining)} left`
                    : `${formatINR(Math.abs(remaining))} over budget`}
                </div>
              </div>
            </div>

            <div className="h-2.5 rounded-full bg-[#282a2c] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  pct >= 100
                    ? 'bg-rose-400'
                    : pct >= 80
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>

            {/* Category Breakdown Bars */}
            {monthTotal > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {EXPENSE_CATEGORIES.filter((c) => (categoryTotals[c.id] || 0) > 0).map((cat) => {
                  const val = categoryTotals[cat.id] || 0;
                  const share = Math.round((val / monthTotal) * 100);
                  return (
                    <div
                      key={cat.id}
                      className="p-2.5 rounded-xl bg-[#1e1f20] border border-white/5"
                    >
                      <div className="flex items-center justify-between text-xs text-[#e3e3e3]">
                        <span>
                          {cat.icon} {cat.id}
                        </span>
                        <span className="text-[#8e918f]">{share}%</span>
                      </div>
                      <div className="text-xs font-semibold text-white mt-0.5">
                        {formatINR(val)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add Expense Form */}
          <form
            onSubmit={handleAdd}
            className="p-3.5 rounded-2xl bg-[#141518] border border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2"
          >
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setCategory(inferExpenseCategory(e.target.value));
                if (error) setError('');
              }}
              placeholder="What did you spend on? (e.g. Lunch)"
              className="sm:col-span-4 bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
            />
            <input
              type="number"
              min="1"
              step="0.01"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (error) setError('');
              }}
              placeholder="Amount (₹)"
              className="sm:col-span-2 bg-[#1e1f20] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="sm:col-span-2 bg-[#1e1f20] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.id}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="sm:col-span-2 bg-[#1e1f20] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none"
            />
            <button
              type="submit"
              className="sm:col-span-2 bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold rounded-xl px-3 py-2 text-xs inline-flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
            {error && <p className="sm:col-span-12 text-xs text-rose-300">{error}</p>}
          </form>

          {/* Category filter row */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', ...EXPENSE_CATEGORIES.map((c) => c.id)] as Array<'All' | ExpenseCategory>).map(
              (c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setFilterCat(c)}
                  className={`px-2.5 py-1 rounded-full text-xs border transition ${
                    filterCat === c
                      ? 'bg-[#a8c7fa] text-slate-950 border-[#a8c7fa] font-semibold'
                      : 'bg-[#141518] text-[#c4c7c5] border-white/10 hover:bg-[#25272c]'
                  }`}
                >
                  {c}
                </button>
              )
            )}
          </div>

          {/* Entries List */}
          <div className="space-y-2">
            {filteredEntries.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-[#141518] border border-white/10 text-xs text-[#8e918f]">
                No expenses logged yet. Add one above or say &ldquo;Spent ₹250 on coffee&rdquo;.
              </div>
            ) : (
              filteredEntries.map((entry) => {
                const meta = EXPENSE_CATEGORIES.find((c) => c.id === entry.category);
                return (
                  <div
                    key={entry.id}
                    className="px-3.5 py-2.5 rounded-2xl bg-[#141518] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-lg shrink-0">{meta?.icon || '📦'}</span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">{entry.title}</div>
                        <div className="text-[11px] text-[#8e918f]">
                          {entry.category} · {entry.date}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-semibold text-white">
                        {formatINR(entry.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(entry.id)}
                        aria-label={`Delete ${entry.title}`}
                        className="p-1.5 rounded-lg text-[#8e918f] hover:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
