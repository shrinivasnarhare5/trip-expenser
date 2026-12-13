import { Ionicons } from '@expo/vector-icons';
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

interface MembersModalProps {
  visible: boolean;
  trip: Trip;
  onClose: () => void;
  onAddMember: (name: string) => void;
  onRemoveMember: (memberId: string) => void;
  /** Renames a member (synced to other devices if the trip is shared). */
  onRenameMember?: (memberId: string, newName: string) => void;
  /** Member id of the person using this phone, for the active trip. */
  myMemberId?: string;
  /** Sets which member is "me" on this phone only (never synced). */
  onSetMyMember?: (memberId: string) => void;
}

export function MembersModal({
  visible,
  trip,
  onClose,
  onAddMember,
  onRemoveMember,
  onRenameMember,
  myMemberId,
  onSetMyMember,
}: MembersModalProps) {
  const insets = useSafeAreaInsets();
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  function isMemberUsed(memberId: string): boolean {
    return (
      trip.expenses.some(
        (e) =>
          e.payers.some((p) => p.memberId === memberId) ||
          e.participantIds.includes(memberId) ||
          e.deposit?.paidByMemberId === memberId ||
          e.deposit?.returnedToMemberId === memberId
      ) ||
      trip.settlements.some(
        (s) => s.fromMemberId === memberId || s.toMemberId === memberId
      )
    );
  }

  function handleAdd() {
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (
      trip.members.some(
        (m) => m.name.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setError(`${trimmed} is already in this trip.`);
      return;
    }
    onAddMember(trimmed);
    setNewName('');
    setError(null);
  }

  function handleStartRename(memberId: string, currentName: string) {
    setEditingId(memberId);
    setEditName(currentName);
    setError(null);
  }

  function handleSaveRename(memberId: string) {
    const trimmed = editName.trim();
    if (!trimmed) {
      setError('Name cannot be empty.');
      return;
    }
    if (
      trip.members.some(
        (m) =>
          m.id !== memberId && m.name.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setError(`${trimmed} is already in this trip.`);
      return;
    }
    onRenameMember?.(memberId, trimmed);
    setEditingId(null);
    setError(null);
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
          <Text style={styles.title}>Trip Members ({trip.members.length})</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color="#334155" />
          </TouchableOpacity>
        </View>

        {onSetMyMember ? (
          <View style={styles.identityCard}>
            <Text style={styles.identityTitle}>Who is using this phone?</Text>
            <Text style={styles.identityHint}>
              Tap your name. On this phone you will appear as &quot;You&quot;;
              everyone else keeps their name. This choice stays on this phone
              only.
            </Text>
            <View style={styles.chipRow}>
              {trip.members.map((m) => {
                const selected = m.id === myMemberId;
                return (
                  <TouchableOpacity
                    key={m.id}
                    style={[
                      styles.idChip,
                      selected && styles.idChipSelected,
                    ]}
                    onPress={() => onSetMyMember(m.id)}
                  >
                    <Text
                      style={[
                        styles.idChipText,
                        selected && styles.idChipTextSelected,
                      ]}
                    >
                      {selected ? `${m.name} (You)` : m.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.addBar}>
          <TextInput
            style={styles.input}
            placeholder="Add friend's name..."
            placeholderTextColor="#94A3B8"
            value={newName}
            onChangeText={(t) => {
              setNewName(t);
              setError(null);
            }}
            onSubmitEditing={handleAdd}
          />
          <TouchableOpacity style={styles.addBtn} onPress={handleAdd}>
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <ScrollView
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + 16 },
          ]}
        >
          {trip.members.map((m) => {
            const used = isMemberUsed(m.id);
            const isMe = m.id === myMemberId;
            const isEditing = editingId === m.id;
            return (
              <View key={m.id} style={styles.memberRow}>
                <View style={styles.memberLeft}>
                  <View style={[styles.avatar, { backgroundColor: m.color }]}>
                    <Text style={styles.avatarText}>
                      {(isEditing ? editName : m.name)
                        .slice(0, 1)
                        .toUpperCase()}
                    </Text>
                  </View>
                  {isEditing ? (
                    <TextInput
                      style={styles.renameInput}
                      value={editName}
                      onChangeText={(t) => {
                        setEditName(t);
                        setError(null);
                      }}
                      onSubmitEditing={() => handleSaveRename(m.id)}
                      autoFocus
                      selectTextOnFocus
                    />
                  ) : (
                    <View>
                      <View style={styles.nameRow}>
                        <Text style={styles.memberName}>{m.name}</Text>
                        {isMe ? (
                          <View style={styles.youBadge}>
                            <Text style={styles.youBadgeText}>You</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.memberHint}>
                        {used
                          ? 'Included in expenses'
                          : 'No expenses assigned yet'}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.rowActions}>
                  {isEditing ? (
                    <>
                      <TouchableOpacity
                        style={styles.iconBtn}
                        onPress={() => handleSaveRename(m.id)}
                      >
                        <Ionicons
                          name="checkmark-circle"
                          size={24}
                          color="#16A34A"
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.iconBtn}
                        onPress={() => {
                          setEditingId(null);
                          setError(null);
                        }}
                      >
                        <Ionicons name="close-circle" size={24} color="#64748B" />
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      {onRenameMember ? (
                        <TouchableOpacity
                          style={styles.iconBtn}
                          onPress={() => handleStartRename(m.id, m.name)}
                        >
                          <Ionicons
                            name="create-outline"
                            size={18}
                            color="#475569"
                          />
                        </TouchableOpacity>
                      ) : null}
                      {!used && trip.members.length > 2 ? (
                        <TouchableOpacity
                          style={styles.iconBtn}
                          onPress={() => onRemoveMember(m.id)}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={18}
                            color="#DC2626"
                          />
                        </TouchableOpacity>
                      ) : null}
                    </>
                  )}
                </View>
              </View>
            );
          })}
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
  identityCard: {
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 14,
  },
  identityTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  identityHint: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
    marginTop: 4,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  idChip: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  idChipSelected: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  idChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  idChipTextSelected: {
    color: '#FFFFFF',
  },
  addBar: {
    flexDirection: 'row',
    gap: 8,
    padding: 16,
    paddingBottom: 8,
  },
  input: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  addBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  list: {
    padding: 16,
    gap: 10,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  memberLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
    fontWeight: '800',
    fontSize: 15,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  memberName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  youBadge: {
    backgroundColor: '#DBEAFE',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  youBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  memberHint: {
    fontSize: 12,
    color: '#64748B',
  },
  renameInput: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#2563EB',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    padding: 6,
  },
});

