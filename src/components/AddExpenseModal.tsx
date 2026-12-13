import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { EXPENSE_CATEGORIES } from '../constants/categories';
import {
  DepositInfo,
  Expense,
  ExpenseCategory,
  Member,
  PayerShare,
  SplitMode,
} from '../types/trip';
import {
  evaluateAmountExpression,
  formatMoney,
  fromCents,
  toCents,
} from '../utils/math';

interface AddExpenseModalProps {
  visible: boolean;
  members: Member[];
  currencySymbol: string;
  editingExpense: Expense | null;
  onClose: () => void;
  onSave: (expense: Omit<Expense, 'id' | 'createdAt'>, existingId?: string) => void;
  onDelete?: (expenseId: string) => void;
}

const DAY_PRESETS = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'J1'];

export function AddExpenseModal({
  visible,
  members,
  currencySymbol,
  editingExpense,
  onClose,
  onSave,
  onDelete,
}: AddExpenseModalProps) {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [dayLabel, setDayLabel] = useState('');
  const [notes, setNotes] = useState('');

  const [multiPayer, setMultiPayer] = useState(false);
  const [singlePayerId, setSinglePayerId] = useState<string>('');
  const [singleAmountExpr, setSingleAmountExpr] = useState('');
  const [multiPayerExprs, setMultiPayerExprs] = useState<Record<string, string>>(
    {}
  );

  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [exactExprs, setExactExprs] = useState<Record<string, string>>({});
  const [shareWeights, setShareWeights] = useState<Record<string, number>>({});

  const [hasDeposit, setHasDeposit] = useState(false);
  const [depositAmountExpr, setDepositAmountExpr] = useState('');
  const [depositPaidBy, setDepositPaidBy] = useState('');
  const [depositStatus, setDepositStatus] = useState<'held' | 'returned'>(
    'held'
  );
  const [depositReturnedTo, setDepositReturnedTo] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setErrorMsg(null);
    const defaultMemberId = members[0]?.id ?? '';

    if (editingExpense) {
      setTitle(editingExpense.title);
      setCategory(editingExpense.category);
      setDayLabel(editingExpense.dayLabel ?? '');
      setNotes(editingExpense.notes ?? '');

      const isMulti = editingExpense.payers.length > 1;
      setMultiPayer(isMulti);
      if (isMulti) {
        setSinglePayerId(editingExpense.payers[0]?.memberId ?? defaultMemberId);
        setSingleAmountExpr('');
        const map: Record<string, string> = {};
        for (const p of editingExpense.payers) {
          map[p.memberId] = p.expression ?? String(p.amount);
        }
        setMultiPayerExprs(map);
      } else {
        const p = editingExpense.payers[0];
        setSinglePayerId(p?.memberId ?? defaultMemberId);
        setSingleAmountExpr(p ? p.expression ?? String(p.amount) : '');
        setMultiPayerExprs({});
      }

      setSplitMode(editingExpense.splitMode);
      setParticipantIds(editingExpense.participantIds);

      const exactMap: Record<string, string> = {};
      if (editingExpense.exactAmounts) {
        for (const [k, v] of Object.entries(editingExpense.exactAmounts)) {
          exactMap[k] = String(v);
        }
      }
      setExactExprs(exactMap);

      const sharesMap: Record<string, number> = {};
      for (const m of members) {
        sharesMap[m.id] = editingExpense.shares?.[m.id] ?? 1;
      }
      setShareWeights(sharesMap);

      if (editingExpense.deposit) {
        setHasDeposit(true);
        setDepositAmountExpr(String(editingExpense.deposit.amount));
        setDepositPaidBy(editingExpense.deposit.paidByMemberId);
        setDepositStatus(editingExpense.deposit.status);
        setDepositReturnedTo(
          editingExpense.deposit.returnedToMemberId ??
            editingExpense.deposit.paidByMemberId
        );
      } else {
        setHasDeposit(false);
        setDepositAmountExpr('');
        setDepositPaidBy(defaultMemberId);
        setDepositStatus('held');
        setDepositReturnedTo(defaultMemberId);
      }
    } else {
      setTitle('');
      setCategory('food');
      setDayLabel('');
      setNotes('');
      setMultiPayer(false);
      setSinglePayerId(defaultMemberId);
      setSingleAmountExpr('');
      setMultiPayerExprs({});
      setSplitMode('equal');
      setParticipantIds(members.map((m) => m.id));
      setExactExprs({});
      const defaultShares: Record<string, number> = {};
      for (const m of members) defaultShares[m.id] = 1;
      setShareWeights(defaultShares);
      setHasDeposit(false);
      setDepositAmountExpr('');
      setDepositPaidBy(defaultMemberId);
      setDepositStatus('held');
      setDepositReturnedTo(defaultMemberId);
    }
  }, [visible, editingExpense, members]);

  const computedPayers: PayerShare[] = useMemo(() => {
    if (!multiPayer) {
      const val = evaluateAmountExpression(singleAmountExpr);
      if (val !== null && val > 0 && singlePayerId) {
        const hasOp = /[+\-*/]/.test(singleAmountExpr);
        return [
          {
            memberId: singlePayerId,
            amount: val,
            expression: hasOp ? singleAmountExpr.trim() : undefined,
          },
        ];
      }
      return [];
    }

    const list: PayerShare[] = [];
    for (const m of members) {
      const expr = multiPayerExprs[m.id] ?? '';
      const val = evaluateAmountExpression(expr);
      if (val !== null && val > 0) {
        const hasOp = /[+\-*/]/.test(expr);
        list.push({
          memberId: m.id,
          amount: val,
          expression: hasOp ? expr.trim() : undefined,
        });
      }
    }
    return list;
  }, [multiPayer, singleAmountExpr, singlePayerId, members, multiPayerExprs]);

  const totalAmount = useMemo(
    () =>
      fromCents(
        computedPayers.reduce((sum, p) => sum + toCents(p.amount), 0)
      ),
    [computedPayers]
  );

  const exactAllocatedTotal = useMemo(() => {
    let cents = 0;
    for (const id of participantIds) {
      const val = evaluateAmountExpression(exactExprs[id] ?? '');
      if (val !== null && val > 0) cents += toCents(val);
    }
    return fromCents(cents);
  }, [participantIds, exactExprs]);

  const exactRemaining = fromCents(
    toCents(totalAmount) - toCents(exactAllocatedTotal)
  );

  function toggleParticipant(memberId: string) {
    setParticipantIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  }

  function handleAutoFillEqualExact() {
    if (participantIds.length === 0 || totalAmount <= 0) return;
    const totalCents = toCents(totalAmount);
    const base = Math.floor(totalCents / participantIds.length);
    const rem = totalCents - base * participantIds.length;
    const next: Record<string, string> = {};
    participantIds.forEach((id, idx) => {
      next[id] = String(fromCents(base + (idx < rem ? 1 : 0)));
    });
    setExactExprs(next);
  }

  function handleSave() {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg('Please enter an item or expense title.');
      return;
    }
    if (computedPayers.length === 0 || totalAmount <= 0) {
      setErrorMsg('Please enter a valid positive paid amount.');
      return;
    }
    if (participantIds.length === 0) {
      setErrorMsg('Select at least one person to split this expense.');
      return;
    }

    let exactAmounts: Record<string, number> | undefined;
    if (splitMode === 'exact') {
      if (Math.abs(toCents(exactRemaining)) > 0) {
        setErrorMsg(
          `Exact split must match total (${formatMoney(
            totalAmount,
            currencySymbol
          )}). Remaining: ${formatMoney(exactRemaining, currencySymbol)}`
        );
        return;
      }
      exactAmounts = {};
      for (const id of participantIds) {
        const val = evaluateAmountExpression(exactExprs[id] ?? '0') ?? 0;
        if (val > 0) {
          exactAmounts[id] = val;
        }
      }
    }

    let shares: Record<string, number> | undefined;
    if (splitMode === 'shares') {
      shares = {};
      let sumW = 0;
      for (const id of participantIds) {
        const w = shareWeights[id] ?? 1;
        shares[id] = w;
        sumW += w;
      }
      if (sumW <= 0) {
        setErrorMsg('Total shares weight must be greater than 0.');
        return;
      }
    }

    let deposit: DepositInfo | undefined;
    if (hasDeposit) {
      const depVal = evaluateAmountExpression(depositAmountExpr);
      if (!depVal || depVal <= 0) {
        setErrorMsg('Enter a valid deposit amount or turn off Refundable Deposit.');
        return;
      }
      deposit = {
        amount: depVal,
        paidByMemberId: depositPaidBy || members[0].id,
        status: depositStatus,
        returnedToMemberId:
          depositStatus === 'returned'
            ? depositReturnedTo || depositPaidBy
            : undefined,
      };
    }

    onSave(
      {
        title: trimmedTitle,
        category,
        dayLabel: dayLabel.trim() || undefined,
        notes: notes.trim() || undefined,
        payers: computedPayers,
        splitMode,
        participantIds,
        exactAmounts,
        shares,
        deposit,
      },
      editingExpense?.id
    );
    onClose();
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaProvider>
      <KeyboardAvoidingView
        style={styles.modalContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Top Bar — padded by the status-bar inset so it clears
            the clock/camera cutout on edge-to-edge phones (e.g. Pixel). */}
        <View
          style={[styles.topBar, { paddingTop: insets.top + 14 }]}
        >
          <TouchableOpacity onPress={onClose} style={styles.headerBtn}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {editingExpense ? 'Edit Expense' : 'Add Expense'}
          </Text>
          <TouchableOpacity onPress={handleSave} style={styles.savePill}>
            <Text style={styles.savePillText}>Save</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 40 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color="#B91C1C" />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {/* Title & Category */}
          <View style={styles.card}>
            <Text style={styles.label}>Expense Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Hotel, Petrol, Day 2 Lunch..."
              placeholderTextColor="#94A3B8"
              value={title}
              onChangeText={setTitle}
            />

            <Text style={[styles.label, { marginTop: 10 }]}>Category</Text>
            <View style={styles.catGrid}>
              {EXPENSE_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.catChip,
                      active && {
                        backgroundColor: cat.color,
                        borderColor: cat.color,
                      },
                    ]}
                    onPress={() => setCategory(cat.id)}
                  >
                    <Ionicons
                      name={cat.icon as keyof typeof Ionicons.glyphMap}
                      size={15}
                      color={active ? '#FFFFFF' : cat.color}
                    />
                    <Text
                      style={[
                        styles.catChipText,
                        active && { color: '#FFFFFF' },
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.label, { marginTop: 10 }]}>
              Day / Tag (Optional)
            </Text>
            <View style={styles.dayRow}>
              {DAY_PRESETS.map((preset) => (
                <TouchableOpacity
                  key={preset}
                  style={[
                    styles.dayChip,
                    dayLabel === preset && styles.dayChipActive,
                  ]}
                  onPress={() =>
                    setDayLabel(dayLabel === preset ? '' : preset)
                  }
                >
                  <Text
                    style={[
                      styles.dayChipText,
                      dayLabel === preset && styles.dayChipTextActive,
                    ]}
                  >
                    {preset}
                  </Text>
                </TouchableOpacity>
              ))}
              <TextInput
                style={[styles.input, styles.dayCustomInput]}
                placeholder="Custom"
                placeholderTextColor="#94A3B8"
                value={dayLabel}
                onChangeText={setDayLabel}
              />
            </View>

            <Text style={[styles.label, { marginTop: 10 }]}>
              Comment / Note (Optional)
            </Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Madgaon market to Bus stop, Non-veg group..."
              placeholderTextColor="#94A3B8"
              value={notes}
              onChangeText={setNotes}
            />
          </View>

          {/* Who Paid */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={styles.sectionTitle}>Who Paid?</Text>
                <Text style={styles.helperText}>
                  Supports math like 443+200+150 or 10*20+70
                </Text>
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Multi-payer</Text>
                <Switch
                  value={multiPayer}
                  onValueChange={(v) => {
                    setMultiPayer(v);
                    if (v && singlePayerId && singleAmountExpr) {
                      setMultiPayerExprs((prev) => ({
                        ...prev,
                        [singlePayerId]: singleAmountExpr,
                      }));
                    }
                  }}
                />
              </View>
            </View>

            {!multiPayer ? (
              <View style={{ gap: 10 }}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.memberRow}
                >
                  {members.map((m) => {
                    const active = singlePayerId === m.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={[
                          styles.memberPill,
                          active && styles.memberPillActive,
                        ]}
                        onPress={() => setSinglePayerId(m.id)}
                      >
                        <Text
                          style={[
                            styles.memberPillText,
                            active && styles.memberPillTextActive,
                          ]}
                        >
                          {m.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <View style={styles.amountInputRow}>
                  <Text style={styles.currencyPrefix}>{currencySymbol}</Text>
                  <TextInput
                    style={styles.amountInput}
                    placeholder="0 or 443+200+150"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numbers-and-punctuation"
                    value={singleAmountExpr}
                    onChangeText={setSingleAmountExpr}
                  />
                  {totalAmount > 0 && /[+\-*/]/.test(singleAmountExpr) ? (
                    <Text style={styles.evalPreview}>
                      = {formatMoney(totalAmount, currencySymbol)}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : (
              <View style={styles.multiList}>
                {members.map((m) => {
                  const val = evaluateAmountExpression(
                    multiPayerExprs[m.id] ?? ''
                  );
                  return (
                    <View key={m.id} style={styles.multiRow}>
                      <View style={styles.multiNameCol}>
                        <View
                          style={[styles.dot, { backgroundColor: m.color }]}
                        />
                        <Text style={styles.multiName}>{m.name}</Text>
                      </View>
                      <TextInput
                        style={styles.multiInput}
                        placeholder="0 or 400+360"
                        placeholderTextColor="#94A3B8"
                        keyboardType="numbers-and-punctuation"
                        value={multiPayerExprs[m.id] ?? ''}
                        onChangeText={(txt) =>
                          setMultiPayerExprs((prev) => ({
                            ...prev,
                            [m.id]: txt,
                          }))
                        }
                      />
                      <Text style={styles.multiEval}>
                        {val && val > 0
                          ? formatMoney(val, currencySymbol)
                          : '—'}
                      </Text>
                    </View>
                  );
                })}
                <View style={styles.totalBar}>
                  <Text style={styles.totalBarLabel}>Total Paid</Text>
                  <Text style={styles.totalBarValue}>
                    {formatMoney(totalAmount, currencySymbol)}
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Split Mode */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Split Between</Text>
              <View style={styles.quickSelectRow}>
                <TouchableOpacity
                  onPress={() => setParticipantIds(members.map((m) => m.id))}
                >
                  <Text style={styles.linkText}>All</Text>
                </TouchableOpacity>
                <Text style={{ color: '#CBD5E1' }}>|</Text>
                <TouchableOpacity onPress={() => setParticipantIds([])}>
                  <Text style={styles.linkText}>None</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.segmented}>
              {(['equal', 'exact', 'shares'] as SplitMode[]).map((mode) => (
                <TouchableOpacity
                  key={mode}
                  style={[
                    styles.segBtn,
                    splitMode === mode && styles.segBtnActive,
                  ]}
                  onPress={() => setSplitMode(mode)}
                >
                  <Text
                    style={[
                      styles.segText,
                      splitMode === mode && styles.segTextActive,
                    ]}
                  >
                    {mode === 'equal'
                      ? 'Equal'
                      : mode === 'exact'
                      ? 'Exact'
                      : 'Shares'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {splitMode === 'equal' && (
              <View style={styles.equalSection}>
                <View style={styles.checkboxGrid}>
                  {members.map((m) => {
                    const checked = participantIds.includes(m.id);
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={[
                          styles.checkChip,
                          checked && styles.checkChipActive,
                        ]}
                        onPress={() => toggleParticipant(m.id)}
                      >
                        <Ionicons
                          name={checked ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={checked ? '#2563EB' : '#94A3B8'}
                        />
                        <Text
                          style={[
                            styles.checkChipText,
                            checked && styles.checkChipTextActive,
                          ]}
                        >
                          {m.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {participantIds.length > 0 && totalAmount > 0 && (
                  <Text style={styles.splitPreview}>
                    {formatMoney(
                      totalAmount / participantIds.length,
                      currencySymbol
                    )}{' '}
                    per person ({participantIds.length} selected)
                  </Text>
                )}
              </View>
            )}

            {splitMode === 'exact' && (
              <View style={styles.multiList}>
                <View style={styles.exactStatusRow}>
                  <Text
                    style={[
                      styles.exactStatusText,
                      toCents(exactRemaining) === 0
                        ? { color: '#059669' }
                        : { color: '#DC2626' },
                    ]}
                  >
                    {toCents(exactRemaining) === 0
                      ? 'Exact split balanced ✓'
                      : `Remaining: ${formatMoney(
                          exactRemaining,
                          currencySymbol
                        )}`}
                  </Text>
                  <TouchableOpacity onPress={handleAutoFillEqualExact}>
                    <Text style={styles.linkText}>Split Equally</Text>
                  </TouchableOpacity>
                </View>

                {members.map((m) => {
                  const included = participantIds.includes(m.id);
                  return (
                    <View key={m.id} style={styles.multiRow}>
                      <TouchableOpacity
                        style={styles.multiNameCol}
                        onPress={() => toggleParticipant(m.id)}
                      >
                        <Ionicons
                          name={included ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={included ? '#2563EB' : '#94A3B8'}
                        />
                        <Text style={styles.multiName}>{m.name}</Text>
                      </TouchableOpacity>
                      <TextInput
                        style={[
                          styles.multiInput,
                          !included && { backgroundColor: '#F1F5F9', color: '#94A3B8' },
                        ]}
                        editable={included}
                        placeholder="0"
                        placeholderTextColor="#94A3B8"
                        keyboardType="numbers-and-punctuation"
                        value={included ? exactExprs[m.id] ?? '' : ''}
                        onChangeText={(txt) =>
                          setExactExprs((prev) => ({ ...prev, [m.id]: txt }))
                        }
                      />
                    </View>
                  );
                })}
              </View>
            )}

            {splitMode === 'shares' && (
              <View style={styles.multiList}>
                {members.map((m) => {
                  const included = participantIds.includes(m.id);
                  const w = shareWeights[m.id] ?? 1;
                  const totalW = participantIds.reduce(
                    (s, id) => s + (shareWeights[id] ?? 1),
                    0
                  );
                  const est =
                    included && totalW > 0
                      ? (totalAmount * w) / totalW
                      : 0;
                  return (
                    <View key={m.id} style={styles.multiRow}>
                      <TouchableOpacity
                        style={styles.multiNameCol}
                        onPress={() => toggleParticipant(m.id)}
                      >
                        <Ionicons
                          name={included ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={included ? '#2563EB' : '#94A3B8'}
                        />
                        <Text style={styles.multiName}>{m.name}</Text>
                      </TouchableOpacity>

                      <View style={styles.stepper}>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() =>
                            setShareWeights((prev) => ({
                              ...prev,
                              [m.id]: Math.max(0.5, (prev[m.id] ?? 1) - 0.5),
                            }))
                          }
                        >
                          <Text style={styles.stepBtnText}>-</Text>
                        </TouchableOpacity>
                        <Text style={styles.stepValue}>{w}x</Text>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() =>
                            setShareWeights((prev) => ({
                              ...prev,
                              [m.id]: (prev[m.id] ?? 1) + 0.5,
                            }))
                          }
                        >
                          <Text style={styles.stepBtnText}>+</Text>
                        </TouchableOpacity>
                      </View>

                      <Text style={styles.multiEval}>
                        {included
                          ? formatMoney(est, currencySymbol)
                          : '—'}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Refundable Deposit */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={styles.sectionTitle}>Refundable Deposit</Text>
                <Text style={styles.helperText}>
                  Track security deposits (e.g., Scooty / Villa deposit)
                </Text>
              </View>
              <Switch value={hasDeposit} onValueChange={setHasDeposit} />
            </View>

            {hasDeposit && (
              <View style={{ gap: 10, marginTop: 8 }}>
                <TextInput
                  style={styles.input}
                  placeholder={`Deposit Amount (${currencySymbol})`}
                  placeholderTextColor="#94A3B8"
                  keyboardType="numbers-and-punctuation"
                  value={depositAmountExpr}
                  onChangeText={setDepositAmountExpr}
                />

                <Text style={styles.label}>Deposit Paid By</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.memberRow}
                >
                  {members.map((m) => (
                    <TouchableOpacity
                      key={`dep-p-${m.id}`}
                      style={[
                        styles.memberPill,
                        depositPaidBy === m.id && styles.memberPillActive,
                      ]}
                      onPress={() => setDepositPaidBy(m.id)}
                    >
                      <Text
                        style={[
                          styles.memberPillText,
                          depositPaidBy === m.id && styles.memberPillTextActive,
                        ]}
                      >
                        {m.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <Text style={styles.label}>Deposit Status</Text>
                <View style={styles.segmented}>
                  <TouchableOpacity
                    style={[
                      styles.segBtn,
                      depositStatus === 'held' && styles.segBtnActive,
                    ]}
                    onPress={() => setDepositStatus('held')}
                  >
                    <Text
                      style={[
                        styles.segText,
                        depositStatus === 'held' && styles.segTextActive,
                      ]}
                    >
                      Held by Vendor
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.segBtn,
                      depositStatus === 'returned' && styles.segBtnActive,
                    ]}
                    onPress={() => setDepositStatus('returned')}
                  >
                    <Text
                      style={[
                        styles.segText,
                        depositStatus === 'returned' && styles.segTextActive,
                      ]}
                    >
                      Returned
                    </Text>
                  </TouchableOpacity>
                </View>

                {depositStatus === 'returned' && (
                  <>
                    <Text style={styles.label}>Returned To Whom?</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.memberRow}
                    >
                      {members.map((m) => (
                        <TouchableOpacity
                          key={`dep-r-${m.id}`}
                          style={[
                            styles.memberPill,
                            depositReturnedTo === m.id &&
                              styles.memberPillActive,
                          ]}
                          onPress={() => setDepositReturnedTo(m.id)}
                        >
                          <Text
                            style={[
                              styles.memberPillText,
                              depositReturnedTo === m.id &&
                                styles.memberPillTextActive,
                            ]}
                          >
                            {m.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </>
                )}
              </View>
            )}
          </View>

          {editingExpense && onDelete ? (
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => {
                onDelete(editingExpense.id);
                onClose();
              }}
            >
              <Ionicons name="trash-outline" size={18} color="#DC2626" />
              <Text style={styles.deleteBtnText}>Delete Expense</Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerBtn: {
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  cancelText: {
    fontSize: 15,
    color: '#64748B',
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  savePill: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
  },
  savePillText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    padding: 12,
    borderRadius: 10,
  },
  errorText: {
    flex: 1,
    color: '#B91C1C',
    fontSize: 13,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  helperText: {
    fontSize: 11,
    color: '#64748B',
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  dayRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  dayChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  dayChipActive: {
    backgroundColor: '#2563EB',
  },
  dayChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  dayChipTextActive: {
    color: '#FFFFFF',
  },
  dayCustomInput: {
    minWidth: 85,
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontSize: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  switchLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  memberRow: {
    gap: 8,
    paddingVertical: 4,
  },
  memberPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  memberPillActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  memberPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  memberPillTextActive: {
    color: '#FFFFFF',
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 48,
    gap: 6,
  },
  currencyPrefix: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  amountInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  evalPreview: {
    fontSize: 13,
    fontWeight: '700',
    color: '#059669',
  },
  multiList: {
    gap: 8,
    marginTop: 4,
  },
  multiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  multiNameCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: 104,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  multiName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  multiInput: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 14,
    color: '#0F172A',
  },
  multiEval: {
    width: 72,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  totalBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  totalBarLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  totalBarValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  quickSelectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    gap: 3,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  segText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  segTextActive: {
    color: '#0F172A',
    fontWeight: '700',
  },
  equalSection: {
    gap: 10,
    marginTop: 4,
  },
  checkboxGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  checkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  checkChipActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#93C5FD',
  },
  checkChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  checkChipTextActive: {
    color: '#1E3A8A',
  },
  splitPreview: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2563EB',
    backgroundColor: '#EFF6FF',
    padding: 10,
    borderRadius: 8,
  },
  exactStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  exactStatusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  stepBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  stepValue: {
    minWidth: 36,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingVertical: 14,
  },
  deleteBtnText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '700',
  },
});
