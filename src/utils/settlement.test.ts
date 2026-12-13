import assert from 'node:assert/strict';
import test from 'node:test';
import { createGoaSeedTrip } from '../data/goaTripSeed';
import { evaluateAmountExpression, toCents } from './math';
import {
  computeExpenseSplits,
  computeSuggestedTransfers,
  computeTripBalances,
  computeTripTotal,
  exportTripCsv,
  formatTripSummaryText,
} from './settlement';

test('evaluateAmountExpression handles arithmetic from Excel sheet', () => {
  assert.equal(evaluateAmountExpression('443+200+200+150'), 993);
  assert.equal(evaluateAmountExpression('509+341+348'), 1198);
  assert.equal(evaluateAmountExpression('10*20+70'), 270);
  assert.equal(evaluateAmountExpression('200 + 190*3'), 770);
  assert.equal(evaluateAmountExpression('100 / 0'), null);
  assert.equal(evaluateAmountExpression('abc'), null);
  assert.equal(evaluateAmountExpression(''), null);
});

test('equal split distributes remainder cents with zero drift', () => {
  const trip = createGoaSeedTrip();
  const petrol = trip.expenses.find((e) => e.id === 'exp-petrol');
  if (!petrol) {
    assert.fail('Expected exp-petrol to exist');
  }

  const splits = computeExpenseSplits(petrol, trip.members);
  const sumCents = Object.values(splits).reduce((s, v) => s + toCents(v), 0);
  assert.equal(sumCents, toCents(4421));
});

test('share-based split allocates proportionally and sums exactly', () => {
  const trip = createGoaSeedTrip();
  const customExp = {
    id: 'test-shares',
    title: 'Dinner',
    category: 'food' as const,
    createdAt: '2026-12-01T00:00:00Z',
    payers: [{ memberId: 'pranav', amount: 1000 }],
    splitMode: 'shares' as const,
    participantIds: ['pranav', 'rohit', 'dhiru'],
    shares: { pranav: 2, rohit: 1, dhiru: 1 },
  };
  const splits = computeExpenseSplits(customExp, trip.members);
  assert.equal(splits.pranav, 500);
  assert.equal(splits.rohit, 250);
  assert.equal(splits.dhiru, 250);
});

test('Goa trip balances sum to zero and suggested transfers settle everyone', () => {
  const trip = createGoaSeedTrip();
  const total = computeTripTotal(trip);
  const balances = computeTripBalances(trip);

  const totalPaidCents = balances.reduce((s, b) => s + toCents(b.totalPaid), 0);
  const totalShareCents = balances.reduce(
    (s, b) => s + toCents(b.totalShare),
    0
  );
  const totalNetCents = balances.reduce((s, b) => s + toCents(b.netBalance), 0);

  assert.equal(totalPaidCents, toCents(total));
  assert.equal(totalShareCents, toCents(total));
  assert.equal(totalNetCents, 0);

  const transfers = computeSuggestedTransfers(balances);
  assert.ok(transfers.length > 0 && transfers.length <= trip.members.length - 1);

  // Applying all suggested transfers should zero out all balances
  const settledTrip = {
    ...trip,
    settlements: transfers.map((t, idx) => ({
      id: `s-${idx}`,
      fromMemberId: t.fromMemberId,
      toMemberId: t.toMemberId,
      amount: t.amount,
      createdAt: '2026-12-05T00:00:00Z',
    })),
  };

  const settledBalances = computeTripBalances(settledTrip);
  for (const b of settledBalances) {
    assert.equal(toCents(b.netBalance), 0, `${b.name} should be settled`);
  }
});

test('exportTripCsv and formatTripSummaryText produce valid output', () => {
  const trip = createGoaSeedTrip();
  const csv = exportTripCsv(trip);
  assert.ok(csv.includes('Hotel'));
  assert.ok(csv.includes('TOTAL SHARE'));
  assert.ok(csv.includes('NET BALANCE'));

  const text = formatTripSummaryText(trip);
  assert.ok(text.includes('Goa Trip (Reference)'));
  assert.ok(text.includes('Settle Up Transfers:'));
});

test('Scooty refundable deposit returned to another member shifts balances accurately', () => {
  const trip = createGoaSeedTrip();
  const balances = computeTripBalances(trip);
  const dhiru = balances.find((b) => b.memberId === 'dhiru');
  const rohit = balances.find((b) => b.memberId === 'rohit');

  assert.equal(dhiru?.depositAdjustment, 4000);
  assert.equal(rohit?.depositAdjustment, -4000);
});
