import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Per-device member identity: which member of each trip is "me" on THIS phone.
 * Stored only in local AsyncStorage, keyed by trip id — never synced to
 * Supabase, so every device can have its own "You" for the same trip.
 */
const MY_MEMBER_IDS_KEY = '@trip_expenser/my_member_ids_v1';

export type MyMemberIds = Record<string, string>;

export async function loadMyMemberIds(): Promise<MyMemberIds> {
  try {
    const raw = await AsyncStorage.getItem(MY_MEMBER_IDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MyMemberIds;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (err) {
    console.warn('Failed to load my member ids:', err);
  }
  return {};
}

export async function saveMyMemberIds(map: MyMemberIds): Promise<void> {
  try {
    await AsyncStorage.setItem(MY_MEMBER_IDS_KEY, JSON.stringify(map));
  } catch (err) {
    console.warn('Failed to save my member ids:', err);
  }
}

export function withMyMemberId(
  map: MyMemberIds,
  tripId: string,
  memberId: string | null
): MyMemberIds {
  const next = { ...map };
  if (memberId) {
    next[tripId] = memberId;
  } else {
    delete next[tripId];
  }
  return next;
}
