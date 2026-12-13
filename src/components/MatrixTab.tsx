import React, { useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Expense, Trip } from '../types/trip';
import { formatMoney } from '../utils/math';
import {
  computeExpenseSplits,
  computeTripBalances,
  computeTripTotal,
  formatPayersLabel,
  getExpenseTotal,
} from '../utils/settlement';

interface MatrixTabProps {
  trip: Trip;
  onEditExpense: (expense: Expense) => void;
}

const ITEM_COL_WIDTH = 148;
const PAYER_COL_WIDTH = 156;
const TOTAL_COL_WIDTH = 92;
const MEMBER_COL_WIDTH = 88;
const NOTES_COL_WIDTH = 170;

export function MatrixTab({ trip, onEditExpense }: MatrixTabProps) {
  const balances = useMemo(() => computeTripBalances(trip), [trip]);
  const tripTotal = useMemo(() => computeTripTotal(trip), [trip]);

  return (
    <View style={styles.container}>
      <View style={styles.hintBar}>
        <Text style={styles.hintText}>
          Excel Sheet View · Scroll horizontally & tap any row to edit
        </Text>
      </View>

      <ScrollView
        style={styles.verticalScroll}
        contentContainerStyle={styles.verticalContent}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={styles.table}>
            {/* Header Row */}
            <View style={[styles.row, styles.headerRow]}>
              <Text style={[styles.headerCell, { width: ITEM_COL_WIDTH }]}>
                Item
              </Text>
              <Text style={[styles.headerCell, { width: PAYER_COL_WIDTH }]}>
                Who Paid
              </Text>
              <Text
                style={[
                  styles.headerCell,
                  styles.numCell,
                  { width: TOTAL_COL_WIDTH },
                ]}
              >
                Total
              </Text>
              {trip.members.map((m) => (
                <Text
                  key={m.id}
                  style={[
                    styles.headerCell,
                    styles.numCell,
                    { width: MEMBER_COL_WIDTH },
                  ]}
                  numberOfLines={1}
                >
                  {m.name}
                </Text>
              ))}
              <Text style={[styles.headerCell, { width: NOTES_COL_WIDTH }]}>
                Comment
              </Text>
            </View>

            {/* Expense Rows */}
            {trip.expenses.map((exp, idx) => {
              const total = getExpenseTotal(exp);
              const splits = computeExpenseSplits(exp, trip.members);
              const payersStr = formatPayersLabel(
                exp,
                trip.members,
                trip.currencySymbol
              );

              return (
                <TouchableOpacity
                  key={exp.id}
                  activeOpacity={0.7}
                  onPress={() => onEditExpense(exp)}
                  style={[
                    styles.row,
                    idx % 2 === 1 ? styles.zebraRow : styles.whiteRow,
                  ]}
                >
                  <View style={[styles.cellBox, { width: ITEM_COL_WIDTH }]}>
                    <Text style={styles.itemText} numberOfLines={1}>
                      {exp.title}
                    </Text>
                    {exp.dayLabel ? (
                      <Text style={styles.daySubText}>{exp.dayLabel}</Text>
                    ) : null}
                  </View>

                  <View style={[styles.cellBox, { width: PAYER_COL_WIDTH }]}>
                    <Text style={styles.payerText} numberOfLines={2}>
                      {payersStr}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.cell,
                      styles.numCell,
                      styles.boldText,
                      { width: TOTAL_COL_WIDTH },
                    ]}
                  >
                    {formatMoney(total, trip.currencySymbol)}
                  </Text>

                  {trip.members.map((m) => {
                    const share = splits[m.id] ?? 0;
                    return (
                      <Text
                        key={m.id}
                        style={[
                          styles.cell,
                          styles.numCell,
                          share === 0 && styles.mutedCell,
                          { width: MEMBER_COL_WIDTH },
                        ]}
                      >
                        {share > 0
                          ? formatMoney(share, trip.currencySymbol)
                          : '—'}
                      </Text>
                    );
                  })}

                  <Text
                    style={[
                      styles.cell,
                      styles.notesCell,
                      { width: NOTES_COL_WIDTH },
                    ]}
                    numberOfLines={2}
                  >
                    {exp.notes ?? ''}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {/* Summary: Total Share */}
            <View style={[styles.row, styles.summaryRow]}>
              <Text
                style={[
                  styles.summaryLabel,
                  { width: ITEM_COL_WIDTH + PAYER_COL_WIDTH },
                ]}
              >
                TOTAL SHARE
              </Text>
              <Text
                style={[
                  styles.summaryCell,
                  styles.numCell,
                  { width: TOTAL_COL_WIDTH },
                ]}
              >
                {formatMoney(tripTotal, trip.currencySymbol)}
              </Text>
              {balances.map((b) => (
                <Text
                  key={b.memberId}
                  style={[
                    styles.summaryCell,
                    styles.numCell,
                    { width: MEMBER_COL_WIDTH },
                  ]}
                >
                  {formatMoney(b.totalShare, trip.currencySymbol)}
                </Text>
              ))}
              <Text style={[styles.summaryCell, { width: NOTES_COL_WIDTH }]}>
                Per-person cost
              </Text>
            </View>

            {/* Summary: Total Paid */}
            <View style={[styles.row, styles.paidRow]}>
              <Text
                style={[
                  styles.summaryLabel,
                  { width: ITEM_COL_WIDTH + PAYER_COL_WIDTH },
                ]}
              >
                TOTAL PAID
              </Text>
              <Text
                style={[
                  styles.summaryCell,
                  styles.numCell,
                  { width: TOTAL_COL_WIDTH },
                ]}
              >
                {formatMoney(tripTotal, trip.currencySymbol)}
              </Text>
              {balances.map((b) => (
                <Text
                  key={b.memberId}
                  style={[
                    styles.summaryCell,
                    styles.numCell,
                    { width: MEMBER_COL_WIDTH },
                  ]}
                >
                  {formatMoney(b.totalPaid, trip.currencySymbol)}
                </Text>
              ))}
              <Text style={[styles.summaryCell, { width: NOTES_COL_WIDTH }]}>
                Out of pocket
              </Text>
            </View>

            {/* Summary: Net Balance */}
            <View style={[styles.row, styles.netRow]}>
              <Text
                style={[
                  styles.summaryLabel,
                  { width: ITEM_COL_WIDTH + PAYER_COL_WIDTH },
                ]}
              >
                NET BALANCE
              </Text>
              <Text
                style={[
                  styles.summaryCell,
                  styles.numCell,
                  { width: TOTAL_COL_WIDTH },
                ]}
              >
                {formatMoney(0, trip.currencySymbol)}
              </Text>
              {balances.map((b) => {
                const pos = b.netBalance > 0.005;
                const neg = b.netBalance < -0.005;
                return (
                  <Text
                    key={b.memberId}
                    style={[
                      styles.summaryCell,
                      styles.numCell,
                      pos && styles.positiveText,
                      neg && styles.negativeText,
                      { width: MEMBER_COL_WIDTH },
                    ]}
                  >
                    {pos ? '+' : ''}
                    {formatMoney(b.netBalance, trip.currencySymbol)}
                  </Text>
                );
              })}
              <Text style={[styles.summaryCell, { width: NOTES_COL_WIDTH }]}>
                + Gets back / - Owes
              </Text>
            </View>
          </View>
        </ScrollView>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  hintBar: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#DBEAFE',
  },
  hintText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1D4ED8',
  },
  verticalScroll: {
    flex: 1,
  },
  verticalContent: {
    paddingBottom: 100,
  },
  table: {
    backgroundColor: '#FFFFFF',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    minHeight: 44,
  },
  headerRow: {
    backgroundColor: '#0F172A',
    minHeight: 42,
  },
  headerCell: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  whiteRow: {
    backgroundColor: '#FFFFFF',
  },
  zebraRow: {
    backgroundColor: '#F8FAFC',
  },
  cellBox: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  cell: {
    fontSize: 12,
    color: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  itemText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  daySubText: {
    fontSize: 10,
    color: '#2563EB',
    fontWeight: '600',
  },
  payerText: {
    fontSize: 11,
    color: '#475569',
  },
  numCell: {
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  boldText: {
    fontWeight: '700',
    color: '#0F172A',
  },
  mutedCell: {
    color: '#CBD5E1',
  },
  notesCell: {
    fontSize: 11,
    color: '#64748B',
  },
  summaryRow: {
    backgroundColor: '#F1F5F9',
    borderTopWidth: 2,
    borderTopColor: '#CBD5E1',
  },
  paidRow: {
    backgroundColor: '#F8FAFC',
  },
  netRow: {
    backgroundColor: '#EFF6FF',
    borderBottomWidth: 2,
    borderBottomColor: '#BFDBFE',
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  summaryCell: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  positiveText: {
    color: '#059669',
    fontWeight: '800',
  },
  negativeText: {
    color: '#DC2626',
    fontWeight: '800',
  },
});
