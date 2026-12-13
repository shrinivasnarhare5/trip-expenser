import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SettlementTransfer, Trip } from '../types/trip';
import { evaluateAmountExpression, formatMoney } from '../utils/math';
import {
  computeCategorySummaries,
  computeSuggestedTransfers,
  computeTripBalances,
  computeTripTotal,
  exportTripCsv,
  formatTripSummaryText,
} from '../utils/settlement';

interface SettleUpTabProps {
  trip: Trip;
  onAddSettlement: (transfer: Omit<SettlementTransfer, 'id' | 'createdAt'>) => void;
  onDeleteSettlement: (settlementId: string) => void;
}

export function SettleUpTab({
  trip,
  onAddSettlement,
  onDeleteSettlement,
}: SettleUpTabProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [fromId, setFromId] = useState<string>(trip.members[0]?.id ?? '');
  const [toId, setToId] = useState<string>(trip.members[1]?.id ?? '');
  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');

  const balances = useMemo(() => computeTripBalances(trip), [trip]);
  const transfers = useMemo(
    () => computeSuggestedTransfers(balances),
    [balances]
  );
  const categories = useMemo(() => computeCategorySummaries(trip), [trip]);
  const tripTotal = useMemo(() => computeTripTotal(trip), [trip]);
  const memberById = useMemo(
    () => new Map(trip.members.map((m) => [m.id, m])),
    [trip.members]
  );

  function showToast(msg: string) {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((cur) => (cur === msg ? null : cur));
    }, 2800);
  }

  async function handleCopySummary() {
    await Clipboard.setStringAsync(formatTripSummaryText(trip));
    showToast('WhatsApp summary copied to clipboard!');
  }

  async function handleCopyCsv() {
    await Clipboard.setStringAsync(exportTripCsv(trip));
    showToast('Excel CSV copied to clipboard!');
  }

  function handleSaveCustomTransfer() {
    const parsed = evaluateAmountExpression(amountInput);
    if (!fromId || !toId || fromId === toId || !parsed || parsed <= 0) {
      showToast('Select two different members and a valid positive amount.');
      return;
    }
    onAddSettlement({
      fromMemberId: fromId,
      toMemberId: toId,
      amount: parsed,
      note: noteInput.trim() || undefined,
    });
    setAmountInput('');
    setNoteInput('');
    setShowCustomForm(false);
    showToast('Payment recorded!');
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {feedback ? (
        <View style={styles.toast}>
          <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
          <Text style={styles.toastText}>{feedback}</Text>
        </View>
      ) : null}

      {/* Export Actions */}
      <View style={styles.exportRow}>
        <TouchableOpacity style={styles.exportBtn} onPress={handleCopySummary}>
          <Ionicons name="logo-whatsapp" size={18} color="#059669" />
          <Text style={styles.exportBtnText}>Copy Summary</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.exportBtn} onPress={handleCopyCsv}>
          <Ionicons name="document-text-outline" size={18} color="#2563EB" />
          <Text style={styles.exportBtnText}>Copy Excel CSV</Text>
        </TouchableOpacity>
      </View>

      {/* Suggested Minimum Transfers */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Suggested Settlements</Text>
            <Text style={styles.sectionSubtitle}>
              {transfers.length === 0
                ? 'Everyone is settled up!'
                : `Minimum ${transfers.length} transfer${
                    transfers.length === 1 ? '' : 's'
                  } to settle the whole trip`}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.addTransferBtn}
            onPress={() => setShowCustomForm((v) => !v)}
          >
            <Ionicons
              name={showCustomForm ? 'close' : 'add'}
              size={18}
              color="#2563EB"
            />
            <Text style={styles.addTransferBtnText}>
              {showCustomForm ? 'Cancel' : 'Record'}
            </Text>
          </TouchableOpacity>
        </View>

        {showCustomForm && (
          <View style={styles.customForm}>
            <Text style={styles.formLabel}>Who paid whom?</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.miniChips}
            >
              {trip.members.map((m) => (
                <TouchableOpacity
                  key={`from-${m.id}`}
                  style={[
                    styles.miniChip,
                    fromId === m.id && styles.miniChipActive,
                  ]}
                  onPress={() => setFromId(m.id)}
                >
                  <Text
                    style={[
                      styles.miniChipText,
                      fromId === m.id && styles.miniChipTextActive,
                    ]}
                  >
                    From: {m.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.miniChips}
            >
              {trip.members.map((m) => (
                <TouchableOpacity
                  key={`to-${m.id}`}
                  style={[
                    styles.miniChip,
                    toId === m.id && styles.miniChipActiveGreen,
                  ]}
                  onPress={() => setToId(m.id)}
                >
                  <Text
                    style={[
                      styles.miniChipText,
                      toId === m.id && styles.miniChipTextActive,
                    ]}
                  >
                    To: {m.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.formRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder={`Amount (${trip.currencySymbol})`}
                placeholderTextColor="#94A3B8"
                keyboardType="numbers-and-punctuation"
                value={amountInput}
                onChangeText={setAmountInput}
              />
              <TextInput
                style={[styles.input, { flex: 1.4 }]}
                placeholder="Note (e.g. UPI)"
                placeholderTextColor="#94A3B8"
                value={noteInput}
                onChangeText={setNoteInput}
              />
            </View>

            <TouchableOpacity
              style={styles.saveTransferBtn}
              onPress={handleSaveCustomTransfer}
            >
              <Text style={styles.saveTransferBtnText}>Save Payment</Text>
            </TouchableOpacity>
          </View>
        )}

        {transfers.length === 0 ? (
          <View style={styles.settledBanner}>
            <Ionicons name="checkmark-done-circle" size={24} color="#059669" />
            <Text style={styles.settledBannerText}>
              All balances are ₹0. Trip settled!
            </Text>
          </View>
        ) : (
          <View style={styles.transferList}>
            {transfers.map((t, idx) => (
              <View key={`${t.fromMemberId}-${t.toMemberId}-${idx}`} style={styles.transferRow}>
                <View style={styles.transferInfo}>
                  <Text style={styles.transferNames}>
                    <Text style={styles.debtorName}>{t.fromName}</Text>
                    {'  →  '}
                    <Text style={styles.creditorName}>{t.toName}</Text>
                  </Text>
                  <Text style={styles.transferAmount}>
                    {formatMoney(t.amount, trip.currencySymbol)}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.markPaidBtn}
                  onPress={() => {
                    onAddSettlement({
                      fromMemberId: t.fromMemberId,
                      toMemberId: t.toMemberId,
                      amount: t.amount,
                      note: 'Settled via suggestion',
                    });
                    showToast(
                      `Marked ${t.fromName} → ${t.toName} as paid!`
                    );
                  }}
                >
                  <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                  <Text style={styles.markPaidText}>Mark Paid</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Member Balances */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Member Balances</Text>
        <Text style={styles.sectionSubtitle}>
          Total Paid − Your Share (+ Deposit / Settlement adjustments)
        </Text>

        <View style={styles.balanceList}>
          {balances.map((b) => {
            const isPositive = b.netBalance > 0.005;
            const isNegative = b.netBalance < -0.005;
            return (
              <View key={b.memberId} style={styles.balanceRow}>
                <View style={styles.balanceLeft}>
                  <View
                    style={[styles.avatar, { backgroundColor: b.color }]}
                  >
                    <Text style={styles.avatarText}>
                      {b.name.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.memberName}>{b.name}</Text>
                    <Text style={styles.memberStats}>
                      Paid {formatMoney(b.totalPaid, trip.currencySymbol)} ·
                      Share {formatMoney(b.totalShare, trip.currencySymbol)}
                    </Text>
                    {Math.abs(b.depositAdjustment) > 0.005 ? (
                      <Text style={styles.adjNote}>
                        Deposit adj:{' '}
                        {b.depositAdjustment > 0 ? '+' : ''}
                        {formatMoney(b.depositAdjustment, trip.currencySymbol)}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.balanceRight}>
                  <Text
                    style={[
                      styles.netAmount,
                      isPositive && { color: '#059669' },
                      isNegative && { color: '#DC2626' },
                    ]}
                  >
                    {isPositive ? '+' : ''}
                    {formatMoney(b.netBalance, trip.currencySymbol)}
                  </Text>
                  <Text style={styles.netLabel}>
                    {isPositive
                      ? 'gets back'
                      : isNegative
                      ? 'owes'
                      : 'settled'}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* Category Breakdown */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Category Breakdown</Text>
        <Text style={styles.sectionSubtitle}>
          Total spend: {formatMoney(tripTotal, trip.currencySymbol)}
        </Text>

        <View style={styles.catList}>
          {categories.map((cat) => (
            <View key={cat.category} style={styles.catItem}>
              <View style={styles.catTop}>
                <Text style={styles.catLabel}>
                  {cat.label} ({cat.count})
                </Text>
                <Text style={styles.catValue}>
                  {formatMoney(cat.total, trip.currencySymbol)} ·{' '}
                  {cat.percentage}%
                </Text>
              </View>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.min(100, Math.max(3, cat.percentage))}%`,
                      backgroundColor: cat.color,
                    },
                  ]}
                />
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* Recorded Settlements History */}
      {trip.settlements.length > 0 && (
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>
            Recorded Payments ({trip.settlements.length})
          </Text>
          <View style={styles.transferList}>
            {trip.settlements.map((s) => {
              const from = memberById.get(s.fromMemberId)?.name ?? '?';
              const to = memberById.get(s.toMemberId)?.name ?? '?';
              return (
                <View key={s.id} style={styles.historyRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyTitle}>
                      {from} paid {to}{' '}
                      <Text style={{ fontWeight: '800' }}>
                        {formatMoney(s.amount, trip.currencySymbol)}
                      </Text>
                    </Text>
                    {s.note ? (
                      <Text style={styles.historyNote}>{s.note}</Text>
                    ) : null}
                  </View>
                  <TouchableOpacity
                    onPress={() => onDeleteSettlement(s.id)}
                    style={styles.undoBtn}
                  >
                    <Ionicons name="trash-outline" size={16} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
    paddingBottom: 100,
    gap: 14,
  },
  toast: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  exportRow: {
    flexDirection: 'row',
    gap: 10,
  },
  exportBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 12,
  },
  exportBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  addTransferBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addTransferBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  customForm: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  miniChips: {
    gap: 6,
  },
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  miniChipActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  miniChipActiveGreen: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  miniChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  miniChipTextActive: {
    color: '#FFFFFF',
  },
  formRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: '#0F172A',
  },
  saveTransferBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  saveTransferBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  settledBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ECFDF5',
    padding: 12,
    borderRadius: 10,
  },
  settledBannerText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#065F46',
  },
  transferList: {
    gap: 10,
  },
  transferRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  transferInfo: {
    flex: 1,
    gap: 2,
  },
  transferNames: {
    fontSize: 14,
    color: '#334155',
  },
  debtorName: {
    fontWeight: '700',
    color: '#DC2626',
  },
  creditorName: {
    fontWeight: '700',
    color: '#059669',
  },
  transferAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  markPaidBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#059669',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  markPaidText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  balanceList: {
    gap: 10,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  balanceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  memberName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  memberStats: {
    fontSize: 12,
    color: '#64748B',
  },
  adjNote: {
    fontSize: 11,
    color: '#B45309',
    fontWeight: '600',
  },
  balanceRight: {
    alignItems: 'flex-end',
  },
  netAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: '#334155',
  },
  netLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  catList: {
    gap: 10,
  },
  catItem: {
    gap: 4,
  },
  catTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  catLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  catValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  barTrack: {
    height: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
  },
  historyTitle: {
    fontSize: 13,
    color: '#334155',
  },
  historyNote: {
    fontSize: 11,
    color: '#64748B',
  },
  undoBtn: {
    padding: 6,
  },
});
