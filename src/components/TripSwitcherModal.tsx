import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Trip } from '../types/trip';
import { formatMoney } from '../utils/math';
import { computeTripTotal } from '../utils/settlement';

interface TripSwitcherModalProps {
  visible: boolean;
  trips: Trip[];
  activeTripId: string;
  onClose: () => void;
  onSelectTrip: (tripId: string) => void;
  onCreateTrip: (name: string, currencySymbol: string, memberNames: string[]) => void;
  onDeleteTrip: (tripId: string) => void;
  onRestoreGoaSeed: () => void;
  /** True when Supabase keys are configured (cloud sync available). */
  syncEnabled?: boolean;
  /** Assigns a share code to a local-only trip. */
  onEnableSharing?: (tripId: string) => void;
  /** Joins a trip by code. Resolves null on success, error text on failure. */
  onJoinByCode?: (code: string) => Promise<string | null>;
}

const CURRENCIES = ['₹', '$', '€', '£'];

export function TripSwitcherModal({
  visible,
  trips,
  activeTripId,
  onClose,
  onSelectTrip,
  onCreateTrip,
  onDeleteTrip,
  onRestoreGoaSeed,
  syncEnabled = false,
  onEnableSharing,
  onJoinByCode,
}: TripSwitcherModalProps) {
  const insets = useSafeAreaInsets();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('₹');
  const [membersText, setMembersText] = useState('You, Friend 1, Friend 2');
  const [error, setError] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [copiedTripId, setCopiedTripId] = useState<string | null>(null);

  async function handleCopyCode(tripId: string, code: string) {
    await Clipboard.setStringAsync(code);
    setCopiedTripId(tripId);
    setTimeout(() => setCopiedTripId((cur) => (cur === tripId ? null : cur)), 2000);
  }

  async function handleJoin() {
    if (!onJoinByCode) return;
    setJoining(true);
    setJoinError(null);
    const err = await onJoinByCode(joinCode);
    setJoining(false);
    if (err) {
      setJoinError(err);
      return;
    }
    setJoinCode('');
    onClose();
  }

  function handleCreate() {
    const trimmedName = name.trim();
    const parsedMembers = membersText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!trimmedName) {
      setError('Enter a trip name (e.g., Manali 2026).');
      return;
    }
    if (parsedMembers.length < 2) {
      setError('Add at least 2 comma-separated members.');
      return;
    }

    onCreateTrip(trimmedName, currency, parsedMembers);
    setName('');
    setCreating(false);
    setError(null);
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
      <View style={styles.container}>
        <View style={[styles.topBar, { paddingTop: insets.top + 16 }]}>
          <Text style={styles.title}>Your Trips</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color="#334155" />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + 16 },
          ]}
        >
          {trips.map((t) => {
            const active = t.id === activeTripId;
            const total = computeTripTotal(t);
            return (
              <TouchableOpacity
                key={t.id}
                style={[styles.tripCard, active && styles.tripCardActive]}
                onPress={() => {
                  onSelectTrip(t.id);
                  onClose();
                }}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.tripTitleRow}>
                    <Text style={styles.tripName}>{t.name}</Text>
                    {active ? (
                      <View style={styles.activeBadge}>
                        <Text style={styles.activeBadgeText}>Active</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.tripMeta}>
                    {t.members.length} members · {t.expenses.length} expenses ·{' '}
                    {formatMoney(total, t.currencySymbol)}
                  </Text>
                  {t.shareCode ? (
                    <TouchableOpacity
                      style={styles.codeChip}
                      onPress={() => handleCopyCode(t.id, t.shareCode as string)}
                    >
                      <Ionicons name="key-outline" size={12} color="#1D4ED8" />
                      <Text style={styles.codeChipText}>
                        {copiedTripId === t.id ? 'Copied!' : t.shareCode}
                      </Text>
                      <Ionicons name="copy-outline" size={12} color="#1D4ED8" />
                    </TouchableOpacity>
                  ) : syncEnabled && onEnableSharing ? (
                    <TouchableOpacity
                      style={styles.enableShareBtn}
                      onPress={() => onEnableSharing(t.id)}
                    >
                      <Ionicons name="cloud-upload-outline" size={12} color="#475569" />
                      <Text style={styles.enableShareText}>
                        Enable Share Code (cloud sync)
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {trips.length > 1 && (
                  <TouchableOpacity
                    style={styles.deleteIconBtn}
                    onPress={() => onDeleteTrip(t.id)}
                  >
                    <Ionicons name="trash-outline" size={18} color="#DC2626" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          })}

          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Join a Trip</Text>
            <Text style={styles.joinHint}>
              {syncEnabled
                ? 'Enter a friend\u2019s Trip Code to sync their trip on this device.'
                : 'Cloud sync is not configured yet. Add Supabase keys in .env (see SUPABASE_SETUP.md).'}
            </Text>
            <View style={styles.joinRow}>
              <TextInput
                style={styles.joinInput}
                placeholder="e.g. GOA-K7P2QX"
                placeholderTextColor="#94A3B8"
                value={joinCode}
                onChangeText={(text) => {
                  setJoinCode(text.toUpperCase());
                  setJoinError(null);
                }}
                autoCapitalize="characters"
                autoCorrect={false}
                editable={syncEnabled && onJoinByCode !== undefined && !joining}
                onSubmitEditing={handleJoin}
              />
              <TouchableOpacity
                style={[
                  styles.joinBtn,
                  (!syncEnabled || joining) && styles.joinBtnDisabled,
                ]}
                onPress={handleJoin}
                disabled={!syncEnabled || joining}
              >
                <Text style={styles.joinBtnText}>
                  {joining ? 'Joining\u2026' : 'Join'}
                </Text>
              </TouchableOpacity>
            </View>
            {joinError ? <Text style={styles.errorText}>{joinError}</Text> : null}
          </View>

          {!creating ? (
            <TouchableOpacity
              style={styles.newTripBtn}
              onPress={() => setCreating(true)}
            >
              <Ionicons name="add-circle" size={20} color="#FFFFFF" />
              <Text style={styles.newTripBtnText}>Create New Trip</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>New Trip</Text>
              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <Text style={styles.label}>Trip Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Manali Trip, Lonavala Weekend..."
                placeholderTextColor="#94A3B8"
                value={name}
                onChangeText={setName}
              />

              <Text style={styles.label}>Currency</Text>
              <View style={styles.currencyRow}>
                {CURRENCIES.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[
                      styles.currChip,
                      currency === c && styles.currChipActive,
                    ]}
                    onPress={() => setCurrency(c)}
                  >
                    <Text
                      style={[
                        styles.currText,
                        currency === c && styles.currTextActive,
                      ]}
                    >
                      {c}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Members (comma-separated)</Text>
              <TextInput
                style={styles.input}
                placeholder="Pranav, Rohit, Dhiru, Shri..."
                placeholderTextColor="#94A3B8"
                value={membersText}
                onChangeText={setMembersText}
              />

              <View style={styles.formActions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => {
                    setCreating(false);
                    setError(null);
                  }}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.createBtn} onPress={handleCreate}>
                  <Text style={styles.createBtnText}>Create Trip</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <TouchableOpacity
            style={styles.restoreBtn}
            onPress={() => {
              onRestoreGoaSeed();
              onClose();
            }}
          >
            <Ionicons name="refresh-outline" size={16} color="#475569" />
            <Text style={styles.restoreBtnText}>
              Reload Goa Trip Reference Sample
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  content: {
    padding: 16,
    gap: 12,
  },
  tripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tripCardActive: {
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
  },
  tripTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tripName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  activeBadge: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  activeBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  tripMeta: {
    fontSize: 12,
    color: '#475569',
  },
  deleteIconBtn: {
    padding: 8,
  },
  newTripBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 14,
  },
  newTripBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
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
  currencyRow: {
    flexDirection: 'row',
    gap: 8,
  },
  currChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  currChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  currText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
  },
  currTextActive: {
    color: '#FFFFFF',
  },
  formActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontWeight: '700',
    color: '#475569',
  },
  createBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#2563EB',
    alignItems: 'center',
  },
  createBtnText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  codeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: '#DBEAFE',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 2,
  },
  codeChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1D4ED8',
    letterSpacing: 0.5,
  },
  enableShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 2,
    paddingVertical: 3,
  },
  enableShareText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  joinHint: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },
  joinRow: {
    flexDirection: 'row',
    gap: 8,
  },
  joinInput: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: '#0F172A',
  },
  joinBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinBtnDisabled: {
    backgroundColor: '#94A3B8',
  },
  joinBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  restoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    marginTop: 8,
  },
  restoreBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
});
