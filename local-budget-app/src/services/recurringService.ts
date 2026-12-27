import {
  db,
  type RecurrenceFrequency,
  type RecurringRule,
  type Transaction,
} from '../db/db';

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Advances an ISO date (YYYY-MM-DD) by one recurrence interval.
 * For monthly rules, preserves preferredDayOfMonth (e.g., 31st -> Feb 28 -> Mar 31).
 */
export function advanceRecurrenceDate(
  isoDate: string,
  frequency: RecurrenceFrequency,
  preferredDayOfMonth?: number
): string {
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const month = (Number(mStr) || 1) - 1; // 0-indexed
  const day = Number(dStr) || 1;

  if (frequency === 'weekly') {
    const d = new Date(year, month, day + 7);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }

  if (frequency === 'yearly') {
    const targetYear = year + 1;
    const maxDay = new Date(targetYear, month + 1, 0).getDate();
    const clampedDay = Math.min(preferredDayOfMonth || day, maxDay);
    return `${targetYear}-${String(month + 1).padStart(2, '0')}-${String(clampedDay).padStart(
      2,
      '0'
    )}`;
  }

  // Monthly
  const nextMonthDate = new Date(year, month + 1, 1);
  const targetYear = nextMonthDate.getFullYear();
  const targetMonth = nextMonthDate.getMonth();
  const maxDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const desiredDay = preferredDayOfMonth || day;
  const clampedDay = Math.min(desiredDay, maxDay);

  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(
    2,
    '0'
  )}`;
}

let isProcessingRecurring = false;

/**
 * Checks all active recurring rules whose nextRunDate <= today and automatically
 * posts them into db.transactions so they count toward the current/next budget.
 * Deduplicates by (recurringRuleId + date) so it can never double-post.
 */
export async function processDueRecurringRules(): Promise<{
  generated: Transaction[];
  count: number;
}> {
  if (isProcessingRecurring) {
    return { generated: [], count: 0 };
  }

  isProcessingRecurring = true;
  const generated: Transaction[] = [];

  try {
    const today = todayISO();
    const allRules = await db.recurringRules.toArray();
    const activeRules = allRules.filter((r) => r.active && r.nextRunDate <= today);

    if (activeRules.length === 0) {
      return { generated: [], count: 0 };
    }

    const existingTxs = await db.transactions.toArray();
    const existingKeys = new Set(
      existingTxs
        .filter((t) => t.recurringRuleId)
        .map((t) => `${t.recurringRuleId}|${t.date}`)
    );

    const newTransactions: Transaction[] = [];
    const updatedRules: RecurringRule[] = [];

    for (const rule of activeRules) {
      let cursorDate = rule.nextRunDate;
      let lastGen = rule.lastGeneratedDate;
      let guard = 0;

      // Safety cap of 12 catch-up cycles per rule
      while (cursorDate <= today && guard < 12) {
        const key = `${rule.id}|${cursorDate}`;
        if (!existingKeys.has(key)) {
          const tx: Transaction = {
            id: crypto.randomUUID(),
            type: rule.type,
            amount: rule.amount,
            currency: rule.currency,
            category: rule.category,
            merchant: rule.merchant,
            date: cursorDate,
            createdAt: Date.now() + guard,
            note: rule.note || `Recurring ${rule.frequency} ${rule.type}`,
            lineItems: [
              {
                name: rule.merchant,
                quantity: 1,
                unitPrice: rule.amount,
                totalPrice: rule.amount,
              },
            ],
            source: 'recurring',
            syncStatus: 'local_only',
            recurringRuleId: rule.id,
          };
          newTransactions.push(tx);
          generated.push(tx);
          existingKeys.add(key);
        }

        lastGen = cursorDate;
        cursorDate = advanceRecurrenceDate(cursorDate, rule.frequency, rule.dayOfMonth);
        guard += 1;
      }

      updatedRules.push({
        ...rule,
        nextRunDate: cursorDate,
        lastGeneratedDate: lastGen,
      });
    }

    if (newTransactions.length > 0 || updatedRules.length > 0) {
      await db.transaction('rw', [db.transactions, db.recurringRules], async () => {
        if (newTransactions.length > 0) {
          await db.transactions.bulkPut(newTransactions);
        }
        if (updatedRules.length > 0) {
          await db.recurringRules.bulkPut(updatedRules);
        }
      });
    }

    return { generated, count: generated.length };
  } finally {
    isProcessingRecurring = false;
  }
}

/**
 * Estimates total monthly recurring expenses and income from active rules
 * (normalizing weekly * 4.33 and yearly / 12).
 */
export function summarizeMonthlyRecurring(rules: RecurringRule[]): {
  monthlyExpenses: number;
  monthlyIncome: number;
  activeCount: number;
} {
  let monthlyExpenses = 0;
  let monthlyIncome = 0;
  let activeCount = 0;

  for (const r of rules) {
    if (!r.active) continue;
    activeCount += 1;
    const monthlyEquivalent =
      r.frequency === 'weekly'
        ? r.amount * 4.333
        : r.frequency === 'yearly'
        ? r.amount / 12
        : r.amount;

    if (r.type === 'income') monthlyIncome += monthlyEquivalent;
    else monthlyExpenses += monthlyEquivalent;
  }

  return {
    monthlyExpenses: Number(monthlyExpenses.toFixed(2)),
    monthlyIncome: Number(monthlyIncome.toFixed(2)),
    activeCount,
  };
}
