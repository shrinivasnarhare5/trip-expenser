import AsyncStorage from '@react-native-async-storage/async-storage';
import { createGoaSeedTrip } from '../data/goaTripSeed';
import { Trip } from '../types/trip';

const TRIPS_KEY = '@trip_expenser/trips_v1';
const ACTIVE_TRIP_ID_KEY = '@trip_expenser/active_trip_id_v1';

export interface StoredAppState {
  trips: Trip[];
  activeTripId: string;
}

export async function loadAppState(): Promise<StoredAppState> {
  try {
    const [tripsRaw, activeId] = await Promise.all([
      AsyncStorage.getItem(TRIPS_KEY),
      AsyncStorage.getItem(ACTIVE_TRIP_ID_KEY),
    ]);

    if (tripsRaw) {
      const parsed = JSON.parse(tripsRaw) as Trip[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const validActiveId =
          activeId && parsed.some((t) => t.id === activeId)
            ? activeId
            : parsed[0].id;
        return { trips: parsed, activeTripId: validActiveId };
      }
    }
  } catch (err) {
    console.warn('Failed to load stored trips, seeding Goa reference trip:', err);
  }

  const seed = createGoaSeedTrip();
  const initial: StoredAppState = {
    trips: [seed],
    activeTripId: seed.id,
  };
  await saveAppState(initial);
  return initial;
}

export async function saveAppState(state: StoredAppState): Promise<void> {
  try {
    await Promise.all([
      AsyncStorage.setItem(TRIPS_KEY, JSON.stringify(state.trips)),
      AsyncStorage.setItem(ACTIVE_TRIP_ID_KEY, state.activeTripId),
    ]);
  } catch (err) {
    console.warn('Failed to save trips:', err);
  }
}
