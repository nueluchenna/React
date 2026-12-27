import React, { useMemo, useState } from 'react';
import {
  Repeat,
  Plus,
  Pause,
  Play,
  Trash2,
  Calendar,
} from 'lucide-react';
import {
  db,
  SPENDEE_CATEGORIES,
  formatCurrency,
  type RecurrenceFrequency,
  type RecurringRule,
  type SpendeeCategory,
} from '../db/db';
import {
  processDueRecurringRules,
  summarizeMonthlyRecurring,
  todayISO,
} from '../services/recurringService';
import { CategoryIcon } from './CategoryIcon';

interface RecurringManagerSectionProps {
  recurringRules: RecurringRule[];
  currency: string;
  onShowToast: (msg: string) => void;
}

export const RecurringManagerSection: React.FC<RecurringManagerSectionProps> = ({
  recurringRules,
  currency,
  onShowToast,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<SpendeeCategory>('Housing');
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('monthly');
  const [nextRunDate, setNextRunDate] = useState(() => todayISO());
  const [note, setNote] = useState('');

  const summary = useMemo(
    () => summarizeMonthlyRecurring(recurringRules),
    [recurringRules]
  );

  const sortedRules = useMemo(
    () =>
      [...recurringRules].sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return a.nextRunDate.localeCompare(b.nextRunDate);
      }),
    [recurringRules]
  );

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount.replace(',', '.'));
    if (!merchant.trim() || Number.isNaN(numAmount) || numAmount <= 0) {
      onShowToast('Enter a name and valid amount greater than 0.');
      return;
    }

    const finalCategory: SpendeeCategory = type === 'income' ? 'Income' : category;
    const dayOfMonth = Number(nextRunDate.split('-')[2]) || 1;
    const rule: RecurringRule = {
      id: crypto.randomUUID(),
      type,
      amount: Math.round(numAmount * 100) / 100,
      currency,
      category: finalCategory,
      merchant: merchant.trim(),
      note: note.trim() || `Recurring ${frequency} ${type}`,
      frequency,
      dayOfMonth,
      nextRunDate,
      active: true,
      createdAt: Date.now(),
    };

    await db.recurringRules.put(rule);
    const { count } = await processDueRecurringRules();

    setMerchant('');
    setAmount('');
    setNote('');
    setShowAddForm(false);

    onShowToast(
      count > 0
        ? `Saved "${rule.merchant}" and posted today's entry to your budget.`
        : `Saved "${rule.merchant}" — will auto-add on ${rule.nextRunDate}.`
    );
  };

  const handleToggleActive = async (rule: RecurringRule) => {
    await db.recurringRules.update(rule.id, { active: !rule.active });
    onShowToast(
      !rule.active
        ? `Resumed recurring "${rule.merchant}".`
        : `Paused recurring "${rule.merchant}".`
    );
  };

  const handleDeleteRule = async (rule: RecurringRule) => {
    await db.recurringRules.delete(rule.id);
    onShowToast(`Removed recurring rule "${rule.merchant}".`);
  };

  return (
    <div className="bg-[#F4F6F9] rounded-3xl p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-white border border-[#E2E8F0] text-[#2563EB] flex items-center justify-center shrink-0">
            <Repeat className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display font-bold text-[#0B1221] text-base">
              Recurring expenses & income
            </h2>
            <p className="text-xs text-[#526077] mt-0.5">
              Saved bills and income are automatically posted into each new budget when due
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-xs transition cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showAddForm ? 'Cancel' : 'Add recurring'}</span>
        </button>
      </div>

      {/* Monthly Commitment Strip */}
      {summary.activeCount > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white p-3.5">
            <div className="text-[11px] font-semibold text-[#526077]">
              Recurring bills / mo
            </div>
            <div className="text-base font-display font-bold tabular-nums text-[#0B1221] mt-0.5">
              {formatCurrency(summary.monthlyExpenses, currency)}
            </div>
          </div>
          <div className="rounded-2xl bg-white p-3.5">
            <div className="text-[11px] font-semibold text-[#526077]">
              Recurring income / mo
            </div>
            <div className="text-base font-display font-bold tabular-nums text-[#0D9488] mt-0.5">
              +{formatCurrency(summary.monthlyIncome, currency)}
            </div>
          </div>
        </div>
      )}

      {/* Inline Add Recurring Form */}
      {showAddForm && (
        <form
          onSubmit={(e) => void handleAddRule(e)}
          className="rounded-2xl bg-white p-4 space-y-4 border border-[#E2E8F0]"
        >
          <div className="inline-flex rounded-full bg-[#EBF0F5] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setType('expense');
                if (category === 'Income') setCategory('Housing');
              }}
              className={`px-3.5 py-1 rounded-full transition cursor-pointer ${
                type === 'expense'
                  ? 'bg-white text-[#0B1221] shadow-2xs'
                  : 'text-[#526077] hover:text-[#0B1221]'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => {
                setType('income');
                setCategory('Income');
              }}
              className={`px-3.5 py-1 rounded-full transition cursor-pointer ${
                type === 'income'
                  ? 'bg-white text-[#0D9488] shadow-2xs'
                  : 'text-[#526077] hover:text-[#0B1221]'
              }`}
            >
              Income
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#526077] mb-1">
                Name (e.g. Rent, WLAN, Salary)
              </label>
              <input
                type="text"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder="Rent"
                required
                className="w-full px-3.5 py-2 rounded-xl bg-[#F4F6F9] text-sm text-[#0B1221] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#526077] mb-1">
                Amount ({currency})
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="260.00"
                required
                className="w-full px-3.5 py-2 rounded-xl bg-[#F4F6F9] text-sm font-semibold tabular-nums text-[#0B1221] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#526077] mb-1">
                Category
              </label>
              <select
                value={type === 'income' ? 'Income' : category}
                disabled={type === 'income'}
                onChange={(e) => setCategory(e.target.value as SpendeeCategory)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#F4F6F9] text-sm text-[#0B1221] disabled:opacity-60"
              >
                {SPENDEE_CATEGORIES.filter((c) =>
                  type === 'income' ? c === 'Income' : c !== 'Income'
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#526077] mb-1">
                Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#F4F6F9] text-sm text-[#0B1221]"
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#526077] mb-1">
                Next due date
              </label>
              <input
                type="date"
                value={nextRunDate}
                onChange={(e) => setNextRunDate(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-xl bg-[#F4F6F9] text-sm text-[#0B1221]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#526077] mb-1">
                Note (optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Monthly fixed bill"
                className="w-full px-3.5 py-2 rounded-xl bg-[#F4F6F9] text-sm text-[#0B1221]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-xs font-semibold text-[#0B1221] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
            >
              Save recurring rule
            </button>
          </div>
        </form>
      )}

      {/* Existing Recurring Rules List */}
      {sortedRules.length === 0 ? (
        <div className="rounded-2xl bg-white p-5 text-center text-xs text-[#7C8BA1]">
          No recurring expenses saved yet. Tap <strong>Add recurring</strong> above—or turn on{' '}
          <strong>Repeat automatically</strong> when adding any manual entry.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sortedRules.map((rule) => (
            <div
              key={rule.id}
              className={`rounded-2xl bg-white p-4 flex items-center justify-between gap-3 transition ${
                rule.active ? '' : 'opacity-60'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full border border-[#E2E8F0] bg-white text-[#0B1221] flex items-center justify-center shrink-0">
                  <CategoryIcon category={rule.category} className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-[#0B1221] truncate">
                      {rule.merchant}
                    </span>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                      {rule.frequency}
                    </span>
                    {!rule.active && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EBF0F5] text-[#526077]">
                        Paused
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#7C8BA1] flex items-center gap-1.5 mt-0.5 tabular-nums">
                    <Calendar className="w-3 h-3 shrink-0" />
                    <span>Next: {rule.nextRunDate}</span>
                    <span>· {rule.category}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`text-sm font-bold tabular-nums mr-1 ${
                    rule.type === 'income' ? 'text-[#0D9488]' : 'text-[#0B1221]'
                  }`}
                >
                  {rule.type === 'income' ? '+' : '-'}
                  {formatCurrency(rule.amount, rule.currency || currency)}
                </span>

                <button
                  type="button"
                  onClick={() => void handleToggleActive(rule)}
                  title={rule.active ? 'Pause rule' : 'Resume rule'}
                  className="w-8 h-8 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] flex items-center justify-center transition cursor-pointer"
                >
                  {rule.active ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleDeleteRule(rule)}
                  title="Delete recurring rule"
                  className="w-8 h-8 rounded-full bg-[#FEE2E2] hover:bg-[#FECDD3] text-[#BE123C] flex items-center justify-center transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
