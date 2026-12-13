import { supabase } from '../config/supabase';
import { Trip } from '../types/trip';
import { normalizeTripCode } from './tripCode';

/**
 * Supabase sync for trips.
 *
 * Design (v1): each shared trip is one row in `public.trips` whose `data`
 * JSONB column holds the whole Trip object — the same shape already stored
 * in AsyncStorage. This keeps the local-first architecture intact:
 * AsyncStorage is the offline cache, Supabase is the shared source of truth,
 * Realtime pushes other devices' edits, and conflicts resolve last-write-wins
 * by `updated_at`.
 *
 * All functions are safe no-ops when Supabase is not configured.
 */

export interface TripRow {
  id: string;
  code: string;
  name: string;
  data: Trip;
  updated_at: string;
}

const FETCH_TIMEOUT_MS = 8000;

function withTimeout(
  promise: PromiseLike<unknown>,
  ms = FETCH_TIMEOUT_MS
): Promise<any> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise((_resolve, reject) =>
      setTimeout(() => reject(new Error('Supabase request timed out')), ms)
    ),
  ]);
}

/** Creates or overwrites the remote row for a coded trip. Returns success. */
export async function pushTrip(trip: Trip): Promise<boolean> {
  if (!supabase || !trip.shareCode) return false;
  try {
    const { error } = await supabase.from('trips').upsert(
      {
        id: trip.id,
        code: trip.shareCode,
        name: trip.name,
        data: trip,
        updated_at: trip.updatedAt ?? new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (error) {
      console.warn('pushTrip failed:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('pushTrip failed:', err);
    return false;
  }
}

/** Looks up a trip row by its share code (used by "Join a Trip"). */
export async function fetchTripByCode(code: string): Promise<Trip | null> {
  if (!supabase) return null;
  const normalized = normalizeTripCode(code);
  if (!normalized) return null;
  const { data, error } = await withTimeout(
    supabase
      .from('trips')
      .select('data')
      .eq('code', normalized)
      .maybeSingle()
  );
  if (error) {
    console.warn('fetchTripByCode failed:', error.message);
    return null;
  }
  return (data?.data as Trip) ?? null;
}

/** Fetches the latest remote row for a trip id, or null. */
export async function fetchTripRowById(tripId: string): Promise<TripRow | null> {
  if (!supabase) return null;
  const { data, error } = await withTimeout(
    supabase.from('trips').select('*').eq('id', tripId).maybeSingle()
  );
  if (error) {
    console.warn('fetchTripRowById failed:', error.message);
    return null;
  }
  return (data as TripRow) ?? null;
}

export async function deleteTripRemote(tripId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('trips').delete().eq('id', tripId);
  if (error) console.warn('deleteTripRemote failed:', error.message);
}

/**
 * Subscribes to Realtime changes for one trip row.
 * Calls `onRemote(data, updatedAt)` for inserts/updates from any device
 * (including this one — callers de-duplicate).
 * Returns an unsubscribe function.
 */
export function subscribeToTrip(
  tripId: string,
  onRemote: (trip: Trip, updatedAt: string) => void
): () => void {
  if (!supabase) return () => {};

  const channel = supabase
    .channel(`trip-sync-${tripId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'trips',
        filter: `id=eq.${tripId}`,
      },
      (payload: { new?: Record<string, unknown> }) => {
        const row = payload.new as TripRow | undefined;
        if (row?.data && row?.id === tripId) {
          onRemote(row.data, row.updated_at);
        }
      }
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}
