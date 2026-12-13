import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AddExpenseModal } from './src/components/AddExpenseModal';
import { ExpensesTab } from './src/components/ExpensesTab';
import { MatrixTab } from './src/components/MatrixTab';
import { MembersModal } from './src/components/MembersModal';
import { SettleUpTab } from './src/components/SettleUpTab';
import { TripSwitcherModal } from './src/components/TripSwitcherModal';
import { isSupabaseConfigured } from './src/config/supabase';
import { MEMBER_COLORS } from './src/constants/categories';
import { createGoaSeedTrip } from './src/data/goaTripSeed';
import { generateTripCode, normalizeTripCode } from './src/sync/tripCode';
import {
  deleteTripRemote,
  fetchTripByCode,
  fetchTripRowById,
  pushTrip,
  subscribeToTrip,
} from './src/sync/tripSync';
import {
  loadMyMemberIds,
  saveMyMemberIds,
  withMyMemberId,
  MyMemberIds,
} from './src/storage/identityStorage';
import { loadAppState, saveAppState } from './src/storage/tripStorage';
import { Expense, SettlementTransfer, Trip } from './src/types/trip';
import { formatMoney } from './src/utils/math';
import {
  computeSuggestedTransfers,
  computeTripBalances,
  computeTripTotal,
} from './src/utils/settlement';

type ActiveTab = 'expenses' | 'sheet' | 'settle';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function TripExpenserShell() {
  const [loading, setLoading] = useState(true);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [activeTripId, setActiveTripId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ActiveTab>('expenses');

  const [expenseModalVisible, setExpenseModalVisible] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [tripSwitcherVisible, setTripSwitcherVisible] = useState(false);
  const [membersModalVisible, setMembersModalVisible] = useState(false);
  // Per-device "which member am I" per trip (local only, never synced).
  const [myMemberIds, setMyMemberIds] = useState<MyMemberIds>({});

  // --- Cloud sync bookkeeping (no-ops until Supabase keys are configured) ---
  // JSON of each coded trip as last confirmed in Supabase.
  const lastSyncedJsonRef = useRef<Record<string, string>>({});
  // Coded trip ids whose latest local edit has not reached Supabase yet.
  const dirtyTripIdsRef = useRef<Set<string>>(new Set());
  const tripsRef = useRef<Trip[]>([]);
  const activeTripIdRef = useRef<string>('');

  const queuePush = useCallback((trip: Trip) => {
    if (!isSupabaseConfigured || !trip.shareCode) return;
    const json = JSON.stringify(trip);
    if (lastSyncedJsonRef.current[trip.id] === json) return;
    pushTrip(trip)
      .then((ok) => {
        if (ok) {
          lastSyncedJsonRef.current[trip.id] = json;
          dirtyTripIdsRef.current.delete(trip.id);
        } else {
          dirtyTripIdsRef.current.add(trip.id);
        }
      })
      .catch(() => dirtyTripIdsRef.current.add(trip.id));
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [state, identities] = await Promise.all([
        loadAppState(),
        loadMyMemberIds(),
      ]);
      let trips = state.trips;
      const { activeTripId } = state;

      if (isSupabaseConfigured) {
        // Launch merge for coded trips: newer remote wins, otherwise push local.
        const merged: Trip[] = [];
        for (const trip of trips) {
          if (!trip.shareCode) {
            merged.push(trip);
            continue;
          }
          const remote = await fetchTripRowById(trip.id).catch(() => null);
          const remoteIsNewer =
            remote?.data &&
            (!trip.updatedAt || remote.updated_at > trip.updatedAt) &&
            JSON.stringify(remote.data) !== JSON.stringify(trip);
          if (remoteIsNewer) {
            merged.push(remote.data);
            lastSyncedJsonRef.current[trip.id] = JSON.stringify(remote.data);
          } else {
            const localTrip: Trip = trip.updatedAt
              ? trip
              : { ...trip, updatedAt: new Date().toISOString() };
            merged.push(localTrip);
            const ok = await pushTrip(localTrip).catch(() => false);
            if (ok) {
              lastSyncedJsonRef.current[trip.id] = JSON.stringify(localTrip);
            } else {
              dirtyTripIdsRef.current.add(trip.id);
            }
          }
        }
        trips = merged;
        if (JSON.stringify(trips) !== JSON.stringify(state.trips)) {
          await saveAppState({ trips, activeTripId });
        }
      }

      if (cancelled) return;
      tripsRef.current = trips;
      activeTripIdRef.current = activeTripId;
      setMyMemberIds(identities);
      setTrips(trips);
      setActiveTripId(activeTripId);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /** Applies a trip received from Supabase without re-pushing it (no echo). */
  const applyRemoteTrip = useCallback(
    (remote: Trip) => {
      lastSyncedJsonRef.current[remote.id] = JSON.stringify(remote);
      dirtyTripIdsRef.current.delete(remote.id);
      const nextTrips = tripsRef.current.some((t) => t.id === remote.id)
        ? tripsRef.current.map((t) => (t.id === remote.id ? remote : t))
        : [remote, ...tripsRef.current];
      tripsRef.current = nextTrips;
      setTrips(nextTrips);
      saveAppState({
        trips: nextTrips,
        activeTripId: activeTripIdRef.current,
      });
    },
    []
  );

  // Live updates: subscribe to the active trip's Supabase row.
  const activeTripForSync = useMemo(
    () => trips.find((t) => t.id === activeTripId) ?? trips[0],
    [trips, activeTripId]
  );
  const activeShareCode = activeTripForSync?.shareCode;
  const activeSyncTripId = activeTripForSync?.id;
  useEffect(() => {
    if (loading || !isSupabaseConfigured || !activeShareCode || !activeSyncTripId) {
      return;
    }
    return subscribeToTrip(activeSyncTripId, (remote, updatedAt) => {
      // Local unsynced edits win (v1 last-write-wins): our queued push
      // will overwrite the remote row once it lands.
      if (dirtyTripIdsRef.current.has(remote.id)) return;
      const local = tripsRef.current.find((t) => t.id === remote.id);
      if (JSON.stringify(remote) === JSON.stringify(local)) return;
      const localStamp = local?.updatedAt ?? '';
      if (updatedAt <= localStamp && (remote.updatedAt ?? '') <= localStamp) return;
      applyRemoteTrip(remote);
    });
  }, [loading, activeShareCode, activeSyncTripId, applyRemoteTrip]);

  const persist = useCallback(
    (nextTrips: Trip[], nextActiveId: string) => {
      // Stamp changed coded trips so other devices can order them (LWW),
      // then push them to Supabase. Uncoded trips stay local-only.
      const now = new Date().toISOString();
      const stamped = nextTrips.map((trip) => {
        if (!trip.shareCode) return trip;
        if (lastSyncedJsonRef.current[trip.id] === JSON.stringify(trip)) {
          return trip; // already the synced version (e.g. just pulled)
        }
        return { ...trip, updatedAt: now };
      });
      tripsRef.current = stamped;
      activeTripIdRef.current = nextActiveId;
      setTrips(stamped);
      setActiveTripId(nextActiveId);
      saveAppState({ trips: stamped, activeTripId: nextActiveId });
      stamped.forEach((trip) => {
        if (trip.shareCode) queuePush(trip);
      });
    },
    [queuePush]
  );

  const activeTrip = useMemo(
    () => trips.find((t) => t.id === activeTripId) ?? trips[0],
    [trips, activeTripId]
  );

  // Trip with MY member renamed to "You" for display on this phone only.
  // Member ids are unchanged, so all calculations/selection still work;
  // the stored/synced trip keeps real names for other devices.
  const activeMyMemberId = activeTrip
    ? myMemberIds[activeTrip.id]
    : undefined;
  const displayTrip = useMemo(() => {
    if (!activeTrip || !activeMyMemberId) return activeTrip;
    return {
      ...activeTrip,
      members: activeTrip.members.map((m) =>
        m.id === activeMyMemberId ? { ...m, name: 'You' } : m
      ),
    };
  }, [activeTrip, activeMyMemberId]);

  const updateActiveTrip = useCallback(
    (updater: (trip: Trip) => Trip) => {
      if (!activeTrip) return;
      const nextTrips = trips.map((t) =>
        t.id === activeTrip.id ? updater(t) : t
      );
      persist(nextTrips, activeTrip.id);
    },
    [activeTrip, trips, persist]
  );

  const tripTotal = useMemo(
    () => (activeTrip ? computeTripTotal(activeTrip) : 0),
    [activeTrip]
  );

  const pendingTransferCount = useMemo(() => {
    if (!activeTrip) return 0;
    const balances = computeTripBalances(activeTrip);
    return computeSuggestedTransfers(balances).length;
  }, [activeTrip]);

  function handleSaveExpense(
    data: Omit<Expense, 'id' | 'createdAt'>,
    existingId?: string
  ) {
    updateActiveTrip((trip) => {
      if (existingId) {
        return {
          ...trip,
          expenses: trip.expenses.map((e) =>
            e.id === existingId ? { ...e, ...data } : e
          ),
        };
      }
      const created: Expense = {
        ...data,
        id: makeId('exp'),
        createdAt: new Date().toISOString(),
      };
      return {
        ...trip,
        expenses: [created, ...trip.expenses],
      };
    });
  }

  function handleDeleteExpense(expenseId: string) {
    updateActiveTrip((trip) => ({
      ...trip,
      expenses: trip.expenses.filter((e) => e.id !== expenseId),
    }));
  }

  function handleMarkDepositReturned(
    expenseId: string,
    returnedToMemberId: string
  ) {
    updateActiveTrip((trip) => ({
      ...trip,
      expenses: trip.expenses.map((e) =>
        e.id === expenseId && e.deposit
          ? {
              ...e,
              deposit: {
                ...e.deposit,
                status: 'returned',
                returnedToMemberId,
              },
            }
          : e
      ),
    }));
  }

  function handleAddSettlement(
    transfer: Omit<SettlementTransfer, 'id' | 'createdAt'>
  ) {
    updateActiveTrip((trip) => ({
      ...trip,
      settlements: [
        {
          ...transfer,
          id: makeId('stl'),
          createdAt: new Date().toISOString(),
        },
        ...trip.settlements,
      ],
    }));
  }

  function handleDeleteSettlement(settlementId: string) {
    updateActiveTrip((trip) => ({
      ...trip,
      settlements: trip.settlements.filter((s) => s.id !== settlementId),
    }));
  }

  function handleCreateTrip(
    name: string,
    currencySymbol: string,
    memberNames: string[]
  ) {
    const newTrip: Trip = {
      id: makeId('trip'),
      name,
      currencySymbol,
      createdAt: new Date().toISOString(),
      members: memberNames.map((mName, idx) => ({
        id: makeId('mem'),
        name: mName,
        color: MEMBER_COLORS[idx % MEMBER_COLORS.length],
      })),
      expenses: [],
      settlements: [],
      // New trips are shareable by code right away when sync is configured.
      ...(isSupabaseConfigured
        ? {
            shareCode: generateTripCode(name),
            updatedAt: new Date().toISOString(),
          }
        : {}),
    };
    persist([newTrip, ...trips], newTrip.id);
    setActiveTab('expenses');
    // Prompt the creator to pick "who is me" on this phone.
    setMembersModalVisible(true);
  }

  function handleDeleteTrip(tripId: string) {
    if (trips.length <= 1) return;
    const deleted = trips.find((t) => t.id === tripId);
    if (deleted?.shareCode) {
      void deleteTripRemote(tripId);
    }
    if (myMemberIds[tripId]) {
      const nextIdentities = withMyMemberId(myMemberIds, tripId, null);
      setMyMemberIds(nextIdentities);
      void saveMyMemberIds(nextIdentities);
    }
    const remaining = trips.filter((t) => t.id !== tripId);
    const nextActive =
      activeTripId === tripId ? remaining[0].id : activeTripId;
    persist(remaining, nextActive);
  }

  /** Assigns a share code to a local-only trip so it starts syncing/sharing. */
  function handleEnableSharing(tripId: string) {
    if (!isSupabaseConfigured) return;
    const nextTrips = tripsRef.current.map((t) =>
      t.id === tripId && !t.shareCode
        ? { ...t, shareCode: generateTripCode(t.name) }
        : t
    );
    persist(nextTrips, activeTripIdRef.current);
  }

  /**
   * Joins a trip by its share code. Returns an error message to show the
   * user, or null on success (modal closes, trip becomes active).
   */
  async function handleJoinByCode(rawCode: string): Promise<string | null> {
    if (!isSupabaseConfigured) {
      return 'Cloud sync is not configured yet. Add Supabase keys to .env (see SUPABASE_SETUP.md).';
    }
    const code = normalizeTripCode(rawCode);
    if (!code) return 'Enter a Trip Code first.';
    const alreadyHere = tripsRef.current.find(
      (t) => normalizeTripCode(t.shareCode ?? '') === code
    );
    if (alreadyHere) {
      persist(tripsRef.current, alreadyHere.id);
      setActiveTab('expenses');
      setMembersModalVisible(true);
      return null;
    }
    const remote = await fetchTripByCode(code).catch(() => null);
    if (!remote) {
      return `No trip found for code ${code}. Check the code and try again.`;
    }
    if (tripsRef.current.some((t) => t.id === remote.id)) {
      // Same trip already on this device — refresh it from the cloud.
      applyRemoteTrip(remote);
      persist(tripsRef.current.map((t) => (t.id === remote.id ? remote : t)), remote.id);
    } else {
      lastSyncedJsonRef.current[remote.id] = JSON.stringify(remote);
      persist([remote, ...tripsRef.current], remote.id);
    }
    setActiveTab('expenses');
    // Prompt the joining user to pick "who is me" on this phone.
    setMembersModalVisible(true);
    return null;
  }

  function handleRestoreGoaSeed() {
    const freshSeed = createGoaSeedTrip();
    const withoutOld = trips.filter((t) => t.id !== freshSeed.id);
    persist([freshSeed, ...withoutOld], freshSeed.id);
  }

  function handleAddMember(name: string) {
    updateActiveTrip((trip) => ({
      ...trip,
      members: [
        ...trip.members,
        {
          id: makeId('mem'),
          name,
          color: MEMBER_COLORS[trip.members.length % MEMBER_COLORS.length],
        },
      ],
    }));
  }

  function handleRemoveMember(memberId: string) {
    if (activeTrip && myMemberIds[activeTrip.id] === memberId) {
      const nextIdentities = withMyMemberId(myMemberIds, activeTrip.id, null);
      setMyMemberIds(nextIdentities);
      void saveMyMemberIds(nextIdentities);
    }
    updateActiveTrip((trip) => ({
      ...trip,
      members: trip.members.filter((m) => m.id !== memberId),
    }));
  }

  function handleRenameMember(memberId: string, newName: string) {
    updateActiveTrip((trip) => ({
      ...trip,
      members: trip.members.map((m) =>
        m.id === memberId ? { ...m, name: newName } : m
      ),
    }));
  }

  /** Records which member is "me" on this phone only (never synced). */
  function handleSetMyMember(memberId: string) {
    if (!activeTrip) return;
    const nextIdentities = withMyMemberId(
      myMemberIds,
      activeTrip.id,
      memberId
    );
    setMyMemberIds(nextIdentities);
    void saveMyMemberIds(nextIdentities);
  }

  if (loading || !activeTrip) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading your trips...</Text>
      </SafeAreaView>
    );
  }

  const avgPerPerson =
    activeTrip.members.length > 0 ? tripTotal / activeTrip.members.length : 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity
            style={styles.tripPicker}
            onPress={() => setTripSwitcherVisible(true)}
          >
            <View style={styles.tripIconBox}>
              <Ionicons name="airplane" size={16} color="#FFFFFF" />
            </View>
            <Text style={styles.tripTitle} numberOfLines={1}>
              {activeTrip.name}
            </Text>
            <Ionicons name="chevron-down" size={16} color="#475569" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.membersPill}
            onPress={() => setMembersModalVisible(true)}
          >
            <Ionicons name="people-outline" size={16} color="#2563EB" />
            <Text style={styles.membersPillText}>
              {activeTrip.members.length}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Summary Metrics */}
        <View style={styles.statsStrip}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>TOTAL TRIP</Text>
            <Text style={styles.statValue}>
              {formatMoney(tripTotal, activeTrip.currencySymbol)}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>AVG / PERSON</Text>
            <Text style={styles.statValue}>
              {formatMoney(avgPerPerson, activeTrip.currencySymbol)}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>ITEMS</Text>
            <Text style={styles.statValue}>{activeTrip.expenses.length}</Text>
          </View>
        </View>
      </View>

      {/* Main Content */}
      <View style={styles.body}>
        {activeTab === 'expenses' && (
          <ExpensesTab
            trip={displayTrip ?? activeTrip}
            onEditExpense={(exp) => {
              setEditingExpense(exp);
              setExpenseModalVisible(true);
            }}
            onMarkDepositReturned={handleMarkDepositReturned}
          />
        )}

        {activeTab === 'sheet' && (
          <MatrixTab
            trip={displayTrip ?? activeTrip}
            onEditExpense={(exp) => {
              setEditingExpense(exp);
              setExpenseModalVisible(true);
            }}
          />
        )}

        {activeTab === 'settle' && (
          <SettleUpTab
            trip={displayTrip ?? activeTrip}
            onAddSettlement={handleAddSettlement}
            onDeleteSettlement={handleDeleteSettlement}
          />
        )}

        {/* Floating Add Expense Button */}
        {activeTab !== 'settle' && (
          <TouchableOpacity
            style={styles.fab}
            activeOpacity={0.85}
            onPress={() => {
              setEditingExpense(null);
              setExpenseModalVisible(true);
            }}
          >
            <Ionicons name="add" size={24} color="#FFFFFF" />
            <Text style={styles.fabText}>Add Expense</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Bottom Tab Bar */}
      <SafeAreaView edges={['bottom']} style={styles.bottomBarSafe}>
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => setActiveTab('expenses')}
          >
            <Ionicons
              name={
                activeTab === 'expenses' ? 'receipt' : 'receipt-outline'
              }
              size={22}
              color={activeTab === 'expenses' ? '#2563EB' : '#64748B'}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === 'expenses' && styles.tabTextActive,
              ]}
            >
              Expenses
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => setActiveTab('sheet')}
          >
            <Ionicons
              name={activeTab === 'sheet' ? 'grid' : 'grid-outline'}
              size={22}
              color={activeTab === 'sheet' ? '#2563EB' : '#64748B'}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === 'sheet' && styles.tabTextActive,
              ]}
            >
              Excel Sheet
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => setActiveTab('settle')}
          >
            <View>
              <Ionicons
                name={
                  activeTab === 'settle'
                    ? 'swap-horizontal'
                    : 'swap-horizontal-outline'
                }
                size={22}
                color={activeTab === 'settle' ? '#2563EB' : '#64748B'}
              />
              {pendingTransferCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{pendingTransferCount}</Text>
                </View>
              ) : null}
            </View>
            <Text
              style={[
                styles.tabText,
                activeTab === 'settle' && styles.tabTextActive,
              ]}
            >
              Settle Up
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Modals */}
      <AddExpenseModal
        visible={expenseModalVisible}
        members={(displayTrip ?? activeTrip).members}
        currencySymbol={activeTrip.currencySymbol}
        editingExpense={editingExpense}
        onClose={() => {
          setExpenseModalVisible(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
        onDelete={handleDeleteExpense}
      />

      <TripSwitcherModal
        visible={tripSwitcherVisible}
        trips={trips}
        activeTripId={activeTrip.id}
        onClose={() => setTripSwitcherVisible(false)}
        onSelectTrip={(id) => persist(trips, id)}
        onCreateTrip={handleCreateTrip}
        onDeleteTrip={handleDeleteTrip}
        onRestoreGoaSeed={handleRestoreGoaSeed}
        syncEnabled={isSupabaseConfigured}
        onEnableSharing={handleEnableSharing}
        onJoinByCode={handleJoinByCode}
      />

      <MembersModal
        visible={membersModalVisible}
        trip={activeTrip}
        onClose={() => setMembersModalVisible(false)}
        onAddMember={handleAddMember}
        onRemoveMember={handleRemoveMember}
        onRenameMember={handleRenameMember}
        myMemberId={myMemberIds[activeTrip.id]}
        onSetMyMember={handleSetMyMember}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <TripExpenserShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  tripPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  tripIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  membersPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  membersPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2563EB',
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#CBD5E1',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.4,
  },
  statValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  body: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#2563EB',
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 28,
    shadowColor: '#1E3A8A',
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  bottomBarSafe: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  bottomBar: {
    flexDirection: 'row',
    height: 58,
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  tabTextActive: {
    color: '#2563EB',
    fontWeight: '800',
  },
  badge: {
    position: 'absolute',
    right: -10,
    top: -4,
    backgroundColor: '#DC2626',
    borderRadius: 9,
    minWidth: 17,
    height: 17,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
});
