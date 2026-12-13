import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CATEGORY_MAP, EXPENSE_CATEGORIES } from '../constants/categories';
import { Expense, ExpenseCategory, Trip } from '../types/trip';
import { formatMoney } from '../utils/math';
import {
  computeExpenseSplits,
  formatPayersLabel,
  getExpenseTotal,
} from '../utils/settlement';

interface ExpensesTabProps {
  trip: Trip;
  onEditExpense: (expense: Expense) => void;
  onMarkDepositReturned: (expenseId: string, returnedToMemberId: string) => void;
}

export function ExpensesTab({
  trip,
  onEditExpense,
  onMarkDepositReturned,
}: ExpensesTabProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    ExpenseCategory | 'all'
  >('all');
  const [selectedMemberId, setSelectedMemberId] = useState<string | 'all'>(
    'all'
  );

  const memberById = useMemo(
    () => new Map(trip.members.map((m) => [m.id, m])),
    [trip.members]
  );

  const heldDeposits = useMemo(
    () =>
      trip.expenses.filter(
        (e) => e.deposit && e.deposit.status === 'held' && e.deposit.amount > 0
      ),
    [trip.expenses]
  );

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trip.expenses.filter((exp) => {
      if (selectedCategory !== 'all' && exp.category !== selectedCategory) {
        return false;
      }
      if (selectedMemberId !== 'all') {
        const isPayer = exp.payers.some((p) => p.memberId === selectedMemberId);
        const isParticipant = exp.participantIds.includes(selectedMemberId);
        if (!isPayer && !isParticipant) return false;
      }
      if (q) {
        const hay = [
          exp.title,
          exp.notes ?? '',
          exp.dayLabel ?? '',
          ...exp.payers.map((p) => memberById.get(p.memberId)?.name ?? ''),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trip.expenses, selectedCategory, selectedMemberId, search, memberById]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + getExpenseTotal(e), 0),
    [filteredExpenses]
  );

  return (
    <View style={styles.container}>
      {/* Search & Filters */}
      <View style={styles.filterSection}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color="#64748B" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search item, payer, day, or note..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          <TouchableOpacity
            style={[
              styles.chip,
              selectedCategory === 'all' && styles.chipActive,
            ]}
            onPress={() => setSelectedCategory('all')}
          >
            <Text
              style={[
                styles.chipText,
                selectedCategory === 'all' && styles.chipTextActive,
              ]}
            >
              All ({trip.expenses.length})
            </Text>
          </TouchableOpacity>

          {EXPENSE_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() =>
                  setSelectedCategory(active ? 'all' : cat.id)
                }
              >
                <Ionicons
                  name={cat.icon as keyof typeof Ionicons.glyphMap}
                  size={14}
                  color={active ? '#FFFFFF' : cat.color}
                />
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          <TouchableOpacity
            style={[
              styles.memberChip,
              selectedMemberId === 'all' && styles.memberChipActive,
            ]}
            onPress={() => setSelectedMemberId('all')}
          >
            <Text
              style={[
                styles.memberChipText,
                selectedMemberId === 'all' && styles.memberChipTextActive,
              ]}
            >
              Everyone
            </Text>
          </TouchableOpacity>
          {trip.members.map((m) => {
            const active = selectedMemberId === m.id;
            return (
              <TouchableOpacity
                key={m.id}
                style={[
                  styles.memberChip,
                  active && styles.memberChipActive,
                ]}
                onPress={() =>
                  setSelectedMemberId(active ? 'all' : m.id)
                }
              >
                <View
                  style={[styles.dot, { backgroundColor: m.color }]}
                />
                <Text
                  style={[
                    styles.memberChipText,
                    active && styles.memberChipTextActive,
                  ]}
                >
                  {m.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Held Deposits Banner */}
        {heldDeposits.length > 0 && (
          <View style={styles.depositBanner}>
            <View style={styles.depositHeader}>
              <Ionicons name="shield-checkmark" size={18} color="#B45309" />
              <Text style={styles.depositBannerTitle}>
                Held Security Deposits ({heldDeposits.length})
              </Text>
            </View>
            {heldDeposits.map((exp) => {
              const dep = exp.deposit!;
              const payerName =
                memberById.get(dep.paidByMemberId)?.name ?? 'Member';
              return (
                <View key={exp.id} style={styles.depositItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.depositItemText}>
                      {exp.title}: {formatMoney(dep.amount, trip.currencySymbol)}{' '}
                      paid by {payerName}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.returnBtn}
                    onPress={() =>
                      onMarkDepositReturned(exp.id, dep.paidByMemberId)
                    }
                  >
                    <Text style={styles.returnBtnText}>Mark Returned</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}

        {/* Filter summary bar */}
        <View style={styles.summaryStrip}>
          <Text style={styles.summaryStripText}>
            Showing {filteredExpenses.length} expense
            {filteredExpenses.length === 1 ? '' : 's'}
          </Text>
          <Text style={styles.summaryStripAmount}>
            {formatMoney(filteredTotal, trip.currencySymbol)}
          </Text>
        </View>

        {filteredExpenses.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="receipt-outline" size={40} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No matching expenses</Text>
            <Text style={styles.emptySubtitle}>
              Try clearing your filters or tap + Add Expense below.
            </Text>
          </View>
        ) : (
          filteredExpenses.map((exp) => {
            const cat = CATEGORY_MAP[exp.category];
            const total = getExpenseTotal(exp);
            const splits = computeExpenseSplits(exp, trip.members);
            const perPersonAvg =
              exp.participantIds.length > 0
                ? total / exp.participantIds.length
                : 0;

            return (
              <TouchableOpacity
                key={exp.id}
                style={styles.card}
                activeOpacity={0.75}
                onPress={() => onEditExpense(exp)}
              >
                <View style={styles.cardTop}>
                  <View
                    style={[
                      styles.iconBadge,
                      { backgroundColor: cat.bgColor },
                    ]}
                  >
                    <Ionicons
                      name={cat.icon as keyof typeof Ionicons.glyphMap}
                      size={20}
                      color={cat.color}
                    />
                  </View>

                  <View style={styles.cardInfo}>
                    <View style={styles.titleRow}>
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {exp.title}
                      </Text>
                      {exp.dayLabel ? (
                        <View style={styles.dayBadge}>
                          <Text style={styles.dayBadgeText}>
                            {exp.dayLabel}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <Text style={styles.payerText} numberOfLines={2}>
                      Paid by{' '}
                      <Text style={styles.payerBold}>
                        {formatPayersLabel(
                          exp,
                          trip.members,
                          trip.currencySymbol
                        )}
                      </Text>
                    </Text>

                    {exp.notes ? (
                      <Text style={styles.notesText} numberOfLines={2}>
                        {exp.notes}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.amountCol}>
                    <Text style={styles.totalAmount}>
                      {formatMoney(total, trip.currencySymbol)}
                    </Text>
                    <Text style={styles.splitSummary}>
                      {exp.splitMode === 'exact'
                        ? 'Custom split'
                        : exp.splitMode === 'shares'
                        ? 'By shares'
                        : `${formatMoney(
                            perPersonAvg,
                            trip.currencySymbol
                          )} / person`}
                    </Text>
                  </View>
                </View>

                {/* Member split pills */}
                <View style={styles.cardFooter}>
                  <View style={styles.participantsRow}>
                    <Text style={styles.splitCountBadge}>
                      {exp.participantIds.length}/{trip.members.length} split
                    </Text>
                    {exp.deposit && exp.deposit.amount > 0 ? (
                      <View
                        style={[
                          styles.depositTag,
                          exp.deposit.status === 'held'
                            ? styles.depositTagHeld
                            : styles.depositTagReturned,
                        ]}
                      >
                        <Text
                          style={[
                            styles.depositTagText,
                            exp.deposit.status === 'held'
                              ? { color: '#B45309' }
                              : { color: '#047857' },
                          ]}
                        >
                          Deposit {formatMoney(exp.deposit.amount, trip.currencySymbol)}{' '}
                          ({exp.deposit.status === 'held' ? 'Held' : 'Returned'})
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {selectedMemberId !== 'all' ? (
                    <Text style={styles.memberSharePill}>
                      {memberById.get(selectedMemberId)?.name} share:{' '}
                      {formatMoney(
                        splits[selectedMemberId] ?? 0,
                        trip.currencySymbol
                      )}
                    </Text>
                  ) : (
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color="#94A3B8"
                    />
                  )}
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  filterSection: {
    backgroundColor: '#FFFFFF',
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    height: 40,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  chipRow: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  memberChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  memberChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  memberChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#475569',
  },
  memberChipTextActive: {
    color: '#FFFFFF',
  },
  list: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
    gap: 10,
  },
  depositBanner: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  depositHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  depositBannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
  },
  depositItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  depositItemText: {
    fontSize: 13,
    color: '#78350F',
  },
  returnBtn: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  returnBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  summaryStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  summaryStripText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  summaryStripAmount: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  dayBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  dayBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  payerText: {
    fontSize: 13,
    color: '#64748B',
  },
  payerBold: {
    color: '#334155',
    fontWeight: '600',
  },
  notesText: {
    fontSize: 12,
    color: '#94A3B8',
    fontStyle: 'italic',
  },
  amountCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  splitSummary: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  participantsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  splitCountBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  depositTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  depositTagHeld: {
    backgroundColor: '#FEF3C7',
  },
  depositTagReturned: {
    backgroundColor: '#D1FAE5',
  },
  depositTagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  memberSharePill: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 32,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
  },
});
