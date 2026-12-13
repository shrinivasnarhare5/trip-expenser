import { CATEGORY_MAP, EXPENSE_CATEGORIES } from '../constants/categories';
import {
  CategorySummary,
  Expense,
  Member,
  MemberBalance,
  SuggestedTransfer,
  Trip,
} from '../types/trip';
import { formatMoney, fromCents, toCents } from './math';

export function getExpenseTotal(expense: Expense): number {
  const cents = expense.payers.reduce((sum, p) => sum + toCents(p.amount), 0);
  return fromCents(cents);
}

/**
 * Computes each member's share for a single expense in major currency units.
 * For equal and share-based splits, distributes remainder cents deterministically
 * so the sum of shares always equals the expense total exactly.
 */
export function computeExpenseSplits(
  expense: Expense,
  members: Member[]
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const m of members) {
    result[m.id] = 0;
  }

  const validMemberIds = new Set(members.map((m) => m.id));
  const participants = expense.participantIds.filter((id) =>
    validMemberIds.has(id)
  );
  const totalCents = toCents(getExpenseTotal(expense));

  if (expense.splitMode === 'exact' && expense.exactAmounts) {
    for (const id of Object.keys(expense.exactAmounts)) {
      if (validMemberIds.has(id)) {
        result[id] = fromCents(toCents(expense.exactAmounts[id] ?? 0));
      }
    }
    return result;
  }

  if (participants.length === 0 || totalCents === 0) {
    return result;
  }

  if (expense.splitMode === 'shares' && expense.shares) {
    const weighted = participants
      .map((id) => ({ id, weight: Math.max(0, expense.shares?.[id] ?? 1) }))
      .filter((item) => item.weight > 0);
    const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);

    if (totalWeight <= 0) {
      return result;
    }

    const allocations = weighted.map((item) => {
      const exact = (totalCents * item.weight) / totalWeight;
      const base = Math.floor(exact);
      return { id: item.id, base, frac: exact - base };
    });

    let remaining =
      totalCents - allocations.reduce((sum, item) => sum + item.base, 0);
    const byFrac = [...allocations].sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < byFrac.length && remaining > 0; i++) {
      byFrac[i].base += 1;
      remaining -= 1;
    }

    for (const item of allocations) {
      result[item.id] = fromCents(item.base);
    }
    return result;
  }

  // Default: equal split across participants
  const baseCents = Math.floor(totalCents / participants.length);
  const remainder = totalCents - baseCents * participants.length;
  participants.forEach((id, idx) => {
    const cents = baseCents + (idx < remainder ? 1 : 0);
    result[id] = fromCents(cents);
  });

  return result;
}

export function computeTripTotal(trip: Trip): number {
  const cents = trip.expenses.reduce(
    (sum, exp) => sum + toCents(getExpenseTotal(exp)),
    0
  );
  return fromCents(cents);
}

/**
 * Computes Paid, Share, Deposit adjustments, Direct Settlements, and Net Balance
 * for every member of a trip.
 */
export function computeTripBalances(trip: Trip): MemberBalance[] {
  const paidCents: Record<string, number> = {};
  const shareCents: Record<string, number> = {};
  const depositAdjCents: Record<string, number> = {};
  const settlementAdjCents: Record<string, number> = {};

  for (const m of trip.members) {
    paidCents[m.id] = 0;
    shareCents[m.id] = 0;
    depositAdjCents[m.id] = 0;
    settlementAdjCents[m.id] = 0;
  }

  for (const exp of trip.expenses) {
    for (const p of exp.payers) {
      if (paidCents[p.memberId] !== undefined) {
        paidCents[p.memberId] += toCents(p.amount);
      }
    }

    const splits = computeExpenseSplits(exp, trip.members);
    for (const [memberId, share] of Object.entries(splits)) {
      if (shareCents[memberId] !== undefined) {
        shareCents[memberId] += toCents(share);
      }
    }

    // If a refundable deposit was paid by one member and returned to another,
    // adjust balances so the receiver owes the original depositor.
    if (
      exp.deposit &&
      exp.deposit.status === 'returned' &&
      exp.deposit.amount > 0 &&
      exp.deposit.returnedToMemberId &&
      exp.deposit.returnedToMemberId !== exp.deposit.paidByMemberId
    ) {
      const depCents = toCents(exp.deposit.amount);
      if (depositAdjCents[exp.deposit.paidByMemberId] !== undefined) {
        depositAdjCents[exp.deposit.paidByMemberId] += depCents;
      }
      if (depositAdjCents[exp.deposit.returnedToMemberId] !== undefined) {
        depositAdjCents[exp.deposit.returnedToMemberId] -= depCents;
      }
    }
  }

  for (const s of trip.settlements) {
    const amtCents = toCents(s.amount);
    if (settlementAdjCents[s.fromMemberId] !== undefined) {
      settlementAdjCents[s.fromMemberId] += amtCents;
    }
    if (settlementAdjCents[s.toMemberId] !== undefined) {
      settlementAdjCents[s.toMemberId] -= amtCents;
    }
  }

  return trip.members.map((m) => {
    const netCents =
      paidCents[m.id] -
      shareCents[m.id] +
      depositAdjCents[m.id] +
      settlementAdjCents[m.id];

    return {
      memberId: m.id,
      name: m.name,
      color: m.color,
      totalPaid: fromCents(paidCents[m.id]),
      totalShare: fromCents(shareCents[m.id]),
      depositAdjustment: fromCents(depositAdjCents[m.id]),
      settlementAdjustment: fromCents(settlementAdjCents[m.id]),
      netBalance: fromCents(netCents),
    };
  });
}

/**
 * Computes minimum number of transfers to settle all net balances using
 * greedy matching between largest debtor and largest creditor.
 */
export function computeSuggestedTransfers(
  balances: MemberBalance[]
): SuggestedTransfer[] {
  const creditors = balances
    .filter((b) => toCents(b.netBalance) > 0)
    .map((b) => ({
      memberId: b.memberId,
      name: b.name,
      cents: toCents(b.netBalance),
    }))
    .sort((a, b) => b.cents - a.cents);

  const debtors = balances
    .filter((b) => toCents(b.netBalance) < 0)
    .map((b) => ({
      memberId: b.memberId,
      name: b.name,
      cents: -toCents(b.netBalance),
    }))
    .sort((a, b) => b.cents - a.cents);

  const transfers: SuggestedTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amountCents = Math.min(debtor.cents, creditor.cents);

    if (amountCents > 0) {
      transfers.push({
        fromMemberId: debtor.memberId,
        fromName: debtor.name,
        toMemberId: creditor.memberId,
        toName: creditor.name,
        amount: fromCents(amountCents),
      });
    }

    debtor.cents -= amountCents;
    creditor.cents -= amountCents;

    if (debtor.cents === 0) i++;
    if (creditor.cents === 0) j++;
  }

  return transfers;
}

export function computeCategorySummaries(trip: Trip): CategorySummary[] {
  const totalCents = toCents(computeTripTotal(trip));
  const totals: Record<string, { cents: number; count: number }> = {};

  for (const cat of EXPENSE_CATEGORIES) {
    totals[cat.id] = { cents: 0, count: 0 };
  }

  for (const exp of trip.expenses) {
    const bucket = totals[exp.category] ?? totals.other;
    bucket.cents += toCents(getExpenseTotal(exp));
    bucket.count += 1;
  }

  return EXPENSE_CATEGORIES.map((cat) => {
    const bucket = totals[cat.id];
    const total = fromCents(bucket.cents);
    const percentage =
      totalCents > 0 ? Math.round((bucket.cents / totalCents) * 1000) / 10 : 0;
    return {
      category: cat.id,
      label: cat.label,
      total,
      count: bucket.count,
      percentage,
      color: cat.color,
    };
  })
    .filter((item) => item.count > 0)
    .sort((a, b) => b.total - a.total);
}

export function formatPayersLabel(
  expense: Expense,
  members: Member[],
  currencySymbol: string
): string {
  const memberById = new Map(members.map((m) => [m.id, m.name]));
  return expense.payers
    .map((p) => {
      const name = memberById.get(p.memberId) ?? 'Unknown';
      return expense.payers.length > 1
        ? `${name} (${formatMoney(p.amount, currencySymbol)})`
        : name;
    })
    .join(', ');
}

export function formatTripSummaryText(trip: Trip): string {
  const sym = trip.currencySymbol;
  const total = computeTripTotal(trip);
  const balances = computeTripBalances(trip);
  const transfers = computeSuggestedTransfers(balances);

  const lines: string[] = [
    `*${trip.name} — Expense Summary*`,
    `Total Trip Spend: ${formatMoney(total, sym)} (${trip.expenses.length} items)`,
    '',
    '*Member Summary (Paid | Share | Net):*',
  ];

  for (const b of balances) {
    const sign = b.netBalance > 0.005 ? '+' : '';
    lines.push(
      `• ${b.name}: Paid ${formatMoney(b.totalPaid, sym)} | Share ${formatMoney(
        b.totalShare,
        sym
      )} | Net ${sign}${formatMoney(b.netBalance, sym)}`
    );
  }

  lines.push('');
  lines.push('*Settle Up Transfers:*');
  if (transfers.length === 0) {
    lines.push('All settled up!');
  } else {
    for (const t of transfers) {
      lines.push(
        `• ${t.fromName} → ${t.toName}: ${formatMoney(t.amount, sym)}`
      );
    }
  }

  return lines.join('\n');
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTripCsv(trip: Trip): string {
  const memberHeaders = trip.members.map((m) => m.name);
  const headers = [
    'Item',
    'Category',
    'Day',
    'Who Paid / How Much',
    'Total',
    'Comment',
    ...memberHeaders,
  ];

  const rows: string[][] = [headers];
  const memberById = new Map(trip.members.map((m) => [m.id, m.name]));

  for (const exp of trip.expenses) {
    const splits = computeExpenseSplits(exp, trip.members);
    const total = getExpenseTotal(exp);
    const payersText = exp.payers
      .map((p) => `${memberById.get(p.memberId) ?? '?'}/${p.amount}`)
      .join(' + ');

    rows.push([
      exp.title,
      CATEGORY_MAP[exp.category].label,
      exp.dayLabel ?? '',
      payersText,
      String(total),
      exp.notes ?? '',
      ...trip.members.map((m) => {
        const share = splits[m.id] ?? 0;
        return share > 0 ? String(share) : '';
      }),
    ]);
  }

  const balances = computeTripBalances(trip);
  rows.push([
    'TOTAL SHARE',
    '',
    '',
    '',
    String(computeTripTotal(trip)),
    '',
    ...balances.map((b) => String(b.totalShare)),
  ]);
  rows.push([
    'TOTAL PAID',
    '',
    '',
    '',
    String(computeTripTotal(trip)),
    '',
    ...balances.map((b) => String(b.totalPaid)),
  ]);
  rows.push([
    'NET BALANCE',
    '',
    '',
    '',
    '0',
    '+ gets back / - owes',
    ...balances.map((b) => String(b.netBalance)),
  ]);

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
